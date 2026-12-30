import type { NextConfig } from "next";

/**
 * Addresses people may still have from the older site, or guess. /hair,
 * /portfolio, /book, /faq and /blog keep their addresses, so nothing indexed
 * there moves. Permanent, as 301s.
 */
const moved: Record<string, string[]> = {
  "/": ["/home", "/index.html", "/index.php"],
  "/hair": ["/services", "/colour", "/prices", "/price-list", "/hair-services", "/our-services"],
  "/portfolio": ["/gallery", "/lookbook", "/our-work"],
  "/book": ["/booking", "/bookings", "/book-now", "/book-online", "/appointments"],
  "/faq": ["/faqs", "/contact", "/contact-us", "/find-us", "/opening-hours"],
  "/blog": ["/journal", "/news", "/blogs"],
  "/privacy-policy": ["/privacy", "/privacy-notice", "/gdpr"],
  "/privacy-policy#booking-terms": ["/terms", "/terms-and-conditions", "/policy", "/policies", "/cancellation-policy", "/salon-policy"],
};

const config: NextConfig = {
  images: {
    formats: ["image/avif", "image/webp"],
    qualities: [75, 82],
  },
  async redirects() {
    return Object.entries(moved).flatMap(([destination, sources]) =>
      sources.map((source) => ({ source, destination, statusCode: 301 as const })),
    );
  },
};

export default config;
