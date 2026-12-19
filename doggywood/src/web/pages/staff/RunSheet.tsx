import { useState } from "react";
import { Link } from "react-router-dom";
import { addDays, formatDate, formatTime } from "../../../shared/calendar";
import { nextStatus, statusLabels } from "../../../shared/status";
import { temperamentTags } from "../../../shared/tenant";
import type { GroomStatus } from "../../../shared/types";
import { post } from "../../api";
import { ErrorText, LOGO_WHITE, Notice, useLoad } from "../../components/ui";
import { useSession } from "../../session";

function badge(s: GroomStatus) {
  if (s === "ready_for_collection") return <span className="dw-tag dw-tag--banana">Ready</span>;
  if (s === "booked") return <span className="dw-tag dw-tag--outline">Booked</span>;
  if (s === "collected") return <span className="dw-tag">Collected</span>;
  if (s === "no_show") return <span className="dw-tag dw-tag--outline">No-show</span>;
  return <span className="dw-tag dw-tag--ink">{statusLabels[s].short}</span>;
}

export function RunSheet() {
  const { actor, toast } = useSession();
  const [groomer, setGroomer] = useState("");
  const [date, setDate] = useState<string | null>(null);
  const q = new URLSearchParams({ ...(date ? { date } : {}), ...(groomer ? { groomer } : {}) });
  const { data, error, reload } = useLoad<any>(actor && actor.role !== "client" ? `/staff/runsheet?${q}` : null, [actor?.userId]);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  if (!actor || actor.role === "client")
    return (
      <div className="phone"><main className="screen"><Notice>The run-sheet is for Doggywood staff. <Link to="/account?signin=1">Sign in</Link></Notice></main></div>
    );

  const rows = data?.rows ?? [];
  const advance = async (r: any) => {
    const next = nextStatus(r.status);
    if (!next) return;
    setBusy(r.id);
    setErr(null);
    try {
      await post(`/staff/bookings/${r.id}/advance`);
      toast(`${r.dogName}: ${statusLabels[next].label}. Owner updated by text.`);
      await reload();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="phone">
      <header className="run-header">
        <div className="row row--between">
          <div className="stack-sm" style={{ gap: 4 }}>
            <span style={{ color: "var(--banana)", fontWeight: 700, fontSize: 14 }}>Staff · Run-sheet</span>
            <h1 className="tnum">{data ? formatDate(data.date) : "…"}</h1>
          </div>
          <Link to={actor.role === "staff" ? "/account" : "/admin"} aria-label="Doggywood admin">
            <img src={LOGO_WHITE} alt="" width={60} height={52} style={{ objectFit: "contain" }} />
          </Link>
        </div>
        <div className="row wrap" style={{ gap: 8 }} role="group" aria-label="Filter by groomer">
          <button className="dw-chip dw-chip--on-dark" aria-pressed={!groomer} onClick={() => setGroomer("")}>All</button>
          {data?.groomers.map((g: any) => (
            <button key={g.id} className="dw-chip dw-chip--on-dark" aria-pressed={groomer === g.id} onClick={() => setGroomer(g.id)}>{g.name}</button>
          ))}
        </div>
        <div className="row" style={{ gap: 8 }}>
          <button className="dw-chip dw-chip--on-dark" onClick={() => data && setDate(addDays(data.date, -1))}>← Day before</button>
          <button className="dw-chip dw-chip--on-dark" onClick={() => data && setDate(addDays(data.date, 1))}>Next day →</button>
        </div>
      </header>
      <main className="screen">
        <p className="sub1">
          {rows.length} dog{rows.length === 1 ? "" : "s"} {data?.closedReason ? `· ${data.closedReason}` : "today"} · Sorted by drop-off
        </p>
        <ErrorText error={error || err} />
        <div className="stack-sm">
          {rows.map((r: any) => {
            const next = nextStatus(r.status);
            return (
              <button key={r.id} type="button" className="run-row-btn" disabled={!next || busy === r.id} onClick={() => advance(r)} aria-label={`${r.dogName}, ${r.service}. ${next ? `Tap to mark ${statusLabels[next].label}` : statusLabels[r.status as GroomStatus].label}`}>
                <div className="dw-run">
                  <span className="dw-run__time">
                    <b>{formatTime(r.startMin)}</b>
                    <span>out {formatTime(r.readyMin)}</span>
                  </span>
                  <span className="dw-run__main">
                    <span>
                      {r.dogName} · {r.service}
                    </span>
                    <small>{r.breed} · {r.size}{r.seriesId ? " · yearly plan" : ""}</small>
                    <span className="row wrap" style={{ gap: 6 }}>
                      <span className="dw-tag dw-tag--outline dw-tag--mini">{r.groomerName}</span>
                      {r.temperament.map((t: string) => (
                        <span key={t} className="dw-tag dw-tag--ink dw-tag--mini">{temperamentTags.find((x) => x.id === t)?.label}</span>
                      ))}
                      {r.coat === "matted" && <span className="dw-tag dw-tag--pale dw-tag--mini">Matted: consult first</span>}
                      {r.coat === "tangles" && <span className="dw-tag dw-tag--pale dw-tag--mini">Tangles</span>}
                      {r.vetNotes && <span className="dw-tag dw-tag--pale dw-tag--mini">Vet note</span>}
                    </span>
                    {r.groomerNotes && <small>“{r.groomerNotes}”</small>}
                  </span>
                  {badge(r.status)}
                </div>
              </button>
            );
          })}
          {data && !rows.length && <Notice muted>No dogs booked{groomer ? " for this groomer" : ""} on this day.</Notice>}
        </div>
        <p className="sub2">Tap a dog to move it to the next step: Checked in → Bathing → Drying &amp; styling → Ready for collection → Collected. Each step texts the owner.</p>
      </main>
    </div>
  );
}
