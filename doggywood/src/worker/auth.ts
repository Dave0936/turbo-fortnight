// Who is calling? Supabase mode: verify the bearer JWT and read the
// caller's profile (role). Mock mode with DEMO_AUTH: trust the demo persona
// header the web app sends (client / staff / owner). Never enable DEMO_AUTH
// in production; env.ts disables it automatically in Supabase mode.

import type { Context, MiddlewareHandler } from "hono";
import { HTTPException } from "hono/http-exception";
import type { Actor, Role } from "../shared/types";
import { dataMode, demoAuthEnabled, type Env } from "./env";
import { verifySupabaseToken } from "./repo/supabase";
import type { Repository } from "./repo/types";

export type AppEnv = { Bindings: Env; Variables: { repo: Repository; actor: Actor | null } };

export const resolveActor: MiddlewareHandler<AppEnv> = async (c, next) => {
  const repo = c.get("repo");
  let actor: Actor | null = null;
  if (dataMode(c.env) === "supabase") {
    const token = c.req.header("authorization")?.replace(/^Bearer\s+/i, "");
    if (token) {
      const uid = await verifySupabaseToken({ SUPABASE_URL: c.env.SUPABASE_URL!, SUPABASE_ANON_KEY: c.env.SUPABASE_ANON_KEY! }, token);
      const p = uid ? await repo.profiles.get(uid) : null;
      if (p) actor = { role: p.role, userId: p.id, clientId: p.clientId, groomerId: p.groomerId, name: p.name };
    }
  } else if (demoAuthEnabled(c.env)) {
    const persona = c.req.header("x-demo-persona");
    const p = persona ? await repo.profiles.get(`user-${persona}`) : null;
    if (p) actor = { role: p.role, userId: p.id, clientId: p.clientId, groomerId: p.groomerId, name: p.name };
  }
  c.set("actor", actor);
  await next();
};

const rank: Record<Role, number> = { client: 1, staff: 2, owner: 3, admin: 3 };

/** Requires at least this role. Owner and admin are equivalent. */
export function requireRole(min: Role): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const a = c.get("actor");
    if (!a) throw new HTTPException(401, { message: "Please sign in" });
    if (rank[a.role] < rank[min]) throw new HTTPException(403, { message: min === "owner" ? "Owner only" : "Staff only" });
    await next();
  };
}

export const isStaff = (c: Context<AppEnv>) => {
  const a = c.get("actor");
  return !!a && rank[a.role] >= rank.staff;
};
export const isOwner = (c: Context<AppEnv>) => {
  const a = c.get("actor");
  return !!a && rank[a.role] >= rank.owner;
};
