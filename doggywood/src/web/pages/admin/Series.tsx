import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { addDays, formatDate, formatTime, parseTime, salonNow } from "../../../shared/calendar";
import { formatMoney } from "../../../shared/scheduling";
import { daysBefore } from "../../../shared/messages";
import { choices, groomLabel, offered, sizeLabel, type OpeningHours } from "../../../shared/settings";
import type { Booking, Groomer, Series as SeriesT } from "../../../shared/types";
import { patch, post } from "../../api";
import { ErrorText, Modal, Notice, useLoad } from "../../components/ui";
import { useSession } from "../../session";
import { useConfirm } from "../../components/confirm";
import { formatPhone } from "../../../shared/format";
import { AdminLayout } from "./AdminLayout";

type Row = { occurrence: number; targetDate: string; date: string; startMin: number; groomerId: string; status: "clear" | "moved" | "manual" | "unresolved"; conflict?: string; reason?: string };
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];
/** Start times on the half hour, up to an hour before closing, plus the one already chosen. */
const startTimes = (h: OpeningHours, chosen: number) => {
  const out = Array.from({ length: Math.max(1, (h.closeMin - h.openMin) / 30 - 1) }, (_, i) => h.openMin + i * 30);
  return out.includes(chosen) ? out : [...out, chosen].sort((a, b) => a - b);
};

export function SeriesList() {
  const { salon } = useSession();
  const [status, setStatus] = useState("active");
  const [groomer, setGroomer] = useState("");
  const { data } = useLoad<{ series: any[] }>(`/admin/series?status=${status}&groomer=${groomer}`, [status, groomer]);
  const groomers = useLoad<{ groomers: Groomer[] }>("/admin/groomers");
  return (
    <AdminLayout title="Yearly series" action={<Link className="dw-btn" to="/admin/series/new">New yearly series</Link>}>
      <div className="row wrap" style={{ gap: 12 }}>
        <div className="pill-track" role="group" aria-label="Status">
          {["active", "cancelled", "completed", ""].map((s) => (
            <button key={s} aria-pressed={status === s} onClick={() => setStatus(s)}>{s ? s[0].toUpperCase() + s.slice(1) : "All"}</button>
          ))}
        </div>
        <select className="dw-input select" style={{ width: 200, height: 48 }} value={groomer} onChange={(e) => setGroomer(e.target.value)} aria-label="Groomer">
          <option value="">All groomers</option>
          {groomers.data?.groomers.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
      </div>
      <div className="dw-scroll-x" tabIndex={0} role="region" aria-label="Series">
      <table className="table dw-table dw-table--stack">
        <thead><tr><th>Dog</th><th>Package</th><th>Every</th><th>Slot</th><th>Groomer</th><th>Next visit</th><th>Left</th><th>Done</th><th /></tr></thead>
        <tbody>
          {data?.series.map((s) => (
            <tr key={s.id}>
              <td data-label="Dog"><b>{s.dogName}</b></td>
              <td data-label="Package">{groomLabel(salon, s)}</td>
              <td data-label="Every">{s.intervalWeeks} weeks</td>
              <td data-label="Slot">{WEEKDAYS[s.weekday - 1]} {formatTime(s.startMin)}</td>
              <td data-label="Groomer">{s.groomerName}</td>
              <td data-label="Next visit">{s.next ? `${formatDate(s.next.date)} ${formatTime(s.next.startMin)}` : "—"}</td>
              <td data-label="Left" className="tnum">{s.remaining}</td>
              <td data-label="Done" className="tnum">{s.completed}</td>
              <td data-label=""><Link to={`/admin/series/${s.id}`} className="dw-btn dw-btn--outline dw-btn--sm">Open</Link></td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      {data && !data.series.length && <Notice muted>No series match these filters.</Notice>}
    </AdminLayout>
  );
}

export function SeriesNew() {
  const { toast, salon } = useSession();
  const packages = offered(salon.packages);
  const nav = useNavigate();
  const dogs = useLoad<{ dogs: any[] }>("/admin/dogs");
  const groomers = useLoad<{ groomers: Groomer[] }>("/admin/groomers");
  const [f, setF] = useState({ dogId: "", packageId: "full_groom", groomerId: "", intervalWeeks: 6 as 4 | 6 | 8 | 12, weekday: 1, startMin: 600, startDate: addDays(salonNow().date, 7), sendYearSummary: true, reminders48h: true });
  const [overrides, setOverrides] = useState<Record<number, { date: string; startMin: number }>>({});
  const [pv, setPv] = useState<{ rows: Row[]; totalMin: number; endDate: string; summary: { visits: number; moved: number; unresolved: number }; price: { total: number } } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editRow, setEditRow] = useState<Row | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!f.dogId && dogs.data?.dogs[0]) setF((x) => ({ ...x, dogId: dogs.data!.dogs.find((d) => d.name === "Biscuit")?.id ?? dogs.data!.dogs[0].id }));
    if (!f.groomerId && groomers.data?.groomers[0]) setF((x) => ({ ...x, groomerId: groomers.data!.groomers.find((g) => g.active)!.id }));
  }, [dogs.data, groomers.data, f.dogId, f.groomerId]);

  // Start on something the salon still offers, on a day it's open.
  useEffect(() => {
    const { days } = salon.hours;
    if (packages.length) setF((x) => ({ ...x, packageId: packages.some((p) => p.id === x.packageId) ? x.packageId : packages[0].id, weekday: days.includes(x.weekday) ? x.weekday : days[0] }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [salon]);

  const body = useMemo(() => ({ ...f, overrides }), [f, overrides]);
  useEffect(() => {
    if (!f.dogId || !f.groomerId) return;
    const t = setTimeout(() => {
      post<any>("/admin/series/preview", body).then((r) => { setPv(r); setError(null); }, (e) => { setPv(null); setError(e.message); });
    }, 200);
    return () => clearTimeout(t);
  }, [body, f.dogId, f.groomerId]);

  const dog = dogs.data?.dogs.find((d) => d.id === f.dogId);
  const gName = (id: string) => groomers.data?.groomers.find((g) => g.id === id)?.name ?? "";

  return (
    <AdminLayout title="Reserve a year of visits">
      <div className="cols">
        <section className="dw-card stack">
          <label className="dw-field">Dog
            <select className="dw-input select" value={f.dogId} onChange={(e) => { setF({ ...f, dogId: e.target.value }); setOverrides({}); }}>
              {dogs.data?.dogs.map((d) => <option key={d.id} value={d.id}>{d.name} · {d.breed} ({d.client?.firstName} {d.client?.lastName})</option>)}
            </select>
          </label>
          <label className="dw-field">Package
            <select className="dw-input select" value={f.packageId} onChange={(e) => setF({ ...f, packageId: e.target.value })}>
              {packages.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.durationMin} min</option>)}
            </select>
          </label>
          <div className="stack-sm">
            <span className="label">Repeat every</span>
            <div className="pill-track" role="group" aria-label="Interval">
              {([4, 6, 8, 12] as const).map((w) => <button key={w} aria-pressed={f.intervalWeeks === w} onClick={() => { setF({ ...f, intervalWeeks: w }); setOverrides({}); }}>{w} wk</button>)}
            </div>
          </div>
          <div className="stack-sm">
            <span className="label">Weekday</span>
            <div className="row wrap" style={{ gap: 8 }}>
              {WEEKDAYS.map((d, i) => <button key={d} className="dw-chip" aria-pressed={f.weekday === i + 1} disabled={!salon.hours.days.includes(i + 1)} onClick={() => { setF({ ...f, weekday: i + 1 }); setOverrides({}); }}>{d}</button>)}
            </div>
          </div>
          <div className="grid-2">
            <label className="dw-field">Time
              <select className="dw-input select" value={f.startMin} onChange={(e) => { setF({ ...f, startMin: Number(e.target.value) }); setOverrides({}); }}>
                {startTimes(salon.hours, f.startMin).map((t) => <option key={t} value={t}>{formatTime(t)}</option>)}
              </select>
            </label>
            <label className="dw-field">First visit on/after
              <input className="dw-input" type="date" value={f.startDate} onChange={(e) => { setF({ ...f, startDate: e.target.value }); setOverrides({}); }} />
            </label>
          </div>
          <label className="dw-field">Groomer
            <select className="dw-input select" value={f.groomerId} onChange={(e) => { setF({ ...f, groomerId: e.target.value }); setOverrides({}); }}>
              {groomers.data?.groomers.filter((g) => g.active).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          </label>
          <label className="dw-check"><input type="checkbox" checked={f.sendYearSummary} onChange={(e) => setF({ ...f, sendYearSummary: e.target.checked })} />Send the owner one schedule for the year (SMS + email)</label>
          {salon.texts.reminderDays ? (
            <label className="dw-check"><input type="checkbox" checked={f.reminders48h} onChange={(e) => setF({ ...f, reminders48h: e.target.checked })} />Remind them {daysBefore(salon.texts.reminderDays)} each visit</label>
          ) : <p className="sub2">Reminders are stopped in Settings, so they won't get one before each visit.</p>}
          {dog && <p className="sub2">{dog.name}: {sizeLabel(salon, dog.size).toLowerCase()} · {dog.temperament.join(", ") || "no temperament flags"}. Only the owner can reserve a year; clients book one visit at a time.</p>}
        </section>

        <section className="stack">
          <div className="row row--between wrap">
            <h2 className="h6">Preview {pv && `· ${pv.rows.length} visits to ${formatDate(pv.endDate)}`}</h2>
            {pv && <span className="sub1">{formatMoney(pv.price.total)} a visit · {pv.totalMin} min slot</span>}
          </div>
          <ErrorText error={error} />
          {pv && (pv.summary.moved > 0 || pv.summary.unresolved > 0) && (
            <Notice>
              {pv.summary.moved > 0 && `${pv.summary.moved} visit${pv.summary.moved === 1 ? "" : "s"} moved to the nearest free weekday. `}
              {pv.summary.unresolved > 0 && `${pv.summary.unresolved} still clash: tap Shift to choose a date.`}
            </Notice>
          )}
          <div className="stack-sm">
            {pv?.rows.map((r) => (
              <div key={r.occurrence} className={`dw-series${r.status !== "clear" ? " dw-series--moved" : ""}`} style={r.status === "unresolved" ? { background: "var(--ground)", border: "1.5px dashed var(--red)" } : undefined}>
                <span className="dw-series__n">{r.occurrence}</span>
                <span className="dw-series__text">
                  {formatDate(r.date)} · {formatTime(r.startMin)}{r.groomerId !== f.groomerId ? ` · ${gName(r.groomerId)}` : ""}
                  <span>{r.status === "clear" ? "Clear" : r.status === "unresolved" ? `Clash: ${r.reason}` : r.status === "manual" ? `Shifted by you (was ${formatDate(r.targetDate)})` : `Moved from ${formatDate(r.targetDate)}: ${(r.reason ?? "").replace(/, moved to .*$/, "").replace(" (bank holiday) (bank holiday)", " (bank holiday)")}`}</span>
                </span>
                {r.status !== "clear" && <button className="dw-btn dw-btn--outline dw-btn--sm" onClick={() => setEditRow(r)}>Shift</button>}
                <span className="dw-series__mark" aria-hidden>{r.status === "clear" ? "✓" : r.status === "unresolved" ? "!" : "↻"}</span>
              </div>
            ))}
          </div>
          {pv && (
            <button
              className="dw-btn dw-btn--block dw-btn--lg"
              disabled={saving || pv.summary.unresolved > 0}
              onClick={async () => {
                setSaving(true);
                try {
                  const res = await post<any>("/admin/series", body);
                  toast(`Reserved ${res.bookings.length} visits for ${dog?.name}`);
                  nav(`/admin/series/${res.series.id}`);
                } catch (e) {
                  setError((e as Error).message);
                } finally {
                  setSaving(false);
                }
              }}
            >
              Reserve {pv.summary.visits} visits
            </button>
          )}
        </section>
      </div>
      {editRow && (
        <ShiftModal
          row={editRow}
          onClose={() => setEditRow(null)}
          onSave={(date, startMin) => { setOverrides({ ...overrides, [editRow.occurrence]: { date, startMin } }); setEditRow(null); }}
          onReset={() => { const o = { ...overrides }; delete o[editRow.occurrence]; setOverrides(o); setEditRow(null); }}
        />
      )}
    </AdminLayout>
  );
}

function ShiftModal({ row, onClose, onSave, onReset }: { row: { date: string; startMin: number; targetDate: string }; onClose: () => void; onSave: (date: string, startMin: number) => void; onReset?: () => void }) {
  const { salon } = useSession();
  const [date, setDate] = useState(row.date);
  const [time, setTime] = useState(formatTime(row.startMin));
  return (
    <Modal title={`Shift visit (planned ${formatDate(row.targetDate)})`} onClose={onClose}>
      <div className="row wrap" style={{ gap: 8 }}>
        {[-2, -1, 1, 2, 3].map((n) => {
          const d = addDays(row.targetDate, n);
          return <button key={n} className="dw-chip" aria-pressed={date === d} onClick={() => setDate(d)}>{formatDate(d)}</button>;
        })}
      </div>
      <div className="grid-2">
        <label className="dw-field">Date<input className="dw-input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label className="dw-field">Time<input className="dw-input" type="time" step={1800} min={formatTime(salon.hours.openMin)} max={formatTime(salon.hours.closeMin - 30)} value={time} onChange={(e) => setTime(e.target.value)} /></label>
      </div>
      <p className="sub2">Weekends, bank holidays and clashes are re-checked as soon as you save.</p>
      <div className="row" style={{ gap: 12 }}>
        <button className="dw-btn" onClick={() => onSave(date, parseTime(time))}>Use this slot</button>
        {onReset && <button className="dw-btn dw-btn--outline" onClick={onReset}>Back to automatic</button>}
      </div>
    </Modal>
  );
}

export function SeriesDetail() {
  const { id } = useParams();
  const { toast, salon } = useSession();
  const confirm = useConfirm();
  const { data, reload } = useLoad<{ series: SeriesT; bookings: Booking[]; dog: any; client: any }>(`/admin/series/${id}`, [id]);
  const groomers = useLoad<{ groomers: Groomer[] }>("/admin/groomers");
  const [edit, setEdit] = useState<{ groomerId: string; packageId: string; startMin: number } | null>(null);
  const [clashes, setClashes] = useState<{ date: string; reason: string }[]>([]);
  const [moving, setMoving] = useState<Booking | null>(null);
  const [error, setError] = useState<string | null>(null);
  const today = salonNow().date;
  useEffect(() => {
    if (data) setEdit({ groomerId: data.series.groomerId, packageId: data.series.packageId, startMin: data.series.startMin });
  }, [data]);
  if (!data || !edit) return <AdminLayout title="Series">{null}</AdminLayout>;
  const s = data.series;
  const future = data.bookings.filter((b) => b.date >= today && b.status === "booked");
  const visits = data.bookings.filter((b) => b.status !== "cancelled").sort((a, b) => a.date.localeCompare(b.date));
  const gName = (gid: string) => groomers.data?.groomers.find((g) => g.id === gid)?.name ?? "";

  return (
    <AdminLayout
      title={`${data.dog?.name}'s year · every ${s.intervalWeeks} weeks`}
      action={<Link to="/admin/series" className="dw-btn dw-btn--outline dw-btn--sm">All series</Link>}
    >
      <p className="sub1">
        {groomLabel(salon, s)} · {WEEKDAYS[s.weekday - 1]}s at {formatTime(s.startMin)} with {gName(s.groomerId)} · {visits.length ? `${formatDate(visits[0].date)} to ${formatDate(visits[visits.length - 1].date)}` : "no visits"} · {data.client?.firstName} {data.client?.lastName}{data.client?.mobile && <> · <a href={`tel:${data.client.mobile}`}>{formatPhone(data.client.mobile)}</a></>} · <b>{s.status}</b>
      </p>
      <div className="cols">
        <section className="dw-card stack">
          <h2 className="h6">Change all future visits ({future.length})</h2>
          <p className="sub2">Past, in-progress and completed visits are never changed.</p>
          <label className="dw-field">Groomer
            <select className="dw-input select" value={edit.groomerId} onChange={(e) => setEdit({ ...edit, groomerId: e.target.value })}>
              {groomers.data?.groomers.filter((g) => g.active).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          </label>
          <label className="dw-field">Package
            <select className="dw-input select" value={edit.packageId} onChange={(e) => setEdit({ ...edit, packageId: e.target.value })}>
              {choices(salon.packages, s.packageId).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <label className="dw-field">Time
            <select className="dw-input select" value={edit.startMin} onChange={(e) => setEdit({ ...edit, startMin: Number(e.target.value) })}>
              {startTimes(salon.hours, edit.startMin).map((t) => <option key={t} value={t}>{formatTime(t)}</option>)}
            </select>
          </label>
          <ErrorText error={error} />
          {clashes.length > 0 && <Notice>{clashes.length} visit(s) kept as they were because of clashes: {clashes.map((c) => `${formatDate(c.date)} (${c.reason})`).join("; ")}</Notice>}
          <button
            className="dw-btn"
            disabled={s.status !== "active"}
            onClick={async () => {
              try {
                setError(null);
                const res = await patch<any>(`/admin/series/${s.id}/future`, edit);
                setClashes(res.clashes);
                toast(`Updated ${res.updated} future visits`);
                reload();
              } catch (e) {
                setError((e as Error).message);
              }
            }}
          >
            Apply to future visits
          </button>
          <div className="row wrap" style={{ gap: 12 }}>
            <button className="dw-btn dw-btn--outline dw-btn--sm" onClick={async () => { const r = await post<any>(`/admin/series/${s.id}/send-schedule`); toast(`Schedule sent: ${r.visits} visits`); }}>Resend schedule</button>
            <button
              className="dw-btn dw-btn--outline dw-btn--sm"
              disabled={!future.length}
              onClick={async () => {
                if (!(await confirm({ title: `Cancel the remaining ${future.length} visits?`, body: "The owner gets one text to say the series has stopped. Past visits stay in the history.", confirmLabel: "Cancel the rest", cancelLabel: "Keep them" }))) return;
                const r = await post<any>(`/admin/series/${s.id}/cancel-remaining`);
                toast(`Cancelled ${r.cancelled} visits`);
                reload();
              }}
            >
              Cancel the rest
            </button>
          </div>
        </section>
        <section className="stack-sm">
          {data.bookings.map((b) => {
            const editable = b.date >= today && b.status === "booked";
            return (
              <div key={b.id} className={`dw-series${b.movedReason || b.rescheduledFrom ? " dw-series--moved" : ""}`} style={b.status === "cancelled" ? { opacity: 0.55 } : undefined}>
                <span className="dw-series__n">{b.occurrence}</span>
                <span className="dw-series__text">
                  {formatDate(b.date)} · {formatTime(b.startMin)} · {gName(b.groomerId)}
                  <span>{b.status === "booked" ? (b.movedReason ? `Moved: ${b.movedReason}` : b.rescheduledFrom ? `Moved from ${formatDate(b.rescheduledFrom.date)}` : "Booked") : b.status.replace("_", " ")}</span>
                </span>
                {editable && (
                  <>
                    <button className="dw-btn dw-btn--outline dw-btn--sm" onClick={() => setMoving(b)}>Move</button>
                    <button
                      className="dw-btn dw-btn--outline dw-btn--sm"
                      onClick={async () => {
                        if (!(await confirm({ title: `Cancel ${formatDate(b.date)}?`, body: "Only this visit is cancelled. The rest of the series stays.", confirmLabel: "Cancel visit", cancelLabel: "Keep it" }))) return;
                        await post(`/admin/bookings/${b.id}/cancel`);
                        toast("Visit cancelled");
                        reload();
                      }}
                    >
                      Cancel
                    </button>
                  </>
                )}
              </div>
            );
          })}
        </section>
      </div>
      {moving && (
        <ShiftModal
          row={{ date: moving.date, startMin: moving.startMin, targetDate: moving.date }}
          onClose={() => setMoving(null)}
          onSave={async (date, startMin) => {
            try {
              await post(`/admin/bookings/${moving.id}/move`, { date, startMin });
              toast("Visit moved");
              setMoving(null);
              reload();
            } catch (e) {
              alert((e as Error).message);
            }
          }}
        />
      )}
    </AdminLayout>
  );
}

