// Staff / receptionist: the daily run-sheet and status updates.

import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { salonClosedReason, salonNow } from "../../shared/calendar";
import { nextWeekday } from "../seed";
import { requireRole, type AppEnv } from "../auth";
import { advance, markNoShow, setStatus } from "../services/bookings";
import { loadSalon } from "../services/settings";
import { statusFlow } from "../../shared/status";
import { groomLabel, sizeLabel } from "../../shared/settings";
import type { GroomStatus } from "../../shared/types";

export const staffRoutes = new Hono<AppEnv>();
staffRoutes.use("*", requireRole("staff"));

staffRoutes.get("/runsheet", async (c) => {
  const repo = c.get("repo");
  const [salon, closed] = await Promise.all([loadSalon(repo), repo.closedDates.list()]);
  const today = salonNow().date;
  const date = c.req.query("date") || (salonClosedReason(today, closed, salon.hours) ? nextWeekday(today, salon.hours) : today);
  const groomerId = c.req.query("groomer") || undefined;
  const [bookings, groomers, dogs] = await Promise.all([repo.bookings.between(date, date), repo.groomers.list(), repo.dogs.list()]);
  const rows = bookings
    .filter((b) => b.status !== "cancelled" && (!groomerId || b.groomerId === groomerId))
    .sort((a, b) => a.startMin - b.startMin || a.readyMin - b.readyMin)
    .map((b) => {
      const dog = dogs.find((d) => d.id === b.dogId);
      return {
        id: b.id,
        reference: b.reference,
        startMin: b.startMin,
        readyMin: b.readyMin,
        status: b.status,
        dogName: dog?.name ?? "Dog",
        breed: dog?.breed,
        size: sizeLabel(salon, b.sizeAtBooking).toLowerCase(),
        service: groomLabel(salon, b),
        groomerId: b.groomerId,
        groomerName: groomers.find((g) => g.id === b.groomerId)?.name,
        temperament: b.intake.temperament,
        coat: b.intake.coat,
        consultationRequired: b.consultationRequired,
        groomerNotes: b.intake.groomerNotes,
        vetNotes: b.intake.vetNotes ?? dog?.vetNotes,
        seriesId: b.seriesId,
        note: b.note,
      };
    });
  return c.json({ date, closedReason: salonClosedReason(date, closed, salon.hours), groomers: groomers.filter((g) => g.active).map((g) => ({ id: g.id, name: g.name })), rows });
});

staffRoutes.post("/bookings/:id/advance", async (c) => {
  const repo = c.get("repo");
  const b = await repo.bookings.get(c.req.param("id"));
  if (!b) throw new HTTPException(404, { message: "Booking not found" });
  return c.json({ booking: await advance(c.env, repo, b, c.get("actor")!.userId) });
});

staffRoutes.post("/bookings/:id/status", async (c) => {
  const repo = c.get("repo");
  const b = await repo.bookings.get(c.req.param("id"));
  if (!b) throw new HTTPException(404, { message: "Booking not found" });
  const { status, silent } = await c.req.json<{ status: GroomStatus; silent?: boolean }>();
  const allowed: GroomStatus[] = ["booked", "checked_in", "bathing", "drying_styling", "ready_for_collection", "collected", "no_show"];
  if (!allowed.includes(status)) throw new HTTPException(400, { message: "Unknown status" });
  // silent: an undo, so the owner isn't texted about a step they've already been told about.
  return c.json({ booking: await setStatus(c.env, repo, b, status, c.get("actor")!.userId, { silent: !!silent }) });
});

/** Step back one stage (a mis-tap). Never texts the owner. */
staffRoutes.post("/bookings/:id/undo", async (c) => {
  const repo = c.get("repo");
  const b = await repo.bookings.get(c.req.param("id"));
  if (!b) throw new HTTPException(404, { message: "Booking not found" });
  const i = statusFlow.indexOf(b.status);
  const prev = b.status === "no_show" ? "booked" : i > 0 ? statusFlow[i - 1] : null;
  if (!prev) throw new HTTPException(409, { message: "Nothing to undo" });
  return c.json({ booking: await setStatus(c.env, repo, b, prev, c.get("actor")!.userId, { silent: true, extra: b.status === "no_show" ? { payment: { ...b.payment, depositKept: false } } : {} }) });
});

staffRoutes.post("/bookings/:id/no-show", async (c) => {
  const repo = c.get("repo");
  const b = await repo.bookings.get(c.req.param("id"));
  if (!b) throw new HTTPException(404, { message: "Booking not found" });
  return c.json({ booking: await markNoShow(c.env, repo, b, c.get("actor")!.userId) });
});
