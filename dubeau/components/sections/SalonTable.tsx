import { Line } from "@/components/Line";
import { Piece } from "@/components/Piece";
import { Plate } from "@/components/Plate";

export function SalonTable() {
  return (
    <section
      id="journal"
      className="on-taupe spread scroll-mt-19 bg-taupe py-chapter md:grid-cols-[45vw_27vw] md:items-end"
    >
      <div className="grid gap-[max(4.5rem,6vw)]">
        <h2 data-head className="caps text-chapter">
          <Line>The salon table</Line>
        </h2>
        <Piece
          title="Coffee & quiet moments"
          tone="text-muted-taupe"
          text="A latte and an armchair by the stone. Come ten minutes early and use them."
        >
          <Plate image="coffee" className="aspect-[3/2]" sizes="(min-width: 48rem) 54vw, 98vw" />
        </Piece>
      </div>
      <Piece
        title="The retail edit"
        tone="text-muted-taupe"
        text="Goldwell, Redken and KMS. We will say so if you don’t need it."
      >
        <Plate
          image="retail"
          crop={{ scale: 1.26, x: 50, y: 100 }}
          className="aspect-[4/5]"
          sizes="(min-width: 48rem) 76vw, 200vw"
        />
      </Piece>
    </section>
  );
}
