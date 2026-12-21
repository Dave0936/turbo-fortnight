import { time12 } from "./time";
import type { Reminder } from "./types";

/** How a reminder stands, for the family app. The screen keeps an unseen reminder for 2 hours. */
export function reminderStatus(r: Reminder, now: Date, calls: string): { text: string; done: boolean } {
  if (r.seen_at) return { text: `${calls} tapped Okay at ${time12(r.seen_at)}`, done: true };
  if (now.getTime() - Date.parse(r.sent_at) < 2 * 60 * 60_000) return { text: `Waiting for ${calls} to tap Okay`, done: false };
  return { text: "Not tapped, and now gone from the screen", done: false };
}
