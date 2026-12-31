import { useState } from "react";
import type { Analytics as A } from "../../../shared/analytics";
import { addDays, formatDate, salonNow } from "../../../shared/calendar";
import { paymentMethods } from "../../../shared/format";
import { formatMoney } from "../../../shared/scheduling";
import { extraTimeText } from "../../../shared/settings";
import { apiFetch } from "../../api";
import { Notice, SkeletonRows, useLoad } from "../../components/ui";
import { useSession } from "../../session";
import { AdminLayout } from "./AdminLayout";

type Data = A & { label: string };
const RANGES = [
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
  { id: "quarter", label: "Quarter" },
  { id: "year", label: "Year" },
] as const;

function Stat({ label, value, note, tone }: { label: string; value: string; note?: string; tone?: "ink" | "accent" }) {
  return (
    <div className={`dw-stat${tone ? ` dw-stat--${tone}` : ""}`}>
      <span className="dw-stat__label">{label}</span>
      <span className="dw-stat__value tnum">{value}</span>
      {note && <span className="dw-stat__note">{note}</span>}
    </div>
  );
}

async function downloadCsv(range: string, table: string) {
  await download(`/admin/analytics.csv?range=${range}&table=${table}`, `doggywood-${table}.csv`);
}

async function download(path: string, fallback: string) {
  const res = await apiFetch(path);
  if (!res.ok) return alert("Couldn't download that file");
  const blob = await res.blob();
  const name = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? fallback;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

export function Analytics() {
  const [range, setRange] = useState<string>("month");
  const [table, setTable] = useState("summary");
  const { data, loading } = useLoad<Data>(`/admin/analytics?range=${range}`, [range]);

  return (
    <AdminLayout
      title="How the salon is doing"
      action={
        <div className="row wrap" style={{ gap: 10 }}>
          <div className="pill-track" role="group" aria-label="Date range">
            {RANGES.map((r) => <button key={r.id} aria-pressed={range === r.id} onClick={() => setRange(r.id)}>{r.label}</button>)}
          </div>
          <select className="dw-input select" style={{ width: 170, height: 48 }} value={table} onChange={(e) => setTable(e.target.value)} aria-label="Table to export">
            <option value="summary">Summary</option>
            <option value="groomers">Per groomer</option>
            <option value="packages">Packages</option>
            <option value="sizes">Size tiers</option>
            <option value="temperament">Temperament</option>
            <option value="heatmap">Day/hour heatmap</option>
          </select>
          <button className="dw-btn dw-btn--outline" onClick={() => downloadCsv(range, table)}>Export CSV</button>
        </div>
      }
    >
      {!data ? (loading ? <SkeletonRows n={4} h={120} /> : null) : <Body d={data} />}
      <AccountsExport />
    </AdminLayout>
  );
}

function Body({ d }: { d: Data }) {
  const { salon } = useSession();
  const c = d.capacity, r = d.revenue, rel = d.reliability, m = d.mix;
  const maxPkg = Math.max(1, ...r.byPackage.map((p) => p.average));
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri"];
  return (
    <>
      <p className="sub1">{d.label} · {formatDate(d.range.from)} to {formatDate(d.range.to)}</p>
      <div className="cards-4">
        <Stat tone="ink" label="Takings" value={formatMoney(r.realised)} note={`Average groom ${formatMoney(r.averageTicket)}`} />
        <Stat tone="accent" label="Chairs booked" value={`${Math.round(c.utilisation)}%`} note={`${c.bookedHours} of ${c.availableHours} groomer hours`} />
        <Stat label="Rebooked within 4–8 weeks" value={`${Math.round(rel.rebookingRate)}%`} note={`${rel.rebooked} of ${rel.completedGrooms} grooms`} />
        <Stat label="Booked ahead by yearly plans" value={formatMoney(r.projected12m)} note={`${r.projectedVisits} visits across ${r.activeSeries} plans, next 12 months`} />
      </div>

      <details className="fold">
      <summary>Capacity and takings detail</summary>
      <div className="cols-even">
        <section className="dw-card stack" aria-labelledby="cap">
          <h2 id="cap" className="h6">Capacity</h2>
          <div className="bar" role="img" aria-label={`Series ${c.seriesShare}%, one-off ${c.oneOffShare}%, free ${c.freeShare}%`}>
            <span style={{ width: `${c.seriesShare}%`, background: "var(--ink)" }} />
            <span style={{ width: `${c.oneOffShare}%`, background: "var(--accent-strong)" }} />
          </div>
          <div className="row wrap sub2" style={{ gap: 16 }}>
            <span><span className="dot" style={{ background: "var(--ink)" }} /> Yearly series {Math.round(c.seriesShare)}%</span>
            <span><span className="dot dot--accent-strong" /> One-off {Math.round(c.oneOffShare)}%</span>
            <span><span className="dot" style={{ background: "var(--ground)", border: "1.5px solid var(--grey-subtle)" }} /> Free {Math.round(c.freeShare)}%</span>
          </div>
          <p className="sub2">{Math.round(c.seriesShareOfBooked)}% of booked time is standing visits.</p>
          {m.perGroomer.map((g) => (
            <div key={g.groomerId} className="stack-sm" style={{ gap: 4 }}>
              <div className="row row--between sub1"><b>{g.name}{!g.active && " (inactive)"}</b><span className="tnum">{Math.round(g.utilisation)}% · {g.appointments} appts · {g.hours}h</span></div>
              <div className="bar bar--sm"><span style={{ width: `${Math.min(100, g.utilisation)}%`, background: "var(--ink)" }} /></div>
            </div>
          ))}
        </section>

        <section className="dw-card stack" aria-labelledby="rev">
          <h2 id="rev" className="h6">Takings by package</h2>
          <div className="stack-sm">
            {r.byPackage.filter((p) => p.count).map((p) => (
              <div key={p.id} className="stack-sm" style={{ gap: 4 }}>
                <div className="row row--between sub1"><b>{p.name}</b><span className="tnum">{formatMoney(p.average)} avg · {p.count}</span></div>
                <div className="bar bar--sm"><span style={{ width: `${(p.average / maxPkg) * 100}%`, background: "var(--accent-strong)" }} /></div>
              </div>
            ))}
          </div>
          <div className="row wrap" style={{ gap: 8 }}>
            {r.bySize.map((s) => <span key={s.id} className="dw-tag" style={{ background: "var(--ground)" }}>{s.name}: {s.count ? formatMoney(s.average) : "—"}</span>)}
          </div>
          <div className="grid-3">
            <Stat label="Matting surcharges" value={formatMoney(r.mattingSurcharges)} />
            <Stat label="Add-ons" value={formatMoney(r.addOnTotals)} />
            <Stat label="Deposits kept" value={formatMoney(r.depositsKept)} />
          </div>
        </section>
      </div>
      </details>

      <details className="fold">
      <summary>Reliability, busiest times and dog mix</summary>
      <div className="cols-even">
        <section className="dw-card stack" aria-labelledby="rel">
          <h2 id="rel" className="h6">Retention &amp; reliability</h2>
          <div className="grid-2">
            <Stat label="Series visits kept" value={`${Math.round(rel.seriesCompletion)}%`} note={`${rel.seriesCancelled} series visits cancelled`} />
            <Stat label="No-show rate" value={`${Math.round(rel.noShowRate * 10) / 10}%`} note={`${rel.noShows} no-shows`} />
            <Stat label="One-off cancellations" value={String(rel.singleCancellations)} />
            <Stat label="Reschedules" value={String(rel.reschedules)} />
          </div>
          <h3 className="h8">Busiest times · peak {rel.peak.day} {rel.peak.hour}</h3>
          <div className="heat" role="table" aria-label="Bookings by day and start hour">
            <span />
            {[9, 10, 11, 12, 13, 14, 15, 16].map((h) => <span key={h} className="sub3" style={{ textAlign: "center" }}>{h}</span>)}
            {rel.heatmap.map((row, i) => (
              <Row key={i} day={days[i]} row={row} max={rel.heatmapMax} />
            ))}
          </div>
        </section>

        <section className="dw-card stack" aria-labelledby="mix">
          <h2 id="mix" className="h6">Groomer &amp; coat mix</h2>
          <table className="table">
            <thead><tr><th>Groomer</th><th>Appts</th><th>Hours</th><th>Free hours</th></tr></thead>
            <tbody>
              {m.perGroomer.map((g) => <tr key={g.groomerId}><td>{g.name}</td><td className="tnum">{g.appointments}</td><td className="tnum">{g.hours}</td><td className="tnum">{Math.max(0, Math.round((g.availableHours - g.hours) * 10) / 10)}</td></tr>)}
            </tbody>
          </table>
          <div className="row wrap" style={{ gap: 8 }}>
            {m.bySize.map((s) => <span key={s.id} className="dw-tag dw-tag--pale">{s.name} {s.count}</span>)}
          </div>
          <div className="row wrap" style={{ gap: 8 }}>
            {m.byTemperament.filter((t) => t.count).map((t) => <span key={t.id} className="dw-tag" style={{ background: "var(--ground)" }}>{t.name} {t.count}</span>)}
            {m.byCoat.map((c) => <span key={c.id} className={`dw-tag${c.id === "matted" ? " dw-tag--accent" : ""}`}>{c.id === "good" ? "Good coat" : c.id === "tangles" ? "Tangles" : "Matted"} {c.count}</span>)}
          </div>
          {extraTimeText(salon.rules) && (
            <Notice muted>
              {m.extraBufferDogs} of {m.total} bookings were for dogs that get extra time ({extraTimeText(salon.rules)}), adding about {m.extraBufferHours} extra hours. Plan staffing for those days.
            </Notice>
          )}
        </section>
      </div>
      </details>
    </>
  );
}

function Row({ day, row, max }: { day: string; row: number[]; max: number }) {
  return (
    <>
      <span>{day}</span>
      {row.map((n, h) => (
        <span key={h} className="heat__cell" title={`${day} ${9 + h}:00 · ${n} bookings`} style={{ background: n === 0 ? "var(--grey-subtle)" : n / max > 0.66 ? "var(--ink)" : n / max > 0.33 ? "var(--accent-strong)" : "var(--accent-pale)" }} />
      ))}
    </>
  );
}

// --- Takings for the accounts ---

const pad = (n: number) => String(n).padStart(2, "0");
const monthStart = (d: string) => `${d.slice(0, 7)}-01`;
const monthEnd = (d: string) => addDays(monthStart(addDays(monthStart(d), 32)), -1);

/** Handy periods: months, the last 3 months, and the UK tax year (6 April to 5 April). */
function periods(today: string) {
  const lastMonth = addDays(monthStart(today), -1);
  const y = Number(today.slice(0, 4));
  const taxStart = today >= `${y}-04-06` ? `${y}-04-06` : `${y - 1}-04-06`;
  const ty = Number(taxStart.slice(0, 4));
  return [
    { id: "last-month", label: "Last month", from: monthStart(lastMonth), to: lastMonth },
    { id: "this-month", label: "This month", from: monthStart(today), to: monthEnd(today) },
    { id: "last-3", label: "Last 3 months", from: monthStart(addDays(monthStart(addDays(monthStart(lastMonth), -1)), -1)), to: lastMonth },
    { id: "tax-year", label: `Tax year ${ty}/${pad((ty + 1) % 100)}`, from: taxStart, to: `${ty + 1}-04-05` },
  ];
}

const FORMATS = [
  { id: "xero", label: "Xero", help: "Bank statement file: in Xero go to the bank account, then Import a statement." },
  { id: "quickbooks", label: "QuickBooks", help: "Bank upload file: in QuickBooks go to Banking, then Upload transactions." },
  { id: "full", label: "Full sheet", help: "Every line with client, dog, service and totals by how it was paid. Good for your accountant." },
] as const;

function AccountsExport() {
  const today = salonNow().date;
  const presets = periods(today);
  const [from, setFrom] = useState(presets[0].from);
  const [to, setTo] = useState(presets[0].to);
  const [format, setFormat] = useState<string>("xero");
  const [method, setMethod] = useState("all");
  const qs = `from=${from}&to=${to}&method=${method}`;
  const sum = useLoad<{ count: number; total: number; deposits: number; payments: number; refunds: number; unrecorded: number; unpaid: number }>(from && to && from <= to ? `/admin/accounts?${qs}` : null, [qs]);
  const s = sum.data;
  const fmt = FORMATS.find((f) => f.id === format)!;
  return (
    <section className="dw-card stack" aria-labelledby="acc" style={{ marginTop: 16 }}>
      <div className="stack-sm">
        <h2 id="acc" className="h6">Takings for your accounts</h2>
        <p className="sub2">Money in, dated the day it was taken: deposits, final payments, and deposits due back from cancellations. For Xero, QuickBooks or your accountant.</p>
      </div>
      <div className="choice-row" role="group" aria-label="Period">
        {presets.map((p) => <button key={p.id} type="button" className="dw-chip" aria-pressed={from === p.from && to === p.to} onClick={() => { setFrom(p.from); setTo(p.to); }}>{p.label}</button>)}
      </div>
      <div className="grid-2">
        <label className="dw-field">From<input className="dw-input" type="date" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} /></label>
        <label className="dw-field">To<input className="dw-input" type="date" value={to} min={from} onChange={(e) => e.target.value && setTo(e.target.value)} /></label>
        <label className="dw-field">File for
          <select className="dw-input select" value={format} onChange={(e) => setFormat(e.target.value)}>
            {FORMATS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
          </select>
        </label>
        <label className="dw-field">Paid by
          <select className="dw-input select" value={method} onChange={(e) => setMethod(e.target.value)}>
            <option value="all">Everything</option>
            {paymentMethods.map((m) => <option key={m.id} value={m.id}>{m.label} only</option>)}
          </select>
        </label>
      </div>
      <p className="sub2">{fmt.help}{format !== "full" && method === "all" ? " Tip: card, cash and bank transfers usually go into different accounts, so pick one under Paid by for each." : ""}</p>
      {s && (
        <p className="sub1 tnum" aria-live="polite">
          {s.count ? (
            <>
              {formatDate(from, true)} to {formatDate(to, true)}: <b>{formatMoney(s.total)}</b> from {s.count} line{s.count === 1 ? "" : "s"} ({formatMoney(s.deposits)} deposits, {formatMoney(s.payments)} payments{s.refunds ? `, ${formatMoney(s.refunds)} refunds` : ""}).
            </>
          ) : (
            "No money taken in that period."
          )}
        </p>
      )}
      {!!s?.unpaid && <Notice>{s.unpaid} finished groom{s.unpaid === 1 ? " has" : "s have"} no payment recorded, so {s.unpaid === 1 ? "it isn't" : "they aren't"} in the file. Open {s.unpaid === 1 ? "it" : "them"} on the calendar and use Record payment.</Notice>}
      {!!s?.unrecorded && <Notice muted>{s.unrecorded} payment{s.unrecorded === 1 ? " has" : "s have"} no "paid by" recorded. They show as "Not recorded"; fix them from the calendar with Edit payment.</Notice>}
      <button className="dw-btn" style={{ alignSelf: "flex-start" }} disabled={!s?.count} onClick={() => download(`/admin/accounts.csv?${qs}&format=${format}`, `doggywood-takings-${format}.csv`)}>
        Download {fmt.label} file
      </button>
    </section>
  );
}
