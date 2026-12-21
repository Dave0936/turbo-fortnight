export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** True when real Supabase credentials are present. Otherwise the app runs in local demo mode. */
export const isSupabaseConfigured =
  /^https:\/\/.+/.test(SUPABASE_URL) && SUPABASE_ANON_KEY.length > 20 && !SUPABASE_URL.includes("your-");

export const DEMO_SLUG = "margaret-demo";
/** The same app built without a database: made-up people, and nothing leaves the visitor's browser. */
export const DEMO_SITE_URL = "https://clarion-care-demo.david-e1a.workers.dev";
/**
 * Public address and publishable key for the demo's shared rooms (the same public values as
 * .env.production). The demo site is built without a database, so these are written here.
 */
export const DEMO_ROOM_API = {
  url: "https://lqnuswpbjqdyzfbjrmbn.supabase.co",
  key: "sb_publishable_pcnhR0EQZDCJ1azHsz-3VA_JDcSbBl6",
} as const;
/** Seeded tablet token for Margaret's living-room screen (see supabase/seed.sql). */
export const DEMO_TABLET_TOKEN = "8a6f3c1e-2b4d-4e5f-9a10-c1a210000001";

export const DEMO_COOKIES = { admin: "clarion_demo_admin", family: "clarion_demo_family" } as const;
