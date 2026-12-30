import type { Metadata } from "next";
import { BookLink } from "@/components/BookLink";
import { Colophon } from "@/components/Colophon";
import { Address, Cancellation, Hours, PatchTestWindow, PhoneLink } from "@/components/Facts";
import { Title } from "@/components/Lines";
import { Plate } from "@/components/Plate";
import { faqs, type FaqExtra } from "@/content/faqs";
import { hospitality, hours, phone, site } from "@/content/site";

export const metadata: Metadata = {
  title: "Good to know",
  description: "Opening hours, patch tests, prices, deposits, cancelling, drinks, dogs and hair models at Du Beau in Bellsquarry, Livingston.",
  alternates: { canonical: "/faq" },
};

const extras: Record<FaqExtra, React.ReactNode> = {
  hours: (
    <div className="st st--2">
      <Hours />
      <div className="sm hu"><Address /><a className="ln" href={site.address.map}>Directions</a></div>
    </div>
  ),
  "patch-test": (
    <div className="tp box st st--2">
      <PatchTestWindow />
      <p className="sm hu">Walk in any time we’re open, or choose a time as you book. Reacted to colour before? Please ring us first: <PhoneLink /></p>
    </div>
  ),
  cancellation: (
    <div className="dk box st st--2">
      <Cancellation />
      <p>To cancel, please phone <PhoneLink />.</p>
      <p className="sm hu">The percentage is of the price you were shown when you booked. If you left a deposit instead, we keep that and nothing more.</p>
    </div>
  ),
  models: <p><a className="ln" href={`mailto:${site.modelsEmail}`}>{site.modelsEmail}</a></p>,
};

export default function FaqPage() {
  const shown = faqs.filter((faq) => !faq.needs || hospitality[faq.needs]);
  const schema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: shown.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer.join(" ") + (faq.extra === "hours" ? ` ${hours.map((h) => `${h.day} ${h.opens}–${h.closes}`).join(", ")}.` : faq.extra === "cancellation" ? ` Phone ${phone.label}.` : "") },
    })),
  };
  return (
    <>
      <main>
        <section className="op op-side">
          <Title className="t0" caps="Good" soft="to know" now />
          <nav aria-label="Questions" data-rise>
            <ul className="jmp">{shown.map((faq) => <li key={faq.id}><a href={`#${faq.id}`}>{faq.topic}</a></li>)}</ul>
          </nav>
        </section>
        <div className="qas">
          {shown.map((faq) => (
            <section key={faq.id} id={faq.id} className="qa">
              <h2 className="t1">{faq.question}</h2>
              <div className="qa-a">
                {faq.answer.map((text) => <p key={text}>{text}</p>)}
                {faq.extra && extras[faq.extra]}
                {faq.image && <Plate image={faq.image} className={faq.image === "spritzHand" ? "r32" : "r169"} sizes="(max-width: 820px) 82vw, 47vw" />}
              </div>
            </section>
          ))}
        </div>
        <section className="tp sec st st--2" style={{ justifyItems: "center", textAlign: "center" }}>
          <Title as="h2" caps="Still wondering?" soft="Just ring" />
          <p className="w hu"><PhoneLink />, Wednesday to Saturday. Or write to <a className="ln" href={`mailto:${site.email}`}>{site.email}</a>.</p>
          <BookLink />
        </section>
      </main>
      <Colophon />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
    </>
  );
}
