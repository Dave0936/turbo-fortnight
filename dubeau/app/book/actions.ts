"use server";

import { bookingEmail, readBookingRequest, type FieldErrors } from "@/lib/booking-request";

export type BookingState =
  | { status: "idle" }
  | { status: "invalid"; errors: FieldErrors }
  /** The salon's system accepted the request. */
  | { status: "sent"; service: string }
  /** No system is connected: the client sends the email themselves. */
  | { status: "handoff"; service: string; email: string }
  /** A system is connected and did not accept the request. */
  | { status: "failed"; service: string; email: string };

export async function requestBooking(_: BookingState, form: FormData): Promise<BookingState> {
  const result = readBookingRequest(form);
  if (!result.ok) return { status: "invalid", errors: result.errors };

  const { request } = result;
  const service = request.service.name;

  // Hidden from people. Anything that fills it in is told what it wants to hear.
  if (form.get("website")) return { status: "sent", service };

  const email = bookingEmail(request);
  const webhook = process.env.BOOKING_WEBHOOK_URL;
  if (!webhook) return { status: "handoff", service, email };

  try {
    const response = await fetch(webhook, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        service: request.service.id,
        serviceName: service,
        day: request.day,
        patchTest: request.patchTest,
        name: request.name,
        phone: request.phone,
        notes: request.notes,
        acceptedCancellationTerms: true,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`status ${response.status}`);
    return { status: "sent", service };
  } catch (error) {
    // The reason only: never the client's details.
    console.error("Booking webhook failed:", error instanceof Error ? error.message : "unknown");
    return { status: "failed", service, email };
  }
}
