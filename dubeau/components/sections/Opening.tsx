import { BookButton } from "@/components/BookLink";
import { Line } from "@/components/Line";
import { Plate } from "@/components/Plate";
import { site } from "@/content/site";

/** The shopfront breaks the seam between taupe and plaster. No text sits on it. */
export function Opening() {
  const [booking] = site.phones;
  return (
    <section
      aria-label="Opening spread"
      className="hero-seam on-taupe grid grid-cols-1 gap-x-6 px-margin md:grid-cols-12 pt-5 md:pt-3.5"
    >
      <div className="pointer-events-none relative z-10 md:col-span-12 md:col-start-1 md:row-start-1">
        <p className="mb-[clamp(1.125rem,2vw,2.25rem)] text-[0.8125rem] tracking-[0.16em] text-muted-taupe">
          ISSUE / BELLSQUARRY
        </p>
        <h1
          data-head="now"
          className="caps text-[10.2vw] leading-none tracking-[-0.012em] md:text-[6.9vw]"
        >
          <Line className="-ml-[0.02em] text-[18.8vw] leading-[0.86] tracking-[-0.022em] md:text-[10.7vw]">
            Bespoke colour
          </Line>{" "}
          <Line className="mt-[0.34em] md:ml-[6.4vw]">
            <i className="murmur">&amp; quiet</i> luxury
          </Line>{" "}
          <Line className="mt-[0.13em]">
            <i className="murmur">in</i> West Lothian.
          </Line>
        </h1>
      </div>

      <figure className="-mr-margin ml-10 mt-7 md:col-span-12 md:col-start-1 md:row-span-2 md:row-start-1 md:ml-0 md:mt-[15.2vw] md:w-[34vw] md:justify-self-end">
        <Plate
          image="exterior"
          wipe="now"
          className="aspect-[3/4]"
          sizes="(min-width: 48rem) 34vw, 90vw"
        />
      </figure>

      <div className="grid self-end md:col-span-7 md:col-start-1 md:row-start-2">
        <p
          data-rise
          className="max-w-130 pb-8.5 pt-6 font-display text-lead font-medium"
        >
          Colour Master artistry, good coffee and a licensed drinks list, in a converted stone
          cottage on Calder Road.
        </p>
        <div className="grid min-h-44 content-center gap-4">
          <div className="flex flex-wrap items-center gap-x-7 gap-y-3">
            <BookButton />
            <a href={booking.href} className="quiet-link py-2.5">
              {booking.label}
            </a>
          </div>
          <p className="text-meta text-muted">
            Colour needs a patch test, taken 48 hours to 3 weeks beforehand.
          </p>
        </div>
      </div>
    </section>
  );
}
