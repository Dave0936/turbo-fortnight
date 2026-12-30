import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { Colophon } from "@/components/Colophon";
import { Masthead } from "@/components/Masthead";
import { hours, site } from "@/content/site";
import { bookingHref } from "@/lib/booking";
import "lenis/dist/lenis.css";
import "./globals.css";

const caslon = localFont({
  src: "./fonts/libre-caslon-display-latin-400-normal.woff2",
  variable: "--font-caslon",
  weight: "400",
  display: "swap",
});

const cormorant = localFont({
  src: [
    { path: "./fonts/cormorant-garamond-latin-300-normal.woff2", weight: "300", style: "normal" },
    { path: "./fonts/cormorant-garamond-latin-300-italic.woff2", weight: "300", style: "italic" },
    { path: "./fonts/cormorant-garamond-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/cormorant-garamond-latin-400-italic.woff2", weight: "400", style: "italic" },
    { path: "./fonts/cormorant-garamond-latin-500-normal.woff2", weight: "500", style: "normal" },
  ],
  variable: "--font-cormorant",
  display: "swap",
});

const dmSans = localFont({
  src: "./fonts/dm-sans-latin-wght-normal.woff2",
  variable: "--font-dm-sans",
  weight: "100 1000",
  display: "swap",
});

const description =
  "Colour Master artistry in a converted stone cottage in Bellsquarry, Livingston. Balayage, colour, cutting, bridal and occasion hair, led by Kirsty Livingstone.";

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.name}, Bellsquarry, Livingston`, template: `%s, ${site.name}` },
  description,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "en_GB",
    siteName: site.name,
    title: site.name,
    description,
    images: [{ url: "/images/dubeau/salon-lounge-wide.jpg", width: 1344, height: 756 }],
  },
};

export const viewport: Viewport = { themeColor: "#b8ab9d" };

const business = {
  "@context": "https://schema.org",
  "@type": "HairSalon",
  name: site.name,
  url: site.url,
  email: site.email,
  telephone: site.phones[0].href.replace("tel:", ""),
  image: `${site.url}/images/dubeau/e76af4ff.jpeg`,
  address: {
    "@type": "PostalAddress",
    streetAddress: `${site.address.street}, ${site.address.area}`,
    addressLocality: site.address.town,
    addressRegion: "West Lothian",
    postalCode: site.address.postcode,
    addressCountry: "GB",
  },
  openingHoursSpecification: hours.map((slot) => ({
    "@type": "OpeningHoursSpecification",
    dayOfWeek: slot.day,
    opens: slot.opens,
    closes: slot.closes,
  })),
  award: `${site.award.title}, ${site.award.body} ${site.award.year}`,
};

/** Holds the opening spread back until its sequence starts. See globals.css. */
const holdOpening = `if(matchMedia("(prefers-reduced-motion: no-preference)").matches){var d=document.documentElement;d.dataset.motion="wait";setTimeout(function(){delete d.dataset.motion},2500)}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en-GB"
      className={`${caslon.variable} ${cormorant.variable} ${dmSans.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: holdOpening }} />
      </head>
      <body>
        <Masthead bookHref={bookingHref()} />
        {children}
        <Colophon />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(business).replace(/</g, "\\u003c") }}
        />
      </body>
    </html>
  );
}
