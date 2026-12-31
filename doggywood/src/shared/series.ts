// Yearly standing series: preview generation, collision detection,
// nearest-free-weekday shifting, and groomer reassignment planning.

import { addDays, formatDate, formatTime, isoWeekday, isWeekend, salonClosedReason } from "./calendar";
import { firstAvailableGroomer, groomerFree, hasSkills, type Ctx } from "./scheduling";
import type { Booking, Groomer, SkillTag } from "./types";

export interface SeriesInput {
  intervalWeeks: 4 | 6 | 8 | 12;
  weekday: number; // 1-5
  startMin: number;
  groomerId: string;
  startDate: string;
  endDate?: string; // default: 12 months
  totalMin: number;
  /** Owner overrides from the preview table, keyed by occurrence number. */
  overrides?: Record<number, { date: string; startMin: number; groomerId?: string }>;
}

export type ConflictKind = "bank_holiday" | "salon_closed" | "groomer_leave" | "groomer_off_day" | "clash" | "weekend" | "outside_hours";

export interface PreviewRow {
  occurrence: number;
  targetDate: string;
  date: string;
  startMin: number;
  groomerId: string;
  status: "clear" | "moved" | "manual" | "unresolved";
  conflict?: ConflictKind;
  reason?: string;
}

export function defaultEndDate(startDate: string): string {
  return addDays(addDays(startDate, 365), -1);
}

/** First date on/after `from` that falls on ISO weekday `wd`. */
export function firstWeekdayOnOrAfter(from: string, wd: number): string {
  const delta = (wd - isoWeekday(from) + 7) % 7;
  return addDays(from, delta);
}

export function targetDates(startDate: string, endDate: string, weekday: number, intervalWeeks: number): string[] {
  const out: string[] = [];
  for (let d = firstWeekdayOnOrAfter(startDate, weekday); d <= endDate; d = addDays(d, intervalWeeks * 7)) out.push(d);
  return out;
}

function classify(ctx: Ctx, g: Groomer | undefined, date: string, startMin: number, totalMin: number): { kind: ConflictKind; reason: string } | null {
  if (isWeekend(date)) return { kind: "weekend", reason: "Weekend" };
  const closed = salonClosedReason(date, ctx.closed, ctx.salon.hours);
  if (closed) {
    const extra = ctx.closed.find((c) => c.date === date);
    return { kind: extra?.kind === "salon_closed" || !ctx.salon.hours.days.includes(isoWeekday(date)) ? "salon_closed" : "bank_holiday", reason: closed };
  }
  if (!g) return { kind: "groomer_off_day", reason: "Groomer not found" };
  const free = groomerFree(ctx, g, date, startMin, totalMin);
  if (free.ok) return null;
  if (free.clash) return { kind: "clash", reason: `${free.reason} (${g.name})` };
  if (/leave|sick|unavailable/.test(free.reason)) return { kind: "groomer_leave", reason: free.reason };
  if (/hours/.test(free.reason)) return { kind: "outside_hours", reason: free.reason };
  return { kind: "groomer_off_day", reason: free.reason };
}

/**
 * Nearest free weekday slot to `date` for this groomer, trying the same
 * time first, then nearby times; alternates later/earlier days (+1, -1, +2...).
 * Never moves before `notBefore`.
 */
export function nearestFree(
  ctx: Ctx,
  g: Groomer,
  date: string,
  startMin: number,
  totalMin: number,
  notBefore: string,
  maxDays = 14,
): { date: string; startMin: number } | null {
  const times = [startMin, startMin + 30, startMin - 30, startMin + 60, startMin - 60, startMin + 90, startMin - 90, startMin + 120, startMin - 120].filter(
    (t) => t >= ctx.salon.hours.openMin && t + totalMin <= ctx.salon.hours.closeMin,
  );
  for (let i = 0; i <= maxDays; i++) {
    for (const off of i === 0 ? [0] : [i, -i]) {
      const d = addDays(date, off);
      if (d < notBefore || isWeekend(d)) continue;
      for (const t of times) if (!classify(ctx, g, d, t, totalMin)) return { date: d, startMin: t };
    }
  }
  return null;
}

export function previewSeries(ctx: Ctx, input: SeriesInput): PreviewRow[] {
  const endDate = input.endDate ?? defaultEndDate(input.startDate);
  const rows: PreviewRow[] = [];
  // Rows reserve their own time, so later visits can't double-book earlier ones.
  const work: Ctx = { ...ctx, bookings: [...ctx.bookings] };
  const reserve = (row: PreviewRow) =>
    work.bookings.push({ id: `preview-${row.occurrence}`, groomerId: row.groomerId, date: row.date, startMin: row.startMin, endMin: row.startMin + input.totalMin, status: "booked" } as Booking);

  targetDates(input.startDate, endDate, input.weekday, input.intervalWeeks).forEach((target, i) => {
    const occurrence = i + 1;
    const ov = input.overrides?.[occurrence];
    const groomerId = ov?.groomerId ?? input.groomerId;
    const g = work.groomers.find((x) => x.id === groomerId);
    if (ov) {
      const c = classify(work, g, ov.date, ov.startMin, input.totalMin);
      const row: PreviewRow = { occurrence, targetDate: target, date: ov.date, startMin: ov.startMin, groomerId, status: c ? "unresolved" : "manual", conflict: c?.kind, reason: c ? c.reason : `Moved by hand to ${formatDate(ov.date)} ${formatTime(ov.startMin)}` };
      rows.push(row);
      if (!c) reserve(row);
      return;
    }
    const c = classify(work, g, target, input.startMin, input.totalMin);
    if (!c) {
      const row: PreviewRow = { occurrence, targetDate: target, date: target, startMin: input.startMin, groomerId, status: "clear" };
      rows.push(row);
      reserve(row);
      return;
    }
    const moved = g ? nearestFree(work, g, target, input.startMin, input.totalMin, input.startDate) : null;
    if (moved) {
      const row: PreviewRow = { occurrence, targetDate: target, date: moved.date, startMin: moved.startMin, groomerId, status: "moved", conflict: c.kind, reason: `${c.reason}, moved to ${formatDate(moved.date)} ${formatTime(moved.startMin)}` };
      rows.push(row);
      reserve(row);
    } else {
      rows.push({ occurrence, targetDate: target, date: target, startMin: input.startMin, groomerId, status: "unresolved", conflict: c.kind, reason: `${c.reason}, no free weekday nearby` });
    }
  });
  return rows;
}

export interface ReassignPlanRow {
  bookingId: string;
  date: string;
  startMin: number;
  fromGroomerId: string;
  toGroomerId: string | null;
  clash?: string;
}

/**
 * Plan moving bookings off a groomer (sick, leaving). Each booking goes to
 * `toGroomerId` if given and free, else the first available suitable groomer.
 * Bookings that can't be covered are flagged as clashes for a call.
 */
export function planReassignment(ctx: Ctx, bookings: Booking[], fromGroomerId: string, toGroomerId: string | null, skillsFor: (b: Booking) => SkillTag[]): ReassignPlanRow[] {
  const work: Ctx = { ...ctx, bookings: ctx.bookings.filter((b) => !bookings.some((x) => x.id === b.id)), groomers: ctx.groomers.filter((g) => g.id !== fromGroomerId) };
  const rows: ReassignPlanRow[] = [];
  for (const b of [...bookings].sort((a, c) => a.date.localeCompare(c.date) || a.startMin - c.startMin)) {
    const total = b.endMin - b.startMin;
    const skills = skillsFor(b);
    let to: Groomer | null = null;
    if (toGroomerId) {
      const g = work.groomers.find((x) => x.id === toGroomerId);
      if (g && hasSkills(g, skills) && groomerFree(work, g, b.date, b.startMin, total).ok) to = g;
    } else {
      to = firstAvailableGroomer(work, b.date, b.startMin, total, skills);
    }
    if (to) {
      rows.push({ bookingId: b.id, date: b.date, startMin: b.startMin, fromGroomerId, toGroomerId: to.id });
      work.bookings.push({ ...b, groomerId: to.id });
    } else {
      rows.push({ bookingId: b.id, date: b.date, startMin: b.startMin, fromGroomerId, toGroomerId: null, clash: toGroomerId ? "Chosen groomer isn't free or lacks the skills" : "No suitable groomer free: needs a call" });
    }
  }
  return rows;
}
