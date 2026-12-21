"use client";

import { DEMO_COOKIES, DEMO_SLUG } from "../config";
import { buildDemoDb, DEMO_FAMILY_MEMBER_ID, DEMO_ORG_ID, type DemoDb } from "../demo-seed";
import { randomSuffix, slugify, tabletSummary } from "../summary";
import { isSameLondonDay } from "../time";
import type { HouseholdBundle, HouseholdSummary, TabletPayload } from "../types";
import { blobToDataUrl } from "../photo";
import type { Repo } from "./types";

const KEY = "clarion-demo-db-v1";
const CHANNEL = "clarion-demo-sync";
const EVENT = "clarion-demo-change";

function load(): DemoDb {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const db = JSON.parse(raw) as DemoDb;
      // A fresh story each UK day, so nobody opens the demo to an empty day.
      if (db.version === 6 && isSameLondonDay(db.seeded_at, new Date())) return db;
    }
  } catch {
    /* fall through to a fresh seed */
  }
  const db = buildDemoDb();
  localStorage.setItem(KEY, JSON.stringify(db));
  return db;
}

let channel: BroadcastChannel | null = null;
function send() {
  if (typeof BroadcastChannel !== "undefined") {
    channel ??= new BroadcastChannel(CHANNEL);
    channel.postMessage({ at: Date.now() });
  }
  window.dispatchEvent(new Event(EVENT));
}

function save(mutate: (db: DemoDb) => void) {
  const db = load();
  mutate(db);
  localStorage.setItem(KEY, JSON.stringify(db));
  send();
}

/** Listens for changes from this tab, other tabs (BroadcastChannel) and other windows (storage). */
function listen(onChange: () => void): () => void {
  const bc = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(CHANNEL) : null;
  const onStorage = (e: StorageEvent) => e.key === KEY && onChange();
  bc?.addEventListener("message", onChange);
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    bc?.close();
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

const uuid = () => crypto.randomUUID();
const demoNow = (db: DemoDb) => Date.now() + (db.clock_offset_ms ?? 0);
const byNewest = <T extends { logged_at: string }>(a: T, b: T) => b.logged_at.localeCompare(a.logged_at);

function bundleFor(db: DemoDb, householdId: string): HouseholdBundle | null {
  const household = db.households.find((h) => h.id === householdId);
  if (!household) return null;
  return {
    household,
    members: db.circle_members.filter((m) => m.household_id === householdId),
    visits: db.visit_logs.filter((v) => v.household_id === householdId).sort(byNewest),
    sheet: db.emergency_sheets.find((s) => s.household_id === householdId) ?? null,
    alerts: db.help_alerts
      .filter((a) => a.household_id === householdId && Date.parse(a.raised_at) > demoNow(db) - 86_400_000)
      .sort((a, b) => b.raised_at.localeCompare(a.raised_at)),
  };
}

/** Always 0 now that the demo runs on real UK time; kept for older stored stories. */
export function demoClockOffset(): number {
  try {
    return load().clock_offset_ms ?? 0;
  } catch {
    return 0;
  }
}

export function createLocalRepo(): Repo {
  const later = <T,>(v: T) => Promise.resolve(v);

  return {
    mode: "demo",

    getTablet(key) {
      const db = load();
      const h = db.households.find((x) => x.tablet_token === key || x.slug === key) ?? db.households.find((x) => x.slug === DEMO_SLUG);
      if (!h) return later(null);
      const latest = db.visit_logs.filter((v) => v.household_id === h.id).sort(byNewest)[0];
      // Only an active member of this household's circle can lend their photo to the screen.
      const photoOf = (id: string | null) => {
        const m = id ? db.circle_members.find((x) => x.id === id && x.household_id === h.id && x.is_active) : null;
        return m?.avatar_url ?? null;
      };
      const payload: TabletPayload = {
        display_name: h.display_name,
        display_mode: h.display_mode,
        accessibility_prefs: h.accessibility_prefs,
        latest_visit: latest
          ? { visitor_name: latest.visitor_name, logged_at: latest.logged_at, summary: tabletSummary(latest.status_chips, latest.logged_at), photo: photoOf(latest.visitor_member_id) }
          : null,
        next_visit: h.next_visit_label
          ? { label: h.next_visit_label, time: h.next_visit_time, note: h.next_visit_note, photo: photoOf(h.next_visit_member_id) }
          : null,
        help: (() => {
          const a = db.help_alerts
            .filter((x) => x.household_id === h.id && Date.parse(x.raised_at) > demoNow(db) - 30 * 60_000)
            .sort((x, y) => y.raised_at.localeCompare(x.raised_at))[0];
          return a ? { raised_at: a.raised_at, acknowledged_by: a.acknowledged_by } : null;
        })(),
      };
      return later(payload);
    },
    subscribeTablet: (_key, cb) => listen(cb),

    getQrContext(slug) {
      const db = load();
      const h = db.households.find((x) => x.slug === slug && x.qr_active);
      if (!h) return later(null);
      const roster = db.circle_members
        .filter((m) => m.household_id === h.id && m.is_active && (m.role === "carer_qr" || m.role === "family"))
        .map((m) => ({ id: m.id, name: m.name, role_label: m.role === "carer_qr" ? "Care Team" : "Family" }));
      return later({ display_name: h.display_name, roster });
    },

    submitQrVisit(input) {
      const db = load();
      const h = db.households.find((x) => x.slug === input.slug);
      if (!h || !h.qr_active) return later({ ok: false as const, error: "This check-in card is no longer active. Please ask the care team for a new one." });
      const now = new Date(Date.now() + db.clock_offset_ms).toISOString();
      save((d) => {
        d.visit_logs.push({
          id: uuid(),
          household_id: h.id,
          visitor_name: input.visitor_name.slice(0, 60),
          visitor_role: input.visitor_role.slice(0, 40),
          status_chips: input.status_chips.slice(0, 12),
          note: input.note.slice(0, 1000) || null,
          visitor_member_id: d.circle_members.some((m) => m.id === input.member_id && m.household_id === h.id && m.is_active) ? input.member_id : null,
          logged_at: now,
        });
        const hh = d.households.find((x) => x.id === h.id)!;
        hh.updated_at = now;
      });
      return later({ ok: true as const, display_name: h.display_name });
    },

    async raiseHelp(key) {
      const db = load();
      const h = db.households.find((x) => x.tablet_token === key || x.slug === key) ?? db.households.find((x) => x.slug === DEMO_SLUG);
      if (!h) return false;
      const now = demoNow(db);
      const open = db.help_alerts.some((a) => a.household_id === h.id && !a.acknowledged_at && Date.parse(a.raised_at) > now - 120_000);
      if (!open) {
        save((d) => void d.help_alerts.push({ id: uuid(), household_id: h.id, raised_at: new Date(now).toISOString(), acknowledged_at: null, acknowledged_by: null }));
      }
      return true;
    },

    getMyHousehold() {
      const db = load();
      const me = db.circle_members.find((m) => m.id === DEMO_FAMILY_MEMBER_ID) ?? null;
      const bundle = me ? bundleFor(db, me.household_id) : null;
      return later(bundle ? { bundle, me } : null);
    },

    getBundle: (id) => later(bundleFor(load(), id)),
    subscribeHousehold: (_id, cb) => listen(cb),

    async updateHousehold(id, patch) {
      save((db) => {
        const h = db.households.find((x) => x.id === id);
        if (h) Object.assign(h, patch, { updated_at: new Date().toISOString() });
      });
    },

    async saveSheet(householdId, patch) {
      save((db) => {
        const now = new Date().toISOString();
        const s = db.emergency_sheets.find((x) => x.household_id === householdId);
        if (s) Object.assign(s, patch, { updated_at: now });
        else
          db.emergency_sheets.push({
            id: crypto.randomUUID(),
            household_id: householdId,
            baseline_summary: null,
            acute_alert: null,
            critical_meds: [],
            allergies: [],
            lpa_holder: null,
            gp_phone: null,
            agency_phone: null,
            ...patch,
            updated_at: now,
          });
      });
    },

    async acknowledgeHelp(alertId) {
      save((db) => {
        const a = db.help_alerts.find((x) => x.id === alertId);
        const me = db.circle_members.find((m) => m.id === DEMO_FAMILY_MEMBER_ID);
        if (a && !a.acknowledged_at) {
          a.acknowledged_at = new Date(demoNow(db)).toISOString();
          a.acknowledged_by = me?.name ?? "The care team";
        }
      });
    },

    async rotateQr(id) {
      let slug = "";
      save((db) => {
        const h = db.households.find((x) => x.id === id);
        if (!h) return;
        slug = `${slugify(h.display_name)}-${randomSuffix()}`;
        h.slug = slug;
      });
      return slug;
    },

    async addMember(input) {
      const m = { calls_them: null, ...input, id: uuid(), user_id: null, avatar_url: null, is_active: true };
      save((db) => void db.circle_members.push(m));
      return m;
    },
    async setMemberActive(id, active) {
      save((db) => {
        const m = db.circle_members.find((x) => x.id === id);
        if (m) m.is_active = active;
      });
    },
    async removeMember(id) {
      save((db) => void (db.circle_members = db.circle_members.filter((x) => x.id !== id)));
    },
    async setMemberPhoto(id, photo) {
      const url = await blobToDataUrl(photo);
      save((db) => {
        const m = db.circle_members.find((x) => x.id === id);
        if (m) m.avatar_url = url;
      });
    },
    async removeMemberPhoto(id) {
      save((db) => {
        const m = db.circle_members.find((x) => x.id === id);
        if (m) m.avatar_url = null;
      });
    },
    photoUrl: (u) => later(u),

    async inviteMember(id) {
      const token = randomSuffix(16);
      return { link: `${location.origin}/family/login?invite=${token}&member=${id}`, emailed: false };
    },

    getOrg() {
      const db = load();
      const org = db.organisations.find((o) => o.id === DEMO_ORG_ID)!;
      return later({ org, me: db.org_members[0] ?? null });
    },

    listHouseholds() {
      const db = load();
      const rows: HouseholdSummary[] = db.households
        .filter((h) => h.org_id === DEMO_ORG_ID)
        .map((h) => {
          const last = db.visit_logs.filter((v) => v.household_id === h.id).sort(byNewest)[0];
          return {
            household: h,
            last_visit_at: last?.logged_at ?? null,
            last_visitor: last?.visitor_name ?? null,
            member_count: db.circle_members.filter((m) => m.household_id === h.id && m.role !== "carer_qr").length,
          };
        });
      return later(rows);
    },
    subscribeOrg: (cb) => listen(cb),

    async createHousehold(input) {
      const id = uuid();
      const now = new Date().toISOString();
      const household = {
        id,
        org_id: DEMO_ORG_ID,
        slug: `${slugify(input.display_name)}-${randomSuffix()}`,
        tablet_token: uuid(),
        display_name: input.display_name,
        age: input.age,
        display_mode: input.display_mode,
        qr_active: true,
        accessibility_prefs: { tremor_debounce: false, one_handed_dock: "none" as const, voice_on: false },
        next_visit_label: input.next_visit_label || null,
        next_visit_time: input.next_visit_time,
        next_visit_note: input.next_visit_note || null,
        next_visit_member_id: null,
        updated_at: now,
      };
      save((db) => {
        db.households.push(household);
        db.emergency_sheets.push({
          id: uuid(),
          household_id: id,
          baseline_summary: input.baseline_summary || null,
          acute_alert: input.acute_alert || null,
          critical_meds: input.critical_meds,
          allergies: input.allergies,
          lpa_holder: null,
          gp_phone: null,
          agency_phone: null,
          updated_at: now,
        });
      });
      return household;
    },

    async resetDemo() {
      localStorage.setItem(KEY, JSON.stringify(buildDemoDb()));
      send();
    },

    async signOut(area) {
      document.cookie = `${DEMO_COOKIES[area]}=; Max-Age=0; path=/; SameSite=Lax`;
    },
  };
}
