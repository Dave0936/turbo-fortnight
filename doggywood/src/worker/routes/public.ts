// Public and client routes: tenant config, catalogue, availability,
// booking, guest status tracking, pet profiles, consent and callbacks.

import { Hono, type Context } from "hono";
import { HTTPException } from "hono/http-exception";
import { addDays, salonNow } from "../../shared/calendar";
import { addressOf, phoneOf } from "../../shared/contact";
import { isEmail } from "../../shared/format";
import { closedMessage, daysFrom, nextAvailableSlot, openNow, planDuration, priceFor, requiredSkills, slotsFor, type DogFactors } from "../../shared/scheduling";
import { groomLabel, offered, publicSettings, termsOf, type SalonSettings } from "../../shared/settings";
import { tenant, type PublicTenantConfig } from "../../shared/tenant";
import type { Booking, Dog, Temperament } from "../../shared/types";
import { isOwner, isStaff, requireRole, type AppEnv } from "../auth";
import { clientPortalEnabled, dataMode, demoAuthEnabled, facebookConnected, staffSignIn } from "../env";
import { clientCancel, clientMove, createBooking, hoursUntil, lastBookable, loadCtx, normaliseMobile } from "../services/bookings";
import { cleanDog } from "../services/records";
import { tellSalon } from "../services/notify";
import { loadSalon } from "../services/settings";

export const publicRoutes = new Hono<AppEnv>();

export function publicConfig(env: AppEnv["Bindings"], salon: SalonSettings): PublicTenantConfig {
  const pageUrl = env.FB_PAGE_URL || tenant.facebook.pageUrl;
  const slug = pageUrl?.match(/facebook\.com\/([^/?#]+)/)?.[1];
  return {
    name: tenant.name,
    legalName: tenant.legalName,
    companyNumber: tenant.companyNumber,
    address: addressOf(salon.contact),
    phone: phoneOf(salon.contact),
    facebook: { pageUrl, messageUrl: slug ? `https://m.me/${slug}` : null, followUrl: pageUrl ?? tenant.facebook.searchFallback },
    dropOff: salon.dropOff,
    salon: publicSettings(salon),
    dataMode: dataMode(env),
    demoAuth: demoAuthEnabled(env),
    staffSignIn: staffSignIn(env),
    clientPortal: clientPortalEnabled(env),
    facebookConnected: facebookConnected(env),
    supabase: dataMode(env) === "supabase" ? { url: env.SUPABASE_URL!, anonKey: env.SUPABASE_ANON_KEY! } : undefined,
  };
}

publicRoutes.get("/tenant", async (c) => c.json(publicConfig(c.env, await loadSalon(c.get("repo")))));

/** What can be booked now, and the prices. */
publicRoutes.get("/catalogue", async (c) => {
  const s = await loadSalon(c.get("repo"));
  return c.json({ packages: offered(s.packages), addOns: offered(s.addOns), sizes: offered(s.sizes), pricesConfirmed: s.pricesConfirmed, bufferMin: s.rules.gapMin });
});

function factorsFromQuery(q: (k: string) => string | undefined, s: SalonSettings): DogFactors {
  const sizes = offered(s.sizes);
  return {
    size: q("size") || (sizes[1] ?? sizes[0]).id,
    temperament: (q("temperament") || "").split(",").filter(Boolean) as Temperament[],
    coat: (q("coat") as DogFactors["coat"]) || "good",
  };
}

/** Days (7 from `from`) and slots for `date`, honouring weekends, closures, leave and capacity. */
publicRoutes.get("/availability", async (c) => {
  const q = (k: string) => c.req.query(k);
  const now = salonNow();
  const packageId = q("packageId") || "full_groom";
  const addOnIds = (q("addOns") || "").split(",").filter(Boolean);
  const from = q("from") || now.date;
  const days = Number(q("days") || 7);
  const ctx = await loadCtx(c.get("repo"), from, addDays(from, Math.max(days, 60)));
  const f = factorsFromQuery(q, ctx.salon);
  const plan = planDuration(ctx.salon, packageId, f, addOnIds);
  // Moving a visit: it needs the time it was booked for, whatever the package takes now.
  const minutes = Number(q("minutes"));
  if (minutes >= 5 && minutes <= 720) plan.totalMin = minutes;
  const opts = { groomerId: q("groomerId") || null, required: requiredSkills(ctx.salon, packageId, f), now };
  // Clients can only book so far ahead. The salon can go as far as it likes.
  const last = isStaff(c) ? null : lastBookable(ctx.salon, now.date);
  const tooFar = (d: string) => !!last && d > last;
  const dayList = daysFrom(ctx, from, days, plan.totalMin, opts).map((d) => (tooFar(d.date) ? { ...d, available: false } : d));
  const date = q("date") || dayList.find((d) => d.available)?.date || from;
  const next = nextAvailableSlot(ctx, plan.totalMin, { ...opts, horizonDays: last ? Math.min(60, ctx.salon.rules.weeksAhead * 7 + 1) : 60 });
  return c.json({
    plan,
    price: priceFor(ctx.salon, packageId, f, addOnIds),
    days: dayList,
    date,
    slots: slotsFor(ctx, date, plan.totalMin, opts).map(({ groomerIds, ...s }) => (tooFar(date) ? { ...s, available: false, groomers: 0 } : { ...s, groomers: groomerIds.length })),
    last,
    groomers: ctx.groomers.filter((g) => g.active).map((g) => ({ id: g.id, name: g.name, initials: g.initials, skills: g.skills, avatarUrl: g.avatarUrl })),
    next,
    openNow: openNow(ctx.closed, ctx.salon.hours),
    closedMessage: closedMessage(ctx.closed, next, ctx.salon.hours),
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
  await tellSalon(c.env, repo, await loadSalon(repo), `${client?.firstName ?? "Owner"} is on the way to collect ${dog?.name ?? "their dog"} (${b.reference}).`, { kind: "on_my_way", bookingId: b.id });
  return c.json({ ok: true });
});

publicRoutes.post("/callback", async (c) => {
  const body = await c.req.json<{ name: string; mobile: string; message?: string }>();
  if (!body.name || !body.mobile) throw new HTTPException(400, { message: "Name and mobile, please" });
  const repo = c.get("repo");
  const row = { id: crypto.randomUUID(), name: body.name.slice(0, 80), mobile: body.mobile.slice(0, 20), message: body.message?.slice(0, 500), createdAt: new Date().toISOString(), handled: false };
  await repo.callbacks.insert(row);
  await tellSalon(c.env, repo, await loadSalon(repo), `Callback request: ${row.name} ${row.mobile}${row.message ? `, ${row.message}` : ""}`, { kind: "callback_request" });
  return c.json({ ok: true }, 201);
});

// --- Signed-in client: my dogs and pet profiles ---

publicRoutes.get("/me", async (c) => {
  const actor = c.get("actor");
  const client = actor?.clientId ? await c.get("repo").clients.get(actor.clientId) : null;
  // With Access, an email that got through but isn't set up yet: say which.
  return c.json({ actor, client, email: actor ? undefined : c.get("accessEmail") });
});

publicRoutes.get("/me/dogs", requireRole("client"), async (c) => {
  const a = c.get("actor")!;
  const repo = c.get("repo");
  const dogs = a.clientId ? await repo.dogs.list({ clientId: a.clientId }) : isStaff(c) ? await repo.dogs.list() : [];
  return c.json({ dogs: dogs.filter((d) => !d.removedAt) });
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

// --- Signed-in client: own bookings, details and dogs ---

publicRoutes.get("/me/bookings", requireRole("client"), async (c) => {
  const a = c.get("actor")!;
  if (!a.clientId) return c.json({ upcoming: [], past: [] });
  const repo = c.get("repo");
  const today = salonNow().date;
  const [salon, bookings, dogs, groomers] = await Promise.all([loadSalon(repo), repo.bookings.list({ clientId: a.clientId }), repo.dogs.list({ clientId: a.clientId }), repo.groomers.list()]);
  const view = (b: Booking) => ({
    id: b.id, reference: b.reference, date: b.date, startMin: b.startMin, readyMin: b.readyMin, status: b.status, packageId: b.packageId, packageName: groomLabel(salon, b), minutes: b.endMin - b.startMin,
    dogId: b.dogId, size: b.sizeAtBooking, coat: b.intake.coat, groomerId: b.groomerId, dogName: dogs.find((d) => d.id === b.dogId)?.name, groomerName: groomers.find((g) => g.id === b.groomerId)?.name, total: b.price.total, deposit: b.price.deposit, depositPaid: b.depositPaid,
    seriesId: b.seriesId, canChange: b.status === "booked" && !b.seriesId && hoursUntil(b) >= termsOf(b).cancellationHours, canCancel: b.status === "booked",
    cancellationHours: termsOf(b).cancellationHours, keepDeposit: termsOf(b).keepDeposit,
  });
  const sorted = bookings.sort((x, y) => x.date.localeCompare(y.date) || x.startMin - y.startMin);
  return c.json({
    upcoming: sorted.filter((b) => b.date >= today && b.status !== "cancelled" && b.status !== "collected" && b.status !== "no_show").map(view),
    past: sorted.filter((b) => b.date < today || b.status === "collected" || b.status === "cancelled" || b.status === "no_show").reverse().slice(0, 20).map(view),
  });
});

async function ownBooking(c: Context<AppEnv>) {
  const a = c.get("actor")!;
  const b = await c.get("repo").bookings.get(c.req.param("id")!);
  if (!b || !a.clientId || b.clientId !== a.clientId) throw new HTTPException(404, { message: "Booking not found" });
  return b;
}

publicRoutes.post("/me/bookings/:id/cancel", requireRole("client"), async (c) => {
  const b = await ownBooking(c);
  const res = await clientCancel(c.env, c.get("repo"), b, c.get("actor")!);
  return c.json({ booking: res.booking, late: res.late, depositKept: res.depositKept });
});

publicRoutes.post("/me/bookings/:id/move", requireRole("client"), async (c) => {
  const b = await ownBooking(c);
  const to = await c.req.json<{ date: string; startMin: number }>();
  return c.json({ booking: await clientMove(c.env, c.get("repo"), b, { date: to.date, startMin: Math.round(Number(to.startMin)) }) });
});

publicRoutes.patch("/me", requireRole("client"), async (c) => {
  const a = c.get("actor")!;
  if (!a.clientId) throw new HTTPException(400, { message: "No client profile" });
  const body = await c.req.json<{ firstName?: string; lastName?: string; mobile?: string; email?: string }>();
  const repo = c.get("repo");
  const patch: Record<string, string | undefined> = {};
  if (body.firstName !== undefined) {
    if (!body.firstName.trim()) throw new HTTPException(400, { message: "Please add your first name" });
    patch.firstName = body.firstName.trim().slice(0, 60);
  }
  if (body.lastName !== undefined) patch.lastName = body.lastName.trim().slice(0, 60);
  if (body.email !== undefined) {
    if (body.email.trim() && !isEmail(body.email)) throw new HTTPException(400, { message: "That email doesn't look right. Check it and try again." });
    patch.email = body.email.trim().slice(0, 120) || undefined;
  }
  if (body.mobile !== undefined) {
    if (!/^\+?[0-9 ]{10,15}$/.test(body.mobile)) throw new HTTPException(400, { message: "Please enter a valid UK mobile number" });
    const mobile = normaliseMobile(body.mobile);
    const hit = (await repo.clients.list({ mobile }))[0];
    if (hit && hit.id !== a.clientId) throw new HTTPException(409, { message: "That number is already on another account. Call us and we'll sort it." });
    patch.mobile = mobile;
  }
  return c.json({ client: await repo.clients.update(a.clientId, patch) });
});

publicRoutes.post("/me/dogs", requireRole("client"), async (c) => {
  const a = c.get("actor")!;
  if (!a.clientId) throw new HTTPException(400, { message: "No client profile" });
  const body = cleanDog(await c.req.json<Partial<Dog>>(), await loadSalon(c.get("repo")));
  if (!body.name || !body.breed || !body.size) throw new HTTPException(400, { message: "Name, breed and size, please" });
  const dog: Dog = { id: crypto.randomUUID(), clientId: a.clientId, temperament: [], socialPhotoConsent: false, createdAt: new Date().toISOString(), ...body } as Dog;
  return c.json({ dog: await c.get("repo").dogs.insert(dog) }, 201);
});
