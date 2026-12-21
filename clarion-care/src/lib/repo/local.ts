"use client";

import { DEMO_COOKIES, DEMO_ROOM_API, DEMO_SLUG } from "../config";
import { buildDemoDb, DEMO_FAMILY_MEMBER_ID, DEMO_ORG_ID, type DemoDb } from "../demo-seed";
import { randomSuffix, slugify, tabletSummary } from "../summary";
import { isSameLondonDay } from "../time";
import type { HouseholdBundle, HouseholdSummary, TabletPayload } from "../types";
import { blobToDataUrl } from "../photo";
import type { Repo } from "./types";
import { REMINDER_SHOW_MS } from "../reminders";

const KEY = "clarion-demo-db-v1";
const CHANNEL = "clarion-demo-sync";
const EVENT = "clarion-demo-change";

function load(): DemoDb {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const db = JSON.parse(raw) as DemoDb;
      // A fresh story each UK day, so nobody opens the demo to an empty day.
      if (db.version === 8 && isSameLondonDay(db.seeded_at, new Date())) return db;
    }
  } catch {
    /* fall through to a fresh seed */
  }
  const db = buildDemoDb();
  localStorage.setItem(KEY, JSON.stringify(db));
  // In a room, share the new day's story too (unless another device already has).
  push(freshDay);
  return db;
}

const freshDay = (d: DemoDb) => {
  if (d.version !== 8 || !isSameLondonDay(d.seeded_at, new Date())) Object.assign(d, buildDemoDb());
};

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
  push(mutate);
}

/* ---------- Demo rooms: link a phone and an iPad so they see each other's changes ----------
 * Each device keeps its own copy in localStorage, as before. In a room, every change is also
 * saved to a shared copy online, and each device checks for newer copies every 2 seconds.
 * If two devices save at once, the later one takes the newer copy and applies its change again. */

const ROOM_KEY = "clarion-demo-room";
const ROOM_EVENT = "clarion-demo-room";
export type DemoRoom = { code: string; rev: number };

export function getRoom(): DemoRoom | null {
  try {
    const r = JSON.parse(localStorage.getItem(ROOM_KEY) ?? "null") as DemoRoom | null;
    return r && /^[0-9]{4}$/.test(r.code) ? r : null;
  } catch {
    return null;
  }
}
function setRoom(r: DemoRoom | null) {
  if (r) localStorage.setItem(ROOM_KEY, JSON.stringify(r));
  else localStorage.removeItem(ROOM_KEY);
  keepRoomInTabletAddress();
  window.dispatchEvent(new Event(ROOM_EVENT));
}

/**
 * On an iPad, an app added to the Home Screen gets its own storage, separate from Safari.
 * So the living-room screen always carries its room in its address (?room=1234): whenever
 * it's saved to the Home Screen, the saved app joins the same room on first open.
 */
function keepRoomInTabletAddress() {
  if (typeof window === "undefined" || !window.location.pathname.startsWith("/tablet")) return;
  const url = new URL(window.location.href);
  const code = getRoom()?.code ?? null;
  if ((url.searchParams.get("room") ?? null) === code) return;
  if (code) url.searchParams.set("room", code);
  else url.searchParams.delete("room");
  window.history.replaceState(null, "", url.toString());
}
export function onRoomChange(cb: () => void): () => void {
  const onStorage = (e: StorageEvent) => e.key === ROOM_KEY && cb();
  window.addEventListener(ROOM_EVENT, cb);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(ROOM_EVENT, cb);
    window.removeEventListener("storage", onStorage);
  };
}

async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  // A request lost while an iPad sleeps or changes Wi-Fi can hang for ever and stall syncing,
  // so give up after 10 seconds and let the next check try again.
  const ctl = new AbortController();
  const timer = window.setTimeout(() => ctl.abort(), 10_000);
  const res = await fetch(`${DEMO_ROOM_API.url}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { apikey: DEMO_ROOM_API.key, "Content-Type": "application/json" },
    body: JSON.stringify(args),
    signal: ctl.signal,
    cache: "no-store",
  }).finally(() => window.clearTimeout(timer));
  if (!res.ok) throw new Error(`Couldn't reach the demo room (${res.status}).`);
  return (await res.json()) as T;
}

function adopt(code: string, rev: number, data: DemoDb) {
  localStorage.setItem(KEY, JSON.stringify(data));
  setRoom({ code, rev });
  send();
}

let pushing: Promise<void> = Promise.resolve();
let inFlight = 0;
function push(mutate: (db: DemoDb) => void) {
  if (!getRoom()) return;
  inFlight++;
  pushing = pushing
    .then(async () => {
      for (let i = 0; i < 5; i++) {
        const room = getRoom();
        if (!room) return;
        const res = await rpc<{ ok: boolean; rev?: number; missing?: boolean }>("demo_room_put", {
          p_code: room.code,
          p_data: JSON.parse(localStorage.getItem(KEY) ?? "null"),
          p_base_rev: room.rev,
        });
        if (res.ok && res.rev) return setRoom({ code: room.code, rev: res.rev });
        if (res.missing) return setRoom(null);
        // Someone else saved first: take their copy, apply this change to it, and try again.
        const latest = await rpc<{ rev: number; data: DemoDb } | null>("demo_room_get", { p_code: room.code });
        if (!latest) return setRoom(null);
        mutate(latest.data);
        adopt(room.code, latest.rev, latest.data);
      }
    })
    .catch(() => {})
    .finally(() => void inFlight--);
}

/** Opens a room holding this device's demo, and returns its 4-digit code. */
export async function startRoom(): Promise<string> {
  const data = load();
  const code = await rpc<string>("demo_room_create", { p_data: data });
  setRoom({ code, rev: 1 });
  return code;
}

/** Joins a room: this device switches to the room's copy of the demo. */
export async function joinRoom(code: string): Promise<boolean> {
  const clean = code.replace(/\D/g, "");
  if (!/^[0-9]{4}$/.test(clean)) return false;
  const room = await rpc<{ rev: number; data: DemoDb } | null>("demo_room_get", { p_code: clean });
  if (!room) return false;
  adopt(clean, room.rev, room.data);
  load(); // starts the day's story if the room's is from yesterday
  return true;
}

/** Leaves the room. This device keeps its current copy of the demo. */
export function leaveRoom() {
  setRoom(null);
}

let polling = false;
let lastSync = 0;
/** When this device last heard from its room, for the "not getting updates" hint on the tablet. */
export function lastRoomSync(): number {
  return lastSync;
}
function startPolling() {
  if (polling || typeof window === "undefined") return;
  polling = true;
  lastSync = Date.now();
  // ?room=1234 in a link (from the QR codes on the home page) joins that room.
  const fromUrl = new URLSearchParams(window.location.search).get("room");
  if (fromUrl) {
    // The living-room screen keeps it in its address, so an iPad's "Add to Home Screen" saves it:
    // the home-screen app has its own storage and joins the room again on first open.
    if (!window.location.pathname.startsWith("/tablet")) {
      const url = new URL(window.location.href);
      url.searchParams.delete("room");
      window.history.replaceState(null, "", url.toString());
    }
    if (getRoom()?.code !== fromUrl) void joinRoom(fromUrl).catch(() => {});
  } else keepRoomInTabletAddress();
  let ticking = false;
  const tick = async () => {
    const room = getRoom();
    if (!room || ticking || inFlight > 0 || document.visibilityState !== "visible") return;
    ticking = true;
    try {
      const rev = await rpc<number | null>("demo_room_rev", { p_code: room.code });
      lastSync = Date.now();
      if (rev === null) return setRoom(null);
      if (rev > room.rev && inFlight === 0) {
        const latest = await rpc<{ rev: number; data: DemoDb } | null>("demo_room_get", { p_code: room.code });
        if (latest && inFlight === 0 && getRoom()?.code === room.code) adopt(room.code, latest.rev, latest.data);
      }
    } catch {
      /* offline for a moment: try again next tick */
    } finally {
      ticking = false;
    }
  };
  window.setInterval(() => void tick(), 2000);
  // Check straight away when the screen wakes, comes back from the background, or gets its Wi-Fi back.
  document.addEventListener("visibilitychange", () => void tick());
  window.addEventListener("pageshow", () => void tick());
  window.addEventListener("online", () => void tick());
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
    reminders: (db.reminders ?? [])
      .filter((r) => r.household_id === householdId && Date.parse(r.sent_at) > demoNow(db) - 86_400_000)
      .sort((a, b) => b.sent_at.localeCompare(a.sent_at)),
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
  startPolling();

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
          ? { visitor_name: latest.visitor_name, logged_at: latest.logged_at, summary: tabletSummary(latest.status_chips, latest.logged_at, h.custom_updates ?? []), photo: photoOf(latest.visitor_member_id) }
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
        reminder: (() => {
          const r = db.reminders
            .filter((x) => x.household_id === h.id && !x.seen_at && Date.parse(x.sent_at) > demoNow(db) - REMINDER_SHOW_MS)
            .sort((x, y) => y.sent_at.localeCompare(x.sent_at))[0];
          return r ? { id: r.id, message: r.message, sent_by: r.sent_by.split(" ")[0], sent_at: r.sent_at, photo: photoOf(r.sender_member_id ?? null) } : null;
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
      const updates = (h.custom_updates ?? []).map((u) => ({ label: u.label, shopping: u.shopping }));
      return later({ display_name: h.display_name, roster, updates });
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

    async sendReminder(householdId, message) {
      const text = message.trim().slice(0, 140);
      if (!text) return;
      save((db) => {
        const me = db.circle_members.find((m) => m.id === DEMO_FAMILY_MEMBER_ID);
        db.reminders.push({ id: uuid(), household_id: householdId, message: text, sent_by: me?.name ?? "The care team", sent_at: new Date(demoNow(db)).toISOString(), seen_at: null, sender_member_id: me?.id ?? null });
      });
    },

    async reminderSeen(_key, id) {
      save((db) => {
        const r = db.reminders.find((x) => x.id === id);
        if (r && !r.seen_at) r.seen_at = new Date(demoNow(db)).toISOString();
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
        custom_updates: [],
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
      save((d) => Object.assign(d, buildDemoDb()));
    },

    async signOut(area) {
      document.cookie = `${DEMO_COOKIES[area]}=; Max-Age=0; path=/; SameSite=Lax`;
    },
  };
}
