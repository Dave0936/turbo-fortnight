import { addDays, SALON_ZONE, salonDay } from "@/lib/salon/patch-test";

/** The salon's clock. Days are "YYYY-MM-DD" and times are minutes after midnight. */
const wall = new Intl.DateTimeFormat("en-GB", {
  timeZone: SALON_ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

/** The instant at which the clock on the salon wall says this. */
export function salonInstant(day: string, minutes: number): Date {
  const [y, m, d] = day.split("-").map(Number);
  const guess = Date.UTC(y!, m! - 1, d!, 0, minutes);
  const part = Object.fromEntries(wall.formatToParts(guess).map((p) => [p.type, Number(p.value)]));
  const shown = Date.UTC(part.year!, part.month! - 1, part.day!, part.hour!, part.minute!);
  return new Date(guess - (shown - guess));
}

export const salonMinutes = (at: Date): number => {
  const part = Object.fromEntries(wall.formatToParts(at).map((p) => [p.type, Number(p.value)]));
  return part.hour! * 60 + part.minute!;
};

export const clock = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

export const minutesOf = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h! * 60 + m!;
};

const say = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...options }).format(new Date(`${day}T12:00Z`)).replace(",", "");

export const weekday = (day: string) => say(day, { weekday: "long" });
/** "Thu 21 Jan" */
export const shortDay = (day: string) => say(day, { weekday: "short", day: "numeric", month: "short" });
/** "Thursday 21 January" */
export const longDay = (day: string) => say(day, { weekday: "long", day: "numeric", month: "long" });
export const monthOf = (day: string) => say(day, { month: "long", year: "numeric" });

export { addDays, salonDay };
