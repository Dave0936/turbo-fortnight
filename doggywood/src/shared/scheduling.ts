// Slot length, pricing and availability. Used by the API (authoritative)
// and the web app (for instant previews).

import { packageOf, sizeOf, type OpeningHours, type SalonSettings } from "./settings";
import { tenant } from "./tenant";
import { formatDate, formatTime, groomerWindow, salonClosedReason, addDays, salonNow } from "./calendar";
import type { Booking, ClosedDate, CoatCondition, Groomer, Leave, SizeTier, SkillTag, Temperament } from "./types";

export interface DogFactors {
  size: SizeTier;
  temperament: Temperament[];
  coat: CoatCondition;
}

export const defaultFactors: DogFactors = { size: "medium", temperament: [], coat: "good" };

export interface SlotPlan {
  groomMin: number; // package + size uplift + add-ons + matting time
  bufferMin: number; // turnaround buffer + temperament extra
  totalMin: number;
  extraTimeReason?: string;
}

export function planDuration(s: SalonSettings, packageId: string, f: DogFactors, addOnIds: string[] = []): SlotPlan {
  const pkg = packageOf(s, packageId);
  const { gapMin, extraMin, extraFor } = s.rules;
  let groomMin = pkg.durationMin;
  if (pkg.sizeScales) groomMin += sizeOf(s, f.size).extraMin;
  groomMin += addOnIds.reduce((n, id) => n + (s.addOns.find((a) => a.id === id)?.durationMin ?? 0), 0);
  if (f.coat === "matted") groomMin += s.matting.minutes;
  const extra = f.temperament.filter((t) => extraFor.includes(t));
  const bufferMin = gapMin + (extra.length ? extraMin : 0);
  return {
    groomMin,
    bufferMin,
    totalMin: groomMin + bufferMin,
    extraTimeReason: extra.length && extraMin ? `${extra.map(cap).join(", ")}: extra ${extraMin}m` : undefined,
  };
}

export function priceFor(s: SalonSettings, packageId: string, f: DogFactors, addOnIds: string[] = []): Booking["price"] {
  const pkg = packageOf(s, packageId);
  const base = pkg.basePrice;
  const sizeUplift = pkg.sizeScales ? sizeOf(s, f.size).extraPrice : 0;
  const addOnTotal = addOnIds.reduce((n, id) => n + (s.addOns.find((a) => a.id === id)?.price ?? 0), 0);
  const matting = f.coat === "matted" ? s.matting.price : 0;
  const total = base + sizeUplift + addOnTotal + matting;
  const deposit = s.policy.depositEnabled ? Math.min(s.policy.depositAmount, total) : 0;
  return { base, sizeUplift, addOns: addOnTotal, matting, total, deposit };
}

export function formatMoney(pence: number): string {
  return `£${(pence / 100).toFixed(pence % 100 ? 2 : 0)}`;
}

export function requiredSkills(salon: SalonSettings, packageId: string, f: DogFactors): SkillTag[] {
  const pkg = packageOf(salon, packageId);
  const s = new Set<SkillTag>(pkg.requiresSkills ?? []);
  const bySize = sizeOf(salon, f.size).needsSkill;
  if (bySize) s.add(bySize);
  for (const t of f.temperament) for (const k of tenant.booking.skillsForTemperament[t] ?? []) s.add(k);
  // A skill the owner has removed can't be asked for.
  return [...s].filter((k) => salon.skills.some((x) => x.id === k));
}

/** Skills that make a groomer a better match (preferred, not required). */
export function preferredSkills(f: DogFactors): SkillTag[] {
  const s: SkillTag[] = [];
  if (f.temperament.includes("nervous")) s.push("nervous_dogs");
  if (f.temperament.includes("first_groom")) s.push("puppies");
  return s;
}

export interface Ctx {
  salon: SalonSettings;
  groomers: Groomer[];
  leave: Leave[];
  closed: ClosedDate[];
  bookings: Booking[]; // existing bookings (any status; cancelled are ignored)
}

/** Whether a booking still takes up its groomer's time. */
export const blocking = (b: Pick<Booking, "status">) => b.status !== "cancelled" && b.status !== "no_show";

export function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

/** Can this groomer take [startMin, startMin+totalMin) on date? Returns a reason when not. */
export function groomerFree(
  ctx: Ctx,
  g: Groomer,
  date: string,
  startMin: number,
  totalMin: number,
  ignoreBookingIds: string[] = [],
): { ok: true } | { ok: false; reason: string; clash?: Booking } {
  const closed = salonClosedReason(date, ctx.closed, ctx.salon.hours);
  if (closed) return { ok: false, reason: closed };
  const w = groomerWindow(g, date, ctx.leave, ctx.salon.hours);
  if (!w.ok) return { ok: false, reason: w.reason };
  const endMin = startMin + totalMin;
  if (startMin < w.startMin || endMin > w.endMin) return { ok: false, reason: `Outside ${g.name}'s hours (${formatTime(w.startMin)}–${formatTime(w.endMin)})` };
  if (w.partial && w.partial.startMin != null && w.partial.endMin != null && overlaps(startMin, endMin, w.partial.startMin, w.partial.endMin))
    return { ok: false, reason: `${g.name} unavailable ${formatTime(w.partial.startMin)}–${formatTime(w.partial.endMin)}` };
  const clash = ctx.bookings.find(
    (b) => blocking(b) && b.groomerId === g.id && b.date === date && !ignoreBookingIds.includes(b.id) && overlaps(startMin, endMin, b.startMin, b.endMin),
  );
  if (clash) return { ok: false, reason: `Clashes with an existing booking at ${formatTime(clash.startMin)}`, clash };
  return { ok: true };
}

export function hasSkills(g: Groomer, skills: SkillTag[]): boolean {
  return skills.every((s) => g.skills.includes(s));
}

/**
 * "Any groomer": the first free, active groomer with the required skills.
 * Preferred skills rank first, then the groomer with the lightest day (spreads work).
 */
export function firstAvailableGroomer(
  ctx: Ctx,
  date: string,
  startMin: number,
  totalMin: number,
  required: SkillTag[],
  preferred: SkillTag[] = [],
  ignoreBookingIds: string[] = [],
): Groomer | null {
  const load = (g: Groomer) => ctx.bookings.filter((b) => blocking(b) && b.groomerId === g.id && b.date === date).reduce((s, b) => s + b.endMin - b.startMin, 0);
  const candidates = ctx.groomers
    .filter((g) => g.active && hasSkills(g, required))
    .filter((g) => groomerFree(ctx, g, date, startMin, totalMin, ignoreBookingIds).ok)
    .sort((a, b) => preferred.filter((s) => b.skills.includes(s)).length - preferred.filter((s) => a.skills.includes(s)).length || load(a) - load(b) || a.name.localeCompare(b.name));
  return candidates[0] ?? null;
}

export interface Slot {
  startMin: number;
  label: string;
  available: boolean;
  groomerIds: string[]; // groomers free at this time
}

/** Start times for a date: every step from opening until the slot still ends by closing. */
export function slotsFor(
  ctx: Ctx,
  date: string,
  totalMin: number,
  opts: { groomerId?: string | null; required?: SkillTag[]; now?: { date: string; minute: number } } = {},
): Slot[] {
  const { openMin, closeMin } = ctx.salon.hours;
  const step = tenant.booking.slotStepMin;
  const now = opts.now ?? salonNow();
  const pool = ctx.groomers.filter((g) => g.active && (!opts.groomerId || g.id === opts.groomerId) && hasSkills(g, opts.required ?? []));
  const out: Slot[] = [];
  for (let t = openMin; t + totalMin <= closeMin; t += step) {
    const past = date < now.date || (date === now.date && t <= now.minute + 30);
    const free = past ? [] : pool.filter((g) => groomerFree(ctx, g, date, t, totalMin).ok).map((g) => g.id);
    out.push({ startMin: t, label: formatTime(t), available: free.length > 0, groomerIds: free });
  }
  return out;
}

export interface DayInfo {
  date: string;
  closedReason: string | null;
  available: boolean;
}

export function daysFrom(ctx: Ctx, from: string, count: number, totalMin: number, opts: Parameters<typeof slotsFor>[3] = {}): DayInfo[] {
  const out: DayInfo[] = [];
  for (let i = 0; i < count; i++) {
    const date = addDays(from, i);
    const closedReason = salonClosedReason(date, ctx.closed, ctx.salon.hours);
    out.push({ date, closedReason, available: !closedReason && slotsFor(ctx, date, totalMin, opts).some((s) => s.available) });
  }
  return out;
}

/** Next bookable weekday slot from now (for "Closed weekends · Next slot Mon 09:30"). */
export function nextAvailableSlot(
  ctx: Ctx,
  totalMin: number,
  opts: Parameters<typeof slotsFor>[3] & { horizonDays?: number } = {},
): { date: string; startMin: number; label: string } | null {
  const now = opts.now ?? salonNow();
  for (let i = 0; i < (opts.horizonDays ?? 60); i++) {
    const date = addDays(now.date, i);
    if (salonClosedReason(date, ctx.closed, ctx.salon.hours)) continue;
    const s = slotsFor(ctx, date, totalMin, { ...opts, now }).find((x) => x.available);
    if (s) return { date, startMin: s.startMin, label: `${formatDate(date)}, ${s.label}` };
  }
  return null;
}

/** Is the salon open right now? */
export function openNow(closed: ClosedDate[], hours: OpeningHours, at: Date = new Date()): boolean {
  const n = salonNow(at);
  return !salonClosedReason(n.date, closed, hours) && n.minute >= hours.openMin && n.minute < hours.closeMin;
}

/** "Closed weekends · Next weekday slot Mon 21 Dec, 09:30" style messaging. */
export function closedMessage(closed: ClosedDate[], next: { date: string; startMin: number } | null, hours: OpeningHours, at: Date = new Date()): string | null {
  const n = salonNow(at);
  const reason = salonClosedReason(n.date, closed, hours);
  const nextTxt = next ? `Next weekday slot ${formatDate(next.date)}, ${formatTime(next.startMin)}` : "Call us for the next slot";
  if (reason) return `${reason.startsWith("Closed ") ? reason : `Closed today: ${reason}`}. ${nextTxt}`;
  if (n.minute >= hours.closeMin) return `Closed for today. ${nextTxt}`;
  if (n.minute < hours.openMin) return `Opens at ${formatTime(hours.openMin)}. ${nextTxt}`;
  return null;
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, " ");
}
