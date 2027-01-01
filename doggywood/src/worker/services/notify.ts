// SMS / email delivery. Uses Twilio (SMS) and Resend (email) over fetch
// when their keys are set; otherwise messages are recorded in the outbox
// as "mocked" so previews show exactly what would have been sent.

import type { Env } from "../env";
import type { Repository } from "../repo/types";
import type { OutboxMessage } from "../../shared/types";

type Msg = Omit<OutboxMessage, "id" | "status" | "createdAt" | "error">;

async function sendSms(env: Env, to: string, body: string): Promise<void> {
  const auth = btoa(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`);
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`, {
    method: "POST",
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ To: to, From: env.TWILIO_FROM!, Body: body }),
  });
  if (!res.ok) throw new Error(`Twilio ${res.status}: ${await res.text()}`);
}

async function sendEmail(env: Env, to: string, subject: string, body: string): Promise<void> {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env.EMAIL_FROM, to, subject, text: body }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
}

export async function notify(env: Env, repo: Repository, msg: Msg): Promise<OutboxMessage> {
  const row: OutboxMessage = { ...msg, id: crypto.randomUUID(), status: "queued", createdAt: new Date().toISOString() };
  try {
    if (msg.channel === "sms" && env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_FROM) {
      await sendSms(env, msg.to, msg.body);
      row.status = "sent";
    } else if (msg.channel === "email" && env.RESEND_API_KEY && env.EMAIL_FROM) {
      await sendEmail(env, msg.to, msg.subject ?? "Doggywood Pet Grooming", msg.body);
      row.status = "sent";
    } else {
      row.status = "mocked";
    }
  } catch (e) {
    row.status = "failed";
    row.error = (e as Error).message;
  }
  await repo.outbox.insert(row);
  return row;
}
