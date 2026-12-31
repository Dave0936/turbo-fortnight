// Supabase/Postgres repository. Uses supabase-js (fetch-based, edge-safe).
// Top-level camelCase fields map to snake_case columns; nested objects
// (intake, price, working, status_history) are jsonb.
//
// The Worker uses the service-role key for server-side writes after it has
// checked the caller's role itself (see auth.ts). RLS in
// supabase/migrations/0002_rls.sql still protects direct client access
// with the anon key.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { SalonSettings } from "../../shared/settings";
import type { Booking } from "../../shared/types";
import { SlotTaken, type Profile, type Repository, type Table } from "./types";

const renames: Record<string, Record<string, string>> = {
  bookings: { date: "appt_date" },
  leave: { from: "starts_on", to: "ends_on" },
  closed_dates: { date: "closed_on" },
  outbox: { to: "recipient" },
};

const snake = (s: string) => s.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const camel = (s: string) => s.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());

/** `clear`: in an update, a field set to undefined is emptied, as it is in the other two stores. */
function toRow(table: string, obj: Record<string, unknown>, clear = false): Record<string, unknown> {
  const r = renames[table] ?? {};
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) if (v !== undefined || clear) out[r[k] ?? snake(k)] = v ?? null;
  return out;
}

function fromRow<T>(table: string, row: Record<string, unknown>): T {
  const inv = Object.fromEntries(Object.entries(renames[table] ?? {}).map(([a, b]) => [b, a]));
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if (v === null) continue;
    if (k === "tenant_id" || k === "slot") continue;
    out[inv[k] ?? camel(k)] = v;
  }
  return out as T;
}

/** 23P01 is Postgres refusing two overlapping bookings (bookings_no_overlap). */
function refused(what: string, error: { code?: string; message: string }): Error {
  return error.code === "23P01" ? new SlotTaken() : new Error(`${what}: ${error.message}`);
}

class SbTable<T extends { id: string }> implements Table<T> {
  constructor(protected db: SupabaseClient, protected name: string, protected tenantId: string) {}
  protected q() {
    return this.db.from(this.name);
  }
  protected rows(data: unknown[] | null): T[] {
    return (data ?? []).map((r) => fromRow<T>(this.name, r as Record<string, unknown>));
  }
  async list(filter?: Partial<T>) {
    const { data, error } = await this.q().select("*").match({ tenant_id: this.tenantId, ...toRow(this.name, (filter ?? {}) as Record<string, unknown>) });
    if (error) throw new Error(`${this.name}.list: ${error.message}`);
    return this.rows(data);
  }
  async get(id: string) {
    const { data, error } = await this.q().select("*").eq("tenant_id", this.tenantId).eq("id", id).maybeSingle();
    if (error) throw new Error(`${this.name}.get: ${error.message}`);
    return data ? fromRow<T>(this.name, data) : null;
  }
  async insert(row: T) {
    const [r] = await this.insertMany([row]);
    return r;
  }
  async insertMany(rows: T[]) {
    if (!rows.length) return [];
    const { data, error } = await this.q()
      .insert(rows.map((r) => ({ ...toRow(this.name, r as unknown as Record<string, unknown>), tenant_id: this.tenantId })))
      .select("*");
    if (error) throw refused(`${this.name}.insert`, error);
    return this.rows(data);
  }
  async update(id: string, patch: Partial<T>) {
    const { data, error } = await this.q().update(toRow(this.name, patch as Record<string, unknown>, true)).eq("tenant_id", this.tenantId).eq("id", id).select("*").single();
    if (error) throw refused(`${this.name}.update`, error);
    return fromRow<T>(this.name, data);
  }
  async updateMany(changes: { id: string; patch: Partial<T> }[]) {
    for (const c of changes) await this.update(c.id, c.patch);
  }
  async removeMany(ids: string[]) {
    if (!ids.length) return;
    const { error } = await this.q().delete().eq("tenant_id", this.tenantId).in("id", ids);
    if (error) throw new Error(`${this.name}.remove: ${error.message}`);
  }
  async remove(id: string) {
    const { error } = await this.q().delete().eq("tenant_id", this.tenantId).eq("id", id);
    if (error) throw new Error(`${this.name}.remove: ${error.message}`);
  }
}

class BookingTable extends SbTable<Booking> {
  async between(from: string, to: string) {
    const { data, error } = await this.q().select("*").eq("tenant_id", this.tenantId).gte("appt_date", from).lte("appt_date", to);
    if (error) throw new Error(`bookings.between: ${error.message}`);
    return this.rows(data);
  }
  async byReference(reference: string) {
    const { data, error } = await this.q().select("*").eq("tenant_id", this.tenantId).eq("reference", reference).maybeSingle();
    if (error) throw new Error(`bookings.byReference: ${error.message}`);
    return data ? fromRow<Booking>("bookings", data) : null;
  }
}

export function supabaseRepository(env: { SUPABASE_URL: string; SUPABASE_SERVICE_ROLE_KEY: string }, tenantId = "doggywood"): Repository {
  const db = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const t = <T extends { id: string }>(name: string) => new SbTable<T>(db, name, tenantId);
  return {
    mode: "supabase",
    clients: t("clients"),
    dogs: t("dogs"),
    groomers: t("groomers"),
    leave: t("leave"),
    closedDates: t("closed_dates"),
    bookings: new BookingTable(db, "bookings", tenantId),
    series: t("series"),
    posts: t("social_posts"),
    outbox: t("outbox"),
    callbacks: t("callback_requests"),
    profiles: t<Profile>("profiles"),
    settings: t<SalonSettings>("salon_settings"),
    async forgetSignIn(clientId) {
      // Their profile, and the account behind it, which holds their mobile or email.
      const { data, error } = await db.from("profiles").delete().eq("tenant_id", tenantId).eq("client_id", clientId).select("id");
      if (error) throw new Error(`profiles.remove: ${error.message}`);
      for (const { id } of data ?? []) {
        const gone = await db.auth.admin.deleteUser(String(id));
        if (gone.error && gone.error.status !== 404) throw new Error(`auth.deleteUser: ${gone.error.message}`);
      }
    },
    async flush() {},
  };
}

/** Verifies a Supabase access token and returns the auth user id. */
export async function verifySupabaseToken(env: { SUPABASE_URL: string; SUPABASE_ANON_KEY: string }, token: string): Promise<string | null> {
  const db = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const { data, error } = await db.auth.getUser(token);
  return error || !data.user ? null : data.user.id;
}
