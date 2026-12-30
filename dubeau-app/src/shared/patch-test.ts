/**
 * The patch-test rule, in one place. The app, its server and the website all
 * use this file, so no screen can be more lenient than another.
 *
 *   Colour can go on from 48 hours after a clear test until 3 weeks after it.
 *
 * Instants are ISO strings with an offset. Days are salon days in Europe/London,
 * so the last day counts in full, whatever time the test was done.
 */
export const SALON_ZONE = "Europe/London";
export const SETTLE_HOURS = 48;
export const VALID_DAYS = 21;

const HOUR = 3_600_000;

export type PatchTest = {
  id: string;
  /** When it was done, or when it is booked for. */
  at: string;
  /** Only "clear" ever unlocks colour. "pending" means nobody has recorded a result. */
  result: "booked" | "pending" | "clear" | "reaction";
  doneBy?: string;
};

/** What a client's record says today, whatever they are booking. */
export type PatchTestStatus = "none" | "booked" | "settling" | "to-check" | "clear" | "expired" | "reaction";

const dayIn = new Intl.DateTimeFormat("en-CA", {
  timeZone: SALON_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** "2027-01-21": the salon's date at an instant. */
export const salonDay = (at: string | number | Date): string => dayIn.format(new Date(at));

export function addDays(day: string, count: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d! + count)).toISOString().slice(0, 10);
}

/** The first instant and the last whole day a test covers. */
export function coverage(test: Pick<PatchTest, "at">): { from: Date; lastDay: string } {
  return {
    from: new Date(new Date(test.at).getTime() + SETTLE_HOURS * HOUR),
    lastDay: addDays(salonDay(test.at), VALID_DAYS),
  };
}

export function covers(test: Pick<PatchTest, "at">, appointment: string | Date): boolean {
  const start = new Date(appointment);
  const { from, lastDay } = coverage(test);
  return start >= from && salonDay(start) <= lastDay;
}

const newestFirst = (tests: readonly PatchTest[]) =>
  [...tests].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

export function statusOn(tests: readonly PatchTest[], now: string | Date): PatchTestStatus {
  if (tests.some((t) => t.result === "reaction")) return "reaction";
  // A clear test still counts while the next one is already in the diary.
  if (tests.some((t) => t.result === "clear" && covers(t, now))) return "clear";
  const [latest] = newestFirst(tests);
  if (!latest) return "none";
  if (latest.result === "booked") return "booked";
  const { from, lastDay } = coverage(latest);
  if (salonDay(now) > lastDay) return "expired";
  if (new Date(now) < from) return "settling";
  return "to-check";
}

export type Gate =
  /** Go ahead. "booked" still needs a clear result recorded before colour goes on. */
  | { open: true; because: "not-needed" | "clear" | "booked" | "override" }
  | { open: false; because: "none" | "too-soon" | "expired" | "reaction" };

/**
 * May this appointment be confirmed? A closed gate is never the end of the road:
 * the client books a test or asks the salon to check. But it is never skipped.
 */
export function patchTestGate(input: {
  needsPatchTest: boolean;
  appointment: string | Date;
  tests: readonly PatchTest[];
  /** A logged staff override for this one visit. It never outranks a reaction. */
  overridden?: boolean;
}): Gate {
  const { needsPatchTest, appointment, tests, overridden } = input;
  if (!needsPatchTest) return { open: true, because: "not-needed" };
  if (tests.some((t) => t.result === "reaction")) return { open: false, because: "reaction" };
  const covering = tests.filter((t) => covers(t, appointment));
  if (covering.some((t) => t.result === "clear")) return { open: true, because: "clear" };
  if (covering.length) return { open: true, because: "booked" };
  if (overridden) return { open: true, because: "override" };
  const [latest] = newestFirst(tests);
  if (!latest) return { open: false, because: "none" };
  return { open: false, because: new Date(appointment) < coverage(latest).from ? "too-soon" : "expired" };
}

/** On the day, the only question is whether a clear result covers this visit. */
export function colourMayStart(input: Parameters<typeof patchTestGate>[0]): boolean {
  const gate = patchTestGate(input);
  // An override also covers a test that was booked but never recorded.
  return gate.open && (gate.because !== "booked" || input.overridden === true);
}
