import type { NextConfig } from "next";

/**
 * Every address in the older site's sitemap, read in December 2026, then ones
 * people may guess. /hair, /faq and /blog keep theirs. Permanent, as 301s.
 */
const moved: Record<string, string[]> = {
  "/": ["/home", "/index.html", "/index.php"],
  "/hair#colour-masters": ["/post/certified-colour-masters-elevating-hair-services-at-du-beau-salon"],
  "/hair": ["/services", "/colour", "/prices", "/price-list", "/hair-services", "/our-services"],
  "/portfolio": ["/look-book", "/gallery", "/lookbook", "/our-work"],
  "/book": ["/online-booking", "/book-online", "/booking", "/bookings", "/book-now", "/appointments"],
  "/faq#drinks": ["/post/unique-salon-experience-licensed-premises-alcohol-at-du-beau"],
  "/faq": ["/faqs", "/contact", "/contact-us", "/find-us", "/opening-hours"],
  "/blog": ["/journal", "/news", "/blogs", "/blog-feed.xml", "/post/:slug*"],
  "/privacy-policy": ["/privacypolicy", "/privacy", "/privacy-notice", "/gdpr"],
  "/privacy-policy#booking-terms": ["/terms", "/terms-and-conditions", "/policy", "/policies", "/cancellation-policy", "/salon-policy"],
};

const config: NextConfig = {
  images: {
    formats: ["image/avif", "image/webp"],
    qualities: [75, 82],
  },
  async redirects() {
    const permanent = Object.entries(moved).flatMap(([destination, sources]) =>
      sources.map((source) => ({ source, destination, statusCode: 301 as const })),
    );
    // Workshops have no page here yet, so this one stays temporary.
    return [...permanent, { source: "/service-page/:slug*", destination: "/", statusCode: 302 as const }];
  },
};

export default config;
