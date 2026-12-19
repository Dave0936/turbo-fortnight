// In-memory repository for previews and tests. When a KV namespace is
// bound (DOGGYWOOD_KV) the whole store is snapshotted to one key so a
// Cloudflare preview keeps its data between isolates.

import type { Booking } from "../../shared/types";
import { buildSeed, type SeedData } from "../seed";
import type { Profile, Repository, Table } from "./types";

type Store = SeedData & { profiles: Profile[] };
const KEY = "doggywood:store:v1";

class MemTable<T extends { id: string }> implements Table<T> {
  constructor(private rows: () => T[], private dirty: () => void) {}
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
  async remove(id: string) {
    const rows = this.rows();
    const i = rows.findIndex((x) => x.id === id);
    if (i >= 0) rows.splice(i, 1);
    this.dirty();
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
    store = { ...seed, profiles: demoProfiles(seed) };
  } else {
    if (!shared && kv) {
      const snap = await kv.get<Store>(KEY, "json");
      if (snap) shared = snap;
    }
    if (!shared) {
      const seed = buildSeed(opts.today);
      shared = { ...seed, profiles: demoProfiles(seed) };
    }
    store = shared;
  }
  let dirty = false;
  const mark = () => (dirty = true);
  const t = <K extends keyof Store>(k: K) => new MemTable(() => store[k] as unknown as { id: string }[], mark) as unknown as Table<Store[K][number] & { id: string }>;
  const bookings = t("bookings") as Table<Booking>;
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
