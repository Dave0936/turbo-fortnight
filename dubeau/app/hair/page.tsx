import type { Metadata } from "next";
import Link from "next/link";
import { BookLink } from "@/components/BookLink";
import { Colophon } from "@/components/Colophon";
import { PhoneLink } from "@/components/Facts";
import { Chapter, Title } from "@/components/Lines";
import { Plate } from "@/components/Plate";
import { SectionIndex } from "@/components/SectionIndex";
import { categories, colourMasterHouses, houses, PRICE_TERMS, priceLabel, services, type Category } from "@/content/services";
import { site } from "@/content/site";

export const metadata: Metadata = {
  title: "Hair, colour & services",
  description: "Cutting, balayage, Colour Master work, bridal hair and homecare at Du Beau in Bellsquarry, Livingston. Every price starts with a consultation.",
  alternates: { canonical: "/hair" },
};

function Pictures({ category }: { category: Category }) {
  const [first, second] = category.images;
  if (!first) return null;
  if (!second) return <div className="cat-im"><Plate image={first} className="r169" sizes="(max-width: 820px) 100vw, 58vw" /></div>;
  return (
    <div className="cat-im cat-im--2">
      <Plate image={first} sizes="(max-width: 820px) 120vw, 44vw" />
      <Plate image={second} sizes="(max-width: 820px) 82vw, 19vw" />
    </div>
  );
}

function Rows({ category }: { category: Category }) {
  if (category.id === "homecare") {
    return houses.map((house) => (
      <li key={house.name} className="svc">
        <div><h3 className="t3">{house.name}</h3><p className="hu">{house.line}</p></div>
        <span className="sm hu">{house.role}</span>
      </li>
    ));
  }
  return (
    <>
      {services.filter((service) => service.category === category.id).map((service) => (
        <li key={service.id} className="svc">
          <div>
            <h3 className="t3">{service.name}</h3>
            <p className="hu">{service.note}{service.requiresPatchTest && <span className="pt"> Needs a patch test.</span>}</p>
          </div>
          <span>{priceLabel(service)}</span>
          <BookLink service={service.id} className="ln sm" label={`Select ${service.name} in booking`}>Select in booking</BookLink>
        </li>
      ))}
      {category.id === "model" && (
        <li className="svc">
          <div><h3 className="t3">Competition &amp; editorial model</h3><p className="hu">For awards and photo shoots. Send Kirsty a photo of your hair as it is today.</p></div>
          <span className="sm hu">By arrangement</span>
          <a className="ln sm" href={`mailto:${site.modelsEmail}`}>{site.modelsEmail}</a>
        </li>
      )}
    </>
  );
}

const steps = [
  { title: "You see a starting price", text: "It’s for the service at its simplest, so you know roughly where you stand before you book." },
  { title: "We look at your hair", text: "Length, thickness and what’s already on it decide how much colour and time it will take." },
  { title: "You say yes, or not", text: "We tell you the full price before anything is mixed. Nothing starts until you’re happy." },
];

export default function HairPage() {
  return (
    <>
      <main>
        <section className="op op-hair tp">
          <Title className="t0" caps="Hair" soft="& colour" now />
          <p className="w hu" data-rise>What we do, who does it and how the price is worked out. Pick a row and it’s waiting for you on the booking page.</p>
          <Plate image="mixing" sizes="(max-width: 820px) 74vw, 33vw" wipe="now" />
        </section>

        <section id="colour-masters" className="dk mst" aria-labelledby="masters-title">
          <Plate image="foilsWide" className="r45" sizes="(max-width: 820px) 180vw, 76vw" focus="38% 50%" />
          <div className="st st--3">
            <Chapter lines={["The Colour", "Masters"]} id="masters-title" />
            <ol className="se" aria-label="Colour houses">
              {colourMasterHouses.map((name) => <li key={name}>{name}</li>)}
            </ol>
            <p className="hu w">Kirsty Livingstone and the team hold Colour Master credentials across all three. It means years of training in how colour behaves, and it’s why we’ll sometimes talk you out of something.</p>
          </div>
        </section>

        <section className="idx" aria-label="Services">
          <SectionIndex label="Services" items={categories.map(({ id, name }) => ({ id, name }))} />
          <div className="cats">
            {categories.map((category) => (
              <section key={category.id} id={category.id} className="cat">
                <div className="cat-hd">
                  <Chapter lines={[category.name]} />
                  <p className="sm hu">{category.line}</p>
                </div>
                <Pictures category={category} />
                <ul className="rows"><Rows category={category} /></ul>
              </section>
            ))}
          </div>
        </section>

        <section className="tp sec how">
          <Title as="h2" caps="From £X," soft="and what that means" />
          <ol>
            {steps.map((step, i) => (
              <li key={step.title}><span className="no">No. 0{i + 1}</span><h3 className="t3">{step.title}</h3><p className="hu">{step.text}</p></li>
            ))}
          </ol>
          <p className="sm hu">Every price on this site reads “From £X — {PRICE_TERMS}”.</p>
        </section>

        <section className="sec fin">
          <Plate image="mirrorChat" className="r32" sizes="(max-width: 820px) 92vw, 42vw" />
          <div className="st st--2" style={{ justifyItems: "start" }}>
            <Title as="h2" caps="Not sure" soft="what to ask for?" />
            <p className="w hu">Most people aren’t. Bring a photo, or ring <PhoneLink /> and describe it badly. We’ll work it out.</p>
            <BookLink />
            <Link className="ln sm" href="/portfolio">See the lookbook</Link>
          </div>
        </section>
      </main>
      <Colophon />
    </>
  );
}
