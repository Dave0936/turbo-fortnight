// Cloudflare Access staff sign-in. Access sits in front of the site and asks
// for an emailed one-time code; each request it lets through carries a
// signed token (Cf-Access-Jwt-Assertion). We verify that token here with
// WebCrypto against the team's public keys, then map the email to Debbie
// (OWNER_EMAILS) or to a groomer whose sign-in email matches.

import { tenant } from "../shared/tenant";
import { loadSalon } from "./services/settings";
import type { Actor, Groomer } from "../shared/types";
import type { Repository } from "./repo/types";

export interface AccessConfig {
  /** e.g. https://doggywood.cloudflareaccess.com */
  teamDomain: string;
  /** The Access application's AUD tag. */
  aud: string;
}

interface Jwk extends JsonWebKey {
  kid?: string;
}

const KEY_TTL_MS = 60 * 60 * 1000;
const keyCache = new Map<string, { at: number; keys: Map<string, CryptoKey> }>();

const b64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
const json = (s: string) => JSON.parse(new TextDecoder().decode(b64url(s)));

export const normaliseTeamDomain = (d: string) => `https://${d.trim().replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;

async function signingKeys(teamDomain: string, force = false): Promise<Map<string, CryptoKey>> {
  const hit = keyCache.get(teamDomain);
  if (hit && !force && Date.now() - hit.at < KEY_TTL_MS) return hit.keys;
  const res = await fetch(`${teamDomain}/cdn-cgi/access/certs`);
  if (!res.ok) throw new Error(`Access certs: HTTP ${res.status}`);
  const { keys } = (await res.json()) as { keys: Jwk[] };
  const out = new Map<string, CryptoKey>();
  for (const k of keys) {
    if (k.kty !== "RSA" || !k.kid) continue;
    out.set(k.kid, await crypto.subtle.importKey("jwk", k, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]));
  }
  keyCache.set(teamDomain, { at: Date.now(), keys: out });
  return out;
}

/** Forget cached keys (tests). */
export const clearAccessKeys = () => keyCache.clear();

/** Returns the verified email, or null for any missing, forged, expired or foreign token. */
export async function verifyAccessToken(token: string, cfg: AccessConfig, now = Date.now()): Promise<string | null> {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const header = json(parts[0]) as { alg?: string; kid?: string };
    const claims = json(parts[1]) as { aud?: string | string[]; iss?: string; exp?: number; nbf?: number; email?: string };
    if (header.alg !== "RS256" || !header.kid) return null;
    const teamDomain = normaliseTeamDomain(cfg.teamDomain);
    let key = (await signingKeys(teamDomain)).get(header.kid);
    if (!key) key = (await signingKeys(teamDomain, true)).get(header.kid); // keys rotate
    if (!key) return null;
    const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64url(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
    if (!ok) return null;
    const auds = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (!auds.includes(cfg.aud)) return null;
    if (claims.iss !== teamDomain) return null;
    const secs = now / 1000;
    if (typeof claims.exp !== "number" || claims.exp < secs) return null;
    if (typeof claims.nbf === "number" && claims.nbf > secs + 60) return null;
    return claims.email ? claims.email.trim().toLowerCase() : null;
  } catch {
    return null;
  }
}

export const parseEmails = (list?: string) =>
  (list ?? "")
    .split(/[,\s]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

/** Debbie (or another owner email) → owner; a groomer's sign-in email → staff. */
export async function actorForEmail(repo: Repository, email: string, ownerEmails: string[]): Promise<Actor | null> {
  const groomers = await repo.groomers.list();
  let owner = groomers.find((g) => g.isOwner);
  if (!owner && ownerEmails[0] === email) {
    // A brand-new salon database: Debbie's first sign-in creates her own
    // groomer record (always bookable), which she can then edit.
    const { hours } = await loadSalon(repo);
    owner = await repo.groomers.insert({
      id: "gr_owner",
      name: tenant.ownerName,
      initials: tenant.ownerName.slice(0, 2).toUpperCase(),
      role: "Owner & groomer",
      working: { days: hours.days, startMin: hours.openMin, endMin: hours.closeMin },
      skills: [],
      active: true,
      isOwner: true,
      email,
    });
    groomers.push(owner);
  }
  const userId = `access:${email}`;
  if (ownerEmails.includes(email)) {
    // The first owner email is Debbie; others (e.g. whoever runs the app for
    // her) are owners too, under their own groomer if they have one.
    const own = groomers.find((g) => g.email === email) ?? (ownerEmails[0] === email ? owner : undefined);
    return { role: "owner", userId, groomerId: own?.id, name: own?.name ?? email.split("@")[0] };
  }
  const g: Groomer | undefined = groomers.find((x) => x.active && x.email === email);
  if (!g) return null;
  return { role: g.isOwner ? "owner" : "staff", userId, groomerId: g.id, name: g.name };
}
