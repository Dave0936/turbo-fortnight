import { Amp } from "@/components/Amp";
import { Line } from "@/components/Line";
import { Plate } from "@/components/Plate";

export function SalonTable() {
  return (
    <section
      id="journal"
      className="on-taupe mt-[clamp(4rem,4.8vw,7.5rem)] scroll-mt-18 bg-taupe px-margin pb-[clamp(3rem,3.7vw,6.25rem)]"
    >
      <div className="grid grid-cols-1 items-start gap-x-6 md:grid-cols-12">
        <h2
          data-head
          className="caps pointer-events-none relative z-10 -mb-[9vw] pt-13 text-[15.4vw] leading-[0.86] tracking-[-0.025em] md:col-span-12 md:col-start-1 md:row-start-1 md:mb-0 md:pt-[3.2vw] md:text-[9.4vw]"
        >
          <Line>The salon</Line>{" "}
          <Line className="voice text-[1.6em] leading-[0.9] md:ml-[0.42em]">table</Line>
        </h2>

        <div className="-mx-margin md:col-span-8 md:col-start-5 md:row-span-2 md:row-start-1 md:ml-0 md:mt-[7.1vw]">
          <Plate image="coffee" className="aspect-video" sizes="(min-width: 48rem) 65vw, 100vw" />
        </div>

        <div className="grid gap-2 pt-6 md:col-span-4 md:col-start-1 md:row-start-2 md:self-end md:pb-7 md:pr-3 md:pt-2">
          <h3 className="text-title">
            <Amp>Coffee & quiet moments</Amp>
          </h3>
          <p>
            A latte, a glass of water and an armchair by the stone. Come ten minutes early and use
            them.
          </p>
        </div>

        <Plate
          image="retail"
          crop={{ scale: 1.3, x: 40, y: 100 }}
          className="z-10 aspect-video max-md:mt-13 md:col-span-4 md:col-start-2 md:row-start-3 md:-mt-2.5"
          sizes="(min-width: 48rem) 38vw, 130vw"
        />
        <div className="grid gap-2 pt-6 md:col-span-5 md:col-start-6 md:row-start-3 md:pt-8.5">
          <h3 className="text-title">The retail edit</h3>
          <p>
            Goldwell for colour, Redken for styling and homecare, and KMS. The shelves hold what we
            reach for ourselves, and we will say so if you don’t need it.
          </p>
        </div>
      </div>
    </section>
  );
}
