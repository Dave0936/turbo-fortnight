// All times are shown in UK time, whatever the device's clock zone.
export const TZ = "Europe/London";

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: TZ, ...opts });

/** "1:35 PM" — 12-hour, used on the living-room screen. */
export function time12(d: Date | string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "numeric", minute: "2-digit", hour12: true })
    .format(new Date(d))
    .replace(/\s?(am|pm)$/i, (m) => " " + m.trim().toUpperCase());
}

/** "13:35" — 24-hour, used on phones. */
export function time24(d: Date | string): string {
  return fmt({ hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(d));
}

export function weekday(d: Date): string {
  return fmt({ weekday: "long" }).format(d);
}

/** "Thursday 17 December" */
export function longDate(d: Date): string {
  return fmt({ weekday: "long", day: "numeric", month: "long" }).format(d);
}

export function londonHour(d: Date): number {
  return Number(fmt({ hour: "2-digit", hour12: false }).format(d)) % 24;
}

/** Minutes since midnight, UK time. */
export function londonMinutes(d: Date): number {
  const [h, m] = fmt({ hour: "2-digit", minute: "2-digit", hour12: false }).format(d).split(":").map(Number);
  return (h % 24) * 60 + m;
}

/** "YYYY-MM-DD" for the UK day. */
export function londonDateKey(d: Date): string {
  return fmt({ year: "numeric", month: "2-digit", day: "2-digit" }).format(d).split("/").reverse().join("-");
}

export function partOfDay(d: Date): string {
  const h = londonHour(d);
  if (h < 5) return "Night";
  if (h < 12) return "Morning";
  if (h < 17) return "Afternoon";
  if (h < 21) return "Evening";
  return "Night";
}

/** "Tuesday Afternoon" */
export function dayAnchor(d: Date): string {
  return `${weekday(d)} ${partOfDay(d)}`;
}

export function isSameLondonDay(a: Date | string, b: Date | string): boolean {
  const f = fmt({ year: "numeric", month: "2-digit", day: "2-digit" });
  return f.format(new Date(a)) === f.format(new Date(b));
}

/** "4 hours 25 mins", "45 mins", "a moment" */
export function untilText(from: Date, to: Date | string): string {
  const mins = Math.round((new Date(to).getTime() - from.getTime()) / 60000);
  if (mins <= 1) return "a moment";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  const hs = h ? `${h} hour${h === 1 ? "" : "s"}` : "";
  const ms = m ? `${m} min${m === 1 ? "" : "s"}` : "";
  return [hs, ms].filter(Boolean).join(" ");
}

/**
 * Builds a UTC instant for "today at hh:mm in London". Used by the demo seed so the
 * story always reads as today.
 */
export function londonToday(hh: number, mm: number, base = new Date()): Date {
  const ymd = fmt({ year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(base);
  const get = (t: string) => Number(ymd.find((p) => p.type === t)!.value);
  const guess = new Date(Date.UTC(get("year"), get("month") - 1, get("day"), hh, mm));
  // Correct for the London offset on that date (GMT or BST).
  const shownHour = londonHour(guess);
  const offset = (shownHour - hh + 24) % 24; // 0 in winter, 1 in summer
  return new Date(guess.getTime() - offset * 3600_000);
}

export function toLocalInputValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const p = fmt({ year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(d);
  const g = (t: string) => p.find((x) => x.type === t)!.value;
  return `${g("year")}-${g("month")}-${g("day")}T${g("hour")}:${g("minute")}`;
}

/** Reads a datetime-local value as London time. */
export function fromLocalInputValue(v: string): string | null {
  if (!v) return null;
  const [date, t] = v.split("T");
  const [y, mo, d] = date.split("-").map(Number);
  const [hh, mm] = t.split(":").map(Number);
  return londonToday(hh, mm, new Date(Date.UTC(y, mo - 1, d, 12))).toISOString();
}

/** "Tuesday, 15 Dec" — the family timeline date line. */
export function shortDate(d: Date): string {
  const f = fmt({ weekday: "long", day: "numeric", month: "short" }).formatToParts(d);
  const get = (t: string) => f.find((p) => p.type === t)?.value ?? "";
  return `${get("weekday")}, ${get("day")} ${get("month")}`;
}

/**
 * Which day a future time falls on, in words for the living-room screen: "" for today,
 * then "tomorrow", "on Friday" within the week, or "on 28 Dec". Never a count of hours past today.
 */
export function dayWords(from: Date, to: Date | string): string {
  const t = new Date(to);
  if (isSameLondonDay(from, t)) return "";
  const tomorrow = new Date(from.getTime() + 24 * 3600 * 1000);
  if (isSameLondonDay(tomorrow, t)) return "tomorrow";
  if (t.getTime() - from.getTime() < 6 * 24 * 3600 * 1000) return `on ${weekday(t)}`;
  return `on ${t.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Europe/London" })}`;
}
