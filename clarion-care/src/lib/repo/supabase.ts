"use client";

import { getBrowserSupabase } from "../supabase/client";
import type { CircleMember, Household, HouseholdBundle, HouseholdSummary } from "../types";
import type { Repo } from "./types";

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

function must<T>(res: { data: T; error: { message: string } | null }): NonNullable<T> {
  const d = check(res);
  if (d === null || d === undefined) throw new Error("Nothing came back from the server. Please try again.");
  return d as NonNullable<T>;
}

export function createSupabaseRepo(): Repo {
  const sb = getBrowserSupabase();
  let claimed = false;

  async function userId(): Promise<string | null> {
    const { data } = await sb.auth.getUser();
    return data.user?.id ?? null;
  }

  async function bundle(id: string): Promise<HouseholdBundle | null> {
    const since = new Date(Date.now() - 86_400_000).toISOString();
    const [h, m, v, s, a, r] = await Promise.all([
      sb.from("households").select("*").eq("id", id).maybeSingle(),
      sb.from("circle_members").select("*").eq("household_id", id).order("role"),
      sb.from("visit_logs").select("*").eq("household_id", id).order("logged_at", { ascending: false }).limit(50),
      sb.from("emergency_sheets").select("*").eq("household_id", id).maybeSingle(),
      sb.from("help_alerts").select("*").eq("household_id", id).gt("raised_at", since).order("raised_at", { ascending: false }),
      sb.from("reminders").select("*").eq("household_id", id).gt("sent_at", since).order("sent_at", { ascending: false }),
    ]);
    const household = check(h);
    if (!household) return null;
    return { household, members: check(m) ?? [], visits: check(v) ?? [], sheet: check(s), alerts: check(a) ?? [], reminders: check(r) ?? [] };
  }

  /** One channel per subscription; Realtime postgres_changes respects RLS for the signed-in user. */
  function watch(name: string, tables: { table: string; filter?: string }[], onChange: () => void) {
    let ch = sb.channel(`${name}:${crypto.randomUUID()}`);
    for (const t of tables) {
      ch = ch.on("postgres_changes", { event: "*", schema: "public", table: t.table, filter: t.filter }, () => onChange());
    }
    ch.subscribe();
    return () => void sb.removeChannel(ch);
  }

  return {
    mode: "supabase",

    async getTablet(token) {
      const row = check(await sb.rpc("get_tablet_display", { p_token: token }));
      if (!row) return null;
      // Photos come through a route that re-checks the tablet token; the key carries a version
      // so a replaced photo isn't served from the cache.
      const url = (key: string | null) => {
        if (!key) return null;
        const [m, v] = key.split(".");
        return `/api/tablet-photo?t=${encodeURIComponent(token)}&m=${encodeURIComponent(m)}&v=${encodeURIComponent(v ?? "")}`;
      };
      const { latest_visit: lv, next_visit: nv, reminder: rm, ...rest } = row;
      return {
        ...rest,
        latest_visit: lv ? { visitor_name: lv.visitor_name, logged_at: lv.logged_at, summary: lv.summary, photo: url(lv.photo_member) } : null,
        next_visit: nv ? { label: nv.label, time: nv.time, note: nv.note, photo: url(nv.photo_member) } : null,
        reminder: rm ? { id: rm.id, message: rm.message, sent_by: rm.sent_by, sent_at: rm.sent_at, photo: url(rm.photo_member) } : null,
      };
    },

    subscribeTablet(token, onChange) {
      // The tablet has no login, so it cannot read tables. Database triggers broadcast a "refresh"
      // on a topic named after its secret token (see 0001_init.sql), and we re-read the safe payload.
      const ch = sb.channel(`tablet:${token}`).on("broadcast", { event: "refresh" }, () => onChange()).subscribe();
      const poll = setInterval(onChange, 60_000);
      return () => {
        clearInterval(poll);
        void sb.removeChannel(ch);
      };
    },

    async getQrContext(slug) {
      return check(await sb.rpc("get_qr_context", { p_slug: slug }));
    },

    async submitQrVisit(input) {
      const res = must(
        await sb.rpc("submit_qr_visit", {
          p_slug: input.slug,
          p_visitor_name: input.visitor_name,
          p_visitor_role: input.visitor_role,
          p_status_chips: input.status_chips,
          p_note: input.note,
          p_member_id: input.member_id,
        }),
      );
      return res.ok
        ? { ok: true, display_name: res.display_name ?? "" }
        : { ok: false, error: res.error ?? "Something went wrong. Please try again." };
    },

    async raiseHelp(token) {
      const res = check(await sb.rpc("raise_help_alert", { p_token: token }));
      return !!res?.ok;
    },

    async reminderSeen(token, id) {
      check(await sb.rpc("reminder_seen", { p_token: token, p_id: id }));
    },

    async getMyHousehold() {
      const uid = await userId();
      if (!uid) return null;
      if (!claimed) {
        // Links any invite sent to this email address to the signed-in account.
        await sb.rpc("claim_my_memberships");
        claimed = true;
      }
      const mine = check(await sb.from("circle_members").select("*").eq("user_id", uid).eq("is_active", true).limit(1));
      const me = (mine?.[0] as CircleMember | undefined) ?? null;
      if (!me) return null;
      const b = await bundle(me.household_id);
      return b ? { bundle: b, me } : null;
    },

    getBundle: bundle,

    subscribeHousehold(id, onChange) {
      return watch(
        `household:${id}`,
        [
          { table: "households", filter: `id=eq.${id}` },
          { table: "visit_logs", filter: `household_id=eq.${id}` },
          { table: "circle_members", filter: `household_id=eq.${id}` },
          { table: "emergency_sheets", filter: `household_id=eq.${id}` },
          { table: "help_alerts", filter: `household_id=eq.${id}` },
          { table: "reminders", filter: `household_id=eq.${id}` },
        ],
        onChange,
      );
    },

    async updateHousehold(id, patch) {
      check(await sb.from("households").update(patch).eq("id", id));
    },

    async saveSheet(householdId, patch) {
      check(await sb.from("emergency_sheets").upsert({ household_id: householdId, ...patch }, { onConflict: "household_id" }));
    },

    async sendReminder(householdId, message) {
      check(await sb.rpc("send_reminder", { p_household: householdId, p_message: message }));
    },

    async acknowledgeHelp(alertId) {
      check(await sb.rpc("acknowledge_help_alert", { p_id: alertId }));
    },

    async rotateQr(id) {
      return must(await sb.rpc("rotate_qr_slug", { p_household_id: id }));
    },

    async addMember(input) {
      return must(await sb.from("circle_members").insert(input).select("*").single());
    },
    async setMemberActive(id, active) {
      check(await sb.from("circle_members").update({ is_active: active }).eq("id", id));
    },
    async removeMember(id) {
      check(await sb.from("circle_members").delete().eq("id", id));
    },

    async setMemberPhoto(memberId, photo) {
      const m = must(await sb.from("circle_members").select("household_id, avatar_url").eq("id", memberId).single());
      const path = `${m.household_id}/${memberId}-${crypto.randomUUID().slice(0, 8)}.jpg`;
      const up = await sb.storage.from("avatars").upload(path, photo, { contentType: "image/jpeg", upsert: false });
      if (up.error) throw new Error(up.error.message);
      check(await sb.from("circle_members").update({ avatar_url: path }).eq("id", memberId));
      if (m.avatar_url) await sb.storage.from("avatars").remove([m.avatar_url]);
    },
    async removeMemberPhoto(memberId) {
      const m = must(await sb.from("circle_members").select("avatar_url").eq("id", memberId).single());
      check(await sb.from("circle_members").update({ avatar_url: null }).eq("id", memberId));
      if (m.avatar_url) await sb.storage.from("avatars").remove([m.avatar_url]);
    },
    async photoUrl(path) {
      const { data } = await sb.storage.from("avatars").createSignedUrl(path, 3600);
      return data?.signedUrl ?? null;
    },

    async inviteMember(memberId) {
      const r = await fetch("/api/invite", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ memberId }),
      });
      const body = (await r.json()) as { link?: string; emailed?: boolean; error?: string };
      if (!r.ok || !body.link) throw new Error(body.error ?? "Could not create the invite.");
      return { link: body.link, emailed: !!body.emailed };
    },

    async getOrg() {
      const uid = await userId();
      if (!uid) return null;
      if (!claimed) {
        await sb.rpc("claim_my_memberships");
        claimed = true;
      }
      const me = check(await sb.from("org_members").select("*").eq("user_id", uid).limit(1).maybeSingle());
      if (!me) return null;
      const org = must(await sb.from("organisations").select("*").eq("id", me.org_id).single());
      return { org, me };
    },

    async listHouseholds() {
      const hs = check(await sb.from("households").select("*").order("display_name")) as Household[];
      if (!hs.length) return [];
      const ids = hs.map((h) => h.id);
      const [visits, members] = await Promise.all([
        sb.from("visit_logs").select("household_id, visitor_name, logged_at").in("household_id", ids).order("logged_at", { ascending: false }).limit(500),
        sb.from("circle_members").select("household_id, role").in("household_id", ids),
      ]);
      const v = check(visits) ?? [];
      const m = check(members) ?? [];
      return hs.map<HouseholdSummary>((household) => {
        const last = v.find((x) => x.household_id === household.id);
        return {
          household,
          last_visit_at: last?.logged_at ?? null,
          last_visitor: last?.visitor_name ?? null,
          member_count: m.filter((x) => x.household_id === household.id && x.role !== "carer_qr").length,
        };
      });
    },

    subscribeOrg(onChange) {
      return watch("org", [{ table: "households" }, { table: "visit_logs" }, { table: "help_alerts" }], onChange);
    },

    async createHousehold(input) {
      const org = await this.getOrg();
      if (!org) throw new Error("You are not a member of an organisation.");
      const id = must(await sb.rpc("create_household", { p_org_id: org.org.id, p: { ...input } }));
      return must(await sb.from("households").select("*").eq("id", id).single());
    },

    async resetDemo() {
      check(await sb.rpc("reset_demo_household"));
    },

    async signOut() {
      await sb.auth.signOut();
    },
  };
}
