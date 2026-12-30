import { closures, type OpeningDay } from "@/content/site";
import { addDays, clock, minutesOf, salonDay, salonInstant, salonMinutes, weekday } from "@/lib/clock";
import { covers } from "@/lib/salon/patch-test";

/** The hours for one date, or nothing if the salon is shut. */
const openOn = (hours: readonly OpeningDay[], date: string, shut: readonly string[]) =>
  shut.includes(date) ? undefined : hours.find((h) => h.day === weekday(date));

export type FlowDay = { date: string; closes: string; state: "open" | "full" | "needs-test" };
export type FlowTime = { value: string; label: string; stylistIds: string[] };
export type Times = { days: FlowDay[]; date: string | null; times: FlowTime[] };

/** A patch test the client could have: walk in that day, or come at a set time. */
export type TestOption = { value: string; date: string; startMin: number | null; label: string };

const LEAD_DAYS = 1;

/**
 * Days and parts of the day from the opening hours alone, for when no diary is
 * connected. It never shows a time as free, because nobody has checked.
 */
export function timesToAskFor(
  hours: readonly OpeningDay[],
  { from, date, testAt, count = 12, now = new Date(), shut = closures }: { from?: string | null; date?: string | null; testAt?: string | null; count?: number; now?: Date; shut?: readonly string[] },
): Times {
  const earliest = addDays(salonDay(now), LEAD_DAYS);
  const days: FlowDay[] = [];
  let day = from && from > earliest ? from : earliest;
  for (let i = 0; days.length < count && i < 60; i++, day = addDays(day, 1)) {
    const slot = openOn(hours, day, shut);
    if (!slot) continue;
    const start = salonInstant(day, minutesOf(slot.closes) - 60);
    days.push({ date: day, closes: slot.closes, state: !testAt || covers({ at: testAt }, start) ? "open" : "needs-test" });
  }
  const open = days.filter((d) => d.state === "open");
  const chosen = open.find((d) => d.date === date) ?? open[0] ?? null;
  const late = chosen && minutesOf(chosen.closes) > 18 * 60;
  return {
    days,
    date: chosen?.date ?? null,
    times: chosen
      ? [["morning", "Morning"], ["afternoon", "Afternoon"], ...(late ? [["evening", "Evening"]] : [])].map(([value, label]) => ({ value: value!, label: label!, stylistIds: [] }))
      : [],
  };
}

/** The next days a client can walk in for a patch test. */
export function walkInDays(hours: readonly OpeningDay[], now = new Date(), count = 4, shut: readonly string[] = closures): TestOption[] {
  const options: TestOption[] = [];
  let day = salonDay(now);
  for (let i = 0; options.length < count && i < 30; i++, day = addDays(day, 1)) {
    const slot = openOn(hours, day, shut);
    if (!slot || (i === 0 && salonMinutes(now) > minutesOf(slot.closes) - 15)) continue;
    options.push({ value: `walk:${day}`, date: day, startMin: null, label: i === 0 ? "Today" : "" });
  }
  return options;
}

/** The latest the chosen test could happen, so the 48 hours are never cut short. */
export function testInstant(option: Pick<TestOption, "date" | "startMin">, hours: readonly OpeningDay[]): string {
  const closes = hours.find((h) => h.day === weekday(option.date))?.closes ?? "20:00";
  return salonInstant(option.date, option.startMin ?? minutesOf(closes)).toISOString();
}

export function readTestOption(value: string): Pick<TestOption, "date" | "startMin"> | null {
  const match = /^(?:walk:(\d{4}-\d\d-\d\d)|slot:(\d{4}-\d\d-\d\d):(\d{1,4}))$/.exec(value);
  if (!match) return null;
  return match[1] ? { date: match[1], startMin: null } : { date: match[2]!, startMin: Number(match[3]) };
}

export const partOfDay = (minutes: number) => (minutes < 720 ? "Morning" : minutes < 1020 ? "Afternoon" : "Evening");
export { clock };
