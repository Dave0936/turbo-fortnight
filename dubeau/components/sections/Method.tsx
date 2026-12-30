import { Amp } from "@/components/Amp";
import { Line } from "@/components/Line";
import { Plate } from "@/components/Plate";

const index = [
  { id: "method-01", number: "No. 01", label: "Consultation & swatching" },
  { id: "method-02", number: "No. 02", label: "Formulation & foils" },
  { id: "method-03", number: "No. 03", label: "Basin & scalp ritual" },
  { id: "method-04", number: "No. 04", label: "Cut & blow-dry" },
];

const chapter = "grid grid-cols-1 gap-x-6 scroll-mt-30 lg:col-span-6 lg:grid-cols-6";

function Numeral({ children, className = "" }: { children: string; className?: string }) {
  return (
    <span
      data-drift="-30"
      aria-hidden="true"
      className={`numeral relative z-20 max-lg:-mt-12.5 max-lg:mb-3.5 ${className}`}
    >
      {children}
    </span>
  );
}

function Title({ children }: { children: string }) {
  return (
    <h3 className="text-chapter">
      <Amp>{children}</Amp>
    </h3>
  );
}

export function Method() {
  return (
    <section
      id="colour-masters"
      className="on-dark issue-grid scroll-mt-18 items-start gap-y-13 bg-leather md:max-lg:grid-cols-2 px-margin py-[clamp(4rem,5vw,8rem)] text-plaster"
    >
      <h2
        data-head
        className="caps text-[clamp(3.125rem,6.9vw,8rem)] leading-[0.92] tracking-[-0.018em] md:max-lg:col-span-2 md:max-lg:text-[8.6vw] lg:col-span-7"
      >
        <Line>The Colour</Line> <Line>Master</Line>{" "}
        <Line className="voice ml-[1.02em] pb-[0.12em] text-[1.9em] leading-[0.62]">method</Line>
      </h2>

      <nav aria-label="Method chapters" className="grid self-end text-base md:max-lg:col-span-2 lg:col-span-5">
        <p className="pb-5">Four stages, in the order you will meet them.</p>
        {index.map((item) => (
          <a
            key={item.id}
            href={`#${item.id}`}
            data-idx={item.id}
            className="flex gap-3.5 border-t border-rule-leather py-2.75 transition-colors duration-500 ease-damped hover:text-clay"
          >
            <span className="w-14 flex-none whitespace-nowrap text-clay">{item.number}</span>
            {item.label}
          </a>
        ))}
      </nav>

      <article id="method-01" className={chapter}>
        <div className="-ml-margin max-md:-mr-margin lg:col-span-6">
          <Plate
            image="swatches"
            crop={{ scale: 1.5, x: 81, y: 67 }}
            focus="50% 50%"
            alt="Close view of the swatch book, blondes on one page and brunettes on the other"
            className="aspect-video"
            sizes="(min-width: 64rem) 75vw, 150vw"
          />
        </div>
        <Numeral className="lg:col-span-2 lg:-mt-19.5">01</Numeral>
        <div className="grid gap-2 lg:col-span-4 lg:pt-6">
          <Title>Consultation & swatching</Title>
          <p>
            The swatch book comes out before anything else. You tell us what you like. We tell you
            what your hair will take, and arrange your patch test.
          </p>
        </div>
      </article>

      <article id="method-02" className={`${chapter} lg:mt-7`}>
        <Plate
          image="foils"
          className="aspect-[3/2] lg:col-span-5 lg:col-start-1 lg:row-start-1"
          sizes="(min-width: 64rem) 47vw, (min-width: 48rem) 54vw, 119vw"
        />
        <div
          data-drift="34"
          className="relative z-10 -mr-margin -mt-13 w-[64%] self-end justify-self-end lg:col-span-3 lg:col-start-4 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:w-auto lg:justify-self-stretch"
        >
          <Plate image="foilDetail" className="aspect-[3/4]" sizes="(min-width: 64rem) 66vw, (min-width: 48rem) 76vw, 152vw" />
        </div>
        <div className="pointer-events-none relative z-20 grid gap-2.5 lg:col-span-3 lg:col-start-1 lg:row-start-2 lg:-mt-26">
          <Numeral>02</Numeral>
          <Title>Formulation & foil architecture</Title>
          <p>
            Mixed for your starting shade, then placed by hand. Where each foil sits decides how the
            colour frames your face and how it grows out.
          </p>
        </div>
      </article>

      <article id="method-03" className={`${chapter} lg:-mt-19.5`}>
        <Plate
          image="basin"
          className="aspect-[3/4] lg:col-span-4 lg:col-start-1 lg:row-start-1"
          sizes="(min-width: 64rem) 29vw, (min-width: 48rem) 45vw, 100vw"
        />
        <Numeral className="lg:col-span-3 lg:col-start-4 lg:row-start-1 lg:mb-10 lg:ml-5 lg:self-end">
          03
        </Numeral>
        <div className="grid max-w-130 gap-2 lg:col-span-6 lg:col-start-1 lg:pt-5.5">
          <Title>Basin & scalp ritual</Title>
          <p>
            Lean back. The colour is rinsed, the tone is checked and refined, and your scalp gets
            some unhurried attention. This is usually where conversation stops.
          </p>
        </div>
      </article>

      <article id="method-04" className={`${chapter} lg:-mt-4`}>
        <div className="-mr-margin max-md:-ml-margin lg:col-span-5 lg:col-start-2 lg:row-start-1">
          <Plate
            image="blowDry"
            className="aspect-[3/2]"
            sizes="(min-width: 64rem) 50vw, (min-width: 48rem) 60vw, 119vw"
          />
        </div>
        <div
          data-drift="34"
          className="relative z-10 -mt-13 w-[64%] self-end lg:col-span-3 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:w-auto"
        >
          <Plate image="cut" className="aspect-[3/4]" sizes="(min-width: 64rem) 52vw, (min-width: 48rem) 70vw, 152vw" />
        </div>
        <div className="pointer-events-none relative z-20 grid gap-2.5 lg:col-span-3 lg:col-start-4 lg:row-start-2 lg:-mt-26">
          <Numeral>04</Numeral>
          <Title>Cut & blow-dry longevity</Title>
          <p>
            The cut goes in once the colour can be seen properly. Then a blow-dry built to hold, and
            a note of what to use at home so that it does.
          </p>
        </div>
      </article>
    </section>
  );
}
