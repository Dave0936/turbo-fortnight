import { addDays, formatDate, formatTime, salonInstant, salonNow } from "../../shared/calendar";
import { getPackage, tenant } from "../../shared/tenant";
import type { Env } from "../env";
import type { Repository } from "../repo/types";
import { notify } from "./notify";

/** Sends one reminder per booking once it is within 48 hours. Idempotent via the outbox. */
export async function sendDueReminders(env: Env, repo: Repository, at = new Date()): Promise<number> {
  const today = salonNow(at).date;
  const window = at.getTime() + tenant.booking.reminderHoursBefore * 3600_000;
  const candidates = (await repo.bookings.between(today, addDays(today, 3))).filter((b) => b.status === "booked");
  const seriesById = new Map((await repo.series.list()).map((s) => [s.id, s]));
  let sent = 0;
  for (const b of candidates) {
    const t = salonInstant(b.date, b.startMin).getTime();
    if (t < at.getTime() || t > window) continue;
    if (b.seriesId && seriesById.get(b.seriesId)?.reminders48h === false) continue;
    const already = await repo.outbox.list({ bookingId: b.id, kind: "reminder_48h" });
    if (already.length) continue;
    const [client, dog] = await Promise.all([repo.clients.get(b.clientId), repo.dogs.get(b.dogId)]);
    if (!client || !dog) continue;
    await notify(env, repo, {
      channel: "sms",
      to: client.mobile,
      kind: "reminder_48h",
      bookingId: b.id,
      body: `Reminder: ${dog.name}'s ${getPackage(b.packageId).name.toLowerCase()} is ${formatDate(b.date)} at ${formatTime(b.startMin)}, Doggywood, Unit 4a Craigshill Mall. Need to move it? Call ${tenant.phone.display}.`,
    });
    sent++;
  }
  return sent;
}
