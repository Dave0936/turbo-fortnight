import { BookButton } from "@/components/BookLink";
import { Line } from "@/components/Line";
import { cancellationTiers, closedDays, hours, site } from "@/content/site";

const cell = "border-b border-rule-espresso py-2.25 font-normal";

/** House rules on the left, how to find us on the right. */
export function Colophon() {
  const [booking] = site.phones;
  return (
    <footer
      id="faq"
      className="on-dark relative scroll-mt-18 overflow-hidden bg-espresso px-margin pb-6 pt-[clamp(3.5rem,4.4vw,7rem)] text-plaster"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/monogram-light.svg"
        alt=""
        width={840}
        height={840}
        loading="lazy"
        data-drift="70"
        className="pointer-events-none absolute -right-55 -top-[9vw] h-auto w-140 max-w-none opacity-[0.07] lg:-right-[14vw] lg:w-[66vw]"
      />

      <div className="issue-grid relative gap-y-12">
        <div className="grid content-start gap-7.5 lg:col-span-7">
          <h2
            data-head
            className="caps text-[clamp(3.5rem,7.6vw,8.75rem)] leading-[0.88] tracking-[-0.022em]"
          >
            <Line>House</Line>{" "}
            <Line className="voice ml-[1.42em] pb-[0.1em] text-[1.6em] leading-[0.62]">rules</Line>
          </h2>

          <div className="grid gap-x-6 gap-y-7 md:grid-cols-2">
            <div className="grid content-start gap-1.5">
              <h3 className="font-sans font-semibold">Patch tests</h3>
              <p>
                Required for every colour appointment, between 48 hours and 3 weeks before you come
                in. Without one we can’t apply colour on the day.
              </p>
            </div>
            <div className="grid content-start gap-1.5">
              <h3 className="font-sans font-semibold">Card or deposit</h3>
              <p>
                We keep a card on file or take a deposit when you book, so that the time set aside
                for you is held.
              </p>
            </div>
          </div>

          <div className="grid gap-2.5">
            <h3 id="cancellations" className="scroll-mt-24 font-sans font-semibold">
              Cancellations
            </h3>
            <table
              className="w-full table-fixed border-separate border-spacing-0 text-left"
              aria-labelledby="cancellations"
            >
              <thead>
                <tr className="text-meta text-muted-dark">
                  <th scope="col" className="border-b border-rule-espresso pb-2 font-normal">
                    Notice given
                  </th>
                  <th scope="col" className="border-b border-rule-espresso pb-2 font-normal">
                    What it costs
                  </th>
                </tr>
              </thead>
              <tbody>
                {cancellationTiers.map((tier) => (
                  <tr key={tier.notice}>
                    <th scope="row" className={`${cell} pr-3`}>
                      {tier.notice}
                    </th>
                    <td className={cell}>{tier.cost}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p>
              To cancel or move an appointment, please phone{" "}
              <a href={booking.href} className="quiet-link whitespace-nowrap">
                {booking.label}
              </a>
              .
            </p>
          </div>
        </div>

        <div className="grid content-end gap-6.5 lg:col-span-4 lg:col-start-9">
          <div className="grid justify-items-start whitespace-nowrap font-display text-5xl lining-nums leading-[1.08] tracking-[-0.01em]">
            {site.phones.map((phone) => (
              <a key={phone.href} href={phone.href} className="drawn-link">
                {phone.label}
              </a>
            ))}
          </div>
          <address className="not-italic">
            {site.address.street}
            <br />
            {site.address.area}, {site.address.town}
            <br />
            {site.address.postcode}
            <br />
            <a href={site.address.map} className="quiet-link">
              Directions
            </a>
          </address>
          <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-0.5 tabular-nums">
            {hours.map((slot) => (
              <div key={slot.day} className="col-span-2 grid grid-cols-subgrid">
                <dt>{slot.day}</dt>
                <dd className="text-right">
                  {slot.opens}–{slot.closes}
                </dd>
              </div>
            ))}
            {closedDays.map((day) => (
              <div key={day} className="col-span-2 grid grid-cols-subgrid text-muted-dark">
                <dt>{day}</dt>
                <dd className="text-right">Closed</dd>
              </div>
            ))}
          </dl>
          <a href={`mailto:${site.email}`} className="quiet-link justify-self-start">
            {site.email}
          </a>
          <BookButton tone="light" />
        </div>
      </div>

      <div className="relative mt-[clamp(2rem,2.8vw,4rem)] flex flex-wrap items-end justify-between gap-x-8 gap-y-4 border-t border-rule-espresso pt-5 text-meta text-muted-dark">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/wordmark-light.svg" alt="Du Beau Salon" width={143} height={60} />
        <span>
          {site.name}, {site.address.area}
        </span>
      </div>
    </footer>
  );
}
