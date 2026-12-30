import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { Masthead } from "@/components/Masthead";
import { Motion } from "@/components/Motion";
import { hours, site } from "@/content/site";
import { bookingHref } from "@/lib/booking";
import "lenis/dist/lenis.css";
import "./globals.css";

const bodoni = localFont({
  src: [
    { path: "./fonts/bodoni-moda-latin-opsz-normal.woff2", weight: "400 900", style: "normal" },
    { path: "./fonts/bodoni-moda-latin-opsz-italic.woff2", weight: "400 900", style: "italic" },
  ],
  variable: "--font-bodoni",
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

export const viewport: Viewport = { themeColor: "#3e3632" };

const business = {
  "@context": "https://schema.org",
  "@type": "HairSalon",
  name: site.name,
  url: site.url,
  email: site.email,
  telephone: site.phones[0].href.replace("tel:", ""),
  image: `${site.url}/images/dubeau/calder-road-frontage.jpg`,
  address: {
    "@type": "PostalAddress",
    streetAddress: `${site.address.street}, ${site.address.area}`,
    addressLocality: site.address.town,
    addressRegion: site.address.region,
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

/** Marks that scripts run, and holds the opening back until it plays. See globals.css. */
const beforePaint = `document.documentElement.dataset.js="";if(matchMedia("(prefers-reduced-motion: no-preference)").matches){var d=document.documentElement;d.dataset.motion="wait";setTimeout(function(){delete d.dataset.motion},2500)}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en-GB"
      className={`${bodoni.variable} ${dmSans.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: beforePaint }} />
      </head>
      <body>
        <div className="pg">
          <Masthead bookHref={bookingHref()} />
          {children}
        </div>
        <Motion />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(business).replace(/</g, "\\u003c") }}
        />
      </body>
    </html>
  );
}
