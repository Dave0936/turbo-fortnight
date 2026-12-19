// Public and client routes: tenant config, catalogue, availability,
// booking, guest status tracking, pet profiles, consent and callbacks.

import { Hono, type Context } from "hono";
import { HTTPException } from "hono/http-exception";
import { addDays, salonNow } from "../../shared/calendar";
import { closedMessage, daysFrom, nextAvailableSlot, openNow, planDuration, priceFor, requiredSkills, slotsFor, type DogFactors } from "../../shared/scheduling";
import { addOns, packages, tenant, type PublicTenantConfig } from "../../shared/tenant";
import type { Booking, SizeTier, Temperament } from "../../shared/types";
import { isOwner, isStaff, requireRole, type AppEnv } from "../auth";
import { dataMode, demoAuthEnabled, facebookConnected } from "../env";
import { createBooking, loadCtx } from "../services/bookings";
import { notify } from "../services/notify";

export const publicRoutes = new Hono<AppEnv>();

export function publicConfig(env: AppEnv["Bindings"]): PublicTenantConfig {
  const pageUrl = env.FB_PAGE_URL || tenant.facebook.pageUrl;
  const slug = pageUrl?.match(/facebook\.com\/([^/?#]+)/)?.[1];
  return {
    name: tenant.name,
    legalName: tenant.legalName,
    companyNumber: tenant.companyNumber,
    address: tenant.address,
    phone: tenant.phone,
    hours: tenant.hours,
    facebook: { pageUrl, messageUrl: slug ? `https://m.me/${slug}` : null, followUrl: pageUrl ?? tenant.facebook.searchFallback },
    dropOff: tenant.dropOff,
    policy: tenant.policy,
    pricesConfirmed: tenant.pricesConfirmed,
    dataMode: dataMode(env),
    demoAuth: demoAuthEnabled(env),
    facebookConnected: facebookConnected(env),
    supabase: dataMode(env) === "supabase" ? { url: env.SUPABASE_URL!, anonKey: env.SUPABASE_ANON_KEY! } : undefined,
  };
}

publicRoutes.get("/tenant", (c) => c.json(publicConfig(c.env)));

publicRoutes.get("/catalogue", (c) => c.json({ packages, addOns, sizeUplift: tenant.booking.sizeUpliftMin, bufferMin: tenant.booking.bufferMin }));

function factorsFromQuery(q: (k: string) => string | undefined): DogFactors {
  return {
    size: (q("size") as SizeTier) || "medium",
    temperament: (q("temperament") || "").split(",").filter(Boolean) as Temperament[],
    coat: (q("coat") as DogFactors["coat"]) || "good",
  };
}

/** Days (7 from `from`) and slots for `date`, honouring weekends, closures, leave and capacity. */
publicRoutes.get("/availability", async (c) => {
  const q = (k: string) => c.req.query(k);
  const now = salonNow();
  const packageId = q("packageId") || "full_groom";
  const f = factorsFromQuery(q);
  const addOnIds = (q("addOns") || "").split(",").filter(Boolean);
  const plan = planDuration(packageId, f, addOnIds);
  const from = q("from") || now.date;
  const days = Number(q("days") || 7);
  const ctx = await loadCtx(c.get("repo"), from, addDays(from, Math.max(days, 60)));
  const opts = { groomerId: q("groomerId") || null, required: requiredSkills(packageId, f), now };
  const dayList = daysFrom(ctx, from, days, plan.totalMin, opts);
  const date = q("date") || dayList.find((d) => d.available)?.date || from;
  const next = nextAvailableSlot(ctx, plan.totalMin, { ...opts, horizonDays: 60 });
  return c.json({
    plan,
    price: priceFor(packageId, f, addOnIds),
    days: dayList,
    date,
    slots: slotsFor(ctx, date, plan.totalMin, opts).map(({ groomerIds, ...s }) => ({ ...s, groomers: groomerIds.length })),
    groomers: ctx.groomers.filter((g) => g.active).map((g) => ({ id: g.id, name: g.name, initials: g.initials, skills: g.skills, avatarUrl: g.avatarUrl })),
    next,
    openNow: openNow(ctx.closed),
    closedMessage: closedMessage(ctx.closed, next),
  });
});

publicRoutes.post("/bookings", async (c) => {
  const body = await c.req.json();
  const res = await createBooking(c.env, c.get("repo"), c.get("actor"), body);
  return c.json(res, 201);
});

/** A booking is visible to its client, staff, or anyone holding its access token (guests). */
async function visibleBooking(c: Context<AppEnv>, id: string): Promise<Booking> {
  const repo = c.get("repo");
  const b = await repo.bookings.get(id);
  if (!b) throw new HTTPException(404, { message: "Booking not found" });
  const actor = c.get("actor");
  const token = c.req.query("t") || c.req.header("x-booking-token");
  if (token === b.accessToken || isStaff(c) || (actor?.clientId && actor.clientId === b.clientId)) return b;
  throw new HTTPException(403, { message: "This booking link has expired. Call us and we'll help." });
}

publicRoutes.get("/bookings/:id", async (c) => {
  const b = await visibleBooking(c, c.req.param("id"));
  const repo = c.get("repo");
  const [dog, groomer, client] = await Promise.all([repo.dogs.get(b.dogId), repo.groomers.get(b.groomerId), repo.clients.get(b.clientId)]);
  return c.json({
    booking: b,
    dog,
    groomer: groomer && { id: groomer.id, name: groomer.name, initials: groomer.initials },
    client: client && { firstName: client.firstName },
  });
});

publicRoutes.post("/bookings/:id/on-my-way", async (c) => {
  const b = await visibleBooking(c, c.req.param("id"));
  const repo = c.get("repo");
  const [dog, client] = await Promise.all([repo.dogs.get(b.dogId), repo.clients.get(b.clientId)]);
  await notify(c.env, repo, { channel: "sms", to: tenant.phone.smsNumber ?? tenant.phone.e164, body: `${client?.firstName ?? "Owner"} is on the way to collect ${dog?.name ?? "their dog"} (${b.reference}).`, kind: "on_my_way", bookingId: b.id });
  return c.json({ ok: true });
});

publicRoutes.post("/callback", async (c) => {
  const body = await c.req.json<{ name: string; mobile: string; message?: string }>();
  if (!body.name || !body.mobile) throw new HTTPException(400, { message: "Name and mobile, please" });
  const repo = c.get("repo");
  const row = { id: crypto.randomUUID(), name: body.name.slice(0, 80), mobile: body.mobile.slice(0, 20), message: body.message?.slice(0, 500), createdAt: new Date().toISOString(), handled: false };
  await repo.callbacks.insert(row);
  await notify(c.env, repo, { channel: "sms", to: tenant.phone.smsNumber ?? tenant.phone.e164, body: `Callback request: ${row.name} ${row.mobile}${row.message ? ` · ${row.message}` : ""}`, kind: "callback_request" });
  return c.json({ ok: true }, 201);
});

// --- Signed-in client: my dogs and pet profiles ---

publicRoutes.get("/me", async (c) => {
  const actor = c.get("actor");
  const client = actor?.clientId ? await c.get("repo").clients.get(actor.clientId) : null;
  return c.json({ actor, client });
});

publicRoutes.get("/me/dogs", requireRole("client"), async (c) => {
  const a = c.get("actor")!;
  const repo = c.get("repo");
  const dogs = a.clientId ? await repo.dogs.list({ clientId: a.clientId }) : isStaff(c) ? await repo.dogs.list() : [];
  return c.json({ dogs });
});

publicRoutes.get("/dogs/:id", requireRole("client"), async (c) => {
  const repo = c.get("repo");
  const dog = await repo.dogs.get(c.req.param("id"));
  if (!dog) throw new HTTPException(404, { message: "Dog not found" });
  const a = c.get("actor")!;
  if (!isStaff(c) && a.clientId !== dog.clientId) throw new HTTPException(403, { message: "Not your dog" });
  const today = salonNow().date;
  const bookings = (await repo.bookings.list({ dogId: dog.id })).sort((x, y) => x.date.localeCompare(y.date) || x.startMin - y.startMin);
  const series = (await repo.series.list({ dogId: dog.id })).filter((s) => s.status === "active");
  const groomers = await repo.groomers.list();
  const name = (id: string) => groomers.find((g) => g.id === id)?.name;
  const past = bookings.filter((b) => b.date < today && b.status === "collected").reverse();
  const upcoming = bookings.filter((b) => b.date >= today && b.status !== "cancelled" && b.status !== "collected");
  const last = past[0];
  const rebookBy = last ? addDays(last.date, 42) : null;
  return c.json({
    dog,
    past: past.slice(0, 12).map((b) => ({ ...b, groomerName: name(b.groomerId) })),
    upcoming: upcoming.map((b) => ({ ...b, groomerName: name(b.groomerId) })),
    series: series.map((s) => ({ ...s, remaining: upcoming.filter((b) => b.seriesId === s.id).length, groomerName: name(s.groomerId) })),
    rebookReminder: !series.length && rebookBy && !upcoming.length ? { by: rebookBy, overdue: rebookBy < today } : null,
    canEditAll: isOwner(c),
  });
});

publicRoutes.patch("/dogs/:id/consent", requireRole("client"), async (c) => {
  const repo = c.get("repo");
  const dog = await repo.dogs.get(c.req.param("id"));
  if (!dog) throw new HTTPException(404, { message: "Dog not found" });
  const a = c.get("actor")!;
  if (!isStaff(c) && a.clientId !== dog.clientId) throw new HTTPException(403, { message: "Not your dog" });
  const { socialPhotoConsent } = await c.req.json<{ socialPhotoConsent: boolean }>();
  return c.json({ dog: await repo.dogs.update(dog.id, { socialPhotoConsent: !!socialPhotoConsent }) });
});
