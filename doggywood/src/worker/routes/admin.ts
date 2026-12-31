// Owner / admin only: prices & hours, groomers & leave, closed dates, calendar actions,
// reassignment, yearly series, analytics + CSV, Facebook posting, outbox.

import { Hono, type Context } from "hono";
import { HTTPException } from "hono/http-exception";
import { accountLines, accountsCSV, type AccountsFormat } from "../../shared/accounts";
import { analyticsCSV, computeAnalytics, rangeFor, type CsvTable, type RangeKey } from "../../shared/analytics";
import { addDays, isoWeekday, salonNow } from "../../shared/calendar";
import { isEmail } from "../../shared/format";
import { messageOf, type MessageChange, type MessageId } from "../../shared/messages";
import { SLOT_SUBJECT } from "../../shared/posts";
import { readAddOn, readMessage, readPackage, readSettings, readSize, readSkill, readSubject, withMessage, type DogSize, type OpeningHours, type SalonSettings } from "../../shared/settings";
import { salonDetails } from "../../shared/status";
import type { Client, ClosedDate, Dog, Groomer, Leave, PaymentMethod, SocialPost } from "../../shared/types";
import { cleanDog } from "../services/records";
import { requireRole, type AppEnv } from "../auth";
import { baseUrl, demoAuthEnabled, facebookConnected, forgetD1Seed } from "../env";
import { clearD1, seedD1 } from "../repo/d1";
import { resetMemory } from "../repo/memory";
import { cancelBooking, completeBooking, createBooking, markNoShow, moveBooking, normaliseMobile, reassign, recordDeposit, type CreateBookingInput } from "../services/bookings";
import { clientOr404, removeClient } from "../services/clients";
import { attemptPublish } from "../services/facebook";
import { loadSalon, saveSalon } from "../services/settings";
import { bulkEditFuture, cancelRemaining, createSeries, preview, sendSchedule, seriesDetail, type SeriesRequest } from "../services/series";

export const adminRoutes = new Hono<AppEnv>();
adminRoutes.use("*", requireRole("owner"));

// --- Everything the owner edits about the salon: see shared/settings.ts ---
// Every visit keeps the time, price and cancellation terms it was booked on,
// so nothing saved here changes a visit that's already in the calendar.

/** Upcoming visits that fall outside the opening hours, so somebody can move them. */
async function outsideHours(repo: AppRepo, h: OpeningHours): Promise<number> {
  const today = salonNow().date;
  return (await repo.bookings.between(today, addDays(today, 400))).filter((b) => b.status === "booked" && (!h.days.includes(isoWeekday(b.date)) || b.startMin < h.openMin || b.endMin > h.closeMin)).length;
}

adminRoutes.get("/settings", async (c) => c.json({ salon: await loadSalon(c.get("repo")) }));

adminRoutes.patch("/settings", async (c) => {
  const repo = c.get("repo");
  const patch = readSettings(await c.req.json<Partial<SalonSettings>>());
  const salon = await saveSalon(repo, patch);
  return c.json({ salon, ...(patch.hours ? { affectedBookings: await outsideHours(repo, patch.hours) } : {}) });
});

/** One of the texts and emails clients get. */
adminRoutes.patch("/settings/messages/:id", async (c) => {
  const id = c.req.param("id");
  if (!messageOf(id)) throw new HTTPException(404, { message: "That message isn't on the list" });
  const repo = c.get("repo");
  const change = readMessage(await c.req.json<MessageChange>(), id);
  const { messages } = await loadSalon(repo);
  return c.json({ salon: await saveSalon(repo, { messages: withMessage(messages, id as MessageId, change) }) });
});

/** The lists she edits a row at a time. Rows are switched off rather than deleted, so past visits keep their names. */
const lists = {
  packages: { key: "packages", read: readPackage },
  "add-ons": { key: "addOns", read: readAddOn },
  sizes: { key: "sizes", read: readSize },
  skills: { key: "skills", read: readSkill },
  subjects: { key: "postSubjects", read: readSubject },
} as const;

async function saveRow(c: Context<AppEnv>, id?: string) {
  const list = lists[c.req.param("list") as keyof typeof lists];
  if (!list) throw new HTTPException(404, { message: "Not found" });
  const repo = c.get("repo");
  const salon = await loadSalon(repo);
  const rows = salon[list.key] as { id: string; fromKg?: number }[];
  if (id && !rows.some((x) => x.id === id)) throw new HTTPException(404, { message: "That's not on the list any more" });
  const row = list.read(await c.req.json(), id ?? `${list.key}_${crypto.randomUUID().slice(0, 8)}`, salon);
  const next = id ? rows.map((x) => (x.id === id ? row : x)) : [...rows, row];
  if (list.key === "sizes") (next as DogSize[]).sort((x, y) => x.fromKg - y.fromKg);
  return { salon: await saveSalon(repo, { [list.key]: next }), id: row.id };
}
adminRoutes.post("/settings/:list", async (c) => c.json(await saveRow(c), 201));
adminRoutes.patch("/settings/:list/:id", async (c) => c.json(await saveRow(c, c.req.param("id"))));

/** Skills can go for good: from then on, nothing asks for that skill. */
adminRoutes.delete("/settings/skills/:id", async (c) => {
  const repo = c.get("repo");
  const { skills } = await loadSalon(repo);
  return c.json({ salon: await saveSalon(repo, { skills: skills.filter((k) => k.id !== c.req.param("id")) }) });
});

/** A Facebook subject can go too. Posts already written keep their words. */
adminRoutes.delete("/settings/subjects/:id", async (c) => {
  const repo = c.get("repo");
  const id = c.req.param("id");
  if (id === SLOT_SUBJECT) throw new HTTPException(409, { message: "The app uses this one when a booking's cancelled. You can change its words instead." });
  const { postSubjects } = await loadSalon(repo);
  return c.json({ salon: await saveSalon(repo, { postSubjects: postSubjects.filter((x) => x.id !== id) }) });
});

// --- Groomers ---

function cleanGroomer(body: Partial<Groomer>, hours: OpeningHours): Partial<Groomer> {
  const out: Partial<Groomer> = { ...body };
  if (body.working) {
    const days = [...new Set(body.working.days)].filter((d) => d >= 1 && d <= 5).sort();
    const startMin = Math.max(hours.openMin, Math.min(hours.closeMin - 60, body.working.startMin));
    const endMin = Math.max(startMin + 60, Math.min(hours.closeMin, body.working.endMin));
    out.working = { days, startMin, endMin };
  }
  if (body.name && !body.initials) out.initials = body.name.split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase();
  if ("email" in body) {
    const email = String(body.email ?? "").trim().toLowerCase();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HTTPException(400, { message: "That sign-in email doesn't look right" });
    out.email = email || undefined;
  }
  delete (out as { id?: string }).id;
  // Owner status and activation are changed only through their own rules below.
  delete out.isOwner;
  delete out.active;
  return out;
}

/** A sign-in email belongs to one groomer only. */
async function assertEmailFree(repo: AppRepo, email: string | undefined, selfId?: string) {
  if (!email) return;
  const taken = (await repo.groomers.list()).find((g) => g.email === email && g.id !== selfId);
  if (taken) throw new HTTPException(409, { message: `${taken.name} already signs in with ${email}` });
}
type AppRepo = Context<AppEnv>["var"]["repo"];

adminRoutes.get("/groomers", async (c) => {
  const repo = c.get("repo");
  const [groomers, leave] = await Promise.all([repo.groomers.list(), repo.leave.list()]);
  return c.json({ groomers, leave });
});

adminRoutes.post("/groomers", async (c) => {
  const body = await c.req.json<Partial<Groomer>>();
  if (!body.name?.trim()) throw new HTTPException(400, { message: "Name is required" });
  const { hours } = await loadSalon(c.get("repo"));
  const g: Groomer = { id: crypto.randomUUID(), name: "", initials: "", role: "Groomer", working: { days: hours.days, startMin: hours.openMin, endMin: hours.closeMin }, skills: [], ...cleanGroomer(body, hours), active: true, isOwner: false } as Groomer;
  await assertEmailFree(c.get("repo"), g.email);
  return c.json({ groomer: await c.get("repo").groomers.insert(g) }, 201);
});

adminRoutes.patch("/groomers/:id", async (c) => {
  const body = await c.req.json<Partial<Groomer>>();
  const patch = cleanGroomer(body, (await loadSalon(c.get("repo"))).hours);
  await assertEmailFree(c.get("repo"), patch.email, c.req.param("id"));
  return c.json({ groomer: await c.get("repo").groomers.update(c.req.param("id"), patch) });
});

/** Deactivate: keeps history; returns the future bookings that now need reassigning. */
adminRoutes.post("/groomers/:id/deactivate", async (c) => {
  const repo = c.get("repo");
  const id = c.req.param("id");
  const current = await repo.groomers.get(id);
  if (!current) throw new HTTPException(404, { message: "Groomer not found" });
  if (current.isOwner) throw new HTTPException(409, { message: `${current.name} is the owner and is always bookable. Add leave instead for days off.` });
  const g = await repo.groomers.update(id, { active: false });
  const today = salonNow().date;
  const affected = (await repo.bookings.list({ groomerId: id })).filter((b) => b.date >= today && b.status === "booked");
  return c.json({ groomer: g, affected: affected.map((b) => b.id) });
});

adminRoutes.post("/groomers/:id/activate", async (c) => c.json({ groomer: await c.get("repo").groomers.update(c.req.param("id"), { active: true }) }));

adminRoutes.post("/leave", async (c) => {
  const body = await c.req.json<Omit<Leave, "id">>();
  if (!body.groomerId || !body.from) throw new HTTPException(400, { message: "Groomer and date are required" });
  const row: Leave = { ...body, to: body.to || body.from, id: crypto.randomUUID() };
  if (row.to < row.from) throw new HTTPException(400, { message: "End date is before start date" });
  const repo = c.get("repo");
  await repo.leave.insert(row);
  const affected = (await repo.bookings.list({ groomerId: row.groomerId })).filter((b) => b.date >= row.from && b.date <= row.to && b.status === "booked");
  return c.json({ leave: row, affected: affected.map((b) => b.id) }, 201);
});

adminRoutes.delete("/leave/:id", async (c) => {
  await c.get("repo").leave.remove(c.req.param("id"));
  return c.json({ ok: true });
});

// --- Closed dates & bank-holiday overrides ---

adminRoutes.get("/closed-dates", async (c) => c.json({ closedDates: await c.get("repo").closedDates.list() }));
adminRoutes.post("/closed-dates", async (c) => {
  const body = await c.req.json<Omit<ClosedDate, "id">>();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(body.date)) throw new HTTPException(400, { message: "Date must be YYYY-MM-DD" });
  const row: ClosedDate = { id: crypto.randomUUID(), date: body.date, reason: body.reason || "Salon closed", kind: body.kind ?? "salon_closed" };
  const closedDate = await c.get("repo").closedDates.insert(row);
  // Say how many bookings are already on a newly closed day, so they can be moved.
  const affected = row.kind === "open_override" ? [] : (await c.get("repo").bookings.list({ date: row.date })).filter((b) => b.status === "booked");
  return c.json({ closedDate, affectedBookings: affected.length }, 201);
});
adminRoutes.delete("/closed-dates/:id", async (c) => {
  await c.get("repo").closedDates.remove(c.req.param("id"));
  return c.json({ ok: true });
});

// --- Calendar ---

adminRoutes.get("/bookings", async (c) => {
  const repo = c.get("repo");
  const today = salonNow().date;
  const from = c.req.query("from") || today;
  const to = c.req.query("to") || addDays(from, 6);
  const [bookings, dogs, clients, groomers, leave, closedDates] = await Promise.all([repo.bookings.between(from, to), repo.dogs.list(), repo.clients.list(), repo.groomers.list(), repo.leave.list(), repo.closedDates.list()]);
  return c.json({
    from,
    to,
    closedDates,
    bookings: bookings
      .sort((a, b) => a.date.localeCompare(b.date) || a.startMin - b.startMin)
      .map((b) => {
        const cl = clients.find((x) => x.id === b.clientId);
        const dog = dogs.find((d) => d.id === b.dogId);
        return { ...b, dogName: dog?.name, dogBreed: dog?.breed, clientName: cl && `${cl.firstName} ${cl.lastName}`, clientMobile: cl?.mobile, clientRemoved: !!cl?.removedAt };
      }),
    groomers,
    leave: leave.filter((l) => l.to >= from && l.from <= to),
  });
});

/** Owner adds a booking (phone call or walk-in). Same slot rules as online, no 8-week limit. */
adminRoutes.post("/bookings", async (c) => {
  const body = await c.req.json<CreateBookingInput>();
  return c.json(await createBooking(c.env, c.get("repo"), c.get("actor"), body), 201);
});

async function bookingOr404(c: Context<AppEnv>) {
  const b = await c.get("repo").bookings.get(c.req.param("id")!);
  if (!b) throw new HTTPException(404, { message: "Booking not found" });
  return b;
}
const methods: PaymentMethod[] = ["card", "cash", "bank_transfer", "online"];
const methodOf = (m: unknown): PaymentMethod => {
  if (!methods.includes(m as PaymentMethod)) throw new HTTPException(400, { message: "Choose how it was paid" });
  return m as PaymentMethod;
};

adminRoutes.post("/bookings/:id/deposit", async (c) => {
  const { method } = await c.req.json<{ method: PaymentMethod | null }>();
  return c.json({ booking: await recordDeposit(c.get("repo"), await bookingOr404(c), method === null ? null : methodOf(method)) });
});

adminRoutes.post("/bookings/:id/complete", async (c) => {
  const body = await c.req.json<{ finalTotal: number; method: PaymentMethod }>();
  return c.json({ booking: await completeBooking(c.env, c.get("repo"), await bookingOr404(c), { finalTotal: Math.round(Number(body.finalTotal)), method: methodOf(body.method) }, c.get("actor")!.userId) });
});

adminRoutes.post("/bookings/:id/no-show", async (c) => c.json({ booking: await markNoShow(c.env, c.get("repo"), await bookingOr404(c), c.get("actor")!.userId) }));

adminRoutes.patch("/bookings/:id/note", async (c) => {
  const { note } = await c.req.json<{ note?: string }>();
  const b = await bookingOr404(c);
  return c.json({ booking: await c.get("repo").bookings.update(b.id, { note: note?.trim().slice(0, 1000) || undefined, updatedAt: new Date().toISOString() }) });
});

adminRoutes.post("/bookings/:id/cancel", async (c) => {
  const repo = c.get("repo");
  const b = await repo.bookings.get(c.req.param("id"));
  if (!b) throw new HTTPException(404, { message: "Booking not found" });
  const body = await c.req.json<{ notifyClient?: boolean }>().catch(() => ({}) as { notifyClient?: boolean });
  return c.json(await cancelBooking(c.env, repo, b, c.get("actor")!.userId, body.notifyClient !== false));
});

adminRoutes.post("/bookings/:id/move", async (c) => {
  const repo = c.get("repo");
  const b = await repo.bookings.get(c.req.param("id"));
  if (!b) throw new HTTPException(404, { message: "Booking not found" });
  return c.json({ booking: await moveBooking(repo, b, await c.req.json()) });
});

/** One-click reassignment. Body: { fromGroomerId, toGroomerId?, bookingIds? | from/to | seriesId, apply } */
adminRoutes.post("/reassign", async (c) => {
  const repo = c.get("repo");
  const body = await c.req.json<{ fromGroomerId: string; toGroomerId?: string | null; bookingIds?: string[]; from?: string; to?: string; seriesId?: string; apply?: boolean }>();
  let ids = body.bookingIds ?? [];
  const today = salonNow().date;
  if (!ids.length) {
    const mine = await repo.bookings.list({ groomerId: body.fromGroomerId });
    ids = mine
      .filter((b) => b.status === "booked" && b.date >= (body.from ?? today) && (!body.to || b.date <= body.to) && (!body.seriesId || b.seriesId === body.seriesId))
      .map((b) => b.id);
  }
  const res = await reassign(repo, ids, body.fromGroomerId, body.toGroomerId ?? null, !!body.apply);
  if (body.apply && body.seriesId && body.toGroomerId) await repo.series.update(body.seriesId, { groomerId: body.toGroomerId });
  return c.json(res);
});

// --- Clients & dogs (for series set-up) ---

adminRoutes.get("/dogs", async (c) => {
  const repo = c.get("repo");
  const [dogs, clients] = await Promise.all([repo.dogs.list(), repo.clients.list()]);
  return c.json({ dogs: dogs.filter((d) => !d.removedAt).map((d) => ({ ...d, client: clients.find((x) => x.id === d.clientId) })).sort((a, b) => a.name.localeCompare(b.name)) });
});

// --- Client records ---

adminRoutes.get("/clients", async (c) => {
  const repo = c.get("repo");
  const today = salonNow().date;
  const [clients, dogs, bookings] = await Promise.all([repo.clients.list(), repo.dogs.list(), repo.bookings.list()]);
  const rows = clients.filter((cl) => !cl.removedAt).map((cl) => {
    const mine = bookings.filter((b) => b.clientId === cl.id && b.status !== "cancelled");
    const past = mine.filter((b) => b.status === "collected").map((b) => b.date).sort();
    const next = mine.filter((b) => b.date >= today && b.status === "booked").map((b) => b.date).sort()[0];
    return { ...cl, dogs: dogs.filter((d) => d.clientId === cl.id && !d.removedAt).map((d) => ({ id: d.id, name: d.name, breed: d.breed, size: d.size, photoUrl: d.photoUrl })), lastVisit: past[past.length - 1], nextVisit: next, visits: past.length };
  });
  return c.json({ clients: rows.sort((a, b) => `${a.lastName} ${a.firstName}`.localeCompare(`${b.lastName} ${b.firstName}`)) });
});

adminRoutes.get("/clients/:id", async (c) => {
  const repo = c.get("repo");
  const client = await clientOr404(repo, c.req.param("id"));
  const [dogs, bookings, groomers] = await Promise.all([repo.dogs.list({ clientId: client.id }), repo.bookings.list({ clientId: client.id }), repo.groomers.list()]);
  const gName = (id: string) => groomers.find((g) => g.id === id)?.name;
  return c.json({
    client,
    dogs: dogs.filter((d) => !d.removedAt),
    bookings: bookings.sort((a, b) => b.date.localeCompare(a.date) || b.startMin - a.startMin).map((b) => ({ ...b, dogName: dogs.find((d) => d.id === b.dogId)?.name, groomerName: gName(b.groomerId) })),
  });
});

function cleanClient(body: Partial<Client>): Partial<Client> {
  const out: Partial<Client> = {};
  if (body.firstName !== undefined) out.firstName = body.firstName.trim().slice(0, 60);
  if (body.lastName !== undefined) out.lastName = body.lastName.trim().slice(0, 60);
  if (body.mobile !== undefined) {
    if (!/^\+?[0-9 ]{10,15}$/.test(body.mobile)) throw new HTTPException(400, { message: "Please enter a valid UK mobile number" });
    out.mobile = normaliseMobile(body.mobile);
  }
  if (body.email !== undefined) {
    if (body.email.trim() && !isEmail(body.email)) throw new HTTPException(400, { message: "That email doesn't look right" });
    out.email = body.email.trim().slice(0, 120) || undefined;
  }
  if (body.notes !== undefined) out.notes = body.notes.trim().slice(0, 2000) || undefined;
  return out;
}

async function mobileTaken(repo: AppEnv["Variables"]["repo"], mobile: string, exceptId?: string) {
  const hit = (await repo.clients.list({ mobile }))[0];
  if (hit && hit.id !== exceptId) throw new HTTPException(409, { message: `${hit.firstName} ${hit.lastName} already has that mobile number` });
}

adminRoutes.post("/clients", async (c) => {
  const repo = c.get("repo");
  const body = cleanClient(await c.req.json<Partial<Client>>());
  if (!body.firstName || !body.mobile) throw new HTTPException(400, { message: "First name and mobile are required" });
  await mobileTaken(repo, body.mobile);
  const client: Client = { id: crypto.randomUUID(), lastName: "", createdAt: new Date().toISOString(), ...body } as Client;
  return c.json({ client: await repo.clients.insert(client) }, 201);
});

adminRoutes.patch("/clients/:id", async (c) => {
  const repo = c.get("repo");
  const { id } = await clientOr404(repo, c.req.param("id"));
  const body = cleanClient(await c.req.json<Partial<Client>>());
  if (body.mobile) await mobileTaken(repo, body.mobile, id);
  return c.json({ client: await repo.clients.update(id, body) });
});

/** For good: there's no way back from this one. The page waits a few seconds first, so a slip can be undone. */
adminRoutes.delete("/clients/:id", async (c) => c.json(await removeClient(c.env, c.get("repo"), c.req.param("id"), c.get("actor")!.userId)));

adminRoutes.post("/clients/:id/dogs", async (c) => {
  const repo = c.get("repo");
  const client = await clientOr404(repo, c.req.param("id"));
  const body = cleanDog(await c.req.json<Partial<Dog>>(), await loadSalon(repo));
  if (!body.name || !body.breed || !body.size) throw new HTTPException(400, { message: "Name, breed and size are required" });
  const dog: Dog = { id: crypto.randomUUID(), clientId: client.id, temperament: [], socialPhotoConsent: false, createdAt: new Date().toISOString(), ...body } as Dog;
  return c.json({ dog: await repo.dogs.insert(dog) }, 201);
});

adminRoutes.patch("/dogs/:id", async (c) => {
  const repo = c.get("repo");
  const dog = await repo.dogs.get(c.req.param("id"));
  if (!dog || dog.removedAt) throw new HTTPException(404, { message: "Dog not found" });
  return c.json({ dog: await repo.dogs.update(c.req.param("id"), cleanDog(await c.req.json<Partial<Dog>>(), await loadSalon(repo))) });
});

/**
 * Remove a dog from a client's record. It's a soft removal: the dog leaves
 * every list and picker, but past visits keep its name for history, takings
 * and backups. Its upcoming bookings are cancelled and any standing series
 * ended, without texting the client (a dog is often removed because it died).
 */
adminRoutes.delete("/dogs/:id", async (c) => {
  const repo = c.get("repo");
  const dog = await repo.dogs.get(c.req.param("id"));
  if (!dog || dog.removedAt) throw new HTTPException(404, { message: "Dog not found" });
  const today = salonNow().date;
  const at = new Date().toISOString();
  const by = c.get("actor")!.userId;
  const [bookings, series] = await Promise.all([repo.bookings.list({ dogId: dog.id }), repo.series.list()]);
  const upcoming = bookings.filter((b) => b.date >= today && b.status === "booked");
  for (const b of upcoming) await repo.bookings.update(b.id, { status: "cancelled", statusHistory: [...b.statusHistory, { status: "cancelled", at, by }], updatedAt: at });
  const ended = series.filter((s) => s.dogId === dog.id && s.status === "active");
  for (const s of ended) await repo.series.update(s.id, { status: "cancelled" });
  await repo.dogs.update(dog.id, { removedAt: at });
  return c.json({ removed: dog.id, cancelledBookings: upcoming.length, endedSeries: ended.length });
});

/** Everything the salon holds, as one JSON file. The free database plan has no automatic backups. */
adminRoutes.get("/backup", async (c) => {
  const repo = c.get("repo");
  const [settings, clients, dogs, groomers, leave, closedDates, bookings, series, posts, callbacks] = await Promise.all([
    loadSalon(repo), repo.clients.list(), repo.dogs.list(), repo.groomers.list(), repo.leave.list(), repo.closedDates.list(), repo.bookings.list(), repo.series.list(), repo.posts.list(), repo.callbacks.list(),
  ]);
  const stamp = salonNow().date;
  c.header("content-disposition", `attachment; filename="doggywood-backup-${stamp}.json"`);
  return c.json({ exportedAt: new Date().toISOString(), version: 1, settings, clients, dogs, groomers, leave, closedDates, bookings, series, posts, callbacks });
});

// --- Yearly series ---

adminRoutes.get("/series", async (c) => {
  const repo = c.get("repo");
  const status = c.req.query("status");
  const groomerId = c.req.query("groomer");
  const [series, dogs, groomers, bookings] = await Promise.all([repo.series.list(), repo.dogs.list(), repo.groomers.list(), repo.bookings.list({ source: "series" })]);
  const today = salonNow().date;
  return c.json({
    series: series
      .filter((s) => (!status || s.status === status) && (!groomerId || s.groomerId === groomerId))
      .map((s) => {
        const mine = bookings.filter((b) => b.seriesId === s.id);
        const next = mine.filter((b) => b.date >= today && b.status === "booked").sort((a, b) => a.date.localeCompare(b.date))[0];
        return { ...s, dogName: dogs.find((d) => d.id === s.dogId)?.name, groomerName: groomers.find((g) => g.id === s.groomerId)?.name, remaining: mine.filter((b) => b.date >= today && b.status === "booked").length, completed: mine.filter((b) => b.status === "collected").length, next: next && { date: next.date, startMin: next.startMin } };
      }),
  });
});

adminRoutes.post("/series/preview", async (c) => c.json(await preview(c.get("repo"), await c.req.json<SeriesRequest>())));
adminRoutes.post("/series", async (c) => c.json(await createSeries(c.env, c.get("repo"), c.get("actor")!, await c.req.json<SeriesRequest>()), 201));
adminRoutes.get("/series/:id", async (c) => c.json(await seriesDetail(c.get("repo"), c.req.param("id"))));
adminRoutes.patch("/series/:id/future", async (c) => c.json(await bulkEditFuture(c.get("repo"), c.req.param("id"), await c.req.json())));
adminRoutes.post("/series/:id/cancel-remaining", async (c) => c.json(await cancelRemaining(c.env, c.get("repo"), c.req.param("id"), c.get("actor")!.userId)));
adminRoutes.post("/series/:id/send-schedule", async (c) => c.json(await sendSchedule(c.env, c.get("repo"), c.req.param("id"))));

// --- Analytics ---

async function analyticsFor(c: Context<AppEnv>) {
  const repo = c.get("repo");
  const today = salonNow().date;
  const range = rangeFor((c.req.query("range") as RangeKey) || "month", today);
  const [salon, bookings, groomers, leave, closed, series] = await Promise.all([loadSalon(repo), repo.bookings.between(addDays(range.from, -60), addDays(today, 366)), repo.groomers.list(), repo.leave.list(), repo.closedDates.list(), repo.series.list()]);
  return { range, data: computeAnalytics({ salon, bookings, groomers, leave, closed, series, from: range.from, to: range.to, today }) };
}

adminRoutes.get("/analytics", async (c) => {
  const { range, data } = await analyticsFor(c);
  return c.json({ label: range.label, ...data });
});

adminRoutes.get("/analytics.csv", async (c) => {
  const { range, data } = await analyticsFor(c);
  const table = (c.req.query("table") as CsvTable) || "summary";
  return new Response(analyticsCSV(data, table), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="doggywood-${table}-${range.from}-to-${range.to}.csv"` },
  });
});

// --- Accounts: takings by the day money moved, for Xero / QuickBooks / the accountant ---

async function accountsFor(c: Context<AppEnv>) {
  const from = c.req.query("from") ?? "";
  const to = c.req.query("to") ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from > to) throw new HTTPException(400, { message: "Pick a start and end date" });
  const repo = c.get("repo");
  const [salon, bookings, clients, dogs] = await Promise.all([loadSalon(repo), repo.bookings.list(), repo.clients.list(), repo.dogs.list()]);
  // Finished grooms in the period with no payment recorded: their money is missing from the file.
  const unpaid = bookings.filter((b) => b.status === "collected" && b.date >= from && b.date <= to && b.payment?.finalTotal === undefined).length;
  return { from, to, unpaid, lines: accountLines(salon, bookings, clients, dogs, from, to, c.req.query("method")) };
}

adminRoutes.get("/accounts", async (c) => {
  const { from, to, lines, unpaid } = await accountsFor(c);
  const sum = (t?: string) => lines.filter((l) => !t || l.type === t).reduce((s, l) => s + l.amount, 0);
  return c.json({ from, to, count: lines.length, total: sum(), deposits: sum("deposit"), payments: sum("payment"), refunds: sum("deposit_refund"), unrecorded: lines.filter((l) => l.method === "unknown").length, unpaid });
});

adminRoutes.get("/accounts.csv", async (c) => {
  const { from, to, lines } = await accountsFor(c);
  const format = (["xero", "quickbooks", "full"].includes(c.req.query("format") ?? "") ? c.req.query("format") : "full") as AccountsFormat;
  return new Response(accountsCSV(lines, format), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="doggywood-takings-${format}-${from}-to-${to}.csv"` },
  });
});

// --- Facebook ---

adminRoutes.get("/facebook", async (c) => {
  const [all, salon] = await Promise.all([c.get("repo").posts.list(), loadSalon(c.get("repo"))]);
  const posts = all.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return c.json({ connected: facebookConnected(c.env), subjects: salon.postSubjects, details: salonDetails(salon, `${baseUrl(c.env)}/book`), posts });
});

/** Upload a photo for a post. Stored in R2 when bound, else kept inline (preview only, 1.5MB cap). */
adminRoutes.post("/facebook/photos", async (c) => {
  const form = await c.req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) throw new HTTPException(400, { message: "Choose a photo" });
  if (!file.type.startsWith("image/")) throw new HTTPException(400, { message: "Photos only, please" });
  if (c.env.MEDIA) {
    const key = `posts/${crypto.randomUUID()}-${file.name.replace(/[^a-z0-9.]/gi, "_")}`;
    await c.env.MEDIA.put(key, await file.arrayBuffer(), { httpMetadata: { contentType: file.type } });
    return c.json({ url: `r2:${key}`, previewUrl: `/api/media/${key}` });
  }
  if (file.size > 1_500_000) throw new HTTPException(413, { message: "Without photo storage connected, keep photos under 1.5MB" });
  const bytes = new Uint8Array(await file.arrayBuffer());
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  const url = `data:${file.type};base64,${btoa(bin)}`;
  return c.json({ url, previewUrl: url });
});

async function guardConsent(c: Context<AppEnv>, p: Partial<SocialPost>) {
  if (!p.photoUrl) return;
  if (!p.dogId) throw new HTTPException(400, { message: "Pick which dog is in the photo so we can check consent" });
  const dog = await c.get("repo").dogs.get(p.dogId);
  if (!dog?.socialPhotoConsent) throw new HTTPException(403, { message: `${dog?.name ?? "This dog"}'s owner hasn't agreed to photos on Facebook. Remove the photo or ask them first.` });
}

adminRoutes.post("/facebook/posts", async (c) => {
  const repo = c.get("repo");
  const body = await c.req.json<Partial<SocialPost> & { action: "draft" | "now" | "schedule" }>();
  if (!body.caption?.trim()) throw new HTTPException(400, { message: "Write a caption first" });
  await guardConsent(c, body);
  const now = new Date().toISOString();
  const live = facebookConnected(c.env);
  let status: SocialPost["status"] = "draft";
  if (body.action === "schedule") {
    if (!body.scheduledFor || body.scheduledFor <= now) throw new HTTPException(400, { message: "Pick a time in the future" });
    status = "scheduled";
  }
  const post: SocialPost = { id: crypto.randomUUID(), template: body.template ?? "custom", caption: body.caption.trim(), dogId: body.dogId, photoUrl: body.photoUrl, status, scheduledFor: status === "scheduled" ? body.scheduledFor : undefined, attempts: 0, practice: !live, createdAt: now, updatedAt: now };
  await repo.posts.insert(post);
  if (body.action === "now") {
    if (!live) return c.json({ post, practice: true, message: "Practice mode: saved as a draft. Add FB_PAGE_ID and FB_PAGE_ACCESS_TOKEN to post for real." }, 201);
    return c.json({ post: await attemptPublish(c.env, repo, post, new URL(c.req.url).origin) }, 201);
  }
  return c.json({ post }, 201);
});

adminRoutes.patch("/facebook/posts/:id", async (c) => {
  const repo = c.get("repo");
  const existing = await repo.posts.get(c.req.param("id"));
  if (!existing) throw new HTTPException(404, { message: "Post not found" });
  if (existing.status === "published") throw new HTTPException(409, { message: "Published posts are edited on Facebook" });
  const body = await c.req.json<Partial<SocialPost>>();
  const merged = { ...existing, ...body };
  await guardConsent(c, merged);
  return c.json({ post: await repo.posts.update(existing.id, { caption: merged.caption, dogId: merged.dogId, photoUrl: merged.photoUrl, scheduledFor: merged.scheduledFor, status: merged.scheduledFor ? "scheduled" : merged.status, updatedAt: new Date().toISOString() }) });
});

adminRoutes.post("/facebook/posts/:id/publish", async (c) => {
  const repo = c.get("repo");
  const post = await repo.posts.get(c.req.param("id"));
  if (!post) throw new HTTPException(404, { message: "Post not found" });
  await guardConsent(c, post);
  return c.json({ post: await attemptPublish(c.env, repo, post, new URL(c.req.url).origin) });
});

adminRoutes.delete("/facebook/posts/:id", async (c) => {
  await c.get("repo").posts.remove(c.req.param("id"));
  return c.json({ ok: true });
});

// --- Outbox (what SMS/email went or would have gone out) & demo reset ---

adminRoutes.get("/outbox", async (c) => {
  const rows = (await c.get("repo").outbox.list()).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 100);
  const callbacks = (await c.get("repo").callbacks.list()).filter((x) => !x.handled);
  return c.json({ outbox: rows, callbacks });
});

adminRoutes.post("/demo/reset", async (c) => {
  const mode = c.get("repo").mode;
  if (mode === "d1" && demoAuthEnabled(c.env)) {
    // Demo databases only: a real salon database (no demo sign-in) is never wiped.
    await clearD1(c.env.DB!);
    await seedD1(c.env.DB!);
    forgetD1Seed(c.env.DB!);
    return c.json({ ok: true });
  }
  if (mode !== "mock") throw new HTTPException(400, { message: "Only available with demo data" });
  await resetMemory(c.env.DOGGYWOOD_KV);
  return c.json({ ok: true });
});
