/** Facts about the salon. Everything a CMS would own lives here. */

export const site = {
  name: "Du Beau Hair & Beauty",
  url: process.env.NEXT_PUBLIC_SITE_URL || "https://www.dubeau.co.uk",
  email: "info@dubeau.co.uk",
  phones: [
    { label: "01506 238700", href: "tel:+441506238700" },
    { label: "01506 238008", href: "tel:+441506238008" },
  ],
  address: {
    street: "46 Calder Road",
    area: "Bellsquarry",
    town: "Livingston",
    postcode: "EH54 9AA",
    map: "https://www.google.com/maps/search/?api=1&query=46+Calder+Road+Bellsquarry+Livingston+EH54+9AA",
  },
  award: {
    title: "National Winner, Best Scottish Business",
    body: "Scotland’s Business Awards",
    year: 2016,
  },
} as const;

export const hours = [
  { day: "Wednesday", opens: "08:00", closes: "20:00" },
  { day: "Thursday", opens: "08:00", closes: "20:00" },
  { day: "Friday", opens: "08:00", closes: "18:00" },
  { day: "Saturday", opens: "08:00", closes: "16:00" },
] as const;

/**
 * Not confirmed by the salon yet. While this is empty the site lists opening
 * days only and never states that a day is closed. Once confirmed, for example:
 * ["Sunday", "Monday", "Tuesday"].
 */
export const closedDays: string[] = [];

export const nav = [
  { label: "Hair", href: "/#hair" },
  { label: "Colour Masters", href: "/#colour-masters" },
  { label: "The House", href: "/#the-house" },
  { label: "Journal", href: "/#journal" },
  { label: "FAQ", href: "/#faq" },
] as const;

export const cancellationTiers = [
  { notice: "48 hours or more", cost: "Free" },
  { notice: "24 hours", cost: "50%, or your deposit" },
  // The word joiners stop "no-show" breaking at its hyphen.
  { notice: "Same day, or no\u2060-\u2060show", cost: "100%, or your deposit" },
] as const;

export type ClientNote = { quote: string; name: string; service: string };

/**
 * Real reviews only, copied word for word, with the client's permission.
 * While this is empty the section is left out of the production build; in
 * development it shows marked placeholders so the layout can be judged.
 */
export const clientNotes: ClientNote[] = [];
