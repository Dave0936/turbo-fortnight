// Cloudflare Access staff sign-in: tokens signed with a test key, served from a stubbed certs URL.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "../src/worker/index";
import { clearAccessKeys } from "../src/worker/access";
import { seedD1 } from "../src/worker/repo/d1";
import { freshEnv } from "./helpers/env";
import { fakeD1 } from "./helpers/fake-d1";

const TEAM = "https://doggywood.cloudflareaccess.com";
const AUD = "test-aud-123";
const ctx = { waitUntil: () => {}, passThroughOnException: () => {}, props: {} } as unknown as ExecutionContext;

let keys: CryptoKeyPair;
let other: CryptoKeyPair;
const b64url = (b: ArrayBuffer | Uint8Array) => Buffer.from(b instanceof Uint8Array ? b : new Uint8Array(b)).toString("base64url");

async function token(claims: Record<string, unknown>, opts: { key?: CryptoKey; kid?: string } = {}) {
  const head = b64url(new TextEncoder().encode(JSON.stringify({ alg: "RS256", kid: opts.kid ?? "k1", typ: "JWT" })));
  const now = Math.floor(Date.now() / 1000);
  const body = b64url(new TextEncoder().encode(JSON.stringify({ aud: [AUD], iss: TEAM, iat: now, exp: now + 3600, ...claims })));
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", opts.key ?? keys.privateKey, new TextEncoder().encode(`${head}.${body}`));
  return `${head}.${body}.${b64url(sig)}`;
}

beforeAll(async () => {
  const alg = { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" };
  keys = (await crypto.subtle.generateKey(alg, true, ["sign", "verify"])) as CryptoKeyPair;
  other = (await crypto.subtle.generateKey(alg, true, ["sign", "verify"])) as CryptoKeyPair;
  const jwk = { ...(await crypto.subtle.exportKey("jwk", keys.publicKey)), kid: "k1" };
  const realFetch = globalThis.fetch;
  vi.stubGlobal("fetch", async (url: string | URL | Request, init?: RequestInit) => {
    if (String(url) === `${TEAM}/cdn-cgi/access/certs`) return new Response(JSON.stringify({ keys: [jwk] }), { headers: { "content-type": "application/json" } });
    return realFetch(url, init);
  });
});
afterAll(() => vi.unstubAllGlobals());

let env: Record<string, unknown>;
const accessVars = { ACCESS_TEAM_DOMAIN: "doggywood.cloudflareaccess.com", ACCESS_AUD: AUD, OWNER_EMAILS: "debbie@example.com, helper@example.com" };
beforeEach(async () => {
  clearAccessKeys();
  env = freshEnv(accessVars);
  // With Access on, a D1 database is never auto-filled: load the salon as real data.
  if (env.DB) await seedD1(env.DB as D1Database);
});

async function call(path: string, init: { jwt?: string; persona?: string; method?: string; json?: unknown } = {}) {
  const headers = new Headers();
  if (init.jwt) headers.set("cf-access-jwt-assertion", init.jwt);
  if (init.persona) headers.set("x-demo-persona", init.persona);
  if (init.json !== undefined) headers.set("content-type", "application/json");
  const res = await app.request(path, { method: init.method, headers, body: init.json !== undefined ? JSON.stringify(init.json) : undefined }, env, ctx);
  return { status: res.status, body: (await res.json().catch(() => null)) as any };
}

describe("Cloudflare Access sign-in", () => {
  it("tells the web app staff sign in with Access, and turns the demo personas off", async () => {
    const t = await call("/api/tenant");
    expect(t.body).toMatchObject({ staffSignIn: "access", demoAuth: false });
    expect((await call("/api/admin/groomers", { persona: "owner" })).status).toBe(401);
  });

  it("signs Debbie in as the owner, and a second owner email too", async () => {
    const me = await call("/api/me", { jwt: await token({ email: "Debbie@Example.com" }) });
    expect(me.body.actor).toMatchObject({ role: "owner", name: "Debbie", groomerId: "gr_debbie" });
    expect((await call("/api/admin/groomers", { jwt: await token({ email: "debbie@example.com" }) })).status).toBe(200);
    const helper = await call("/api/me", { jwt: await token({ email: "helper@example.com" }) });
    expect(helper.body.actor).toMatchObject({ role: "owner", name: "helper" });
  });

  it("signs a groomer in by the email Debbie gave them, with staff rights only", async () => {
    const debbie = await token({ email: "debbie@example.com" });
    const kerry = await token({ email: "kerry@example.com" });
    expect((await call("/api/me", { jwt: kerry })).body).toMatchObject({ actor: null, email: "kerry@example.com" });
    const set = await call("/api/admin/groomers/gr_kerry", { jwt: debbie, method: "PATCH", json: { email: " Kerry@Example.com " } });
    expect(set.body.groomer.email).toBe("kerry@example.com");
    const dup = await call("/api/admin/groomers/gr_jade", { jwt: debbie, method: "PATCH", json: { email: "kerry@example.com" } });
    expect(dup.status).toBe(409);
    expect((await call("/api/me", { jwt: kerry })).body.actor).toMatchObject({ role: "staff", name: "Kerry", groomerId: "gr_kerry" });
    expect((await call("/api/staff/runsheet", { jwt: kerry })).status).toBe(200);
    expect((await call("/api/admin/groomers", { jwt: kerry })).status).toBe(403);
    // Deactivated groomers can't sign in.
    await call("/api/admin/groomers/gr_kerry/deactivate", { jwt: debbie, method: "POST" });
    expect((await call("/api/me", { jwt: kerry })).body.actor).toBeNull();
  });

  it("refuses forged, expired, foreign and missing tokens", async () => {
    const bad = [
      await token({ email: "debbie@example.com" }, { key: other.privateKey }),
      await token({ email: "debbie@example.com", exp: Math.floor(Date.now() / 1000) - 10 }),
      await token({ email: "debbie@example.com", aud: ["another-app"] }),
      await token({ email: "debbie@example.com", iss: "https://evil.cloudflareaccess.com" }),
      await token({ email: "debbie@example.com" }, { kid: "unknown" }),
      "not.a.token",
    ];
    for (const jwt of bad) expect((await call("/api/admin/groomers", { jwt })).status).toBe(401);
    expect((await call("/api/staff/runsheet")).status).toBe(401);
  });

  it("rejects a sign-in email that isn't an email", async () => {
    const r = await call("/api/admin/groomers/gr_jade", { jwt: await token({ email: "debbie@example.com" }), method: "PATCH", json: { email: "jade" } });
    expect(r.status).toBe(400);
  });

  it("gives Debbie her own groomer record on a brand-new database, and nothing else", async () => {
    env = { ...accessVars, DATA_MODE: "d1", DB: fakeD1() };
    const kerry = await call("/api/me", { jwt: await token({ email: "kerry@example.com" }) });
    expect(kerry.body.actor).toBeNull();
    const me = await call("/api/me", { jwt: await token({ email: "debbie@example.com" }) });
    expect(me.body.actor).toMatchObject({ role: "owner", name: "Debbie", groomerId: "gr_owner" });
    const g = await call("/api/admin/groomers", { jwt: await token({ email: "debbie@example.com" }) });
    expect(g.body.groomers).toEqual([expect.objectContaining({ id: "gr_owner", isOwner: true, active: true, email: "debbie@example.com" })]);
    expect((await call("/api/admin/clients", { jwt: await token({ email: "debbie@example.com" }) })).body.clients).toEqual([]);
  });
});
