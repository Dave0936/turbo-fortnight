/** Days and times the way the salon writes them, always on the Livingston clock. */
import { SALON_ZONE } from "./patch-test";

const piece = (at: string | Date, options: Intl.DateTimeFormatOptions) =>
  Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: SALON_ZONE, hourCycle: "h23", ...options })
      .formatToParts(new Date(at))
      .map((p) => [p.type, p.value]),
  ) as Record<string, string>;

/** "9 January" */
export function dayMonth(at: string | Date): string {
  const p = piece(at, { day: "numeric", month: "long" });
  return `${p.day} ${p.month}`;
}

/** "Saturday 9 January" */
export const longDay = (at: string | Date) => `${piece(at, { weekday: "long" }).weekday} ${dayMonth(at)}`;

/** "Sat 9 Jan" */
export const shortDay = (at: string | Date) =>
  `${piece(at, { weekday: "long" }).weekday!.slice(0, 3)} ${piece(at, { day: "numeric", month: "long" }).day} ${piece(at, { month: "long" }).month!.slice(0, 3)}`;

/** "January 2027" */
export function monthYear(at: string | Date): string {
  const p = piece(at, { month: "long", year: "numeric" });
  return `${p.month} ${p.year}`;
}

/** "17:30" */
export function clock(at: string | Date): string {
  const p = piece(at, { hour: "2-digit", minute: "2-digit" });
  return `${p.hour}:${p.minute}`;
}
