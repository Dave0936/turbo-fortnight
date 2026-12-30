import { Line } from "@/components/Line";
import { Piece } from "@/components/Piece";
import { Plate } from "@/components/Plate";

export function Studies() {
  return (
    <section aria-labelledby="studies" className="spread pb-[max(6.5rem,11vw)] pt-[max(1rem,5vw)]">
      <div className="grid gap-rest">
        <h2 id="studies" data-head className="caps text-chapter">
          <Line>Three studies</Line>
        </h2>
        <Piece
          title="Colour Master degrees"
          tone="text-muted"
          text="Credentials across Goldwell, Wella and Schwarzkopf, so the formula is chosen for your hair."
        >
          <Plate image="swatches" className="aspect-video" sizes="(min-width: 48rem) 36vw, 82vw" />
        </Piece>
        <Piece
          title="The cottage & company"
          tone="text-muted"
          text="Bare stone, deep armchairs and, some days, somebody’s spaniel. Mention your dog when you book."
        >
          <Plate image="dog" className="aspect-video" sizes="(min-width: 48rem) 36vw, 82vw" />
        </Piece>
      </div>
      <div data-drift="32">
        <Piece
          title="Licensed hospitality"
          tone="text-muted"
          text="A spritz while the colour takes, or a latte. Nobody will hurry your drink."
        >
          <Plate image="lounge" className="aspect-[3/4]" sizes="(min-width: 48rem) 36vw, 82vw" />
        </Piece>
      </div>
    </section>
  );
}
