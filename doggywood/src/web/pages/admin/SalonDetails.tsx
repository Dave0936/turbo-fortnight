// The cards on Settings for what the owner edits herself: how to reach the salon, what clients are
// told about dropping off, the booking rules, and every text and email.
import { useState } from "react";
import { addDays, formatDate, salonNow } from "../../../shared/calendar";
import { formatPhone } from "../../../shared/format";
import { current, daysBefore, detailsOf, messageOf, messages, REMINDER_DAYS, reminderDays, textCount, write, type MessageId, type MessageValues } from "../../../shared/messages";
import type { SalonSettings } from "../../../shared/settings";
import { contactDetails, dayAndTime } from "../../../shared/status";
import { temperamentTags } from "../../../shared/tenant";
import { patch } from "../../api";
import { Amount, Example, Row, useSave, whole, WordsBox } from "../../components/editing";
import { ErrorText, Modal } from "../../components/ui";

type CardProps = { s: SalonSettings; onSaved: (message: string) => void };
const saveSection = (section: Partial<Record<keyof SalonSettings, unknown>>) => patch("/admin/settings", section);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function ContactCard({ s, onSaved }: CardProps) {
  const was = { ...s.contact, phone: formatPhone(s.contact.phone), mobile: formatPhone(s.contact.mobile) };
  const [f, setF] = useState(was);
  const { error, busy, save } = useSave(() => onSaved("Contact details saved"));
  const field = (key: "phone" | "mobile" | "unit" | "building" | "street" | "town" | "postcode", label: string) => (
    <label className="dw-field">{label}<input className="dw-input" inputMode={key === "phone" || key === "mobile" ? "tel" : undefined} value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })} /></label>
  );
  return (
    <section className="dw-card stack" aria-labelledby="contact">
      <h2 id="contact" className="h6">Contact details</h2>
      <p className="sub2">These show in the app, in your texts and emails, and to search engines.</p>
      <div className="grid-2">
        {field("phone", "Phone number")}
        {field("mobile", "Salon mobile")}
      </div>
      <p className="sub2">The mobile is optional. Your own alerts are texted to it, such as a visit moved online or somebody asking for a call back. Without one they go to your phone number, and a landline can't show texts.</p>
      <label className="dw-check"><input type="checkbox" checked={f.clientsCanText} onChange={(e) => setF({ ...f, clientsCanText: e.target.checked })} />Clients can text the mobile too</label>
      <div className="grid-2">
        {field("unit", "Unit or number")}
        {field("building", "Building")}
        {field("street", "Street")}
        {field("town", "Town")}
        {field("postcode", "Postcode")}
      </div>
      <ErrorText error={error} />
      <button className="dw-btn" disabled={busy || same(f, was)} onClick={() => save(() => saveSection({ contact: f }))}>Save contact details</button>
    </section>
  );
}

export function DropOffNotesCard({ s, onSaved }: CardProps) {
  const was = { notes: s.dropOff.notes.join("\n"), smallPrint: s.dropOff.smallPrint };
  const [f, setF] = useState(was);
  const { error, busy, save } = useSave(() => onSaved("Drop-off notes saved"));
  return (
    <section className="dw-card stack" aria-labelledby="dropoff">
      <h2 id="dropoff" className="h6">Drop-off notes</h2>
      <p className="sub2">Clients see these under your address once they've booked.</p>
      <label className="dw-field">Notes, one on each line<textarea className="dw-input dw-textarea" rows={7} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></label>
      <label className="dw-field">Small print<textarea className="dw-input dw-textarea" rows={2} maxLength={200} value={f.smallPrint} onChange={(e) => setF({ ...f, smallPrint: e.target.value })} /></label>
      <p className="sub2">The small print also shows beside the price while they're booking.</p>
      <ErrorText error={error} />
      <button className="dw-btn" disabled={busy || same(f, was)} onClick={() => save(() => saveSection({ dropOff: { notes: f.notes.split("\n"), smallPrint: f.smallPrint } }))}>Save notes</button>
    </section>
  );
}

export function RulesCard({ s, onSaved }: CardProps) {
  const r = s.rules;
  const was = { weeksAhead: String(r.weeksAhead), perDog: String(r.perDog), gapMin: String(r.gapMin), extraMin: String(r.extraMin), extraFor: r.extraFor };
  const [f, setF] = useState(was);
  const { error, busy, save } = useSave(() => onSaved("Booking rules saved"));
  return (
    <section className="dw-card stack" aria-labelledby="rules">
      <h2 id="rules" className="h6">Booking rules</h2>
      <p className="sub2">Visits already booked keep the time they have. The first two are for clients booking online, so you can go past them when you book for somebody.</p>
      <div className="grid-2">
        <Amount label="Clients can book up to" unit="weeks ahead" value={f.weeksAhead} onChange={(weeksAhead) => setF({ ...f, weeksAhead })} />
        <Amount label="Each dog can have" unit="booked" value={f.perDog} onChange={(perDog) => setF({ ...f, perDog })} />
        <Amount label="Gap between dogs" unit="min" value={f.gapMin} onChange={(gapMin) => setF({ ...f, gapMin })} />
        <Amount label="Extra time" unit="min" value={f.extraMin} onChange={(extraMin) => setF({ ...f, extraMin })} />
      </div>
      <div className="stack-sm">
        <span className="label">Dogs that get the extra time</span>
        <div className="row wrap" style={{ gap: 8 }}>
          {temperamentTags.map((t) => <button key={t.id} type="button" className="dw-chip" aria-pressed={f.extraFor.includes(t.id)} onClick={() => setF({ ...f, extraFor: temperamentTags.map((x) => x.id).filter((id) => (id === t.id) !== f.extraFor.includes(id)) })}>{t.label}</button>)}
        </div>
      </div>
      <ErrorText error={error} />
      <button className="dw-btn" disabled={busy || same(f, was)} onClick={() => save(() => saveSection({ rules: { weeksAhead: whole(f.weeksAhead), perDog: whole(f.perDog), gapMin: whole(f.gapMin), extraMin: whole(f.extraMin), extraFor: f.extraFor } }))}>Save rules</button>
    </section>
  );
}

const textsSay = (n: number) => `${n} text${n === 1 ? "" : "s"}`;

/** A visit next week, so she can see each message the way a client would. */
function exampleValues(s: SalonSettings): MessageValues {
  const at = (weeks: number) => ({ date: addDays(salonNow().date, 7 * weeks), startMin: 600 });
  return {
    ...contactDetails(s),
    "dog name": "Biscuit",
    "first name": "Sarah",
    groom: "full groom",
    groomer: "Kerry",
    day: formatDate(at(1).date),
    "day and time": dayAndTime(at(1)),
    "ready time": "12:00",
    reference: "DW-7K2M",
    // As long as a real one, because length is what a text costs.
    "tracking link": `${location.origin}/status/3f0c1a52-9b7e-4d16-8a43-5e2d7c90b1f8?t=${"4a7c91e05d2b".repeat(3)}`,
    "number of visits": "9 visits",
    "first visit": dayAndTime(at(1)),
    "how often": "every 6 weeks",
    "list of visits": [1, 7, 13].map((w) => `${formatDate(at(w).date, true)} 10:00`).join("\n") + "\n…",
  };
}

export function MessagesCard({ s, onSaved }: CardProps) {
  const [editing, setEditing] = useState<MessageId | null>(null);
  const values = exampleValues(s);
  const days = reminderDays(s.messages);
  return (
    <section className="dw-card" aria-labelledby="messages">
      <h2 id="messages" className="h6">Texts and emails to clients</h2>
      <p className="sub2">Change the words of any of these, choose when reminders go out, and stop the texts you don't need. Beside each one is how many texts you'd pay for: 160 characters fit in one.</p>
      {messages.map(({ id }) => {
        const m = current(s.messages, id);
        const example = write(s.messages, id, values);
        return (
          <Row key={id} name={m.name} off={m.off && "Stopped"} value={m.email || !example ? "Email" : textsSay(textCount(example.words).texts)} onEdit={() => setEditing(id)}>
            {id === "reminder" && days ? `By text, ${daysBefore(days)}` : m.when}{s.messages[id]?.words ? " · your own words" : ""}
          </Row>
        );
      })}
      {editing && <MessageModal key={editing} s={s} id={editing} values={values} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); onSaved("Saved. It's used from now on."); }} />}
    </section>
  );
}

function MessageModal({ s, id, values, onClose, onSaved }: { s: SalonSettings; id: MessageId; values: MessageValues; onClose: () => void; onSaved: () => void }) {
  const standard = messageOf(id)!;
  const now = current(s.messages, id);
  const [f, setF] = useState({ words: now.words, subject: now.subject ?? "", on: !now.off, days: s.messages.reminder?.days ?? reminderDays({})! });
  const { error, busy, save } = useSave(onSaved);
  const example = write({ [id]: { words: f.words, subject: f.subject } }, id, values)!;
  const count = textCount(example.words);
  const own = f.words !== standard.words || f.subject !== (standard.subject ?? "");
  return (
    <Modal title={now.name} onClose={onClose}>
      <p className="sub2">{standard.when}.</p>
      {standard.canStop && <label className="dw-check"><input type="checkbox" checked={f.on} onChange={(e) => setF({ ...f, on: e.target.checked })} />Send this text</label>}
      {f.on && (
        <>
          {id === "reminder" && (
            <label className="dw-field">Send it
              <select className="dw-input select" value={f.days} onChange={(e) => setF({ ...f, days: Number(e.target.value) })}>
                {REMINDER_DAYS.map((d) => <option key={d} value={d}>{daysBefore(d)}, at the same time of day</option>)}
              </select>
            </label>
          )}
          {standard.subject && <label className="dw-field">Email subject<input className="dw-input" maxLength={100} value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} /></label>}
          <WordsBox label="Words" words={f.words} onChange={(words) => setF({ ...f, words })} details={detailsOf(standard).map((d) => d.word)} max={standard.email ? 2000 : 480} />
          {f.words.trim() && (
            <Example>{standard.subject && <><b>{example.subject}</b>{"\n"}</>}{example.words}</Example>
          )}
          {standard.adds && <p className="sub2">{standard.adds}</p>}
          {!standard.email && <p className="sub2">Sends as {textsSay(count.texts)}.{count.special ? " There's an emoji or a special character in it, so only 70 characters fit in each text instead of 160." : ""}</p>}
          {own && <button type="button" className="link-btn" style={{ alignSelf: "flex-start" }} onClick={() => setF({ ...f, words: standard.words, subject: standard.subject ?? "" })}>Use the standard words</button>}
        </>
      )}
      <ErrorText error={error} />
      <button className="dw-btn dw-btn--block" disabled={busy} onClick={() => save(() => patch(`/admin/settings/messages/${id}`, { words: f.words, subject: f.subject, off: !f.on, days: f.days }))}>Save</button>
    </Modal>
  );
}
