import type { Repository } from "./repo/types";
import { d1IsEmpty, d1Repository, seedD1 } from "./repo/d1";
import { memoryRepository } from "./repo/memory";
import { supabaseRepository } from "./repo/supabase";

export interface Env {
  ASSETS?: Fetcher;
  DATA_MODE?: string;
  DEMO_AUTH?: string;
  /** "off" = admin-only: the public booking pages are hidden and online booking is refused. */
  CLIENT_PORTAL?: string;
  PUBLIC_BASE_URL?: string;
  FB_PAGE_URL?: string;
  FB_PAGE_ID?: string;
  FB_PAGE_ACCESS_TOKEN?: string;
  FB_GRAPH_VERSION?: string;
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  TWILIO_ACCOUNT_SID?: string;
  TWILIO_AUTH_TOKEN?: string;
  TWILIO_FROM?: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
  DOGGYWOOD_KV?: KVNamespace;
  /** Cloudflare Access staff sign-in: team domain (e.g. doggywood.cloudflareaccess.com) and the app's AUD tag. */
  ACCESS_TEAM_DOMAIN?: string;
  ACCESS_AUD?: string;
  /** Owner sign-in emails, comma-separated. The first is Debbie. */
  OWNER_EMAILS?: string;
  /** Cloudflare D1 database (DATA_MODE = "d1"). */
  DB?: D1Database;
  MEDIA?: R2Bucket;
}

export type DataMode = "mock" | "supabase" | "d1";

/** A real database only when explicitly selected AND fully configured; otherwise mock. */
export function dataMode(env: Env): DataMode {
  if (env.DATA_MODE === "supabase" && env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY && env.SUPABASE_ANON_KEY) return "supabase";
  if (env.DATA_MODE === "d1" && env.DB) return "d1";
  return "mock";
}

// Checked once per Worker isolate: a brand-new demo database gets the demo data.
const demoSeeded = new WeakSet<D1Database>();

export async function getRepository(env: Env): Promise<Repository> {
  const mode = dataMode(env);
  if (mode === "supabase") return supabaseRepository({ SUPABASE_URL: env.SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY: env.SUPABASE_SERVICE_ROLE_KEY! });
  if (mode === "d1") {
    const db = env.DB!;
    if (demoAuthEnabled(env) && !demoSeeded.has(db)) {
      if (await d1IsEmpty(db)) await seedD1(db);
      demoSeeded.add(db);
    }
    return d1Repository(db);
  }
  return memoryRepository(env.DOGGYWOOD_KV);
}

/** Cloudflare Access sign-in, once its team domain and AUD tag are set (not with Supabase, which has its own). */
export const accessEnabled = (env: Env) => Boolean(env.ACCESS_TEAM_DOMAIN && env.ACCESS_AUD) && dataMode(env) !== "supabase";

/** How staff sign in, for the web app. */
export function staffSignIn(env: Env): "access" | "supabase" | "demo" | "none" {
  if (dataMode(env) === "supabase") return "supabase";
  if (accessEnabled(env)) return "access";
  return demoAuthEnabled(env) ? "demo" : "none";
}

/** Forget the "already seeded" check (after the owner resets the demo data). */
export const forgetD1Seed = (db: D1Database) => demoSeeded.delete(db);

/**
 * Demo personas (anyone can sign in as client / staff / owner). On by default
 * for the mock; a D1 database must opt in with DEMO_AUTH = "true", so a real
 * salon database is never open by accident. Never with Supabase.
 */
export function demoAuthEnabled(env: Env) {
  const mode = dataMode(env);
  if (accessEnabled(env)) return false;
  if (mode === "mock") return env.DEMO_AUTH !== "false";
  if (mode === "d1") return env.DEMO_AUTH === "true";
  return false;
}
export const facebookConnected = (env: Env) => Boolean(env.FB_PAGE_ID && env.FB_PAGE_ACCESS_TOKEN);
export const baseUrl = (env: Env) => (env.PUBLIC_BASE_URL ?? "").replace(/\/$/, "");
export const clientPortalEnabled = (env: Env) => (env.CLIENT_PORTAL ?? "on").toLowerCase() !== "off";
