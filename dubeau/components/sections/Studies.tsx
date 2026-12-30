import type { ReactNode } from "react";
import { Amp } from "@/components/Amp";
import { Plate } from "@/components/Plate";

function Caption({ title, children, className = "" }: { title: string; children: ReactNode; className?: string }) {
  return (
    <div className={`grid gap-2 ${className}`}>
      <h3 className="text-title">
        <Amp>{title}</Amp>
      </h3>
      <p>{children}</p>
    </div>
  );
}

/**
 * On wide screens the heading is split across the first and last columns, so
 * the visible words there are decorative and the real h2 stays in the document.
 */
export function Studies() {
  return (
    <section className="issue-grid items-start gap-y-10 px-margin md:max-lg:grid-cols-2 md:max-lg:pt-32 py-[clamp(4rem,4.9vw,8rem)]">
      <h2 className="caps text-[17vw] leading-[0.9] tracking-[-0.02em] md:max-lg:col-span-2 lg:sr-only">
        Three <i className="murmur ml-[36vw] block leading-[0.74]">studies</i>
      </h2>

      <article className="grid grid-cols-1 gap-5 lg:col-span-4">
        <p
          data-head
          aria-hidden="true"
          className="caps pointer-events-none relative z-10 whitespace-nowrap pb-[0.02em] pt-[0.1em] text-[11.4vw] leading-[0.86] tracking-[-0.03em] max-lg:hidden"
        >
          <span data-line className="block">Three</span>
        </p>
        <Plate image="swatches" focus="50% 50%" className="aspect-video" sizes="(min-width: 64rem) 29vw, (min-width: 48rem) 45vw, 100vw" />
        <Caption title="Colour Master degrees">
          Credentials across Goldwell, Wella and Schwarzkopf. Knowing three colour houses well means
          the formula can be chosen for your hair.
        </Caption>
      </article>

      <article data-drift="46" className="grid gap-5 md:max-lg:row-span-2 lg:col-span-4">
        <Plate image="lounge" className="aspect-[3/4]" sizes="(min-width: 64rem) 29vw, (min-width: 48rem) 45vw, 100vw" />
        <Caption title="Licensed hospitality">
          A spritz while the colour takes, or a latte and a glass of water. Nobody will hurry your
          drink.
        </Caption>
      </article>

      <article className="-mr-margin grid gap-5 md:max-lg:mr-0 lg:col-span-4 lg:mt-26">
        <p
          data-head
          aria-hidden="true"
          className="voice -ml-[0.05em] pb-[0.14em] text-[13.8vw] leading-[0.8] max-lg:hidden"
        >
          <span data-line className="block">studies</span>
        </p>
        <Plate image="dog" className="aspect-video" sizes="(min-width: 64rem) 34vw, (min-width: 48rem) 45vw, 100vw" />
        <Caption title="The cottage & company" className="pr-margin md:max-lg:pr-0">
          Bare stone, deep armchairs and, some days, somebody’s spaniel. Mention your dog when you
          book and there will be a water bowl down.
        </Caption>
      </article>
    </section>
  );
}
