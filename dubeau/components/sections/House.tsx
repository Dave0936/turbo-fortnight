import { Plate } from "@/components/Plate";
import { Words } from "@/components/Words";
import { site } from "@/content/site";

/** The room, then a sentence with a great deal of room around it. */
export function House() {
  return (
    <section id="the-house" className="scroll-mt-19">
      <div className="bg-linear-[var(--color-taupe)_50%,var(--color-plaster)_50%]">
        <figure data-open>
          <Plate
            image="salonFloor"
            wipe="none"
            className="aspect-[4/5] md:aspect-[2.17/1]"
            sizes="(min-width: 48rem) 100vw, 222vw"
          />
        </figure>
      </div>

      <div className="pb-[max(6.5rem,9vw)] pt-chapter">
        {/* Two scales for two kinds of salon. The lines step down as the logo does. */}
        <h2 data-ink className="say px-margin">
          <span className="block text-[1.875rem] leading-[1.2] md:text-[3.7vw]">
            <Words>Some salons you drop into.</Words>
          </span>{" "}
          <span className="mt-6 block text-[12.6vw] leading-[1.04] tracking-[-0.02em] md:mt-[2.6vw] md:text-[9.6vw] md:leading-[0.98]">
            <span className="block md:pl-[1.6em]">
              <Words>This one you set</Words>
            </span>{" "}
            <span className="block whitespace-nowrap pl-[0.3em] md:pl-[0.8em]">
              <Words>the afternoon</Words>
            </span>{" "}
            <span className="block">
              <Words>aside for.</Words>
            </span>
          </span>
        </h2>
        <div className="spread mt-rest md:items-end">
          <Plate image="award" className="aspect-video" sizes="(min-width: 48rem) 36vw, 82vw" />
          <div className="grid max-w-105 gap-7">
            <p>
              Kirsty Livingstone and the team work from a converted stone cottage in Bellsquarry:
              pale plaster, arched mirrors, cognac leather.
            </p>
            <p className="script">Your dog is welcome</p>
            <p className="text-meta text-muted">
              {site.award.title}
              <br />
              {site.award.body}, {site.award.year}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
