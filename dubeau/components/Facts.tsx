import { cancellationRows } from "@/content/policies";
import { closedDays, hours, phone, site } from "@/content/site";

export function Hours({ className = "rows" }: { className?: string }) {
  return (
    <dl className={`${className} tn`}>
      {hours.map((slot) => (
        <div key={slot.day} className="kv"><dt>{slot.day}</dt><dd>{slot.opens}–{slot.closes}</dd></div>
      ))}
      {closedDays.map((day) => (
        <div key={day} className="kv"><dt>{day}</dt><dd>Closed</dd></div>
      ))}
    </dl>
  );
}

/** "Wed, Thu 08:00–20:00": days that share hours share a line. */
export function HoursShort() {
  const lines: { days: string[]; times: string }[] = [];
  for (const slot of hours) {
    const times = `${slot.opens}–${slot.closes}`;
    const last = lines.at(-1);
    if (last?.times === times) last.days.push(slot.short);
    else lines.push({ days: [slot.short], times });
  }
  return (
    <p className="tn">
      {lines.map((line) => <span key={line.times} style={{ display: "block" }}>{line.days.join(", ")} {line.times}</span>)}
    </p>
  );
}

export function Address() {
  const { street, area, town, postcode } = site.address;
  return <address>{street}, {area}<br />{town} {postcode}</address>;
}

export function Phones({ className = "se", size = 28 }: { className?: string; size?: number }) {
  return (
    <p className={className} style={{ fontSize: size, lineHeight: 1.4 }}>
      {site.phones.map((p) => <a key={p.href} href={p.href} style={{ display: "block" }}>{p.label}</a>)}
    </p>
  );
}

export function PhoneLink() {
  return <a className="ln nb" href={phone.href}>{phone.label}</a>;
}

export function Cancellation() {
  return (
    <dl className="rows">
      {cancellationRows.map((row) => (
        <div key={row.notice} className="kv"><dt>{row.notice}</dt><dd>{row.cost}</dd></div>
      ))}
    </dl>
  );
}

/** 48 hours to settle, then ready for colour until three weeks after the test. */
export function PatchTestWindow() {
  return (
    <figure className="win sm" aria-label="A patch test counts from 48 hours until 3 weeks after it is done">
      <span /><span />
      <p>48 hours<br />to settle</p>
      <p>Ready for colour, up to 3 weeks<br />after your test</p>
    </figure>
  );
}
