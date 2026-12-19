import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { addDays, formatDate, formatTime, isWeekend, parseTime, rangeDates, salonClosedReason, salonNow, startOfWeek } from "../../../shared/calendar";
import { formatMoney } from "../../../shared/scheduling";
import { statusLabels } from "../../../shared/status";
import { getPackage } from "../../../shared/tenant";
import type { Groomer } from "../../../shared/types";
import { post } from "../../api";
import { Icon } from "../../components/Icon";
import { ErrorText, Modal, useLoad } from "../../components/ui";
import { useSession } from "../../session";
import { AdminLayout } from "./AdminLayout";
import { FB_DRAFT_KEY } from "./Facebook";

export function Calendar() {
  const { toast } = useSession();
  const nav = useNavigate();
  // At the weekend, open on the coming week rather than the one just finished.
  const [week, setWeek] = useState(() => { const t = salonNow().date; return startOfWeek(isWeekend(t) ? addDays(t, 2) : t); });
  const [groomer, setGroomer] = useState("");
  const { data, reload } = useLoad<any>(`/admin/bookings?from=${week}&to=${addDays(week, 4)}`, [week]);
  const [cancelled, setCancelled] = useState<any>(null);
  const [moving, setMoving] = useState<any>(null);
  const [reassigning, setReassigning] = useState<any>(null);
  const gName = (id: string) => data?.groomers.find((g: Groomer) => g.id === id)?.name ?? "";
  const days = rangeDates(week, addDays(week, 4));

  return (
    <AdminLayout
      title="Bookings"
      action={
        <div className="row wrap" style={{ gap: 8 }}>
          <button className="dw-round dw-round--sm dw-round--outline" aria-label="Previous week" onClick={() => setWeek(addDays(week, -7))}><Icon name="arrow-back" /></button>
          <span className="sub1" style={{ minWidth: 150, textAlign: "center" }}>Week of {formatDate(week)}</span>
          <button className="dw-round dw-round--sm dw-round--outline" aria-label="Next week" onClick={() => setWeek(addDays(week, 7))}><Icon name="arrow-forward" /></button>
          <select className="dw-input select" style={{ width: 170, height: 44 }} value={groomer} onChange={(e) => setGroomer(e.target.value)} aria-label="Groomer">
            <option value="">All groomers</option>
            {data?.groomers.map((g: Groomer) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </div>
      }
    >
      {days.map((d) => {
        const closed = salonClosedReason(d);
        const rows = (data?.bookings ?? []).filter((b: any) => b.date === d && (!groomer || b.groomerId === groomer));
        return (
          <section key={d} className="stack-sm">
            <h2 className="h7">{formatDate(d)} {closed && <span className="dw-tag dw-tag--mini dw-tag--pale">{closed}</span>}</h2>
            {!rows.length && <p className="sub2">{closed ? "" : "No bookings."}</p>}
            {rows.map((b: any) => (
              <div key={b.id} className={`dw-booking${b.status === "cancelled" ? " dw-booking--cancelled" : ""}`}>
                <span className="dw-booking__time">{formatTime(b.startMin)}</span>
                <span className="dw-booking__main">
                  {b.dogName} · {getPackage(b.packageId).name} · {gName(b.groomerId)}
                  <small>{b.clientName} · {formatMoney(b.price.total)}{b.seriesId ? " · Yearly series" : ""}{b.consultationRequired ? " · Matting consult" : ""}</small>
                </span>
                <span className={`dw-booking__status dw-tag ${b.status === "booked" ? "dw-tag--outline" : b.status === "cancelled" || b.status === "no_show" ? "" : "dw-tag--accent"}`}>{statusLabels[b.status as keyof typeof statusLabels].short}</span>
                {b.status === "booked" && (
                  <span className="dw-booking__actions">
                    <button className="dw-btn dw-btn--outline" onClick={() => setMoving(b)}>Move</button>
                    <button className="dw-btn dw-btn--outline" onClick={() => setReassigning(b)}>Reassign</button>
                    <button
                      className="dw-btn dw-btn--outline"
                      onClick={async () => {
                        if (!confirm(`Cancel ${b.dogName} on ${formatDate(b.date)} at ${formatTime(b.startMin)}? The owner gets an SMS.`)) return;
                        const res = await post<any>(`/admin/bookings/${b.id}/cancel`);
                        setCancelled({ ...res, dogName: b.dogName });
                        reload();
                      }}
                    >
                      Cancel
                    </button>
                  </span>
                )}
              </div>
            ))}
          </section>
        );
      })}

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

function MoveModal({ b, groomers, onClose, onDone }: { b: any; groomers: Groomer[]; onClose: () => void; onDone: () => void }) {
  const [date, setDate] = useState(b.date);
  const [time, setTime] = useState(formatTime(b.startMin));
  const [groomerId, setGroomerId] = useState(b.groomerId);
  const [error, setError] = useState<string | null>(null);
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
