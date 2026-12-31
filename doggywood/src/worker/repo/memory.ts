// In-memory repository for previews and tests. When a KV namespace is
// bound (DOGGYWOOD_KV) the whole store is snapshotted to one key so a
// Cloudflare preview keeps its data between isolates.

import { blocking, overlaps } from "../../shared/scheduling";
import type { SalonSettings } from "../../shared/settings";
import type { Booking } from "../../shared/types";
import { buildSeed, type SeedData } from "../seed";
import { SlotTaken, type Profile, type Repository, type Table } from "./types";

type Store = SeedData & { profiles: Profile[]; settings: SalonSettings[] };
const KEY = "doggywood:store:v1";

class MemTable<T extends { id: string }> implements Table<T> {
  constructor(protected rows: () => T[], private dirty: () => void) {}
  async list(filter?: Partial<T>) {
    const f = Object.entries(filter ?? {}).filter(([, v]) => v !== undefined);
    return this.rows().filter((r) => f.every(([k, v]) => (r as Record<string, unknown>)[k] === v)).map(clone);
  }
  async get(id: string) {
    const r = this.rows().find((x) => x.id === id);
    return r ? clone(r) : null;
  }
  async insert(row: T) {
    if (this.rows().some((x) => x.id === row.id)) throw new Error(`Duplicate id ${row.id}`);
    this.rows().push(clone(row));
    this.dirty();
    return clone(row);
  }
  async insertMany(rows: T[]) {
    for (const r of rows) await this.insert(r);
    return rows.map(clone);
  }
  async update(id: string, patch: Partial<T>) {
    const r = this.rows().find((x) => x.id === id);
    if (!r) throw new Error(`Not found: ${id}`);
    Object.assign(r, clone(patch));
    this.dirty();
    return clone(r);
  }
  async updateMany(changes: { id: string; patch: Partial<T> }[]) {
    for (const c of changes) await this.update(c.id, c.patch);
  }
  async removeMany(ids: string[]) {
    for (const id of ids) await this.remove(id);
  }
  async remove(id: string) {
    const rows = this.rows();
    const i = rows.findIndex((x) => x.id === id);
    if (i >= 0) rows.splice(i, 1);
    this.dirty();
  }
}

/** Bookings, with the same refusal to double-book as the real databases. */
class MemBookings extends MemTable<Booking> {
  private guard(b: Booking, also: Booking[] = []) {
    if (blocking(b) && [...this.rows(), ...also].some((x) => x.id !== b.id && blocking(x) && x.groomerId === b.groomerId && x.date === b.date && overlaps(b.startMin, b.endMin, x.startMin, x.endMin))) throw new SlotTaken();
  }
  async insert(row: Booking) {
    this.guard(row);
    return super.insert(row);
  }
  async insertMany(rows: Booking[]) {
    rows.forEach((r, i) => this.guard(r, rows.slice(0, i)));
    return super.insertMany(rows);
  }
  async update(id: string, patch: Partial<Booking>) {
    const old = this.rows().find((x) => x.id === id);
    if (old) {
      const next = { ...old, ...patch };
      if (!blocking(old) || (["date", "groomerId", "startMin", "endMin"] as const).some((k) => next[k] !== old[k])) this.guard(next);
    }
    return super.update(id, patch);
  }
}

function clone<T>(v: T): T {
  return structuredClone(v);
}

let shared: Store | null = null;

export function demoProfiles(s: SeedData): Profile[] {
  const sarah = s.clients.find((c) => c.firstName === "Sarah");
  return [
    { id: "user-owner", role: "owner", name: "Debbie", groomerId: s.groomers.find((g) => g.isOwner)?.id },
    { id: "user-staff", role: "staff", name: "Kerry", groomerId: s.groomers.find((g) => g.id === "gr_kerry")?.id },
    { id: "user-client", role: "client", name: "Sarah Brown", clientId: sarah?.id },
  ];
}

export async function memoryRepository(kv?: KVNamespace, opts: { fresh?: boolean; today?: string } = {}): Promise<Repository> {
  let store: Store;
  if (opts.fresh) {
    const seed = buildSeed(opts.today);
    store = { ...seed, profiles: demoProfiles(seed), settings: [] };
  } else {
    if (!shared && kv) {
      const snap = await kv.get<Store>(KEY, "json");
      if (snap) shared = { ...snap, settings: snap.settings ?? [] };
    }
    if (!shared) {
      const seed = buildSeed(opts.today);
      shared = { ...seed, profiles: demoProfiles(seed), settings: [] };
    }
    store = shared;
  }
  let dirty = false;
  const mark = () => (dirty = true);
  const t = <K extends keyof Store>(k: K) => new MemTable(() => store[k] as unknown as { id: string }[], mark) as unknown as Table<Store[K][number] & { id: string }>;
  const bookings = new MemBookings(() => store.bookings, mark);
  return {
    mode: "mock",
    clients: t("clients"),
    dogs: t("dogs"),
    groomers: t("groomers"),
    leave: t("leave"),
    closedDates: t("closedDates"),
    bookings: Object.assign(bookings, {
      between: async (from: string, to: string) => (await bookings.list()).filter((b) => b.date >= from && b.date <= to),
      byReference: async (ref: string) => (await bookings.list()).find((b) => b.reference === ref) ?? null,
    }),
    series: t("series"),
    posts: t("posts"),
    outbox: t("outbox"),
    callbacks: t("callbacks"),
    profiles: t("profiles") as Table<Profile>,
    settings: t("settings") as Table<SalonSettings>,
    async forgetSignIn(clientId) {
      store.profiles = store.profiles.filter((p) => p.clientId !== clientId);
      mark();
    },
    async flush() {
      if (kv && dirty && !opts.fresh) {
        await kv.put(KEY, JSON.stringify(store));
        dirty = false;
      }
    },
  };
}

/** Reset the shared preview store (owner action in demo mode). */
export async function resetMemory(kv?: KVNamespace) {
  shared = null;
  if (kv) await kv.delete(KEY);
}
