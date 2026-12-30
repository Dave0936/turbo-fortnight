import { Line } from "@/components/Line";
import { Plate } from "@/components/Plate";
import { site } from "@/content/site";

export function House() {
  return (
    <section
      id="the-house"
      className="on-dark mt-[clamp(3.5rem,4.4vw,6.5rem)] scroll-mt-18 bg-espresso text-plaster"
    >
      <figure
        data-open
        className="relative -mt-px aspect-[4/5] overflow-hidden md:aspect-video lg:aspect-[2.25/1]"
      >
        <Plate
          image="salonFloor"
          wipe="none"
          focus="50% 100%"
          className="!absolute inset-0"
          sizes="(min-width: 48rem) 100vw, 222vw"
        />
        <div className="floor-scrim absolute inset-0" />
      </figure>

      <div className="px-margin">
        <h2
          data-head
          className="caps relative -mt-[2.2em] text-[12.7vw] leading-[1.06] tracking-[-0.015em] md:-mt-[1.5em] md:text-[6.9vw]"
        >
          <Line>
            Some salons <i className="murmur">you drop into.</i>
          </Line>{" "}
          <Line className="md:ml-[7.6vw]">
            This one <i className="murmur">you set</i>
          </Line>{" "}
          <Line className="md:ml-[22.9vw]">
            <i className="murmur">the afternoon aside for.</i>
          </Line>
        </h2>

        <div className="grid grid-cols-1 gap-x-6 gap-y-10 md:grid-cols-12 pt-[clamp(2.5rem,4vw,4.5rem)]">
          <p className="md:col-span-6 lg:col-span-4 lg:pb-16">
            Kirsty Livingstone and the team work from a converted stone cottage in Bellsquarry: pale
            plaster, arched mirrors, cognac leather. There is coffee on, the premises are licensed,
            and your dog is welcome.
          </p>
          <p className="text-meta md:max-lg:col-span-6 md:max-lg:pb-14 lg:col-span-2 lg:col-start-7">
            {site.award.title}.
            <br />
            <span className="text-muted-dark">
              {site.award.body}, {site.award.year}
            </span>
          </p>
          <div className="relative z-10 -mx-margin md:-mb-21 md:ml-0 md:self-end md:max-lg:col-span-6 md:max-lg:col-start-7 md:max-lg:row-span-2 md:max-lg:row-start-1 lg:col-span-4 lg:col-start-9">
            <Plate
              image="award"
              className="aspect-video"
              sizes="(min-width: 64rem) 37vw, (min-width: 48rem) 50vw, 100vw"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
