import { addDays, formatDate, formatTime, salonInstant, salonNow } from "../../shared/calendar";
import { packageOf } from "../../shared/settings";
import { tenant } from "../../shared/tenant";
import type { Env } from "../env";
import type { Repository } from "../repo/types";
import { notify } from "./notify";
import { loadSalon } from "./settings";

/**
 * At most this many reminders per run (the cron runs every 15 minutes; the
 * rest go out on the next run). Keeps a run well inside D1's free-plan cap
 * of 50 queries per invocation: six lookups up front, then one write each.
 */
export const REMINDERS_PER_RUN = 30;

/** Sends one reminder per booking once it is within 48 hours. Idempotent via the outbox. */
export async function sendDueReminders(env: Env, repo: Repository, at = new Date()): Promise<number> {
  const today = salonNow(at).date;
  const window = at.getTime() + tenant.booking.reminderHoursBefore * 3600_000;
  const candidates = (await repo.bookings.between(today, addDays(today, 3))).filter((b) => b.status === "booked");
  const seriesById = new Map((await repo.series.list()).map((s) => [s.id, s]));
  const due = candidates.filter((b) => {
    const t = salonInstant(b.date, b.startMin).getTime();
    return t >= at.getTime() && t <= window && !(b.seriesId && seriesById.get(b.seriesId)?.reminders48h === false);
  });
  if (!due.length) return 0;
  const reminded = new Set((await repo.outbox.list({ kind: "reminder_48h" })).map((m) => m.bookingId));
  const [salon, clients, dogs] = await Promise.all([loadSalon(repo), repo.clients.list(), repo.dogs.list()]);
  const clientById = new Map(clients.map((c) => [c.id, c]));
  const dogById = new Map(dogs.map((d) => [d.id, d]));
  let sent = 0;
  for (const b of due) {
    if (sent >= REMINDERS_PER_RUN) break;
    if (reminded.has(b.id)) continue;
    const client = clientById.get(b.clientId);
    const dog = dogById.get(b.dogId);
    if (!client || !dog) continue;
    await notify(env, repo, {
      channel: "sms",
      to: client.mobile,
      kind: "reminder_48h",
      bookingId: b.id,
      body: `Reminder: ${dog.name}'s ${packageOf(salon, b.packageId).name.toLowerCase()} is ${formatDate(b.date)} at ${formatTime(b.startMin)}, Doggywood, Unit 4a Craigshill Mall. Need to move it? Call ${tenant.phone.display}.`,
    });
    sent++;
  }
  return sent;
}
