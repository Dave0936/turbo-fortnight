/**
 * What the app's server sends and accepts. The website books through the same
 * contract. It keeps the grooming app's conventions: days are "YYYY-MM-DD" in
 * Europe/London, times are minutes after midnight, money is pence.
 *
 * Marked NEW where the grooming app has nothing equivalent yet.
 */
import type { PatchTest, PatchTestStatus } from "./patch-test";
import type { HeldBy } from "./cancellation";

export type StylistTier = "colour-master" | "senior" | "apprentice";

export type ServiceDto = {
  id: string;
  name: string;
  category: "cut" | "balayage" | "colour" | "bridal" | "model";
  note: string;
  /** Null until the salon sets it, and shown as "From £X". */
  fromPence: number | null;
  requiresPatchTest: boolean;
  /** NEW. The stylist is free again while colour develops. */
  segments: { handsOnMin: number; developingMin: number; finishMin: number };
  tiers: StylistTier[];
  bookableOnline: boolean;
};

export type StylistDto = {
  id: string;
  firstName: string;
  tier: StylistTier;
  /** Only what the salon has confirmed this person holds. */
  colourMasterWith: ("Goldwell" | "Wella" | "Schwarzkopf")[];
  mentorId: string | null;
};

/** NEW. Opening hours per day: the grooming app has one pair for the whole week. */
export type OpeningDay = { weekday: 0 | 1 | 2 | 3 | 4 | 5 | 6; openMin: number; closeMin: number };

export type PolicyDto = { version: number; inUseFrom: string; text: string };

/** GET /catalogue */
export type Catalogue = {
  services: ServiceDto[];
  stylists: StylistDto[];
  hours: OpeningDay[];
  policy: PolicyDto;
  depositPence: number | null;
  drinksOffered: boolean;
  dogsWelcome: boolean;
};

/**
 * GET /availability?serviceId&stylistId&tier&from&days&date&patchTestAt
 * Send a stylist, or a tier (NEW) for whoever in it is free. Without `from` the
 * list starts at the salon's today.
 */
export type Availability = {
  days: {
    date: string;
    closeMin: number;
    /** "needs-test": open, but outside the patch test sent in patchTestAt. */
    state: "open" | "full" | "needs-test";
  }[];
  date: string | null;
  slots: { startMin: number; stylistIds: string[] }[];
};

/** NEW. GET /patch-tests/availability */
export type PatchTestSlots = {
  walkIn: { date: string; untilMin: number } | null;
  slots: { date: string; startMin: number }[];
};

/** NEW. POST /patch-tests books a test with no appointment attached. */
export type PatchTestInput = {
  date: string;
  startMin: number;
  client: { firstName: string; lastName: string; mobile: string; email?: string };
};
export type PatchTestMade = { reference: string; date: string; startMin: number };

/** NEW. POST /holds keeps a time for ten minutes while a card is entered. */
export type HoldInput = {
  serviceId: string;
  stylistId: string | null;
  date: string;
  startMin: number;
  /** A hold this client already has, let go in the same step. */
  replaces: string | null;
};
export type Hold = { id: string; expiresAt: string };

/** NEW. POST /payments/intent. A SetupIntent takes nothing; a deposit is a PaymentIntent. */
export type IntentInput = { holdId: string; kind: "card" | "deposit" };
export type Intent = { id: string; clientSecret: string };

export type PatchTestChoice =
  | { kind: "not-needed" }
  /** Signed in, with a clear test that covers the visit. The server checks. */
  | { kind: "on-record" }
  | { kind: "book"; date: string; startMin: number }
  | { kind: "walk-in"; date: string }
  /** "I've had one": the salon looks, then confirms. */
  | { kind: "ask" };

/** POST /bookings */
export type BookingInput = {
  serviceId: string;
  stylistId: string | null;
  date: string;
  startMin: number;
  holdId: string | null;
  client: { firstName: string; lastName: string; mobile: string; email?: string };
  patchTest: PatchTestChoice;
  /** Must be true when the stylist is an apprentice. */
  mentorCheckSeen: boolean;
  drink: string | null;
  dog: boolean;
  notes: string;
  payment: { kind: "card" | "deposit"; intentId: string } | { kind: "by-phone" };
  /** The server stamps the time itself and keeps the version's text. */
  policyVersion: number;
};

export type BookingDto = {
  id: string;
  reference: string;
  /** "requested" when the salon has to check a patch test or take a card by phone. */
  status: "confirmed" | "requested";
  startsAt: string;
  endsAt: string;
  patchTest: { status: PatchTestStatus; test: PatchTest | null };
  held: HeldBy;
  policy: { version: number; acceptedAt: string };
};

/** 201 from POST /bookings. The token lets a guest see their own booking. */
export type BookingMade = { booking: BookingDto; token: string };

export type RefusalCode =
  | "slot-taken"
  | "hold-expired"
  | "patch-test-needed"
  | "patch-test-reaction"
  | "mentor-check-unseen"
  | "policy-changed"
  | "card-declined"
  | "outside-hours";

/** Every 4xx carries one of these, with words fit to show the client. */
export type Refusal = { code: RefusalCode; message: string };
