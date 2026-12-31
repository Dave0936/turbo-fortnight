// Removing a client: what's erased, what stays, and what the owner is told first.

import type { Booking, Client, Dog, GroomStatus } from "./types";

const here: GroomStatus[] = ["checked_in", "bathing", "drying_styling", "ready_for_collection"];
/** Their dog is with us, so the visit has to be finished first. */
export const inTheSalon = (b: Pick<Booking, "status">) => here.includes(b.status);

export const REMOVED_NAME = { firstName: "Removed", lastName: "client" };

/** What a removed client's record becomes. */
export const removedClient = (at: string): Partial<Client> => ({ ...REMOVED_NAME, mobile: "", email: undefined, notes: undefined, userId: undefined, removedAt: at });

/** Their dog's record. The size stays, because the price depended on it. */
export const removedDog = (at: string): Partial<Dog> => ({
  name: "Removed dog",
  breed: "",
  sex: undefined,
  birthDate: undefined,
  weightKg: undefined,
  coatNotes: undefined,
  temperament: [],
  vaccinationNotes: undefined,
  vetNotes: undefined,
  photoUrl: undefined,
  socialPhotoConsent: false,
  removedAt: at,
});
