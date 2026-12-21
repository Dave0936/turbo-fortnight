import { time12 } from "./time";
import type { Reminder } from "./types";

/** How long a reminder stays on the living-room screen. No tap is needed: it goes by itself. */
export const REMINDER_SHOW_MS = 30 * 60_000;

/** How a reminder stands, for the family app. */
export function reminderStatus(r: Reminder, now: Date, calls: string): { text: string; done: boolean } {
  if (r.seen_at) return { text: `${calls} tapped Got it at ${time12(r.seen_at)}`, done: true };
  if (now.getTime() - Date.parse(r.sent_at) < REMINDER_SHOW_MS) return { text: `On ${calls}'s screen now`, done: false };
  return { text: `Was on ${calls}'s screen for 30 minutes`, done: true };
}
