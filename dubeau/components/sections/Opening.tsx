import { BookButton } from "@/components/BookLink";
import { Line } from "@/components/Line";
import { Plate } from "@/components/Plate";

/** Taupe, one headline, one photograph. No text sits on the photograph. */
export function Opening() {
  return (
    <section
      aria-label="Opening spread"
      className="on-taupe grid gap-16 bg-taupe px-margin pb-[max(5.5rem,9vw)] pt-[max(2.25rem,4vw)] md:grid-cols-[minmax(0,1fr)_32vw] md:gap-[5vw]"
    >
      <div className="flex flex-col justify-between gap-14 md:gap-12">
        <p className="text-xs tracking-[0.2em] text-muted-taupe">ISSUE / BELLSQUARRY</p>
        <div className="grid justify-items-start">
          <h1 data-head="now" className="caps whitespace-nowrap text-opening tracking-[0.012em] md:text-[5vw]">
            <Line>Bespoke colour</Line> <Line>&amp; quiet luxury</Line> <Line>in West Lothian.</Line>
          </h1>
          <p data-rise className="script mt-7 md:max-lg:mt-4">
            Colour Master artistry
          </p>
          <p data-rise className="mb-11 mt-3.5 max-w-95 text-muted-taupe md:max-lg:mb-7 md:max-lg:mt-2">
            With good coffee and a licensed drinks list, in a converted stone cottage on Calder
            Road.
          </p>
          <BookButton />
          <p className="mt-4.5 text-meta text-muted-taupe">
            Colour needs a patch test, 48 hours to 3 weeks before.
          </p>
        </div>
      </div>
      <figure className="max-md:w-[78%] max-md:justify-self-end">
        <Plate
          image="exterior"
          wipe="now"
          className="aspect-[3/4]"
          sizes="(min-width: 48rem) 32vw, 65vw"
        />
      </figure>
    </section>
  );
}
