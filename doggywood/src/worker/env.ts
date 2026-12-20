import type { Repository } from "./repo/types";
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
  MEDIA?: R2Bucket;
}

/** Supabase only when explicitly selected AND fully configured; otherwise mock. */
export function dataMode(env: Env): "mock" | "supabase" {
  return env.DATA_MODE === "supabase" && env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY && env.SUPABASE_ANON_KEY ? "supabase" : "mock";
}

export async function getRepository(env: Env): Promise<Repository> {
  if (dataMode(env) === "supabase") return supabaseRepository({ SUPABASE_URL: env.SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY: env.SUPABASE_SERVICE_ROLE_KEY! });
  return memoryRepository(env.DOGGYWOOD_KV);
}

export const demoAuthEnabled = (env: Env) => env.DEMO_AUTH !== "false" && dataMode(env) === "mock";
export const facebookConnected = (env: Env) => Boolean(env.FB_PAGE_ID && env.FB_PAGE_ACCESS_TOKEN);
export const baseUrl = (env: Env) => (env.PUBLIC_BASE_URL ?? "").replace(/\/$/, "");
export const clientPortalEnabled = (env: Env) => (env.CLIENT_PORTAL ?? "on").toLowerCase() !== "off";
