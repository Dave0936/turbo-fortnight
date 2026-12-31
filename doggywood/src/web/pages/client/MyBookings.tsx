import { useState } from "react";
import { Link } from "react-router-dom";
import { addDays, formatDate, formatTime, salonNow } from "../../../shared/calendar";
import { formatMoney } from "../../../shared/scheduling";
import { statusLabels } from "../../../shared/status";
import type { GroomStatus } from "../../../shared/types";
import { post } from "../../api";
import { useConfirm } from "../../components/confirm";
import { BottomNav, ContactActions, ErrorText, LogoButton, Modal, Notice, SkeletonRows, useLoad } from "../../components/ui";
import { useSession } from "../../session";

type Visit = {
  id: string;
  reference: string;
  date: string;
  startMin: number;
  readyMin: number;
  status: GroomStatus;
  packageId: string;
  packageName: string;
  dogId: string;
  dogName?: string;
  size: string;
  coat: string;
  groomerId: string;
  groomerName?: string;
  total: number;
  deposit: number;
  depositPaid?: boolean;
  seriesId?: string;
  canChange: boolean;
  canCancel: boolean;
  minutes: number;
  /** The notice this visit was booked on. */
  cancellationHours: number;
  keepDeposit: boolean;
};

export function MyBookings() {
  const { actor, tenant, salon, toast } = useSession();
  const confirm = useConfirm();
  const { data, error, reload } = useLoad<{ upcoming: Visit[]; past: Visit[] }>(actor?.role === "client" ? "/me/bookings" : null, [actor?.userId]);
  const [moving, setMoving] = useState<Visit | null>(null);
  const [err, setErr] = useState<string | null>(null);
  // Usually one number. After the salon changes its policy, visits keep the notice they were booked on.
  const notice = [...new Set((data?.upcoming ?? []).map((v) => v.cancellationHours))].sort((a, b) => a - b);
  // Yearly-plan visits: show only the next one per plan, with a count of the rest.
  const seen = new Set<string>();
  const shown = (data?.upcoming ?? []).filter((v) => {
    if (!v.seriesId) return true;
    if (seen.has(v.seriesId)) return false;
    seen.add(v.seriesId);
    return true;
  });
  const laterInPlan = (v: Visit) => (data?.upcoming ?? []).filter((x) => x.seriesId === v.seriesId && x.id !== v.id).length;

  const cancel = async (v: Visit) => {
    const late = !v.canChange && !v.seriesId;
    const ok = await confirm({
      title: `Cancel ${v.dogName}'s ${formatDate(v.date)} groom?`,
      body: late
        ? `It's less than ${v.cancellationHours} hours away${v.keepDeposit ? `, so under our policy ${v.depositPaid ? "the deposit is kept" : "a late-cancellation charge may apply"}` : ""}. We'll let the salon know straight away.`
        : "We'll let the salon know straight away, so someone else can have the slot.",
      confirmLabel: "Cancel groom",
      cancelLabel: "Keep it",
    });
    if (!ok) return;
    setErr(null);
    try {
      const r = await post<{ late: boolean }>(`/me/bookings/${v.id}/cancel`);
      toast(r.late ? "Cancelled. As it was short notice, the salon will be in touch." : "Groom cancelled");
      reload();
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  return (
    <div className="phone">
      <main className="screen screen--nav">
        <header className="app-header">
          <h1 className="h5">My bookings</h1>
          <LogoButton />
        </header>
        {!actor && (
          <Notice>
            <Link to="/account?signin=1">Sign in</Link> to see, change or cancel your bookings. Booked as a guest? Your confirmation text has a link to your booking.
          </Notice>
        )}
        {actor && actor.role !== "client" && <Notice muted>This page is for clients. Staff can see every booking in the calendar.</Notice>}
        <ErrorText error={error || err} />

        {!data && actor?.role === "client" && !error && <SkeletonRows n={3} h={140} />}
        {data && (
          <>
            <section className="stack-sm" aria-labelledby="coming">
              <h2 id="coming" className="h6">Coming up</h2>
              {shown.map((v) => (
                <article key={v.id} className="dw-card stack-sm">
                  <div className="row row--between" style={{ alignItems: "flex-start" }}>
                    <div className="stack-sm" style={{ gap: 2 }}>
                      <b style={{ fontSize: 17 }}>{formatDate(v.date)} · {formatTime(v.startMin)}</b>
                      <span className="sub2">{v.dogName} · {v.packageName}{v.groomerName ? ` with ${v.groomerName}` : ""}</span>
                      <span className="sub2">Ready about {formatTime(v.readyMin)} · {formatMoney(v.total)}{v.deposit ? ` · deposit ${v.depositPaid ? "paid" : formatMoney(v.deposit)}` : ""}</span>
                    </div>
                    <span className={`dw-tag ${v.status === "booked" ? "dw-tag--outline" : "dw-tag--ink"}`}>{statusLabels[v.status].short}</span>
                  </div>
                  {v.status === "booked" ? (
                    <div className="row wrap" style={{ gap: 8 }}>
                      {v.canChange && <button className="dw-btn dw-btn--outline dw-btn--sm" onClick={() => setMoving(v)}>Change time</button>}
                      {v.canCancel && <button className="dw-btn dw-btn--outline dw-btn--sm" onClick={() => cancel(v)}>Cancel</button>}
                    </div>
                  ) : (
                    <Link className="dw-btn dw-btn--sm" to={`/status/${v.id}`}>Follow the groom</Link>
                  )}
                  {v.seriesId ? (
                    <p className="sub2">
                      Part of {v.dogName}'s yearly plan{laterInPlan(v) ? `, with ${laterInPlan(v)} more visit${laterInPlan(v) === 1 ? "" : "s"} booked after this` : ""}. Call us to move plan visits.{" "}
                      <Link to={`/dogs/${v.dogId}`}>See the plan</Link>
                    </p>
                  ) : (
                    v.status === "booked" && !v.canChange && <p className="sub2">Less than {v.cancellationHours} hours to go, so changes need a quick call.</p>
                  )}
                </article>
              ))}
              {!data.upcoming.length && <Notice muted>Nothing booked right now.</Notice>}
              <Link to="/book" className="dw-btn dw-btn--block">Book a groom</Link>
            </section>

            {data.past.length > 0 && (
              <section className="stack-sm" aria-labelledby="past">
                <h2 id="past" className="h6">Past visits</h2>
                {data.past.map((v) => (
                  <div key={v.id} className="dw-run">
                    <span className="dw-run__main">
                      {formatDate(v.date, true)} · {v.dogName}
                      <small>{v.packageName}{v.groomerName ? ` · ${v.groomerName}` : ""}</small>
                    </span>
                    <span className="dw-tag dw-tag--outline dw-tag--mini">{statusLabels[v.status].short}</span>
                  </div>
                ))}
              </section>
            )}

            <section className="section">
              <h2 className="h6">Need help?</h2>
              <p className="sub2">You can change or cancel up to {notice.length ? notice.join(" or ") : salon.policy.cancellationHours} hours before{notice.length > 1 ? ", depending on when you booked" : ""}. After that, or for yearly-plan visits, call {tenant?.phone.display ?? "the salon"}.</p>
              <ContactActions compact />
            </section>
          </>
        )}
      </main>
      <BottomNav />
      {moving && <MoveVisit visit={moving} onClose={() => setMoving(null)} onDone={() => { setMoving(null); toast("Booking moved. We've texted you the new time."); reload(); }} />}
    </div>
  );
}

function MoveVisit({ visit, onClose, onDone }: { visit: Visit; onClose: () => void; onDone: () => void }) {
  const start = addDays(salonNow().date, 1);
  const [day, setDay] = useState<string | null>(null);
  const base = `/availability?packageId=${visit.packageId}&size=${visit.size}&coat=${visit.coat}&minutes=${visit.minutes}`;
  const days = useLoad<any>(`${base}&from=${start}&days=21`);
  const chosen = day ?? days.data?.days?.find((d: any) => d.available)?.date ?? null;
  const slots = useLoad<any>(chosen ? `${base}&date=${chosen}&from=${chosen}&days=1` : null, [chosen]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const open = (days.data?.days ?? []).filter((d: any) => d.available);

  return (
    <Modal title={`Move ${visit.dogName}'s groom`} onClose={onClose}>
      <p className="sub2">Now {formatDate(visit.date)} at {formatTime(visit.startMin)}. Pick a new day and time.</p>
      <span className="field-label">Day</span>
      <div className="chip-scroll" role="group" aria-label="Day">
        {open.map((d: any) => (
          <button key={d.date} className="dw-chip" aria-pressed={chosen === d.date} onClick={() => setDay(d.date)}>{formatDate(d.date)}</button>
        ))}
      </div>
      {days.data && !open.length && <Notice muted>No free days in the next three weeks. Give us a call.</Notice>}
      {chosen && (
        <>
          <span className="field-label">Time</span>
          <div className="slot-grid">
            {(slots.data?.slots ?? []).filter((s: any) => s.available).map((s: any) => (
              <button
                key={s.startMin}
                className="dw-chip"
                disabled={saving}
                onClick={async () => {
                  setSaving(true);
                  setError(null);
                  try {
                    await post(`/me/bookings/${visit.id}/move`, { date: chosen, startMin: s.startMin });
                    onDone();
                  } catch (e) {
                    setError((e as Error).message);
                    setSaving(false);
                  }
                }}
              >
                {formatTime(s.startMin)}
              </button>
            ))}
          </div>
          {slots.data && !slots.data.slots.some((s: any) => s.available) && <p className="sub2">No free times that day.</p>}
        </>
      )}
      <ErrorText error={error} />
    </Modal>
  );
}
