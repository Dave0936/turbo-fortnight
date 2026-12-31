import { Link, useParams, useSearchParams } from "react-router-dom";
import { formatDate, formatTime, salonInstant } from "../../../shared/calendar";
import { formatMoney } from "../../../shared/scheduling";
import { groomLabel, termsOf } from "../../../shared/settings";
import type { PublicTenantConfig } from "../../../shared/tenant";
import { Icon } from "../../components/Icon";
import { InstallPrompt } from "../../components/InstallPrompt";
import { useSession } from "../../session";
import { ContactActions, DropOffCard, FacebookLinks, Loading, Notice, useLoad } from "../../components/ui";

function icsFor(b: any, dogName: string, groom: string, salon: PublicTenantConfig) {
  const plain = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`);
  const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const start = salonInstant(b.date, b.startMin);
  const end = salonInstant(b.date, b.readyMin);
  const ics = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Doggywood//Booking//EN", "BEGIN:VEVENT",
    `UID:${b.id}@doggywood`, `DTSTAMP:${fmt(new Date())}`, `DTSTART:${fmt(start)}`, `DTEND:${fmt(end)}`,
    `SUMMARY:${dogName} at Doggywood (${groom})`,
    `LOCATION:${plain(salon.address.oneLine)}`,
    `DESCRIPTION:Ref ${b.reference}. Call ${salon.phone.display} to change.`,
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`;
}

export function Confirmed() {
  const { id } = useParams();
  const { actor, salon, tenant } = useSession();
  const [params] = useSearchParams();
  const t = params.get("t") ?? "";
  const { data, error } = useLoad<any>(`/bookings/${id}?t=${encodeURIComponent(t)}`);
  if (error) return <div className="phone"><main className="screen"><Notice>{error}</Notice></main></div>;
  if (!data || !tenant) return <div className="phone"><Loading /></div>;
  const b = data.booking;
  return (
    <div className="phone">
      <main className="screen">
        <div className="stack-sm" style={{ alignItems: "center", textAlign: "center", paddingTop: 12 }}>
          <span className="big-check" aria-hidden="true"><Icon name="check" /></span>
          <h1 className="h5">You're booked!</h1>
          <p className="sub2">Text {data.client ? "" : "and email "}confirmation sent · Ref {b.reference}</p>
        </div>
        <section className="dw-ticket" aria-label="Booking ticket">
          <div className="row row--between">
            <span className="dw-ticket__name">{data.dog?.name}</span>
            <span className="dw-tag dw-tag--accent">{groomLabel(salon, { packageId: b.packageId })}</span>
          </div>
          <div className="ticket-cols">
            <div>
              <div className="dw-ticket__k">Drop off</div>
              <div className="sub1">{formatDate(b.date)}</div>
              <div className="dw-ticket__time">{formatTime(b.startMin)}</div>
            </div>
            <div>
              <div className="dw-ticket__k">Ready about</div>
              <div className="sub1">&nbsp;</div>
              <div className="dw-ticket__time">{formatTime(b.readyMin)}</div>
            </div>
          </div>
          <div className="dw-ticket__cut" />
          <div className="dw-ticket__row"><span>Groomer</span><span>{data.groomer?.name}</span></div>
          {b.addOnIds?.length > 0 && <div className="dw-ticket__row"><span>Extras</span><span>{b.addOnIds.map((id: string) => salon.addOns.find((a) => a.id === id)?.name).filter(Boolean).join(", ")}</span></div>}
          <div className="dw-ticket__row"><span>Estimated total</span><span>{formatMoney(b.price.total)}</span></div>
          {b.price.deposit > 0 && <div className="dw-ticket__row"><span>Deposit</span><span>{b.depositPaid ? `${formatMoney(b.price.deposit)} paid` : `${formatMoney(b.price.deposit)} due`}</span></div>}
        </section>
        {b.consultationRequired && <Notice>We'll have a quick look at {data.dog?.name}'s coat at drop-off and confirm any de-matting surcharge before we start.</Notice>}
        <DropOffCard />
        <div className="stack-sm">
          <a className="dw-btn dw-btn--block" href={icsFor(b, data.dog?.name ?? "Groom", groomLabel(salon, b), tenant)} download={`doggywood-${b.reference}.ics`}>
            Add to my calendar
          </a>
          <Link className="dw-btn dw-btn--accent dw-btn--block" to={`/status/${b.id}?t=${encodeURIComponent(t)}`}>
            Track the groom on the day
          </Link>
        </div>
        <InstallPrompt />
        <section className="section" aria-labelledby="change">
          <h2 id="change" className="h6">Need to change something?</h2>
          <p className="sub2">You can move or cancel up to {termsOf(b).cancellationHours} hours before{actor?.role === "client" ? " from My bookings" : ""}. After that, give us a call.</p>
          {actor?.role === "client" && <Link className="dw-btn dw-btn--outline dw-btn--block" to="/bookings">My bookings</Link>}
          <ContactActions />
          <FacebookLinks />
        </section>
        <Link to="/home" className="dw-btn dw-btn--outline" style={{ alignSelf: "center" }}>Back to home</Link>
      </main>
    </div>
  );
}
