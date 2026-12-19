// Owner / admin only: groomers & leave, closed dates, calendar actions,
// reassignment, yearly series, analytics + CSV, Facebook posting, outbox.

import { Hono, type Context } from "hono";
import { HTTPException } from "hono/http-exception";
import { analyticsCSV, computeAnalytics, rangeFor, type CsvTable, type RangeKey } from "../../shared/analytics";
import { addDays, salonNow } from "../../shared/calendar";
import { postTemplates } from "../../shared/status";
import type { ClosedDate, Groomer, Leave, SocialPost } from "../../shared/types";
import { requireRole, type AppEnv } from "../auth";
import { baseUrl, facebookConnected } from "../env";
import { resetMemory } from "../repo/memory";
import { cancelBooking, moveBooking, reassign } from "../services/bookings";
import { attemptPublish } from "../services/facebook";
import { bulkEditFuture, cancelRemaining, createSeries, preview, sendSchedule, seriesDetail, type SeriesRequest } from "../services/series";

export const adminRoutes = new Hono<AppEnv>();
adminRoutes.use("*", requireRole("owner"));

// --- Groomers ---

function cleanGroomer(body: Partial<Groomer>): Partial<Groomer> {
  const out: Partial<Groomer> = { ...body };
  if (body.working) {
    const days = [...new Set(body.working.days)].filter((d) => d >= 1 && d <= 5).sort();
    const startMin = Math.max(540, Math.min(1020, body.working.startMin));
    const endMin = Math.max(startMin + 60, Math.min(1020, body.working.endMin));
    out.working = { days, startMin, endMin };
  }
  if (body.name && !body.initials) out.initials = body.name.split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase();
  delete (out as { id?: string }).id;
  // Owner status and activation are changed only through their own rules below.
  delete out.isOwner;
  delete out.active;
  return out;
}

adminRoutes.get("/groomers", async (c) => {
  const repo = c.get("repo");
  const [groomers, leave] = await Promise.all([repo.groomers.list(), repo.leave.list()]);
  return c.json({ groomers, leave });
});

adminRoutes.post("/groomers", async (c) => {
  const body = await c.req.json<Partial<Groomer>>();
  if (!body.name?.trim()) throw new HTTPException(400, { message: "Name is required" });
  const g: Groomer = { id: crypto.randomUUID(), name: "", initials: "", role: "Groomer", working: { days: [1, 2, 3, 4, 5], startMin: 540, endMin: 1020 }, skills: [], ...cleanGroomer(body), active: true, isOwner: false } as Groomer;
  return c.json({ groomer: await c.get("repo").groomers.insert(g) }, 201);
});

adminRoutes.patch("/groomers/:id", async (c) => {
  const body = await c.req.json<Partial<Groomer>>();
  return c.json({ groomer: await c.get("repo").groomers.update(c.req.param("id"), cleanGroomer(body)) });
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
  return c.json({ closedDate: await c.get("repo").closedDates.insert(row) }, 201);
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
  const [bookings, dogs, clients, groomers, leave] = await Promise.all([repo.bookings.between(from, to), repo.dogs.list(), repo.clients.list(), repo.groomers.list(), repo.leave.list()]);
  return c.json({
    from,
    to,
    bookings: bookings
      .sort((a, b) => a.date.localeCompare(b.date) || a.startMin - b.startMin)
      .map((b) => {
        const cl = clients.find((x) => x.id === b.clientId);
        return { ...b, dogName: dogs.find((d) => d.id === b.dogId)?.name, clientName: cl && `${cl.firstName} ${cl.lastName}` };
      }),
    groomers,
    leave: leave.filter((l) => l.to >= from && l.from <= to),
  });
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
  return c.json({ dogs: dogs.map((d) => ({ ...d, client: clients.find((x) => x.id === d.clientId) })).sort((a, b) => a.name.localeCompare(b.name)) });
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
  const [bookings, groomers, leave, closed, series] = await Promise.all([repo.bookings.between(addDays(range.from, -60), addDays(today, 366)), repo.groomers.list(), repo.leave.list(), repo.closedDates.list(), repo.series.list()]);
  return { range, data: computeAnalytics({ bookings, groomers, leave, closed, series, from: range.from, to: range.to, today }) };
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

// --- Facebook ---

adminRoutes.get("/facebook", async (c) => {
  const posts = (await c.get("repo").posts.list()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return c.json({ connected: facebookConnected(c.env), templates: postTemplates.map((t) => ({ id: t.id, label: t.label })), bookingLink: `${baseUrl(c.env)}/book`, posts });
});

/** Upload a before/after photo. Stored in R2 when bound, else kept inline (preview only, 1.5MB cap). */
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
  if (!(p.beforeUrl || p.afterUrl)) return;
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
  const post: SocialPost = { id: crypto.randomUUID(), template: body.template ?? "custom", caption: body.caption.trim(), dogId: body.dogId, beforeUrl: body.beforeUrl, afterUrl: body.afterUrl, status, scheduledFor: status === "scheduled" ? body.scheduledFor : undefined, attempts: 0, practice: !live, createdAt: now, updatedAt: now };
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
  return c.json({ post: await repo.posts.update(existing.id, { caption: merged.caption, dogId: merged.dogId, beforeUrl: merged.beforeUrl, afterUrl: merged.afterUrl, scheduledFor: merged.scheduledFor, status: merged.scheduledFor ? "scheduled" : merged.status, updatedAt: new Date().toISOString() }) });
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
  if (c.get("repo").mode !== "mock") throw new HTTPException(400, { message: "Only available in mock mode" });
  await resetMemory(c.env.DOGGYWOOD_KV);
  return c.json({ ok: true });
});
