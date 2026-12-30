/** Facts about the salon. Everything a CMS would own lives in this folder. */

export type Location = {
  id: string;
  street: string;
  area: string;
  town: string;
  region: string;
  postcode: string;
  map: string;
};

/** One salon today. Add to this list and the pages follow; nothing is hard-coded. */
export const locations: [Location, ...Location[]] = [
  {
    id: "bellsquarry",
    street: "46 Calder Road",
    area: "Bellsquarry",
    town: "Livingston",
    region: "West Lothian",
    postcode: "EH54 9AA",
    map: "https://www.google.com/maps/search/?api=1&query=46+Calder+Road+Bellsquarry+Livingston+EH54+9AA",
  },
];

export const site = {
  name: "Du Beau Hair & Beauty",
  url: process.env.NEXT_PUBLIC_SITE_URL || "https://www.dubeau.co.uk",
  email: "info@dubeau.co.uk",
  modelsEmail: "kirsty@dubeau.co.uk",
  phones: [
    { label: "01506 238700", href: "tel:+441506238700" },
    { label: "01506 238008", href: "tel:+441506238008" },
  ],
  address: locations[0],
  award: {
    title: "National Winner, Best Scottish Business",
    body: "Scotland’s Business Awards",
    year: 2016,
  },
  /** Leave null until each listing exists. The buttons only show for real links. */
  app: { appStore: null as string | null, googlePlay: null as string | null },
};

export const phone = site.phones[0]!;

/** The older site's wording still mentions COVID limits. This switch replaces it. */
export const hospitality = { drinks: true, dogs: true };

export type OpeningDay = { day: string; short: string; opens: string; closes: string };

export const hours: OpeningDay[] = [
  { day: "Wednesday", short: "Wed", opens: "08:00", closes: "20:00" },
  { day: "Thursday", short: "Thu", opens: "08:00", closes: "20:00" },
  { day: "Friday", short: "Fri", opens: "08:00", closes: "18:00" },
  { day: "Saturday", short: "Sat", opens: "08:00", closes: "16:00" },
];

/**
 * Not confirmed by the salon yet. While this is empty the site lists opening
 * days only and never states that a day is closed. Once confirmed, for example:
 * ["Sunday", "Monday", "Tuesday"].
 */
export const closedDays: string[] = [];

/**
 * Days the salon is shut when it would normally be open, such as holidays:
 * ["2027-04-02"]. The booking page stops offering them. Empty until the salon
 * gives its dates; once the booking app is connected, its own closures decide.
 */
export const closures: string[] = [];

export const nav = [
  { label: "Hair", href: "/hair" },
  { label: "Lookbook", href: "/portfolio" },
  { label: "Journal", href: "/blog" },
  { label: "Good to know", href: "/faq" },
] as const;

export type ClientNote = { quote: string; name: string; service: string };

/**
 * Real reviews only, copied word for word, with the client's permission.
 * While this is empty the section is left out of the production build; in
 * development it shows marked placeholders so the layout can be judged.
 */
export const clientNotes: ClientNote[] = [];
