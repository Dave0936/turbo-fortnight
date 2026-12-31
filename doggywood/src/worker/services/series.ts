import { HTTPException } from "hono/http-exception";
import { addDays, formatDate, formatTime, salonNow } from "../../shared/calendar";
import { groomerFree, hasSkills, planDuration, priceFor, requiredSkills } from "../../shared/scheduling";
import { defaultEndDate, previewSeries, type PreviewRow, type SeriesInput } from "../../shared/series";
import { offered, packageOf, termsNow } from "../../shared/settings";
import { daysBefore, reminderDays, type MessageValues } from "../../shared/messages";
import { dayAndTime } from "../../shared/status";
import type { Actor, Booking, Series } from "../../shared/types";
import type { Env } from "../env";
import { SlotTaken, type Repository } from "../repo/types";
import { factorsOf, loadCtx } from "./bookings";
import { tellClient } from "./notify";
import { loadSalon } from "./settings";

export interface SeriesRequest {
  dogId: string;
  packageId: string;
  groomerId: string;
  intervalWeeks: 4 | 6 | 8 | 12;
  weekday: number;
  startMin: number;
  startDate: string;
  endDate?: string;
  overrides?: SeriesInput["overrides"];
  sendYearSummary?: boolean;
  reminders48h?: boolean;
}

function validate(r: SeriesRequest) {
  if (![4, 6, 8, 12].includes(r.intervalWeeks)) throw new HTTPException(400, { message: "Repeat every 4, 6, 8 or 12 weeks" });
  if (r.weekday < 1 || r.weekday > 5) throw new HTTPException(400, { message: "Pick a weekday, Monday to Friday" });
}

async function inputs(repo: Repository, r: SeriesRequest) {
  validate(r);
  const salon = await loadSalon(repo);
  if (!offered(salon.packages).some((p) => p.id === r.packageId)) throw new HTTPException(409, { message: "That package isn't on offer any more. Choose another." });
  const dog = await repo.dogs.get(r.dogId);
  if (!dog || dog.removedAt) throw new HTTPException(404, { message: "Dog not found" });
  const groomer = await repo.groomers.get(r.groomerId);
  if (!groomer?.active) throw new HTTPException(400, { message: "Choose an active groomer" });
  const f = { size: dog.size, temperament: dog.temperament, coat: "good" as const };
  if (!hasSkills(groomer, requiredSkills(salon, r.packageId, f))) throw new HTTPException(409, { message: `${groomer.name} isn't set up for ${dog.name}'s size or temperament` });
  const plan = planDuration(salon, r.packageId, f);
  const endDate = r.endDate ?? defaultEndDate(r.startDate);
  const ctx = await loadCtx(repo, r.startDate, addDays(endDate, 14));
  return { dog, groomer, f, plan, endDate, ctx };
}

export async function preview(repo: Repository, r: SeriesRequest) {
  const { plan, endDate, ctx, dog } = await inputs(repo, r);
  const rows = previewSeries(ctx, { ...r, endDate, totalMin: plan.totalMin });
  return {
    rows,
    totalMin: plan.totalMin,
    endDate,
    summary: { visits: rows.filter((x) => x.status !== "unresolved").length, moved: rows.filter((x) => x.status === "moved").length, unresolved: rows.filter((x) => x.status === "unresolved").length },
    price: priceFor(ctx.salon, r.packageId, { size: dog.size, temperament: dog.temperament, coat: "good" }),
  };
}

export async function createSeries(env: Env, repo: Repository, actor: Actor, r: SeriesRequest) {
  const { dog, f, plan, endDate, ctx } = await inputs(repo, r);
  const rows = previewSeries(ctx, { ...r, endDate, totalMin: plan.totalMin });
  const bad = rows.filter((x) => x.status === "unresolved");
  if (bad.length) throw new HTTPException(409, { message: `${bad.length} visit(s) still clash. Shift them in the preview first: ${bad.map((b) => formatDate(b.date)).join(", ")}` });
  const now = new Date().toISOString();
  const series: Series = {
    id: crypto.randomUUID(),
    clientId: dog.clientId,
    dogId: dog.id,
    groomerId: r.groomerId,
    packageId: r.packageId,
    intervalWeeks: r.intervalWeeks,
    weekday: r.weekday,
    startMin: r.startMin,
    startDate: r.startDate,
    endDate,
    status: "active",
    sendYearSummary: r.sendYearSummary ?? true,
    reminders48h: r.reminders48h ?? true,
    createdBy: actor.userId,
    createdAt: now,
  };
  await repo.series.insert(series);
  const price = priceFor(ctx.salon, r.packageId, f);
  const bookings: Booking[] = rows.map((row) => ({
    id: crypto.randomUUID(),
    reference: `DW-S${String(row.occurrence).padStart(2, "0")}${series.id.slice(0, 2).toUpperCase()}`,
    accessToken: crypto.randomUUID().replace(/-/g, ""),
    clientId: dog.clientId,
    dogId: dog.id,
    groomerId: row.groomerId,
    packageId: r.packageId,
    addOnIds: [],
    date: row.date,
    startMin: row.startMin,
    readyMin: row.startMin + plan.groomMin,
    endMin: row.startMin + plan.totalMin,
    status: "booked",
    source: "series",
    seriesId: series.id,
    occurrence: row.occurrence,
    intake: { coat: "good", temperament: dog.temperament, vaccinationNotes: dog.vaccinationNotes, socialPhotoConsent: dog.socialPhotoConsent, policyAccepted: true },
    sizeAtBooking: dog.size,
    price,
    terms: termsNow(ctx.salon),
    depositPaid: false,
    consultationRequired: false,
    movedReason: row.status === "clear" ? undefined : row.reason,
    statusHistory: [{ status: "booked", at: now, by: actor.userId }],
    createdAt: now,
    updatedAt: now,
  }));
  try {
    await repo.bookings.insertMany(bookings);
  } catch (e) {
    await repo.series.remove(series.id); // no visits were saved, so don't leave an empty plan behind
    if (e instanceof SlotTaken) throw new HTTPException(409, { message: "Somebody has just booked one of those times. Check the preview and save again." });
    throw e;
  }
  if (series.sendYearSummary && bookings.length) await sendSchedule(env, repo, series.id);
  return { series, bookings };
}

export async function seriesDetail(repo: Repository, id: string) {
  const s = await repo.series.get(id);
  if (!s) throw new HTTPException(404, { message: "Series not found" });
  const [bookings, dog, client] = await Promise.all([repo.bookings.list({ seriesId: id }), repo.dogs.get(s.dogId), repo.clients.get(s.clientId)]);
  bookings.sort((a, b) => a.date.localeCompare(b.date));
  return { series: s, bookings, dog, client };
}

const isFutureOpen = (b: Booking, today: string) => b.date >= today && b.status === "booked";

/** Bulk-edit future, uncompleted visits. Past and in-progress visits are never touched. */
export async function bulkEditFuture(repo: Repository, id: string, patch: { groomerId?: string; packageId?: string; startMin?: number }) {
  const { series, bookings, dog } = await seriesDetail(repo, id);
  if (!dog) throw new HTTPException(404, { message: "Dog not found" });
  const today = salonNow().date;
  const future = bookings.filter((b) => isFutureOpen(b, today));
  if (!future.length) return { updated: 0, clashes: [] as { bookingId: string; date: string; reason: string }[] };
  const ctx = await loadCtx(repo, future[0].date, future[future.length - 1].date);
  const packageId = patch.packageId ?? series.packageId;
  if (packageId !== series.packageId && !offered(ctx.salon.packages).some((p) => p.id === packageId)) throw new HTTPException(409, { message: "That package isn't on offer any more. Choose another." });
  const f = factorsOf(future[0]);
  const plan = planDuration(ctx.salon, packageId, f);
  const groomerId = patch.groomerId ?? series.groomerId;
  const g = ctx.groomers.find((x) => x.id === groomerId);
  if (!g) throw new HTTPException(400, { message: "Unknown groomer" });
  if (!hasSkills(g, requiredSkills(ctx.salon, packageId, f))) throw new HTTPException(409, { message: `${g.name} isn't set up for ${dog.name}` });
  const clashes: { bookingId: string; date: string; reason: string }[] = [];
  let updated = 0;
  const ids = future.map((b) => b.id);
  for (const b of future) {
    const startMin = patch.startMin ?? b.startMin;
    // Same package: keep the time and price it was booked at, even if they've changed since.
    const same = packageId === b.packageId;
    const { groomMin, totalMin } = same ? { groomMin: b.readyMin - b.startMin, totalMin: b.endMin - b.startMin } : plan;
    const free = groomerFree(ctx, g, b.date, startMin, totalMin, ids);
    if (!free.ok) {
      clashes.push({ bookingId: b.id, date: b.date, reason: free.reason });
      continue;
    }
    const next = { groomerId, packageId, startMin, readyMin: startMin + groomMin, endMin: startMin + totalMin, price: same ? b.price : priceFor(ctx.salon, packageId, factorsOf(b), b.addOnIds), updatedAt: new Date().toISOString() };
    try {
      await repo.bookings.update(b.id, next);
    } catch (e) {
      if (!(e instanceof SlotTaken)) throw e;
      clashes.push({ bookingId: b.id, date: b.date, reason: "That time has just been taken" });
      continue;
    }
    ctx.bookings = ctx.bookings.map((x) => (x.id === b.id ? { ...x, ...next } : x));
    updated++;
  }
  await repo.series.update(id, { groomerId, packageId, startMin: patch.startMin ?? series.startMin });
  return { updated, clashes };
}

export async function cancelRemaining(env: Env, repo: Repository, id: string, by: string) {
  const { bookings, client, dog } = await seriesDetail(repo, id);
  const today = salonNow().date;
  const at = new Date().toISOString();
  const future = bookings.filter((b) => isFutureOpen(b, today));
  for (const b of future) await repo.bookings.update(b.id, { status: "cancelled", statusHistory: [...b.statusHistory, { status: "cancelled", at, by }], updatedAt: at });
  await repo.series.update(id, { status: "cancelled" });
  if (client && dog && future.length)
    await tellClient(env, repo, await loadSalon(repo), client, "year_cancelled", { "dog name": dog.name, "number of visits": visits(future.length) }, { kind: "cancellation", seriesId: id });
  return { cancelled: future.length };
}

const visits = (n: number) => `${n} visit${n === 1 ? "" : "s"}`;

/** One consolidated schedule by text and email. The reminders for each visit go out from the cron. */
export async function sendSchedule(env: Env, repo: Repository, id: string) {
  const { series, bookings, client, dog } = await seriesDetail(repo, id);
  if (!client || client.removedAt || !dog) throw new HTTPException(404, { message: "Client not found" });
  const [salon, groomer] = await Promise.all([loadSalon(repo), repo.groomers.get(series.groomerId)]);
  const today = salonNow().date;
  const upcoming = bookings.filter((b) => isFutureOpen(b, today));
  if (!upcoming.length) throw new HTTPException(409, { message: "There are no visits left in this plan to send" });
  const values: MessageValues = {
    "dog name": dog.name,
    groom: packageOf(salon, series.packageId).name.toLowerCase(),
    groomer: groomer?.name,
    "how often": `every ${series.intervalWeeks} weeks`,
    "number of visits": visits(upcoming.length),
    "first visit": dayAndTime(upcoming[0]),
    "list of visits": upcoming.map((b) => `${formatDate(b.date, true)} ${formatTime(b.startMin)}${b.movedReason ? " (moved)" : ""}`).join("\n"),
  };
  const about = { kind: "series_schedule", seriesId: id } as const;
  const days = series.reminders48h ? reminderDays(salon.messages) : null;
  // Only say there's an email, or that reminders are coming, when it's true.
  const body = await tellClient(env, repo, salon, client, "year_text", values, about, client.email ? " The full list is in your email." : "");
  await tellClient(env, repo, salon, client, "year_email", values, about, days ? `\n\nWe'll remind you ${daysBefore(days)} each visit.` : "");
  return { sent: true, visits: upcoming.length, body };
}

export type { PreviewRow };
