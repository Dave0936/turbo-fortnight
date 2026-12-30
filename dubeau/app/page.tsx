import Image from "next/image";
import Link from "next/link";
import { BookLink } from "@/components/BookLink";
import { Imprint } from "@/components/Colophon";
import { Address, Cancellation, HoursShort, PhoneLink, Phones } from "@/components/Facts";
import { HomeLedger } from "@/components/HomeLedger";
import { Chapter } from "@/components/Lines";
import { Plate } from "@/components/Plate";
import { findService, homepageOrder, PRICE_TERMS, priceLabel } from "@/content/services";
import { clientNotes, phone, site } from "@/content/site";
import { bookingHref } from "@/lib/booking";
import { getImage } from "@/lib/images";

const Words = ({ children }: { children: string }) =>
  children.split(" ").map((word, i) => (
    <span key={i}>{i > 0 && " "}<span data-word>{word}</span></span>
  ));

const steps = [
  { id: "m1", no: "01", title: "A proper chat", text: "The swatch book comes out first. You tell us what you like, we tell you what your hair will take, and arrange your patch test." },
  { id: "m2", no: "02", title: "Mixing & foils", text: "Mixed for your starting shade, then placed by hand. Where each foil sits decides how the colour grows out." },
  { id: "m3", no: "03", title: "At the basin", text: "Lean back. The tone is refined and your scalp gets some unhurried attention. This is usually where conversation stops." },
  { id: "m4", no: "04", title: "Cut & blow-dry", text: "The cut goes in once the colour can be seen properly. Then a blow-dry built to hold, and a note of what to use at home." },
] as const;

function StepText({ step, className = "w" }: { step: (typeof steps)[number]; className?: string }) {
  return (
    <div className={`st ${className}`}>
      <p className="no">No. {step.no}</p>
      <h3 className="t3">{step.title}</h3>
      <p className="hu">{step.text}</p>
    </div>
  );
}

export default function HomePage() {
  const hero = getImage("consultation");
  const rows = homepageOrder.map((id) => {
    const service = findService(id)!;
    const image = getImage(service.image);
    return {
      id: service.id,
      name: service.name,
      note: service.note,
      price: priceLabel(service),
      href: bookingHref(service.id),
      picture: <Image src={image.src} alt="" width={image.width} height={image.height} sizes="(max-width: 820px) 82vw, 36vw" quality={82} style={{ objectPosition: image.focus }} />,
    };
  });
  const { appStore, googlePlay } = site.app;

  return (
    <>
      <main>
        <section className="hero" aria-label="Opening">
          <div className="hero-st">
            <h1 className="se" data-title data-clear="">
              <span data-line style={{ display: "block", textTransform: "uppercase" }}>Bespoke colour</span>{" "}
              <span data-line style={{ display: "block" }}><em>&amp; quiet luxury</em></span>{" "}
              <span data-line style={{ display: "block" }}><em>in <i>W</i>est Lothian.</em></span>
            </h1>
            <figure className="pl" data-part>
              <Image src={hero.src} alt={hero.alt} width={hero.width} height={hero.height} sizes="(max-width: 820px) 180vw, 82vw" quality={82} preload style={{ objectPosition: hero.focus }} />
            </figure>
            <span data-rise><BookLink className="cta cta--pale" /></span>
          </div>
          <div className="hero-ft" data-rise>
            <p>{site.address.street}, {site.address.area}</p>
            <p>Open Wednesday to Saturday</p>
            <p><a href={phone.href}>{phone.label}</a></p>
          </div>
        </section>

        <section id="the-salon">
          <div data-open><Plate image="salonFloor" className="floor" sizes="100vw" wipe="none" /></div>
          <div className="sec">
            <h2 className="se say" data-ink>
              <span className="a"><Words>Some salons you drop into.</Words></span>{" "}
              <span className="b">
                <span><Words>This one you set</Words></span>{" "}
                <span><Words>the afternoon</Words></span>{" "}
                <span><Words>aside for.</Words></span>
              </span>
            </h2>
            <div className="fr">
              <div>
                <Plate image="frontage" className="r169 bleed" sizes="(max-width: 820px) 100vw, 47vw" />
                <p className="w">Kirsty Livingstone and the team work from a converted stone cottage in Bellsquarry: pale plaster, arched mirrors, cognac leather.</p>
                <p className="se" style={{ fontSize: 26, fontStyle: "italic", lineHeight: 1.3 }}>We’ll pop the kettle on.</p>
              </div>
              <div>
                <Plate image="award" className="r169" sizes="(max-width: 820px) 82vw, 27vw" />
                <p className="sm hu">{site.award.title}<br />{site.award.body}, {site.award.year}</p>
              </div>
            </div>
          </div>
        </section>

        <section className="sec exp" aria-labelledby="expect">
          <Chapter lines={["What to", "expect"]} id="expect" />
          <article>
            <Plate image="swatches" className="r34" sizes="(max-width: 820px) 200vw, 69vw" />
            <div className="st"><h3 className="t3">Colour Masters</h3><p className="hu">Colour Master credentials with Goldwell, Wella and Schwarzkopf. You’re in good hands.</p></div>
          </article>
          <article>
            <Plate image="spritz" className="r34" sizes="(max-width: 820px) 64vw, 21vw" />
            <div className="st"><h3 className="t3">A spritz, if you fancy</h3><p className="hu">We’re licensed, so it’s no trouble at all while your colour takes.</p></div>
          </article>
          <article data-drift="18">
            <Plate image="dog" className="r34" sizes="(max-width: 820px) 82vw, 24vw" />
            <div className="st"><h3 className="t3">Dogs welcome</h3><p className="hu">Bring yours along. Just mention it when you book.</p></div>
          </article>
        </section>

        <section className="dk two sec" id="colour">
          <div className="col">
            <Chapter lines={["Your colour", "appointment"]} />
            <article id="m1" className="st st--2">
              <Plate image="chat" className="r32" sizes="(max-width: 820px) 92vw, 41vw" crop={{ scale: 1.12, at: "46% 78%" }} />
              <StepText step={steps[0]} />
            </article>
            <article id="m3" className="st st--2">
              <Plate image="basin" className="r45 nar" sizes="(max-width: 820px) 82vw, 27vw" />
              <StepText step={steps[2]} />
            </article>
          </div>
          <div className="col" data-drift="32" style={{ marginTop: "8cqw" }}>
            <article id="m2" className="st st--2">
              <Plate image="foils" className="r45 nar end" sizes="(max-width: 820px) 160vw, 48vw" />
              <StepText step={steps[1]} className="nar end" />
            </article>
            <article id="m4" className="st st--2">
              <Plate image="blowDry" className="r32" sizes="(max-width: 820px) 92vw, 41vw" />
              <StepText step={steps[3]} />
            </article>
          </div>
        </section>

        <section className="sec" id="hair" style={{ paddingLeft: 0, paddingRight: 0, paddingTop: "8cqw" }}>
          <h2 className="sr">Services &amp; prices</h2>
          <div className="run se" aria-hidden="true">
            <div data-run><span>Services &amp; prices</span><span>Services &amp; prices</span><span>Services &amp; prices</span></div>
          </div>
          <HomeLedger rows={rows}>
            <p className="sm hu w" style={{ marginTop: 28 }}>
              Every price is {PRICE_TERMS}. <Link className="ln nb" href="/hair">Everything we do</Link>
            </p>
          </HomeLedger>
        </section>

        <section className="tp stay sec">
          <div className="col" style={{ gap: "6cqw" }}>
            <Chapter lines={["While you’re here"]} />
            <article className="st st--2">
              <Plate image="coffee" className="r32" sizes="(max-width: 820px) 98vw, 53vw" />
              <div className="st w"><h3 className="t3">Time for a coffee</h3><p className="hu">A latte and an armchair by the stone. Come ten minutes early and use them.</p></div>
            </article>
          </div>
          <article className="st st--2">
            <Plate image="retail" className="r45" sizes="(max-width: 820px) 170vw, 76vw" crop={{ scale: 1.26, at: "50% 100%" }} />
            <div className="st"><h3 className="t3">To take home</h3><p className="hu">Goldwell, Redken and KMS. We will say so if you don’t need it.</p></div>
          </article>
        </section>

        {clientNotes.length > 0 && (
          <section className="sec" aria-label="From our clients" style={{ display: "grid", gap: "6cqw", justifyItems: "center", textAlign: "center" }}>
            {clientNotes.map((note) => (
              <figure key={note.quote} style={{ maxWidth: "62cqw" }}>
                <blockquote className="t1">{note.quote}</blockquote>
                <figcaption className="sm hu" style={{ marginTop: 24 }}>{note.name}, {note.service}</figcaption>
              </figure>
            ))}
          </section>
        )}

        <section className="app" id="app">
          <div className="app-tx">
            <Chapter lines={["The Du Beau app"]} />
            <p style={{ maxWidth: 340 }}>Keep the salon on your phone, ready for next time.</p>
            {appStore || googlePlay ? (
              <div className="app-go">
                {appStore && <a className="cta" href={appStore} aria-label="Get the app on the App Store">App Store</a>}
                {googlePlay && <a className="cta" href={googlePlay} aria-label="Get the app on Google Play">Google Play</a>}
              </div>
            ) : (
              <p className="no" style={{ fontSize: 22 }}>Coming soon.</p>
            )}
          </div>
          {/* A picture of the app's own first screen. */}
          <div className="ph" data-drift="20" role="img" aria-label="The Du Beau app’s welcome screen on a phone">
            <div><div className="aw"><div className="as" aria-hidden="true">
              <Plate image="consultation" alt="" focus="76% 40%" sizes="(max-width: 820px) 110vw, 36vw" wipe="none" />
              <span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/brand/wordmark-light.svg" alt="" />
                <b className="se">Bespoke colour<br /><i>&amp; quiet luxury</i></b>
                <u>Book an appointment</u><u>Sign in</u>
                <small>{site.address.area}, {site.address.town} {phone.label}</small>
              </span>
            </div></div></div>
          </div>
        </section>
      </main>

      <footer className="dk dk--deep">
        <div className="know">
          <div>
            <div className="st st--2" style={{ justifyItems: "start" }}>
              <Chapter lines={["Good to know"]} />
              <Link className="ln sm" href="/faq">All the answers</Link>
            </div>
            <div className="st" style={{ gap: 36, justifyItems: "start" }}>
              <Phones />
              <div className="sm hu" style={{ display: "flex", flexWrap: "wrap", gap: "24px 56px" }}>
                <div><Address /><a className="ln" href={site.address.map}>Directions</a></div>
                <HoursShort />
              </div>
              <BookLink />
            </div>
          </div>
          <div>
            <div className="st"><h3 className="t3">Patch tests</h3><p className="hu">Every colour appointment needs one, between 48 hours and 3 weeks before. Without it we can’t apply colour on the day.</p></div>
            <div className="st"><h3 className="t3">Deposits</h3><p className="hu">We keep a card on file or take a deposit when you book.</p></div>
            <div className="st" style={{ gap: 16 }}>
              <h3 className="t3">Cancellations</h3>
              <div className="hu"><Cancellation /></div>
              <p className="sm hu">To cancel, please phone <PhoneLink />.</p>
            </div>
          </div>
        </div>
        <Imprint />
      </footer>
    </>
  );
}
