import { addDays, salonInstant, salonNow } from "../../shared/calendar";
import { reminderDays } from "../../shared/messages";
import { dayAndTime, visitDetails } from "../../shared/status";
import type { Env } from "../env";
import type { Repository } from "../repo/types";
import { tellClient } from "./notify";
import { loadSalon } from "./settings";

/**
 * At most this many reminders per run (the cron runs every 15 minutes; the
 * rest go out on the next run). Keeps a run well inside D1's free-plan cap
 * of 50 queries per invocation: seven lookups up front, then one write each.
 */
export const REMINDERS_PER_RUN = 30;

/**
 * Sends each visit's reminder once it's the owner's chosen number of days away.
 * Nobody gets two for the same day and time: the outbox says who's been told.
 * Somebody who booked later than that has only just had their confirmation.
 */
export async function sendDueReminders(env: Env, repo: Repository, at = new Date()): Promise<number> {
  const salon = await loadSalon(repo);
  const days = reminderDays(salon.messages);
  if (!days) return 0;
  const today = salonNow(at).date;
  const window = at.getTime() + days * 24 * 3600_000;
  const candidates = (await repo.bookings.between(today, addDays(today, days + 1))).filter((b) => b.status === "booked");
  const seriesById = new Map((await repo.series.list()).map((s) => [s.id, s]));
  const due = candidates.filter((b) => {
    const t = salonInstant(b.date, b.startMin).getTime();
    const justBooked = Date.parse(b.createdAt) > t - days * 24 * 3600_000;
    return t >= at.getTime() && t <= window && !justBooked && !(b.seriesId && seriesById.get(b.seriesId)?.reminders48h === false);
  });
  if (!due.length) return 0;
  const reminded = await repo.outbox.list({ kind: "reminder_48h" });
  const [clients, dogs, groomers] = await Promise.all([repo.clients.list(), repo.dogs.list(), repo.groomers.list()]);
  const clientById = new Map(clients.map((c) => [c.id, c]));
  const dogById = new Map(dogs.map((d) => [d.id, d]));
  let sent = 0;
  for (const b of due) {
    if (sent >= REMINDERS_PER_RUN) break;
    // The words always have the day and time in, so a visit that's been moved since gets a new one.
    if (reminded.some((m) => m.bookingId === b.id && m.body.includes(dayAndTime(b)))) continue;
    const client = clientById.get(b.clientId);
    const dog = dogById.get(b.dogId);
    if (!client || !dog) continue;
    await tellClient(env, repo, salon, client, "reminder", visitDetails(salon, b, dog, groomers.find((g) => g.id === b.groomerId)), { kind: "reminder_48h", bookingId: b.id });
    sent++;
  }
  return sent;
}
