// Where the salon is and how to reach it, as the owner has it now.

import { formatPhone } from "./format";
import type { Contact } from "./settings";

export interface Address {
  unit: string;
  building: string;
  street: string;
  town: string;
  postcode: string;
  /** "Unit 4a, Craigshill Mall, The Mall, Livingston EH54 5ED" */
  oneLine: string;
}

type Place = Pick<Contact, "unit" | "building" | "street" | "town" | "postcode">;

export const addressOf = ({ unit, building, street, town, postcode }: Place): Address => ({ unit, building, street, town, postcode, oneLine: [unit, building, street, `${town} ${postcode}`].filter(Boolean).join(", ") });

/** "Unit 4a Craigshill Mall": enough for a text to somebody who's been before. */
export const shortAddress = (a: Place): string => [a.unit, a.building || a.street].filter(Boolean).join(" ");

/** "Craigshill Mall, Livingston" */
export const placeName = (a: Place): string => [a.building || a.street, a.town].filter(Boolean).join(", ");

export const mapLink = (a: Address): string => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`Doggywood Pet Grooming, ${a.oneLine}`)}`;

/** The number to show, and whether clients can text the salon. The mobile stays private unless she's said they can. */
export const phoneOf = (c: Contact) => ({ display: formatPhone(c.phone), e164: c.phone, smsNumber: c.clientsCanText && c.mobile ? c.mobile : null });

/** Where the salon's own alerts go. */
export const alertsTo = (c: Contact): string => c.mobile || c.phone;
