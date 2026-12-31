import { formatTime } from "./time";
import type { OpeningHours } from "./settings";
import { tenant } from "./tenant";

const DAY = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

/** LocalBusiness JSON-LD (PetStore + grooming service) for the salon. */
export function localBusinessJsonLd(opts: { url: string; hours: OpeningHours; facebookUrl?: string | null }) {
  const t = tenant;
  return {
    "@context": "https://schema.org",
    "@type": ["PetStore", "LocalBusiness"],
    "@id": `${opts.url}/#business`,
    name: t.name,
    legalName: t.legalName,
    description: "Dog grooming salon at Craigshill Mall, Livingston: full grooms, bath & blow-dry, puppy intros, de-sheds and nail tidies.",
    url: opts.url,
    telephone: t.phone.e164,
    image: `${opts.url}/assets/photos/welcome-cockapoo.jpg`,
    logo: `${opts.url}/assets/logos/doggywood-logo-black.svg`,
    priceRange: "££",
    address: {
      "@type": "PostalAddress",
      streetAddress: `${t.address.unit}, ${t.address.building}, ${t.address.street}`,
      addressLocality: t.address.town,
      postalCode: t.address.postcode,
      addressRegion: "West Lothian",
      addressCountry: "GB",
    },
    geo: { "@type": "GeoCoordinates", latitude: t.address.geo.lat, longitude: t.address.geo.lng },
    openingHoursSpecification: [
      { "@type": "OpeningHoursSpecification", dayOfWeek: opts.hours.days.map((d) => DAY[d - 1]), opens: formatTime(opts.hours.openMin), closes: formatTime(opts.hours.closeMin) },
    ],
    makesOffer: [
      { "@type": "Offer", itemOffered: { "@type": "Service", name: "Dog grooming", serviceType: "Pet grooming" } },
    ],
    identifier: { "@type": "PropertyValue", propertyID: "Companies House", value: t.companyNumber },
    ...(opts.facebookUrl ? { sameAs: [opts.facebookUrl] } : {}),
  };
}
