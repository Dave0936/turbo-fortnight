import { Line } from "@/components/Line";
import { Piece } from "@/components/Piece";
import { Plate } from "@/components/Plate";

/** Four chapters in two columns, 01 and 03 on the left, 02 and 04 on the right. */
export function Method() {
  return (
    <section
      id="colour-masters"
      className="on-dark spread scroll-mt-19 bg-leather py-[max(6.5rem,11vw)] text-plaster max-md:flex max-md:flex-col"
    >
      <div className="grid gap-[max(4.5rem,9vw)] max-md:contents">
        <h2 data-head className="caps text-chapter max-md:order-1">
          <Line>The Colour</Line> <Line>Master method</Line>
        </h2>
        <Piece
          number="No. 01"
          title="Consultation & swatching"
          tone="text-muted-dark"
          text="The swatch book comes out first. You tell us what you like, we tell you what your hair will take, and arrange your patch test."
          className="max-md:order-2"
        >
          <Plate
            image="swatches"
            crop={{ scale: 2.05, x: 46, y: 66 }}
            alt="Close view of the swatch book, blondes on one page and brunettes on the other"
            className="aspect-[3/2]"
            sizes="(min-width: 48rem) 88vw, 200vw"
          />
        </Piece>
        <Piece
          number="No. 03"
          title="Basin & scalp ritual"
          tone="text-muted-dark"
          text="Lean back. The tone is refined and your scalp gets some unhurried attention. This is usually where conversation stops."
          className="max-md:order-4"
        >
          <Plate
            image="basin"
            className="aspect-[4/5] md:w-[27vw]"
            sizes="(min-width: 48rem) 28vw, 84vw"
          />
        </Piece>
      </div>
      <div data-drift="32" className="grid gap-[max(4.5rem,9vw)] max-md:contents md:mt-[8vw]">
        <Piece
          number="No. 02"
          title="Formulation & foil architecture"
          tone="text-muted-dark"
          text="Mixed for your starting shade, then placed by hand. Where each foil sits decides how the colour grows out."
          className="max-md:order-3 md:ml-auto md:w-[27vw]"
        >
          <Plate
            image="foils"
            className="aspect-[4/5]"
            sizes="(min-width: 48rem) 60vw, 182vw"
          />
        </Piece>
        <Piece
          number="No. 04"
          title="Cut & blow-dry longevity"
          tone="text-muted-dark"
          text="The cut goes in once the colour can be seen properly. Then a blow-dry built to hold, and a note of what to use at home."
          className="max-md:order-5"
        >
          <Plate image="blowDry" className="aspect-[3/2]" sizes="(min-width: 48rem) 43vw, 98vw" />
        </Piece>
      </div>
    </section>
  );
}
