import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { addDays, formatDate, formatTime } from "../../../shared/calendar";
import { listed } from "../../../shared/settings";
import { nextStatus, statusLabels } from "../../../shared/status";
import { temperamentTags } from "../../../shared/tenant";
import type { GroomStatus } from "../../../shared/types";
import { post } from "../../api";
import { ErrorText, LOGO_WHITE, Notice, SkeletonRows, useLoad } from "../../components/ui";
import { useSession } from "../../session";
import { useConfirm } from "../../components/confirm";

function badge(s: GroomStatus) {
  if (s === "ready_for_collection") return <span className="dw-tag dw-tag--accent">Ready</span>;
  if (s === "booked") return <span className="dw-tag dw-tag--outline">Booked</span>;
  if (s === "collected") return <span className="dw-tag">Collected</span>;
  if (s === "no_show") return <span className="dw-tag dw-tag--outline">No-show</span>;
  return <span className="dw-tag dw-tag--ink">{statusLabels[s].short}</span>;
}

export function RunSheet() {
  const { actor, salon, toast } = useSession();
  /** The steps that text the dog's owner. The salon chooses them in Settings. */
  const textsAt: GroomStatus[] = [...salon.texts.steps, "ready_for_collection"];
  const confirm = useConfirm();
  // Groomers see their own dogs first; the owner sees everyone.
  const [groomer, setGroomer] = useState(actor?.role === "staff" ? actor.groomerId ?? "" : "");
  useEffect(() => {
    if (actor?.role === "staff" && actor.groomerId) setGroomer(actor.groomerId);
  }, [actor?.userId]);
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
  const act = async (r: any, kind: "advance" | "undo" | "no-show") => {
    setBusy(r.id);
    setErr(null);
    try {
      await post(`/staff/bookings/${r.id}/${kind}`);
      if (kind === "advance") {
        const next = nextStatus(r.status)!;
        toast(`${r.dogName}: ${statusLabels[next].label}.${textsAt.includes(next) ? " Owner updated by text." : ""}`);
      } else if (kind === "undo") toast(`${r.dogName}: step undone. No text sent.`);
      else toast(`${r.dogName} marked as a no-show`);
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
            <span style={{ color: "var(--accent)", fontWeight: 700, fontSize: 14 }}>Staff · Run-sheet</span>
            <h1 className="tnum">{data ? formatDate(data.date) : "…"}</h1>
          </div>
          <Link to={actor.role === "staff" ? "/account" : "/admin"} aria-label="Doggywood admin">
            <img src={LOGO_WHITE} alt="" width={60} height={52} style={{ objectFit: "contain" }} />
          </Link>
        </div>
        <div className="chip-scroll" role="group" aria-label="Filter by groomer">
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
            const live = r.status !== "booked" && r.status !== "collected" && r.status !== "no_show";
            const canUndo = r.status !== "booked";
            return (
              <article key={r.id} className="run-card" aria-busy={busy === r.id}>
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
                    {r.groomerNotes && <small>Owner says: “{r.groomerNotes}”</small>}
                    {r.note && <small>Salon note: {r.note}</small>}
                  </span>
                  <span key={r.status} className="swap-in">{badge(r.status)}</span>
                </div>
                <div className="run-card__actions">
                  {next && (
                    <button className={`dw-btn dw-btn--sm${live || r.status === "booked" ? "" : " dw-btn--outline"}`} disabled={busy === r.id} onClick={() => act(r, "advance")}>
                      {next === "checked_in" ? "Check in" : next === "collected" ? "Collected" : statusLabels[next].label}
                    </button>
                  )}
                  {canUndo && (
                    <button className="dw-btn dw-btn--outline dw-btn--sm" disabled={busy === r.id} onClick={() => act(r, "undo")}>Undo</button>
                  )}
                  {r.status === "booked" && (
                    <button
                      className="dw-btn dw-btn--outline dw-btn--sm"
                      disabled={busy === r.id}
                      onClick={async () => {
                        if (await confirm({ title: `Mark ${r.dogName} as a no-show?`, body: "Any deposit is kept. You can undo this if they turn up.", confirmLabel: "Mark no-show" })) act(r, "no-show");
                      }}
                    >
                      No-show
                    </button>
                  )}
                </div>
              </article>
            );
          })}
          {!data && !error && <SkeletonRows n={3} h={150} />}
          {data && !rows.length && <Notice muted>No dogs booked{groomer ? " for this groomer" : ""} on this day.</Notice>}
        </div>
        <p className="sub2">Steps go Check in → Bathing → Drying &amp; styling → Ready for collection → Collected. The dog's owner gets a text at {listed(textsAt.map((x) => statusLabels[x].label))}. Tapped the wrong one? Undo steps back without texting anyone.</p>
      </main>
    </div>
  );
}
