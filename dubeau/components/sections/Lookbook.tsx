import { Amp } from "@/components/Amp";
import { BookLink } from "@/components/BookLink";
import { LedgerPreview } from "@/components/LedgerPreview";
import { Line } from "@/components/Line";
import { Plate } from "@/components/Plate";
import { PRICE_TERMS, findService, priceLabel, services } from "@/content/services";
import { getImage } from "@/lib/images";

/**
 * Where each look hangs on the wall. Photographs scale with the window; the space for
 * each caption does not, so positions mix vw and rem. Tablets and up.
 */
const wall = [
  {
    id: "warm-dimensional-balayage",
    place: "-mx-margin col-span-2 md:left-0 md:top-[7.6vw] md:w-[34vw]",
    caption: "pl-margin",
    sizes: "(min-width: 48rem) 34vw, 100vw",
  },
  {
    id: "rich-copper-gloss",
    place: "-mx-margin col-span-2 md:right-0 md:top-[22.8vw] md:w-[58vw]",
    caption: "max-md:pl-margin",
    sizes: "(min-width: 48rem) 58vw, 100vw",
  },
  {
    id: "brunette-ribbons",
    place: "md:left-[5vw] md:top-[calc(52.9vw+3rem)] md:w-[31vw]",
    caption: "",
    sizes: "(min-width: 48rem) 31vw, 50vw",
  },
  {
    id: "bridal-occasion",
    place: "md:left-[38vw] md:top-[calc(55.4vw+4.6rem)] md:w-[21vw]",
    caption: "",
    sizes: "(min-width: 48rem) 21vw, 50vw",
  },
  {
    id: "creamy-blonde-face-frame",
    place: "md:right-0 md:top-[calc(55.4vw+3.25rem)] md:w-[39vw]",
    caption: "",
    sizes: "(min-width: 48rem) 39vw, 50vw",
  },
  {
    id: "textured-precision-bob",
    place: "md:left-[12.6vw] md:top-[calc(70.4vw+6rem)] md:w-[22.4vw]",
    caption: "",
    sizes: "(min-width: 48rem) 23vw, 50vw",
  },
];

export function Lookbook() {
  return (
    <section id="hair" className="scroll-mt-18 px-margin pt-[clamp(3.5rem,4.6vw,6.25rem)]">
      <div className="relative grid grid-cols-2 gap-x-3 gap-y-7 md:-mx-margin md:block md:h-[calc(83.4vw+11rem)]">
        <h2
          data-head
          className="caps pointer-events-none relative z-10 col-span-2 -mb-[11vw] text-[18.4vw] leading-[0.84] tracking-[-0.03em] md:absolute md:left-0 md:top-0 md:mb-0 md:px-margin md:text-[14.6vw]"
        >
          <Line className="-ml-[0.03em]">Services</Line>{" "}
          <Line className="voice text-[1.12em] leading-[0.74] md:ml-[30vw]">&amp; lookbook</Line>
        </h2>

        {wall.map((look) => {
          const service = findService(look.id);
          return (
            <BookLink
              key={look.id}
              service={service.id}
              className={`group grid gap-3 self-start md:absolute md:mx-0 ${look.place}`}
            >
              <Plate
                image={service.image}
                alt=""
                className={service.shape === "portrait" ? "aspect-[3/4]" : "aspect-video"}
                sizes={look.sizes}
              />
              <span className={`text-meta ${look.caption}`}>
                <span className="drawn-link group-hover:bg-[length:100%_1px]">
                  <span className="sr-only">Book </span>
                  {service.name}
                </span>
              </span>
            </BookLink>
          );
        })}

        <p className="col-span-2 md:absolute md:left-[61vw] md:top-[calc(77.4vw+6.75rem)] md:w-[32vw] md:max-w-100">
          Six looks and what to ask for. Choose one and it travels with you to the booking form.
        </p>
      </div>

      <LedgerPreview images={services.map((service) => getImage(service.image))}>
        <ul className="border-b border-rule max-md:mt-6">
          {services.map((service, i) => (
            <li
              key={service.id}
              data-look={i}
              className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-1 border-t border-rule py-3.5 lg:grid-cols-12 lg:py-1.25"
            >
              <h3 className="text-chapter transition-colors duration-500 ease-damped group-hover:text-umber lg:col-span-5">
                <Amp>{service.name}</Amp>
              </h3>
              <p className="col-span-2 text-meta lg:col-span-3">{service.note}</p>
              <p className="col-span-2 text-meta text-muted lg:col-span-3">
                <span className="text-espresso">{priceLabel(service)}</span> — {PRICE_TERMS}
              </p>
              <BookLink
                service={service.id}
                aria-label={`Book ${service.name}`}
                className="quiet-link col-start-2 row-start-1 justify-self-end py-2.75 text-base lg:col-start-12"
              >
                Book
              </BookLink>
            </li>
          ))}
        </ul>
      </LedgerPreview>
    </section>
  );
}
