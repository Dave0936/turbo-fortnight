// Calendar helpers: salon-local dates, weekdays, Scottish bank holidays
// and closed-day reasons. Pure functions, safe in Workers and browsers.

import { dayPlural, type OpeningHours } from "./settings";
import { tenant } from "./tenant";
import type { ClosedDate, Groomer, Leave } from "./types";

/** Scottish bank holidays. 2027 list is the planned one in the build rules: confirm. */
export const scottishBankHolidays: { date: string; name: string }[] = [
  { date: "2026-01-01", name: "New Year's Day" },
  { date: "2026-01-02", name: "2nd January" },
  { date: "2026-04-03", name: "Good Friday" },
  { date: "2026-05-04", name: "Early May bank holiday" },
  { date: "2026-05-25", name: "Spring bank holiday" },
  { date: "2026-08-03", name: "Summer bank holiday" },
  { date: "2026-11-30", name: "St Andrew's Day" },
  { date: "2026-12-25", name: "Christmas Day" },
  { date: "2026-12-28", name: "Boxing Day (substitute day)" },
  { date: "2027-01-01", name: "New Year's Day" },
  { date: "2027-01-04", name: "2nd January (substitute day)" },
  { date: "2027-03-26", name: "Good Friday" },
  { date: "2027-05-03", name: "Early May bank holiday" },
  { date: "2027-05-31", name: "Spring bank holiday" },
  { date: "2027-08-02", name: "Summer bank holiday" },
  { date: "2027-11-30", name: "St Andrew's Day" },
  { date: "2027-12-27", name: "Christmas Day (substitute day)" },
  { date: "2027-12-28", name: "Boxing Day (substitute day)" },
];

const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function parts(date: string): [number, number, number] {
  const [y, m, d] = date.split("-").map(Number);
  return [y, m, d];
}

function toUTC(date: string): Date {
  const [y, m, d] = parts(date);
  return new Date(Date.UTC(y, m - 1, d));
}

function fromUTC(dt: Date): string {
  return dt.toISOString().slice(0, 10);
}

export function addDays(date: string, n: number): string {
  const dt = toUTC(date);
  dt.setUTCDate(dt.getUTCDate() + n);
  return fromUTC(dt);
}

export function diffDays(a: string, b: string): number {
  return Math.round((toUTC(a).getTime() - toUTC(b).getTime()) / 86400000);
}

/** ISO weekday: 1 = Monday ... 7 = Sunday. */
export function isoWeekday(date: string): number {
  const d = toUTC(date).getUTCDay();
  return d === 0 ? 7 : d;
}

export function isWeekend(date: string): boolean {
  return isoWeekday(date) >= 6;
}

export function startOfWeek(date: string): string {
  return addDays(date, 1 - isoWeekday(date));
}

/** "Mon 21 Dec" */
export function formatDate(date: string, withYear = false): string {
  const dt = toUTC(date);
  const s = `${DOW[dt.getUTCDay()]} ${dt.getUTCDate()} ${MON[dt.getUTCMonth()]}`;
  return withYear ? `${s} ${dt.getUTCFullYear()}` : s;
}

export function formatMonthYear(date: string): string {
  const dt = toUTC(date);
  return `${["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][dt.getUTCMonth()]} ${dt.getUTCFullYear()}`;
}

export function dowShort(date: string): string {
  return DOW[toUTC(date).getUTCDay()];
}

export function dayOfMonth(date: string): number {
  return toUTC(date).getUTCDate();
}

export { formatTime } from "./time";

export function parseTime(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + (m || 0);
}

export function formatDuration(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m}m`;
  return m ? `${h}h ${m}m` : `${h}h`;
}

/** Current salon-local date and minute, from an instant. */
export function salonNow(at: Date = new Date()): { date: string; minute: number } {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: tenant.timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const p = Object.fromEntries(fmt.formatToParts(at).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, minute: Number(p.hour) * 60 + Number(p.minute) };
}

/** Converts a salon-local date + minute to a UTC instant (handles BST). */
export function salonInstant(date: string, minute: number): Date {
  const [y, m, d] = parts(date);
  const guess = new Date(Date.UTC(y, m - 1, d, Math.floor(minute / 60), minute % 60));
  const local = salonNow(guess);
  const offsetMin = diffDays(local.date, date) * 1440 + local.minute - minute;
  return new Date(guess.getTime() - offsetMin * 60000);
}

export function bankHoliday(date: string): string | null {
  return scottishBankHolidays.find((b) => b.date === date)?.name ?? null;
}

/** Why the salon is shut on a date, or null if open. */
export function salonClosedReason(date: string, closed: ClosedDate[], hours: OpeningHours): string | null {
  if (isWeekend(date)) return "Closed weekends";
  if (!hours.days.includes(isoWeekday(date))) return `Closed ${dayPlural(isoWeekday(date))}`;
  const extra = closed.find((c) => c.date === date);
  if (extra?.kind === "open_override") return null;
  if (extra) return extra.reason;
  const bh = bankHoliday(date);
  if (bh) return `${bh} (bank holiday)`;
  return null;
}

/** "Closed Mondays." or "Closed: Staff training." */
export const closedLine = (reason: string): string => (reason.startsWith("Closed ") ? `${reason}.` : `Closed: ${reason}.`);

/** Leave that covers a date for a groomer, if any. */
export function leaveOn(groomerId: string, date: string, leave: Leave[]): Leave | undefined {
  return leave.find((l) => l.groomerId === groomerId && l.from <= date && l.to >= date);
}

/** Working window for a groomer on a date, or a reason they're unavailable. */
export function groomerWindow(
  g: Groomer,
  date: string,
  leave: Leave[],
  hours: OpeningHours,
): { ok: true; startMin: number; endMin: number; partial?: Leave } | { ok: false; reason: string } {
  if (!g.active) return { ok: false, reason: `${g.name} is no longer active` };
  if (!g.working.days.includes(isoWeekday(date))) return { ok: false, reason: `${g.name} doesn't work ${dowShort(date)}s` };
  const l = leaveOn(g.id, date, leave);
  const startMin = Math.max(g.working.startMin, hours.openMin);
  const endMin = Math.min(g.working.endMin, hours.closeMin);
  if (l && l.startMin == null) {
    const what = l.kind === "sick" ? "off sick" : l.kind === "holiday" ? "on leave" : "unavailable";
    return { ok: false, reason: `${g.name} ${what} on ${formatDate(date)}` };
  }
  return { ok: true, startMin, endMin, partial: l };
}

export function rangeDates(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}
