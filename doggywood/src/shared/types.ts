// Domain types shared by the Worker API and the web app.
// Dates are salon-local calendar dates "YYYY-MM-DD" (Europe/London);
// times are minutes after local midnight (09:00 = 540). This keeps slot
// maths free of time-zone bugs; the Supabase adapter maps to date + time columns.

import type { BookingTerms } from "./settings";

export type Role = "client" | "staff" | "owner" | "admin";

/** The id of one of the salon's dog sizes (SalonSettings.sizes). */
export type SizeTier = string;
export type CoatCondition = "good" | "tangles" | "matted";
export type Temperament =
  | "nervous"
  | "senior"
  | "rescue"
  | "reactive"
  | "first_groom"
  | "hates_ears";

export type GroomStatus =
  | "booked"
  | "checked_in"
  | "bathing"
  | "drying_styling"
  | "ready_for_collection"
  | "collected"
  | "cancelled"
  | "no_show";

export type BookingSource = "client" | "owner" | "series";

/** The id of one of the salon's groomer skills (SalonSettings.skills). */
export type SkillTag = string;

export interface Client {
  id: string;
  firstName: string;
  lastName: string;
  mobile: string; // E.164, e.g. +447700900123
  email?: string;
  userId?: string; // auth user, when the client has signed in
  /** Salon-only notes about the client (never shown to the client). */
  notes?: string;
  createdAt: string;
  /** Set when the owner removes the client. Everything above it that says who they were has been erased. */
  removedAt?: string;
}

export interface Dog {
  id: string;
  clientId: string;
  name: string;
  breed: string;
  sex?: "male" | "female";
  birthDate?: string;
  weightKg?: number;
  size: SizeTier;
  coatNotes?: string; // groomer's notes on the coat
  temperament: Temperament[];
  vaccinationNotes?: string;
  vetNotes?: string;
  photoUrl?: string;
  socialPhotoConsent: boolean;
  createdAt: string;
  /** Set when the salon removes the dog. It leaves every list, but its past visits keep its name. */
  removedAt?: string;
}

export const activeDog = (d: Pick<Dog, "removedAt">) => !d.removedAt;

export interface WorkingPattern {
  /** ISO weekday 1 = Monday ... 5 = Friday. Weekends are never allowed. */
  days: number[];
  startMin: number;
  endMin: number;
}

export interface Groomer {
  id: string;
  name: string;
  initials: string;
  role: string; // e.g. "Senior groomer"
  bio?: string;
  avatarUrl?: string;
  working: WorkingPattern;
  skills: SkillTag[];
  active: boolean;
  /** The salon owner. Always bookable: can't be deactivated. */
  isOwner?: boolean;
  userId?: string;
  /** Email they sign in with (Cloudflare Access). Lower-case. */
  email?: string;
}

export type LeaveKind = "holiday" | "sick" | "training" | "other";

export interface Leave {
  id: string;
  groomerId: string;
  from: string; // inclusive date
  to: string; // inclusive date
  kind: LeaveKind;
  note?: string;
  /** Partial-day leave; omit both for a full day. */
  startMin?: number;
  endMin?: number;
}

export interface ClosedDate {
  id: string;
  date: string;
  reason: string;
  /** salon_closed / bank_holiday block the day; open_override re-opens a bank holiday. */
  kind: "bank_holiday" | "salon_closed" | "open_override";
}

export interface Intake {
  coat: CoatCondition;
  temperament: Temperament[];
  vaccinationNotes?: string;
  vetNotes?: string;
  groomerNotes?: string;
  socialPhotoConsent: boolean;
  policyAccepted: boolean;
}

export interface Booking {
  id: string;
  reference: string; // short human reference, e.g. DW-7K3Q
  accessToken: string; // lets a guest open their own booking/status
  clientId: string;
  dogId: string;
  groomerId: string;
  packageId: string;
  addOnIds: string[];
  date: string;
  startMin: number;
  /** End of the groom itself ("ready about"). */
  readyMin: number;
  /** End of the blocked slot including buffers. */
  endMin: number;
  status: GroomStatus;
  source: BookingSource;
  seriesId?: string;
  occurrence?: number;
  intake: Intake;
  sizeAtBooking: SizeTier;
  /** Pricing snapshot in pence. */
  price: { base: number; sizeUplift: number; addOns: number; matting: number; total: number; deposit: number };
  /** The cancellation policy as it stood when this was booked. */
  terms?: BookingTerms;
  depositPaid: boolean;
  /** Recorded by the owner: how the deposit and the final bill were paid. */
  payment?: Payment;
  consultationRequired: boolean;
  note?: string;
  movedReason?: string;
  rescheduledFrom?: { date: string; startMin: number };
  statusHistory: { status: GroomStatus; at: string; by?: string }[];
  createdAt: string;
  updatedAt: string;
}

export type PaymentMethod = "card" | "cash" | "bank_transfer" | "online";

export interface Payment {
  depositMethod?: PaymentMethod;
  depositAt?: string;
  /** Final amount charged in pence, including any deposit already taken. */
  finalTotal?: number;
  method?: PaymentMethod;
  paidAt?: string;
  /** Deposit kept after a no-show or late cancellation. */
  depositKept?: boolean;
}

export interface Series {
  id: string;
  clientId: string;
  dogId: string;
  groomerId: string;
  packageId: string;
  intervalWeeks: 4 | 6 | 8 | 12;
  weekday: number; // 1-5
  startMin: number;
  startDate: string;
  endDate: string;
  status: "active" | "cancelled" | "completed";
  sendYearSummary: boolean;
  reminders48h: boolean;
  createdBy: string;
  createdAt: string;
}

export type PostStatus = "draft" | "scheduled" | "published" | "failed";
export interface SocialPost {
  id: string;
  /** The subject it was started from, which may have been removed since. */
  template: string;
  caption: string;
  dogId?: string;
  /** One photo, usually the dog after the groom. */
  photoUrl?: string;
  status: PostStatus;
  scheduledFor?: string; // ISO instant
  publishedAt?: string;
  fbPostId?: string;
  error?: string;
  attempts: number;
  practice: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OutboxMessage {
  id: string;
  channel: "sms" | "email" | "push";
  to: string;
  subject?: string;
  body: string;
  kind:
    | "booking_confirmation"
    | "status_update"
    | "ready_for_collection"
    | "reminder_48h"
    | "series_schedule"
    | "on_my_way"
    | "callback_request"
    | "cancellation";
  bookingId?: string;
  seriesId?: string;
  status: "queued" | "sent" | "failed" | "mocked";
  error?: string;
  createdAt: string;
}

export interface CallbackRequest {
  id: string;
  name: string;
  mobile: string;
  message?: string;
  createdAt: string;
  handled: boolean;
}

export interface Actor {
  role: Role;
  userId: string;
  clientId?: string;
  groomerId?: string;
  name: string;
}
