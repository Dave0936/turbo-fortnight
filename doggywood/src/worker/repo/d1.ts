// Cloudflare D1 (SQLite) repository. Each record is stored whole as JSON in
// a `data` column; the readable columns in d1/migrations are generated from
// it and carry the indexes. Lookups on a field with a generated column use
// it (and its index); any other field is read with json_extract.
//
// D1 is reachable only through the Worker's binding, so the Worker's own
// role checks (auth.ts) are the access control, as they are for the mock.

import type { SalonSettings } from "../../shared/settings";
import type { Booking } from "../../shared/types";
import { buildSeed } from "../seed";
import { demoProfiles } from "./memory";
import { SlotTaken, type Profile, type Repository, type Table } from "./types";

/** Field -> generated column, per table (see d1/migrations). */
const columns: Record<string, Record<string, string>> = {
  profiles: { role: "role", clientId: "client_id", groomerId: "groomer_id" },
  clients: { mobile: "mobile", email: "email" },
  dogs: { clientId: "client_id" },
  groomers: { active: "active" },
  leave: { groomerId: "groomer_id" },
  closed_dates: { date: "closed_on" },
  bookings: { date: "appt_date", reference: "reference", status: "status", clientId: "client_id", dogId: "dog_id", groomerId: "groomer_id", seriesId: "series_id" },
  series: { clientId: "client_id", dogId: "dog_id", groomerId: "groomer_id", status: "status" },
  social_posts: { status: "status" },
  outbox: { bookingId: "booking_id", kind: "kind", status: "status" },
  callback_requests: { handled: "handled" },
  salon_settings: {},
};

export const D1_TABLES = Object.keys(columns);

/** JSON booleans come back from json_extract as 1/0. */
const param = (v: unknown) => (typeof v === "boolean" ? (v ? 1 : 0) : v);
const safeKey = (k: string) => {
  if (!/^[A-Za-z][A-Za-z0-9]*$/.test(k)) throw new Error(`Bad filter field: ${k}`);
  return k;
};

class D1Table<T extends { id: string }> implements Table<T> {
  constructor(protected db: D1Database, protected name: string, protected tenantId: string) {}

  protected where(filter: Partial<T> = {}) {
    const sql = ["tenant_id = ?"];
    const args: unknown[] = [this.tenantId];
    for (const [k, v] of Object.entries(filter)) {
      if (v === undefined) continue;
      const col = columns[this.name]?.[k];
      sql.push(`${col ?? `json_extract(data, '$.${safeKey(k)}')`} = ?`);
      args.push(param(v));
    }
    return { sql: sql.join(" and "), args };
  }

  protected async select(where: string, args: unknown[]): Promise<T[]> {
    const { results } = await this.db.prepare(`select data from ${this.name} where ${where} order by rowid`).bind(...args).all<{ data: string }>();
    return results.map((r) => JSON.parse(r.data) as T);
  }

  async list(filter?: Partial<T>) {
    const w = this.where(filter);
    return this.select(w.sql, w.args);
  }
  async get(id: string) {
    const r = await this.db.prepare(`select data from ${this.name} where tenant_id = ? and id = ?`).bind(this.tenantId, id).first<{ data: string }>();
    return r ? (JSON.parse(r.data) as T) : null;
  }
  protected insertStmt(row: T) {
    return this.db.prepare(`insert into ${this.name} (tenant_id, id, data) values (?, ?, ?)`).bind(this.tenantId, row.id, JSON.stringify(row));
  }
  async insert(row: T) {
    await this.insertStmt(row).run();
    return JSON.parse(JSON.stringify(row)) as T;
  }
  async insertMany(rows: T[]) {
    // One batch is one transaction: a yearly plan is written whole or not at all.
    for (let i = 0; i < rows.length; i += 100) await this.db.batch(rows.slice(i, i + 100).map((r) => this.insertStmt(r)));
    return rows.map((r) => JSON.parse(JSON.stringify(r)) as T);
  }
  protected updateStmt(id: string, patch: Partial<T>) {
    // One statement (D1's free plan caps queries per request). Top-level keys
    // are replaced whole, as Object.assign does in the mock; a key set to
    // undefined is cleared.
    let expr = "data";
    const args: unknown[] = [];
    const set = Object.entries(patch).filter(([k, v]) => k !== "id" && v !== undefined);
    const clear = Object.entries(patch).filter(([k, v]) => k !== "id" && v === undefined);
    if (set.length) {
      expr = `json_set(${expr}, ${set.map(([k]) => `'$.${safeKey(k)}', json(?)`).join(", ")})`;
      args.push(...set.map(([, v]) => JSON.stringify(v)));
    }
    if (clear.length) expr = `json_remove(${expr}, ${clear.map(([k]) => `'$.${safeKey(k)}'`).join(", ")})`;
    return this.db.prepare(`update ${this.name} set data = ${expr} where tenant_id = ? and id = ? returning data`).bind(...args, this.tenantId, id);
  }
  async update(id: string, patch: Partial<T>) {
    const r = await this.updateStmt(id, patch).first<{ data: string }>();
    if (!r) throw new Error(`Not found: ${id}`);
    return JSON.parse(r.data) as T;
  }
  async updateMany(changes: { id: string; patch: Partial<T> }[]) {
    for (let i = 0; i < changes.length; i += 100) await this.db.batch(changes.slice(i, i + 100).map((c) => this.updateStmt(c.id, c.patch)));
  }
  protected removeStmt(id: string) {
    return this.db.prepare(`delete from ${this.name} where tenant_id = ? and id = ?`).bind(this.tenantId, id);
  }
  async remove(id: string) {
    await this.removeStmt(id).run();
  }
  async removeMany(ids: string[]) {
    for (let i = 0; i < ids.length; i += 100) await this.db.batch(ids.slice(i, i + 100).map((id) => this.removeStmt(id)));
  }
}

/** The database's own refusal to double-book (bookings_no_overlap_* in d1/migrations/0002_settings.sql). */
const slotTaken = (e: unknown): never => {
  throw String((e as Error)?.message).includes("bookings_no_overlap") ? new SlotTaken() : e;
};

class D1Bookings extends D1Table<Booking> {
  insert(row: Booking) {
    return super.insert(row).catch(slotTaken);
  }
  insertMany(rows: Booking[]) {
    return super.insertMany(rows).catch(slotTaken);
  }
  update(id: string, patch: Partial<Booking>) {
    return super.update(id, patch).catch(slotTaken);
  }
  between(from: string, to: string) {
    return this.select("tenant_id = ? and appt_date between ? and ?", [this.tenantId, from, to]);
  }
  async byReference(reference: string) {
    return (await this.select("tenant_id = ? and reference = ?", [this.tenantId, reference]))[0] ?? null;
  }
}

export function d1Repository(db: D1Database, tenantId = "doggywood"): Repository {
  const t = <T extends { id: string }>(name: string) => new D1Table<T>(db, name, tenantId);
  return {
    mode: "d1",
    clients: t("clients"),
    dogs: t("dogs"),
    groomers: t("groomers"),
    leave: t("leave"),
    closedDates: t("closed_dates"),
    bookings: new D1Bookings(db, "bookings", tenantId),
    series: t("series"),
    posts: t("social_posts"),
    outbox: t("outbox"),
    callbacks: t("callback_requests"),
    profiles: t<Profile>("profiles"),
    settings: t<SalonSettings>("salon_settings"),
    async forgetSignIn(clientId) {
      await db.prepare("delete from profiles where tenant_id = ? and client_id = ?").bind(tenantId, clientId).run();
    },
    async flush() {},
  };
}

/** Deletes every row for the tenant. Owner "reset demo data" only. */
export async function clearD1(db: D1Database, tenantId = "doggywood") {
  await db.batch(D1_TABLES.map((name) => db.prepare(`delete from ${name} where tenant_id = ?`).bind(tenantId)));
}

/** Loads the deterministic demo data (same as the mock) into an empty database. */
export async function seedD1(db: D1Database, opts: { tenantId?: string; today?: string } = {}) {
  const repo = d1Repository(db, opts.tenantId);
  const s = buildSeed(opts.today);
  await repo.groomers.insertMany(s.groomers);
  await repo.clients.insertMany(s.clients);
  await repo.dogs.insertMany(s.dogs);
  await repo.leave.insertMany(s.leave);
  await repo.closedDates.insertMany(s.closedDates);
  await repo.series.insertMany(s.series);
  await repo.bookings.insertMany(s.bookings);
  await repo.posts.insertMany(s.posts);
  await repo.outbox.insertMany(s.outbox);
  await repo.callbacks.insertMany(s.callbacks);
  await repo.profiles.insertMany(demoProfiles(s));
}

/** True when the tenant has no sign-in profiles yet (a brand-new database). */
export async function d1IsEmpty(db: D1Database, tenantId = "doggywood") {
  const r = await db.prepare("select count(*) as n from profiles where tenant_id = ?").bind(tenantId).first<{ n: number }>();
  return !r || r.n === 0;
}
