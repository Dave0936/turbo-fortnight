import type { Metadata } from "next";
import { BookLink } from "@/components/BookLink";
import { Colophon } from "@/components/Colophon";
import { Gallery } from "@/components/Gallery";
import { PhoneLink } from "@/components/Facts";
import { Title } from "@/components/Lines";
import { Plate } from "@/components/Plate";
import { looks } from "@/content/looks";
import { bookingHref } from "@/lib/booking";
import { getImage } from "@/lib/images";

export const metadata: Metadata = {
  title: "The lookbook",
  description: "Balayage and blonde, copper and brunette, precision cuts and bridal hair at Du Beau in Bellsquarry, Livingston.",
  alternates: { canonical: "/portfolio" },
};

export default function PortfolioPage() {
  const items = looks.map((look, i) => {
    const image = getImage(look.image);
    const portrait = image.height > image.width;
    return {
      key: look.image,
      filter: look.filter,
      finish: look.finish,
      tone: look.tone,
      href: look.service ? bookingHref(look.service) : null,
      ratio: portrait ? 0.75 : 1.7778,
      picture: <Plate image={look.image} sizes={`(max-width: 820px) 82vw, ${portrait ? 24 : 56}vw`} wipe={i < 2 ? "now" : "scroll"} />,
    };
  });
  return (
    <>
      <main>
        <section className="op op-mid">
          <Title className="t0" caps="The lookbook" now />
          <p className="hu" data-rise style={{ marginTop: "2.2cqw" }}>Find something close to what you have in mind. We’ll make it yours.</p>
        </section>
        <Gallery items={items} />
        <section className="tp sec st st--2" style={{ justifyItems: "center", textAlign: "center" }}>
          <Title as="h2" caps="Bring us" soft="a photo of your own" />
          <p className="w hu">Screenshots are fine. If it won’t suit your hair we’ll say so, and tell you what will. Or ring <PhoneLink />.</p>
          <BookLink />
        </section>
      </main>
      <Colophon />
    </>
  );
}
