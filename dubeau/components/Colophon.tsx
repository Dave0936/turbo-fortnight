import { BookButton } from "@/components/BookLink";
import { Hours } from "@/components/Hours";
import { Line } from "@/components/Line";
import { cancellationTiers, site } from "@/content/site";

/** How to find us on the left, the rules on the right. */
export function Colophon() {
  const [booking] = site.phones;
  return (
    <footer id="faq" className="on-dark scroll-mt-19 bg-espresso text-plaster">
      <div className="spread pb-[max(5rem,7vw)] pt-chapter md:items-stretch">
        <div className="grid content-between gap-[max(3.5rem,6vw)]">
          <h2 data-head className="caps text-chapter">
            <Line>House rules</Line>
          </h2>
          <div className="grid justify-items-start gap-9">
            <p className="grid justify-items-start font-display text-[clamp(2rem,2.7vw,2.75rem)] lining-nums leading-[1.3]">
              {site.phones.map((phone) => (
                <a key={phone.href} href={phone.href} className="drawn-link">
                  {phone.label}
                </a>
              ))}
            </p>
            <div className="flex flex-wrap gap-x-14 gap-y-6 text-meta text-muted-dark">
              <address className="not-italic">
                {site.address.street}, {site.address.area}
                <br />
                {site.address.town} {site.address.postcode}
                <br />
                <a href={site.address.map} className="quiet-link">
                  Directions
                </a>
              </address>
              <Hours />
            </div>
            <BookButton tone="light" />
          </div>
        </div>

        <div className="grid content-start gap-13">
          <div className="grid gap-3">
            <h3>Patch tests</h3>
            <p className="text-muted-dark">
              Every colour appointment needs one, between 48 hours and 3 weeks before. Without it we
              can’t apply colour on the day.
            </p>
          </div>
          <div className="grid gap-3">
            <h3>Card or deposit</h3>
            <p className="text-muted-dark">
              We keep a card on file or take a deposit when you book.
            </p>
          </div>
          <div className="grid gap-4">
            <h3>Cancellations</h3>
            <dl className="text-muted-dark">
              {cancellationTiers.map((tier) => (
                <div
                  key={tier.notice}
                  className="flex justify-between gap-6 border-t border-rule-espresso py-3"
                >
                  <dt>{tier.notice}</dt>
                  <dd className="text-right">{tier.cost}</dd>
                </div>
              ))}
            </dl>
            <p className="text-meta text-muted-dark">
              To cancel, please phone{" "}
              <a href={booking.href} className="quiet-link whitespace-nowrap">
                {booking.label}
              </a>
              .
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-6 px-margin pb-[max(2rem,3vw)] text-meta text-muted-dark">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/wordmark-light.svg" alt="Du Beau Salon" width={107} height={45} />
        <a href={`mailto:${site.email}`} className="quiet-link">
          {site.email}
        </a>
      </div>
    </footer>
  );
}
