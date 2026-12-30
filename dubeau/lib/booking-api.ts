import "server-only";
import type {
  Availability, BookingInput, BookingMade, Catalogue, Hold, HoldInput, Intent, IntentInput, PatchTestInput, PatchTestMade, PatchTestSlots, Refusal,
} from "@/lib/salon/contract";

/**
 * The booking app's server, spoken to from here so its address and key never
 * reach the browser. Without BOOKING_API_URL the page takes requests instead.
 */
const base = process.env.BOOKING_API_URL?.replace(/\/$/, "");
export const live = Boolean(base);

/** The server said no, in words fit to show. */
export class Refused extends Error {
  constructor(readonly refusal: Refusal) {
    super(refusal.message);
  }
}

async function call<T>(path: string, body?: unknown): Promise<T> {
  const key = process.env.BOOKING_API_KEY;
  const response = await fetch(base + path, {
    method: body === undefined ? "GET" : "POST",
    headers: { accept: "application/json", ...(body !== undefined && { "content-type": "application/json" }), ...(key && { authorization: `Bearer ${key}` }) },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (response.ok) return response.json() as Promise<T>;
  const reply = (await response.json().catch(() => null)) as Partial<Refusal> | null;
  if (response.status < 500 && reply?.code && reply.message) throw new Refused(reply as Refusal);
  throw new Error(`Booking server answered ${response.status} to ${path.split("?")[0]}`);
}

const query = (values: Record<string, string | number | null | undefined>) =>
  new URLSearchParams(Object.entries(values).flatMap(([k, v]) => (v === null || v === undefined || v === "" ? [] : [[k, String(v)]]))).toString();

export const api = {
  catalogue: () => call<Catalogue>("/catalogue"),
  availability: (q: { serviceId: string; tier?: string | null; from?: string | null; days: number; date?: string | null; patchTestAt?: string | null }) => call<Availability>(`/availability?${query(q)}`),
  patchTests: () => call<PatchTestSlots>("/patch-tests/availability"),
  bookPatchTest: (input: PatchTestInput) => call<PatchTestMade>("/patch-tests", input),
  hold: (input: HoldInput) => call<Hold>("/holds", input),
  intent: (input: IntentInput) => call<Intent>("/payments/intent", input),
  book: (input: BookingInput) => call<BookingMade>("/bookings", input),
};
