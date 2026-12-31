// The repository boundary. Services and routes only ever talk to this
// interface; `DATA_MODE` picks the adapter (memory/KV mock, Cloudflare D1 or Supabase).

import type { SalonSettings } from "../../shared/settings";
import type { Booking, CallbackRequest, Client, ClosedDate, Dog, Groomer, Leave, OutboxMessage, Series, SocialPost } from "../../shared/types";

/**
 * The groomer already has something at that time. Every store refuses an
 * overlap as it saves, for two people booking at the same moment.
 */
export class SlotTaken extends Error {
  constructor() {
    super("That time has just been taken. Please pick another.");
  }
}

export interface Table<T extends { id: string }> {
  list(filter?: Partial<T>): Promise<T[]>;
  get(id: string): Promise<T | null>;
  insert(row: T): Promise<T>;
  insertMany(rows: T[]): Promise<T[]>;
  update(id: string, patch: Partial<T>): Promise<T>;
  /** Many at once. D1's free plan limits how many questions one request can ask it. */
  updateMany(changes: { id: string; patch: Partial<T> }[]): Promise<void>;
  remove(id: string): Promise<void>;
  removeMany(ids: string[]): Promise<void>;
}

export interface Profile {
  id: string; // auth user id
  role: "client" | "staff" | "owner" | "admin";
  name: string;
  clientId?: string;
  groomerId?: string;
}

export interface Repository {
  readonly mode: "mock" | "supabase" | "d1";
  clients: Table<Client>;
  dogs: Table<Dog>;
  groomers: Table<Groomer>;
  leave: Table<Leave>;
  closedDates: Table<ClosedDate>;
  bookings: Table<Booking> & {
    between(from: string, to: string): Promise<Booking[]>;
    byReference(reference: string): Promise<Booking | null>;
  };
  series: Table<Series>;
  posts: Table<SocialPost>;
  outbox: Table<OutboxMessage>;
  callbacks: Table<CallbackRequest>;
  profiles: Table<Profile>;
  /** One record, "salon". Read it with loadSalon(), which fills in the starting settings. */
  settings: Table<SalonSettings>;
  /** Ends this client's sign-in for good. */
  forgetSignIn(clientId: string): Promise<void>;
  /** Called after mutating requests (KV snapshot in mock mode; no-op for D1 and Supabase). */
  flush(): Promise<void>;
}
