/**
 * Staff log a phoned cancellation, or a missed visit. The panel works out the
 * tier and what it would cost, but a person always chooses what happens and
 * presses the button. Letting someone off needs a reason. The line it will write
 * in the log is shown before anything is saved.
 */
import { useState } from "react";
import { parseTime, salonInstant, salonNow } from "../../shared/calendar";
import { cancellationTier, feeFor, freeUntil, hoursOfNotice, tiers, type Fee, type HeldBy, type Tier } from "../../shared/cancellation";
import { cancellationLine, choicesFor, problemWith, type Decision, type PhoneCancellation } from "../../shared/phone-cancellation";
import { formatMoney } from "../../shared/scheduling";
import { clock, shortDay } from "../../shared/when";
import { post } from "../api";
import { useSession } from "../session";
import { Icon } from "./Icon";
import { ErrorText, Modal } from "./ui";

export type CancellableBooking = {
  id: string;
  client: string;
  service: string;
  startsAt: string;
  held: HeldBy;
  /** The estimate agreed at booking. Null while the salon has no price for it. */
  agreedPence: number | null;
};

export function CancellationDrawer({ booking, onClose, onDone }: { booking: CancellableBooking; onClose: () => void; onDone: (line: string) => void }) {
  const { actor } = useSession();
  // One id per drawer: a second press, or a retry after a lost signal, can't charge twice.
  const [requestId] = useState(() => crypto.randomUUID());
  return (
    <Modal title="Phoned to cancel" onClose={onClose}>
      <CancellationForm
        booking={booking}
        by={actor?.name ?? "Staff"}
        onConfirm={async (input, line) => {
          await post(`/admin/bookings/${booking.id}/phone-cancellation`, { requestId, ...input } satisfies PhoneCancellation);
          onDone(line);
        }}
      />
    </Modal>
  );
}

type Call = "now" | "earlier" | "no-show";

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** "Rang 47 hours 36 minutes before. It was free until 11:00 on Thu 21 Jan." */
export function noticeLine(startsAt: string, rangAt: string | null, tier: Tier): string {
  if (rangAt === null) return "No call, and they didn't turn up.";
  if (tier === "no-show") return "Rang after the visit had started.";
  const total = Math.floor(hoursOfNotice(startsAt, rangAt) * 60 + 1e-6);
  const hours = Math.floor(total / 60);
  const before =
    hours >= 96 ? count(Math.floor(hours / 24), "day") : [hours && count(hours, "hour"), total % 60 && count(total % 60, "minute")].filter(Boolean).join(" ") || "moments";
  if (tier === "free") return `Rang ${before} before, so there's no charge.`;
  if (tier === "same-day") return `Rang on the day itself, ${before} before.`;
  const until = freeUntil(startsAt);
  return `Rang ${before} before. It was free until ${clock(until)} on ${shortDay(until)}.`;
}

export function CancellationForm({
  booking,
  by,
  onConfirm,
  now,
}: {
  booking: CancellableBooking;
  by: string;
  onConfirm: (input: Omit<PhoneCancellation, "requestId">, line: string) => Promise<void>;
  now?: Date;
}) {
  const { client, service, startsAt, held, agreedPence } = booking;
  const [opened] = useState(() => now ?? new Date());
  const started = opened >= new Date(startsAt);
  const [call, setCall] = useState<Call>(started ? "no-show" : "now");
  const [earlier, setEarlier] = useState("");
  const [picked, setPicked] = useState<Decision["kind"] | null>(null);
  const [reason, setReason] = useState("");
  const [pounds, setPounds] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rang = whenRang(call, earlier, opened);
  const tier = rang.ok ? cancellationTier(startsAt, rang.at) : null;
  const fee = tier && feeFor(tier, held, agreedPence);
  const choices = fee ? choicesFor(fee) : [];
  // With no charge there is only one outcome. Otherwise nothing is chosen for them.
  const kind = tier === "free" ? choices[0]! : picked && choices.includes(picked) ? picked : null;
  const decision = kind && fee ? toDecision(kind, fee, reason, pounds) : null;
  const problem = !rang.ok ? rang.why : !decision || !fee ? "Please choose what happens." : problemWith(decision, fee);
  const line = decision && rang.ok ? cancellationLine({ client, startsAt, rangAt: rang.at, held, decision, by }) : null;

  const choose = (next: Call) => {
    setCall(next);
    setPicked(null);
    setError(null);
  };

  async function save() {
    if (problem || !decision || !rang.ok || !line || busy) return;
    setBusy(true);
    setError(null);
    try {
      await onConfirm({ rangAt: rang.at, decision }, line);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  const local = salonNow(opened);
  const latest = `${local.date}T${clock(opened)}`;

  return (
    <div className="db db-cancel">
      <p style={{ fontSize: 15 }}>
        {client}
        <br />
        <span style={{ color: "var(--ink-soft)" }}>
          {service}, {shortDay(startsAt)}, {clock(startsAt)}
        </span>
      </p>

      <fieldset>
        <legend className="db-s" style={{ marginBottom: 8 }}>
          When did they ring?
        </legend>
        <div className="db-pairs">
          <button type="button" className="db-slot" aria-pressed={call === "now"} onClick={() => choose("now")}>
            Just now, {clock(opened)}
          </button>
          <button type="button" className="db-slot" aria-pressed={call === "earlier"} onClick={() => choose("earlier")}>
            Earlier
          </button>
          <button type="button" className="db-slot" style={{ gridColumn: "1 / -1" }} aria-pressed={call === "no-show"} disabled={!started} onClick={() => choose("no-show")}>
            Didn't turn up
          </button>
        </div>
        {call === "earlier" && (
          <label className="db-field" style={{ marginTop: 14 }}>
            Day and time they rang
            <input className="db-input" type="datetime-local" name="rang-at" value={earlier} max={latest} onChange={(e) => setEarlier(e.target.value)} />
          </label>
        )}
      </fieldset>

      <dl className="db-tiers">
        {(
          [
            [["free"], tiers.free.label, held.kind === "deposit" ? "Free, refund deposit" : "Free"],
            [["late"], tiers.late.label, held.kind === "deposit" ? "Keep deposit" : "50%"],
            [["same-day", "no-show"], "Same day, or no-show", held.kind === "deposit" ? "Keep deposit" : "100%"],
          ] as [Tier[], string, string][]
        ).map(([which, label, cost]) => (
          <div key={label} data-on={tier !== null && which.includes(tier)}>
            <dt>{label}</dt>
            <dd>{cost}</dd>
          </div>
        ))}
      </dl>
      <p className="db-note" role="status">
        <Icon name="clock" size={20} />
        <span>{rang.ok && tier ? noticeLine(startsAt, rang.at, tier) : !rang.ok && rang.why}</span>
      </p>

      {fee && (
        <fieldset>
          <legend className="sr">What would you like to do?</legend>
          <div className="db-rows">
            {choices.map((c) => {
              const words = choiceWords(c, fee, held, tier!);
              return (
                <label key={c} className="db-opt">
                  <input type="radio" name="cancel-outcome" checked={kind === c} onChange={() => setPicked(c)} />
                  <span>
                    {words.name}
                    <br />
                    <span className="db-s">{words.sub}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}
      {kind === "charge" && fee?.action === "decide" && (
        <label className="db-field">
          Amount to charge, in pounds
          <input className="db-input db-num" type="text" inputMode="decimal" name="amount" autoComplete="off" value={pounds} onChange={(e) => setPounds(e.target.value)} />
        </label>
      )}
      {kind === "let-off" && (
        <label className="db-field">
          Reason, for the record
          <input className="db-input" type="text" name="reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Unwell, family, our mistake" />
        </label>
      )}

      {line && !problem && (
        <div>
          <p className="db-s">What will be recorded</p>
          <p style={{ fontSize: 15 }}>{line}</p>
        </div>
      )}
      {error && <ErrorText error={error} />}
      <div className="db-foot">
        <button type="button" className="db-btn" disabled={!!problem || busy} aria-busy={busy} onClick={save}>
          {busy ? "One moment" : ctaFor(decision, call === "no-show")}
        </button>
        {problem && rang.ok && <p className="db-s">{problem}</p>}
      </div>
    </div>
  );
}

function whenRang(call: Call, earlier: string, opened: Date): { ok: true; at: string | null } | { ok: false; why: string } {
  if (call === "no-show") return { ok: true, at: null };
  if (call === "now") return { ok: true, at: opened.toISOString() };
  const [date, time] = earlier.split("T");
  if (!date || !time) return { ok: false, why: "Please say when they rang." };
  // The field holds the salon's clock, whatever the device is set to.
  const at = salonInstant(date, parseTime(time));
  return at > opened ? { ok: false, why: "That's later than now. Please check the time." } : { ok: true, at: at.toISOString() };
}

/** "42.50" to 4250. Anything unclear becomes 0, which can't be charged. */
export function penceFrom(text: string): number {
  const clean = text.trim().replace(/^£\s*/, "");
  return /^\d{1,5}(\.\d{1,2})?$/.test(clean) ? Math.round(Number(clean) * 100) : 0;
}

function toDecision(kind: Decision["kind"], fee: Fee, reason: string, pounds: string): Decision {
  if (kind === "let-off") return { kind, reason };
  if (kind === "charge") return { kind, pence: fee.action === "charge-card" ? fee.pence : penceFrom(pounds) };
  return { kind };
}

function choiceWords(kind: Decision["kind"], fee: Fee, held: HeldBy, tier: Tier): { name: string; sub: string } {
  const last4 = held.kind === "card" ? held.last4 : "";
  if (kind === "charge")
    return fee.action === "charge-card"
      ? { name: `Charge ${formatMoney(fee.pence)}`, sub: `From the card ending ${last4}. They get a receipt.` }
      : { name: "Charge an amount", sub: `No price was agreed, so enter it. The policy is ${tiers[tier].share * 100}% of the booked service, from the card ending ${last4}.` };
  if (kind === "keep-deposit") return { name: "Charge nothing more", sub: "The deposit is kept." };
  if (kind === "let-off")
    return held.kind === "nothing"
      ? { name: "Cancel without a charge", sub: "Nothing is held for this visit, so no fee can be taken here." }
      : { name: "Let them off", sub: held.kind === "deposit" ? "The deposit goes back to their card." : "Nothing is taken." };
  return { name: "Cancel, no charge", sub: held.kind === "deposit" ? "The deposit goes back to their card." : held.kind === "card" ? "Their saved card is removed." : "Nothing was held." };
}

function ctaFor(decision: Decision | null, missed: boolean): string {
  const verb = missed ? "Record" : "Cancel";
  if (!decision) return missed ? "Record missed visit" : "Cancel booking";
  if (decision.kind === "let-off") return `${verb}, no charge`;
  if (decision.kind === "keep-deposit") return `${verb}, keep deposit`;
  if (decision.kind === "charge") return decision.pence ? `${verb} and charge ${formatMoney(decision.pence)}` : `${verb} and charge`;
  return "Cancel booking";
}
