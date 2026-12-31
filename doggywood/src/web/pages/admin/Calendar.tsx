import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { addDays, closedLine, formatDate, formatTime, isWeekend, parseTime, rangeDates, salonClosedReason, salonNow, startOfWeek } from "../../../shared/calendar";
import { formatMoney } from "../../../shared/scheduling";
import { statusLabels } from "../../../shared/status";
import { groomLabel, termsOf } from "../../../shared/settings";
import type { Groomer } from "../../../shared/types";
import { patch, post } from "../../api";
import { useConfirm } from "../../components/confirm";
import { formatPhone, paymentMethods } from "../../../shared/format";
import { NewBookingModal } from "./NewBooking";
import { Icon } from "../../components/Icon";
import { ErrorText, Modal, SkeletonRows, useLoad } from "../../components/ui";
import { useSession } from "../../session";
import { AdminLayout } from "./AdminLayout";
import { FB_DRAFT_KEY } from "./Facebook";

const methodLabel = (m?: string) => paymentMethods.find((x) => x.id === m)?.label.toLowerCase() ?? m;

export function payLine(b: any): string {
  const p = b.payment ?? {};
  if (b.status === "collected" && p.finalTotal !== undefined) return `Paid ${formatMoney(p.finalTotal)} by ${methodLabel(p.method)}`;
  if (b.status === "no_show") return p.depositKept ? `Deposit ${formatMoney(b.price.deposit)} kept` : b.depositPaid ? "Deposit to refund" : "No deposit to keep";
  if (b.status === "cancelled") return p.depositKept ? `Deposit ${formatMoney(b.price.deposit)} kept` : b.depositPaid ? "Deposit to refund" : "";
  if (!b.price.deposit) return "";
  return b.depositPaid ? `Deposit paid${p.depositMethod ? ` (${methodLabel(p.depositMethod)})` : ""}` : `Deposit ${formatMoney(b.price.deposit)} due`;
}

export function Calendar() {
  const { toast, salon } = useSession();
  const confirm = useConfirm();
  const nav = useNavigate();
  const today = salonNow().date;
  // At the weekend, open on the coming week rather than the one just finished.
  const thisWeek = () => startOfWeek(isWeekend(today) ? addDays(today, 2) : today);
  const [week, setWeek] = useState(thisWeek);
  const [groomer, setGroomer] = useState("");
  const { data, reload } = useLoad<any>(`/admin/bookings?from=${week}&to=${addDays(week, 4)}`, [week]);
  const [cancelled, setCancelled] = useState<any>(null);
  const [moving, setMoving] = useState<any>(null);
  const [reassigning, setReassigning] = useState<any>(null);
  const [more, setMore] = useState<any>(null);
  const [paying, setPaying] = useState<any>(null);
  const [deposit, setDeposit] = useState<any>(null);
  const [noting, setNoting] = useState<any>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const gName = (id: string) => data?.groomers.find((g: Groomer) => g.id === id)?.name ?? "";
  const days = rangeDates(week, addDays(week, 4));

  const cancel = async (b: any) => {
    const ok = await confirm({ title: `Cancel ${b.dogName}?`, body: `${formatDate(b.date)} at ${formatTime(b.startMin)}. The owner gets a text.${b.depositPaid ? ` Remember to refund the deposit${termsOf(b).keepDeposit ? ` if it's more than ${termsOf(b).cancellationHours} hours away` : ""}.` : ""}`, confirmLabel: "Cancel booking", cancelLabel: "Keep it" });
    if (!ok) return;
    const res = await post<any>(`/admin/bookings/${b.id}/cancel`);
    setCancelled({ ...res, dogName: b.dogName });
    reload();
  };
  const noShow = async (b: any) => {
    const ok = await confirm({ title: `Mark ${b.dogName} as a no-show?`, body: b.depositPaid ? (termsOf(b).keepDeposit ? "The deposit is kept, as the policy says." : "The policy doesn't keep deposits, so remember to refund it.") : "No deposit was paid for this booking.", confirmLabel: "Mark no-show" });
    if (!ok) return;
    await post(`/admin/bookings/${b.id}/no-show`);
    toast("Marked as a no-show");
    reload();
  };

  return (
    <AdminLayout
      title="Bookings"
      action={
        <div className="cal-tools">
          <button className="dw-btn dw-btn--sm" onClick={() => setAdding(week > today ? week : today)}>+ New booking</button>
          <span className="cal-tools__group">
            <button className="dw-round dw-round--sm dw-round--outline" aria-label="Previous week" onClick={() => setWeek(addDays(week, -7))}><Icon name="arrow-back" /></button>
            <span className="sub1" style={{ minWidth: 140, textAlign: "center" }}>Week of {formatDate(week)}</span>
            <button className="dw-round dw-round--sm dw-round--outline" aria-label="Next week" onClick={() => setWeek(addDays(week, 7))}><Icon name="arrow-forward" /></button>
          </span>
          <span className="cal-tools__group cal-tools__group--grow">
          <button className="dw-btn dw-btn--outline dw-btn--sm" disabled={week === thisWeek()} onClick={() => setWeek(thisWeek())}>This week</button>
          <input className="dw-input" type="date" aria-label="Go to date" style={{ width: 170 }} onChange={(e) => e.target.value && setWeek(startOfWeek(isWeekend(e.target.value) ? addDays(e.target.value, 2) : e.target.value))} />
          <select className="dw-input select" style={{ width: 170 }} value={groomer} onChange={(e) => setGroomer(e.target.value)} aria-label="Groomer">
            <option value="">All groomers</option>
            {data?.groomers.map((g: Groomer) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
          </span>
        </div>
      }
    >
      {!data && <SkeletonRows n={4} h={96} />}
      {data && days.map((d) => {
        const closed = salonClosedReason(d, data?.closedDates ?? [], salon.hours);
        const rows = (data?.bookings ?? []).filter((b: any) => b.date === d && (!groomer || b.groomerId === groomer));
        return (
          <section key={d} className="stack-sm">
            <h2 className="h7 row wrap" style={{ gap: 8 }}>
              {formatDate(d)}{d === today && <span className="dw-tag dw-tag--mini dw-tag--accent">Today</span>} {closed && <span className="dw-tag dw-tag--mini dw-tag--pale">{closed}</span>}
            </h2>
            {!rows.length && <p className="sub2">{closed ? "Salon closed." : "No bookings."}</p>}
            {rows.map((b: any) => {
              const started = b.date <= today;
              const live = b.status !== "cancelled" && b.status !== "no_show";
              const pl = payLine(b);
              return (
                <div key={b.id} className={`dw-booking${live ? "" : " dw-booking--cancelled"}`}>
                  <span className="dw-booking__time">{formatTime(b.startMin)}</span>
                  <span className="dw-booking__main">
                    {b.dogName} · {groomLabel(salon, b)} · {gName(b.groomerId)}
                    <small>{b.clientName} · {formatMoney(b.price.total)}{b.seriesId ? " · Yearly series" : ""}{b.consultationRequired ? " · Matting consult" : ""}</small>
                    {(pl || b.note) && <span className="pay-line">{pl}{pl && b.note ? " · " : ""}{b.note && <>Note: <b>{b.note}</b></>}</span>}
                  </span>
                  <span className={`dw-booking__status dw-tag ${b.status === "booked" ? "dw-tag--outline" : !live ? "" : "dw-tag--accent"}`}>{statusLabels[b.status as keyof typeof statusLabels].short}</span>
                  <span className="dw-booking__actions">
                    {live && b.status !== "collected" && started && <button className="dw-btn dw-btn--outline" onClick={() => setPaying(b)}>Complete</button>}
                    {b.status === "booked" && !started && <button className="dw-btn dw-btn--outline" onClick={() => setMoving(b)}>Move</button>}
                    {b.status === "collected" && b.payment?.finalTotal === undefined && <button className="dw-btn dw-btn--outline" onClick={() => setPaying(b)}>Record payment</button>}
                    <button className="dw-btn dw-btn--outline" onClick={() => setMore(b)}>More</button>
                  </span>
                </div>
              );
            })}
          </section>
        );
      })}

      {more && (
        <Modal title={`${more.dogName} · ${formatDate(more.date)} ${formatTime(more.startMin)}`} onClose={() => setMore(null)}>
          <p className="sub2">{more.clientName}{more.clientMobile ? ` · ${formatPhone(more.clientMobile)}` : ""} · {groomLabel(salon, more)} with {gName(more.groomerId)}</p>
          <div className="menu-list">
            {more.clientMobile && <a className="dw-btn dw-btn--outline" href={`tel:${more.clientMobile}`}>Call {more.clientName?.split(" ")[0]}</a>}
            {!more.clientRemoved && <button className="dw-btn dw-btn--outline" onClick={() => { nav(`/admin/clients/${more.clientId}`); }}>Open client record</button>}
            {more.status === "booked" && <button className="dw-btn dw-btn--outline" onClick={() => { setMoving(more); setMore(null); }}>Move</button>}
            {more.status === "booked" && <button className="dw-btn dw-btn--outline" onClick={() => { setReassigning(more); setMore(null); }}>Reassign groomer</button>}
            {more.price.deposit > 0 && more.status !== "cancelled" && more.status !== "no_show" && <button className="dw-btn dw-btn--outline" onClick={() => { setDeposit(more); setMore(null); }}>{more.depositPaid ? "Change deposit" : "Deposit paid"}</button>}
            {more.status === "collected" && <button className="dw-btn dw-btn--outline" onClick={() => { setPaying(more); setMore(null); }}>Edit payment</button>}
            <button className="dw-btn dw-btn--outline" onClick={() => { setNoting(more); setMore(null); }}>{more.note ? "Edit note" : "Add note"}</button>
            {(more.status === "booked" || more.status === "checked_in") && more.date <= today && <button className="dw-btn dw-btn--outline" onClick={() => { const b = more; setMore(null); noShow(b); }}>No-show</button>}
            {more.status === "booked" && <button className="dw-btn dw-btn--outline" onClick={() => { const b = more; setMore(null); cancel(b); }}>Cancel booking</button>}
          </div>
        </Modal>
      )}
      {paying && <CompleteModal b={paying} onClose={() => setPaying(null)} onDone={() => { setPaying(null); toast("Payment recorded"); reload(); }} />}
      {deposit && <DepositModal b={deposit} onClose={() => setDeposit(null)} onDone={() => { setDeposit(null); toast("Deposit updated"); reload(); }} />}
      {noting && <NoteModal b={noting} onClose={() => setNoting(null)} onDone={() => { setNoting(null); toast("Note saved"); reload(); }} />}
      {adding && data && <NewBookingModal date={adding} groomers={data.groomers} onClose={() => setAdding(null)} onDone={(r) => { setAdding(null); toast(`${r.dogName} booked for ${formatDate(r.date)} at ${formatTime(r.startMin)}`); setWeek(startOfWeek(r.date)); reload(); }} />}

      {cancelled && (
        <Modal title="Booking cancelled" onClose={() => setCancelled(null)}>
          <p className="sub1">
            {formatDate(cancelled.freedSlot.date)} at {formatTime(cancelled.freedSlot.startMin)} with {cancelled.freedSlot.groomer} is free again. Want to fill it?
          </p>
          <div className="fb-preview"><div className="fb-preview__body" style={{ paddingTop: 12 }}>{cancelled.facebookDraft.caption}</div></div>
          <div className="row wrap" style={{ gap: 10 }}>
            <button
              className="dw-btn"
              onClick={() => {
                sessionStorage.setItem(FB_DRAFT_KEY, JSON.stringify(cancelled.facebookDraft));
                nav("/admin/facebook");
              }}
            >
              Draft Facebook post
            </button>
            <button className="dw-btn dw-btn--outline" onClick={() => setCancelled(null)}>Not now</button>
          </div>
        </Modal>
      )}
      {moving && <MoveModal b={moving} groomers={data.groomers} onClose={() => setMoving(null)} onDone={() => { setMoving(null); toast("Booking moved"); reload(); }} />}
      {reassigning && <ReassignModal b={reassigning} groomers={data.groomers} onClose={() => setReassigning(null)} onDone={(n) => { setReassigning(null); toast(`Reassigned to ${n}`); reload(); }} />}
    </AdminLayout>
  );
}

export function CompleteModal({ b, onClose, onDone }: { b: any; onClose: () => void; onDone: () => void }) {
  const start = b.payment?.finalTotal ?? b.price.total;
  const [amount, setAmount] = useState((start / 100).toFixed(2));
  const [method, setMethod] = useState<string>(b.payment?.method ?? "card");
  const [error, setError] = useState<string | null>(null);
  const pence = Math.round(parseFloat(amount || "0") * 100);
  const depositPaid = b.depositPaid ? b.price.deposit : 0;
  return (
    <Modal title={`${b.status === "collected" ? "Payment" : "Complete"} · ${b.dogName}`} onClose={onClose}>
      <p className="sub2">Quoted {formatMoney(b.price.total)} at booking{b.consultationRequired ? ", plus a matting check" : ""}. Change the price if the groom took more or less.</p>
      <label className="dw-field">Final price (£)<input className="dw-input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))} /></label>
      {depositPaid > 0 && <p className="sub2">Deposit of {formatMoney(depositPaid)} already paid, so <b>{formatMoney(Math.max(0, pence - depositPaid))}</b> to take now.</p>}
      <div className="choice-row" role="group" aria-label="Paid by">
        {paymentMethods.filter((m) => m.id !== "online").map((m) => <button key={m.id} className="dw-chip" aria-pressed={method === m.id} onClick={() => setMethod(m.id)}>{m.label}</button>)}
      </div>
      <ErrorText error={error} />
      <button className="dw-btn dw-btn--block" disabled={!amount.trim() || Number.isNaN(pence)} onClick={async () => { try { await post(`/admin/bookings/${b.id}/complete`, { finalTotal: pence, method }); onDone(); } catch (e) { setError((e as Error).message); } }}>
        {!amount.trim() ? "Enter the final price" : b.status === "collected" ? "Save payment" : `Paid ${formatMoney(pence)} · mark collected`}
      </button>
    </Modal>
  );
}

function DepositModal({ b, onClose, onDone }: { b: any; onClose: () => void; onDone: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const save = async (method: string | null) => {
    try {
      await post(`/admin/bookings/${b.id}/deposit`, { method });
      onDone();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <Modal title={`Deposit · ${b.dogName}`} onClose={onClose}>
      <p className="sub2">{formatMoney(b.price.deposit)} deposit. How was it paid?</p>
      <div className="choice-row">
        {paymentMethods.map((m) => <button key={m.id} className="dw-chip" aria-pressed={b.payment?.depositMethod === m.id} onClick={() => save(m.id)}>{m.label}</button>)}
      </div>
      {b.depositPaid && <button className="dw-btn dw-btn--outline dw-btn--sm" onClick={() => save(null)}>Not paid after all</button>}
      <ErrorText error={error} />
    </Modal>
  );
}

function NoteModal({ b, onClose, onDone }: { b: any; onClose: () => void; onDone: () => void }) {
  const [note, setNote] = useState(b.note ?? "");
  return (
    <Modal title={`Note · ${b.dogName}`} onClose={onClose}>
      <label className="dw-field">Shown on the calendar and the groomer's run-sheet<textarea className="dw-input dw-textarea" rows={3} value={note} onChange={(e) => setNote(e.target.value)} /></label>
      <button className="dw-btn dw-btn--block" onClick={async () => { await patch(`/admin/bookings/${b.id}/note`, { note }); onDone(); }}>Save note</button>
    </Modal>
  );
}

function MoveModal({ b, groomers, onClose, onDone }: { b: any; groomers: Groomer[]; onClose: () => void; onDone: () => void }) {
  const [date, setDate] = useState(b.date);
  const [time, setTime] = useState(formatTime(b.startMin));
  const [groomerId, setGroomerId] = useState(b.groomerId);
  const [error, setError] = useState<string | null>(null);
  const qs = new URLSearchParams({ packageId: b.packageId, size: b.sizeAtBooking ?? "medium", coat: b.intake?.coat ?? "good", temperament: (b.intake?.temperament ?? []).join(","), groomerId, date, from: date, days: "1", minutes: String(b.endMin - b.startMin) });
  const avail = useLoad<any>(date ? `/availability?${qs}` : null, [date, groomerId]);
  const free: { startMin: number }[] = (avail.data?.slots ?? []).filter((s: any) => s.available);
  const closed = avail.data?.days?.[0]?.closedReason;
  return (
    <Modal title={`Move ${b.dogName}`} onClose={onClose}>
      <div className="grid-2">
        <label className="dw-field">Date<input className="dw-input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label className="dw-field">Time<input className="dw-input" type="time" step={1800} value={time} onChange={(e) => setTime(e.target.value)} /></label>
      </div>
      <label className="dw-field">Groomer
        <select className="dw-input select" value={groomerId} onChange={(e) => setGroomerId(e.target.value)}>
          {groomers.filter((g) => g.active).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
      </label>
      <div className="stack-sm">
        <span className="field-label">Free times for {groomers.find((g) => g.id === groomerId)?.name ?? "this groomer"}</span>
        {closed ? (
          <p className="sub2">{closedLine(closed)}</p>
        ) : avail.data && !free.length ? (
          <p className="sub2">No free times that day. You can still type a time above.</p>
        ) : (
          <div className="slot-grid" role="group" aria-label="Free times">
            {free.map((s) => (
              <button key={s.startMin} type="button" className="dw-chip" aria-pressed={time === formatTime(s.startMin)} onClick={() => setTime(formatTime(s.startMin))}>{formatTime(s.startMin)}</button>
            ))}
          </div>
        )}
      </div>
      <ErrorText error={error} />
      <button className="dw-btn dw-btn--block" onClick={async () => { try { await post(`/admin/bookings/${b.id}/move`, { date, startMin: parseTime(time), groomerId }); onDone(); } catch (e) { setError((e as Error).message); } }}>Move booking</button>
    </Modal>
  );
}

function ReassignModal({ b, groomers, onClose, onDone }: { b: any; groomers: Groomer[]; onClose: () => void; onDone: (name: string) => void }) {
  const [error, setError] = useState<string | null>(null);
  const go = async (to: string | null) => {
    const res = await post<any>("/admin/reassign", { fromGroomerId: b.groomerId, toGroomerId: to, bookingIds: [b.id], apply: true });
    const row = res.rows[0];
    if (!row?.toGroomerId) return setError(row?.clash ?? "Nobody else is free then");
    onDone(groomers.find((g) => g.id === row.toGroomerId)?.name ?? "");
  };
  return (
    <Modal title={`Reassign ${b.dogName} · ${formatDate(b.date)} ${formatTime(b.startMin)}`} onClose={onClose}>
      <button className="dw-btn dw-btn--block" onClick={() => go(null)}>First available groomer</button>
      <div className="row wrap" style={{ gap: 8 }}>
        {groomers.filter((g) => g.active && g.id !== b.groomerId).map((g) => <button key={g.id} className="dw-chip" onClick={() => go(g.id)}>{g.name}</button>)}
      </div>
      <ErrorText error={error} />
    </Modal>
  );
}
