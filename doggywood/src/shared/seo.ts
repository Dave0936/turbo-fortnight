import { formatTime } from "./time";
import { addressOf, placeName } from "./contact";
import { formatPhone } from "./format";
import type { SalonSettings } from "./settings";
import { tenant } from "./tenant";

const DAY = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

const DAYS = (days: number[]) => (days.join() === "1,2,3,4,5" ? "Monday to Friday" : days.map((d) => DAY[d - 1]).join(", "));

/** What search engines and shared links say about the page. */
export const pageDescription = ({ contact: c, hours: h }: Pick<SalonSettings, "contact" | "hours">) => ({
  search: `Dog grooming at ${[c.unit, placeName(c)].filter(Boolean).join(", ")}. Full grooms, bath & blow-dry, puppy intros and de-sheds, ${DAYS(h.days)} ${formatTime(h.openMin)}–${formatTime(h.closeMin)}. Book online or call ${formatPhone(c.phone)}.`,
  shared: `Weekday dog grooming at ${placeName(c)}.`,
});

/** LocalBusiness JSON-LD (PetStore + grooming service) for the salon. */
export function localBusinessJsonLd(opts: { url: string; salon: Pick<SalonSettings, "contact" | "hours">; facebookUrl?: string | null }) {
  const t = tenant;
  const { hours, contact } = opts.salon;
  const address = addressOf(contact);
  const mapped = t.map.postcode === address.postcode;
  return {
    "@context": "https://schema.org",
    "@type": ["PetStore", "LocalBusiness"],
    "@id": `${opts.url}/#business`,
    name: t.name,
    legalName: t.legalName,
    description: `Dog grooming salon at ${placeName(contact)}: full grooms, bath & blow-dry, puppy intros, de-sheds and nail tidies.`,
    url: opts.url,
    telephone: contact.phone,
    image: `${opts.url}/assets/photos/welcome-cockapoo.jpg`,
    logo: `${opts.url}/assets/logos/doggywood-logo-black.svg`,
    priceRange: "££",
    address: {
      "@type": "PostalAddress",
      streetAddress: [address.unit, address.building, address.street].filter(Boolean).join(", "),
      addressLocality: address.town,
      postalCode: address.postcode,
      ...(mapped ? { addressRegion: "West Lothian" } : {}),
      addressCountry: "GB",
    },
    ...(mapped ? { geo: { "@type": "GeoCoordinates", latitude: t.map.lat, longitude: t.map.lng } } : {}),
    openingHoursSpecification: [
      { "@type": "OpeningHoursSpecification", dayOfWeek: hours.days.map((d) => DAY[d - 1]), opens: formatTime(hours.openMin), closes: formatTime(hours.closeMin) },
    ],
    makesOffer: [
      { "@type": "Offer", itemOffered: { "@type": "Service", name: "Dog grooming", serviceType: "Pet grooming" } },
    ],
    identifier: { "@type": "PropertyValue", propertyID: "Companies House", value: t.companyNumber },
    ...(opts.facebookUrl ? { sameAs: [opts.facebookUrl] } : {}),
  };
}
