/**
 * The last step of a booking: how the time is held, the cancellation policy, and
 * a tick to agree to it.
 *
 * No payment provider is wired in. Pass a CardSlot once the salon has one. Until
 * then leave it out, and the booking goes through as a request that the salon
 * finishes by phone.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { tiers } from "../../shared/cancellation";
import type { BookingInput, PolicyDto } from "../../shared/contract";
import { formatMoney } from "../../shared/scheduling";
import { monthYear } from "../../shared/when";
import { Icon } from "./Icon";
import { PhoneLink, useSalonPhone, type Phone } from "./SalonPhone";
import { ErrorText } from "./ui";

export type HoldKind = "card" | "deposit";

/** The one place a payment provider plugs in. */
export type CardSlot = {
  /** Who keeps the card, such as "Stripe". */
  keptBy: string;
  /** The provider's own card fields. The salon's code never sees a card number. */
  fields: (kind: HoldKind) => ReactNode;
  /** "card" saves it and takes nothing. "deposit" takes the deposit. */
  confirm: (kind: HoldKind) => Promise<{ ok: true; intentId: string } | { ok: false; message?: string }>;
};

export type PolicyConsentProps = {
  policy: PolicyDto;
  /** Null until the salon sets one, and then no deposit is offered. */
  depositPence: number | null;
  cardSlot?: CardSlot;
  /** The held time: "Thu 21 Jan, 10:00" and when the hold ends. */
  hold?: { label: string; expiresAt: string };
  /** Books. A rejection's message is shown to the client. */
  onBook: (consent: Pick<BookingInput, "payment" | "policyVersion">) => Promise<void>;
  onHoldEnded?: () => void;
};

const DECLINED = "Your bank didn't accept that card. Nothing was taken. Try again, or use another card.";
const MINUTE = 60_000;

export const PolicyConsent = (props: PolicyConsentProps) => <PolicyConsentView {...props} phone={useSalonPhone()} />;

export function PolicyConsentView(props: PolicyConsentProps & { phone: Phone }) {
  const { policy, depositPence, cardSlot, hold, phone, onBook, onHoldEnded } = props;
  const [kind, setKind] = useState<HoldKind>("card");
  // Remember which version was ticked: if the policy changes, the tick goes with it.
  const [agreedTo, setAgreedTo] = useState<number | null>(null);
  const agreed = agreedTo === policy.version;
  const [busy, setBusy] = useState(false);
  const [declined, setDeclined] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Once a card is saved or a deposit paid, trying again must not do it twice.
  const done = useRef<{ kind: HoldKind; intentId: string } | null>(null);

  const [now, setNow] = useState(() => Date.now());
  const endsAt = hold && new Date(hold.expiresAt).getTime();
  useEffect(() => {
    if (!endsAt) return;
    const timer = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(timer);
  }, [endsAt]);
  const left = endsAt ? endsAt - now : null;
  const ended = left !== null && left <= 0;
  const minutes = left === null ? 0 : Math.max(1, Math.round(left / MINUTE));

  const deposit = cardSlot && depositPence !== null ? formatMoney(depositPence) : null;
  const paying = cardSlot && kind === "deposit" && deposit ? "deposit" : cardSlot ? "card" : null;
  const cta = busy ? "One moment" : paying === "deposit" ? `Pay ${deposit} and book` : paying === "card" ? "Save card and book" : "Send request";

  async function book() {
    if (!agreed || busy || ended) return;
    setBusy(true);
    setDeclined(null);
    setError(null);
    try {
      if (cardSlot && paying && !done.current) {
        const result = await cardSlot.confirm(paying);
        if (!result.ok) return setDeclined(result.message ?? DECLINED);
        done.current = { kind: paying, intentId: result.intentId };
      }
      await onBook({ payment: done.current ?? { kind: "by-phone" }, policyVersion: policy.version });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="db db-consent">
      {declined && (
        <p className="db-note db-note--stop" role="alert">
          <Icon name="alert" size={20} />
          <span>{declined}</span>
        </p>
      )}
      <section>
        <h2 className="db-t2">
          Hold <em>your time</em>
        </h2>
        {cardSlot ? (
          <div className="db-rows" role="radiogroup" aria-label="How to hold your time">
            <div>
              <label className="db-opt">
                <input type="radio" name="hold-with" checked={paying === "card"} disabled={busy || !!done.current} onChange={() => setKind("card")} />
                <span>
                  <span className="db-t3" style={{ display: "block" }}>
                    Save a card
                  </span>
                  <span className="db-s">Nothing is taken today. We only use it for a late cancellation or missed visit.</span>
                </span>
              </label>
              {paying === "card" && <CardFields slot={cardSlot} kind="card" />}
            </div>
            {deposit && (
              <div>
                <label className="db-opt">
                  <input type="radio" name="hold-with" checked={paying === "deposit"} disabled={busy || !!done.current} onChange={() => setKind("deposit")} />
                  <span>
                    <span className="db-t3" style={{ display: "block" }}>
                      Pay a deposit instead
                    </span>
                    <span className="db-s">{deposit} now, taken off your bill.</span>
                  </span>
                </label>
                {paying === "deposit" && <CardFields slot={cardSlot} kind="deposit" />}
              </div>
            )}
          </div>
        ) : (
          <p className="db-note db-note--wait">
            <Icon name="phone" size={20} />
            <span>We'll ring you to take a card or deposit. Your visit isn't confirmed until we've spoken.</span>
          </p>
        )}
      </section>

      <section>
        <h2 className="db-t2">
          If your <em>plans change</em>
        </h2>
        <dl className="db-rows">
          <div className="db-kv">
            <dt>{tiers.free.label}</dt>
            <dd>{tiers.free.cost}</dd>
          </div>
          <div className="db-kv">
            <dt>{tiers.late.label}</dt>
            <dd>{tiers.late.cost}</dd>
          </div>
          <div className="db-kv">
            <dt>Same day, or no-show</dt>
            <dd>{tiers["same-day"].cost}</dd>
          </div>
        </dl>
        <p className="db-note">
          <Icon name="phone" size={20} />
          <span>
            Cancellations are by phone only.
            <br />
            <PhoneLink phone={phone} />
          </span>
        </p>
        <details className="db-full">
          <summary>Read the full policy</summary>
          <p>{policy.text}</p>
        </details>
        <label className="db-agree">
          <input type="checkbox" checked={agreed} onChange={(e) => setAgreedTo(e.target.checked ? policy.version : null)} />
          <span>
            I've read and agree to the cancellation policy, including how {paying === "card" ? "my saved card" : paying === "deposit" ? "my deposit" : "a card or deposit"} may be used.
            <br />
            <span className="db-s">
              Policy version {policy.version}, {monthYear(policy.inUseFrom)}
            </span>
          </span>
        </label>
      </section>

      {hold && !ended && (declined || left! <= 5 * MINUTE) && (
        <p className="db-note db-note--wait" role="status">
          <Icon name="clock" size={20} />
          <span>
            We're holding {hold.label} for you for another {minutes} {minutes === 1 ? "minute" : "minutes"}.
          </span>
        </p>
      )}
      {error && <ErrorText error={error} />}
      {ended ? (
        <div className="db-foot">
          <p className="db-note db-note--wait" role="alert" style={{ textAlign: "left" }}>
            <Icon name="clock" size={20} />
            <span>We could only hold {hold!.label} for ten minutes. It may still be free, so have another look.</span>
          </p>
          <button type="button" className="db-btn" onClick={onHoldEnded}>
            Choose a time again
          </button>
        </div>
      ) : (
        <div className="db-foot">
          <button type="button" className="db-btn" disabled={!agreed || busy} aria-busy={busy} onClick={book}>
            {cta}
          </button>
          {!agreed && <p className="db-s">Please tick the policy box first.</p>}
          {declined && (
            <p className="db-s">
              Card trouble? We can book you in by phone: <PhoneLink phone={phone} />
            </p>
          )}
        </div>
      )}
    </div>
  );
}

const CardFields = ({ slot, kind }: { slot: CardSlot; kind: HoldKind }) => (
  <div className="db-more">
    {slot.fields(kind)}
    <p className="db-s" style={{ display: "flex", gap: 10 }}>
      <Icon name="lock" size={18} />
      <span>Kept by {slot.keptBy}. The salon never sees your card number.</span>
    </p>
  </div>
);
