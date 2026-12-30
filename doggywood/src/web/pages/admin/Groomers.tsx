import { useEffect, useMemo, useState } from "react";
import { addDays, formatDate, formatTime, parseTime, salonClosedReason, salonNow } from "../../../shared/calendar";
import { skillTags } from "../../../shared/tenant";
import type { Groomer, Leave, LeaveKind, SkillTag } from "../../../shared/types";
import { api, del, patch, post } from "../../api";
import { Icon } from "../../components/Icon";
import { ErrorText, Modal, Notice, useLoad } from "../../components/ui";
import { useSession } from "../../session";
import { useConfirm } from "../../components/confirm";
import { AdminLayout } from "./AdminLayout";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];

function nextOpenDay(from: string) {
  let d = from;
  while (salonClosedReason(d)) d = addDays(d, 1);
  return d;
}

export function Groomers() {
  const { toast, tenant } = useSession();
  const staffSignIn = tenant?.staffSignIn;
  const confirm = useConfirm();
  const { data, reload } = useLoad<{ groomers: Groomer[]; leave: Leave[] }>("/admin/groomers");
  const [editing, setEditing] = useState<Partial<Groomer> | null>(null);
  const [leaveFor, setLeaveFor] = useState<Groomer | null>(null);
  const [day, setDay] = useState(() => nextOpenDay(salonNow().date));
  const lanes = useLoad<any>(`/admin/bookings?from=${day}&to=${day}`, [data]);
  const [plans, setPlans] = useState<{ groomer: Groomer; leave: Leave; rows: any[] }[]>([]);
  const [oneByOne, setOneByOne] = useState<{ groomer: Groomer; rows: any[] } | null>(null);
  const today = salonNow().date;

  // Reassignment suggestions for leave in the next 14 days that still has bookings.
  useEffect(() => {
    if (!data) return;
    (async () => {
      const soon = data.leave.filter((l) => l.to >= today && l.from <= addDays(today, 14));
      const out = [];
      for (const l of soon) {
        const g = data.groomers.find((x) => x.id === l.groomerId);
        if (!g) continue;
        const res = await post<any>("/admin/reassign", { fromGroomerId: g.id, from: l.from, to: l.to, apply: false });
        if (res.rows.length) out.push({ groomer: g, leave: l, rows: res.rows });
      }
      for (const g of data.groomers.filter((x) => !x.active)) {
        const res = await post<any>("/admin/reassign", { fromGroomerId: g.id, from: today, apply: false });
        if (res.rows.length) out.push({ groomer: g, leave: { id: "inactive", groomerId: g.id, from: today, to: addDays(today, 365), kind: "other" as LeaveKind, note: "Deactivated" }, rows: res.rows });
      }
      setPlans(out);
    })();
  }, [data, today]);

  const name = (id: string | null) => data?.groomers.find((g) => g.id === id)?.name ?? "—";

  return (
    <AdminLayout
      title="Your groomers"
      action={
        <button className="dw-btn" onClick={() => setEditing({ name: "", role: "Groomer", working: { days: [1, 2, 3, 4, 5], startMin: 540, endMin: 1020 }, skills: [], active: true })}>
          <Icon name="plus" size={20} /> Add groomer
        </button>
      }
    >
      {plans.map((p) => {
        const ok = p.rows.filter((r) => r.toGroomerId).length;
        const clashes = p.rows.length - ok;
        return (
          <div key={p.leave.id + p.groomer.id} className="dw-notice" style={{ alignItems: "center", flexWrap: "wrap" }}>
            <Icon name="info" />
            <div style={{ flex: 1, minWidth: 260 }}>
              <b>
                {p.groomer.name} {p.leave.kind === "sick" ? "is off sick" : p.leave.note === "Deactivated" ? "is deactivated" : "is on leave"} {p.leave.note === "Deactivated" ? "" : p.leave.from === p.leave.to ? formatDate(p.leave.from) : `${formatDate(p.leave.from)} – ${formatDate(p.leave.to)}`}.
              </b>{" "}
              {p.rows.length} booking{p.rows.length === 1 ? "" : "s"} affected: {ok} can move to another groomer{clashes ? `, ${clashes} need${clashes === 1 ? "s" : ""} a call` : ""}.
            </div>
            <button className="dw-btn dw-btn--outline dw-btn--sm" onClick={() => setOneByOne({ groomer: p.groomer, rows: p.rows })}>One by one</button>
            <button
              className="dw-btn dw-btn--sm"
              disabled={!ok}
              onClick={async () => {
                const res = await post<any>("/admin/reassign", { fromGroomerId: p.groomer.id, bookingIds: p.rows.map((r) => r.bookingId), apply: true });
                toast(`Reassigned ${res.applied}${clashes ? `; ${clashes} still need a call` : ""}`);
                reload();
                lanes.reload();
              }}
            >
              Reassign {ok} now
            </button>
          </div>
        );
      })}

      <div className="cards-3">
        {data?.groomers.map((g) => {
          const off = data.leave.find((l) => l.groomerId === g.id && l.from <= today && l.to >= today);
          const upcoming = data.leave.filter((l) => l.groomerId === g.id && l.to >= today).sort((a, b) => a.from.localeCompare(b.from));
          return (
            <article key={g.id} className={`dw-card${off || !g.active ? " dw-card--white" : ""}`}>
              <div className="row">
                <span className={`avatar-lg${off || !g.active ? " avatar-lg--off" : ""}`}>{g.avatarUrl ? <img src={g.avatarUrl} alt="" /> : g.initials}</span>
                <div className="stack-sm" style={{ gap: 2 }}>
                  <h2 className="h6">{g.name}</h2>
                  <span className="sub2">{g.role} · {!g.active ? "Deactivated" : off ? (off.kind === "sick" ? "Off sick today" : "On leave today") : "Working"}</span>
                </div>
              </div>
              {g.bio && <p className="sub2">{g.bio}</p>}
              {staffSignIn === "access" && <p className="sub2">{g.email ? `Signs in with ${g.email}` : "No sign-in email yet"}</p>}
              <p className="sub1">
                {g.working.days.map((d) => DAYS[d - 1]).join(", ")} · {formatTime(g.working.startMin)}–{formatTime(g.working.endMin)}
              </p>
              <div className="row wrap" style={{ gap: 6 }}>
                {g.skills.map((s) => (
                  <span key={s} className="dw-tag" style={{ background: "var(--ground)" }}>{skillTags.find((x) => x.id === s)?.label}</span>
                ))}
              </div>
              {upcoming.length > 0 && (
                <div className="stack-sm" style={{ gap: 4 }}>
                  {upcoming.map((l) => (
                    <span key={l.id} className="row sub2" style={{ gap: 6 }}>
                      {l.kind === "sick" ? "Sick" : l.kind === "holiday" ? "Holiday" : "Off"}: {l.from === l.to ? formatDate(l.from) : `${formatDate(l.from)}–${formatDate(l.to)}`}
                      <button className="dw-btn dw-btn--outline dw-btn--sm" onClick={async () => { await del(`/admin/leave/${l.id}`); reload(); }}>Remove</button>
                    </span>
                  ))}
                </div>
              )}
              <div className="row wrap" style={{ gap: 14 }}>
                <button className="dw-btn dw-btn--outline dw-btn--sm" onClick={() => setEditing(g)}>Edit</button>
                <button className="dw-btn dw-btn--outline dw-btn--sm" onClick={() => setLeaveFor(g)}>Add leave</button>
                {g.isOwner ? (
                  <span className="sub2">Owner · always bookable</span>
                ) : g.active ? (
                  <button
                    className="dw-btn dw-btn--outline dw-btn--sm"
                    onClick={async () => {
                      if (!(await confirm({ title: `Deactivate ${g.name}?`, body: "Their history stays. Any future bookings will need reassigning to someone else.", confirmLabel: "Deactivate" }))) return;
                      const res = await post<any>(`/admin/groomers/${g.id}/deactivate`);
                      toast(`${g.name} deactivated · ${res.affected.length} future bookings to reassign`);
                      reload();
                    }}
                  >
                    Deactivate
                  </button>
                ) : (
                  <button className="dw-btn dw-btn--outline dw-btn--sm" onClick={async () => { await post(`/admin/groomers/${g.id}/activate`); reload(); }}>Reactivate</button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      <section className="dw-card" aria-labelledby="lanes">
        <div className="row row--between wrap">
          <h2 id="lanes" className="h6">Who's doing what · {formatDate(day)}</h2>
          <div className="row" style={{ gap: 6 }}>
            <button className="dw-round dw-round--sm dw-round--outline" aria-label="Previous day" onClick={() => setDay(addDays(day, -1))}><Icon name="arrow-back" /></button>
            <input className="dw-input" type="date" aria-label="Day to show" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} style={{ width: 170, height: 40, background: "var(--ground)" }} />
            <button className="dw-round dw-round--sm dw-round--outline" aria-label="Next day" onClick={() => setDay(addDays(day, 1))}><Icon name="arrow-forward" /></button>
          </div>
        </div>
        <Lanes day={day} data={lanes.data} />
      </section>

      {editing && <GroomerModal groomer={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      {leaveFor && <LeaveModal groomer={leaveFor} onClose={() => setLeaveFor(null)} onSaved={(n) => { setLeaveFor(null); reload(); toast(n ? `${n} booking(s) affected: see the reassignment notice` : "Leave added"); }} />}
      {oneByOne && data && (
        <OneByOne groomers={data.groomers} from={oneByOne.groomer} rows={oneByOne.rows} name={name} onClose={() => { setOneByOne(null); reload(); lanes.reload(); }} />
      )}
    </AdminLayout>
  );
}

function Lanes({ day, data }: { day: string; data: any }) {
  const start = 540, end = 1020, span = end - start;
  const pct = (m: number) => `${((m - start) / span) * 100}%`;
  const reason = salonClosedReason(day);
  if (reason) return <Notice muted>{reason}</Notice>;
  if (!data) return null;
  return (
    <div className="stack-sm">
      <div className="dw-scroll-x" tabIndex={0} role="region" aria-label="Day by groomer">
      <div className="dw-lanes">
      <div className="lanes-axis">{[9, 10, 11, 12, 13, 14, 15, 16, 17].map((h) => <span key={h}>{String(h).padStart(2, "0")}:00</span>)}</div>
      {data.groomers.filter((g: Groomer) => g.active).map((g: Groomer) => {
        const leave = data.leave.find((l: Leave) => l.groomerId === g.id && l.from <= day && l.to >= day);
        const mine = data.bookings.filter((b: any) => b.groomerId === g.id && b.status !== "cancelled");
        const works = g.working.days.includes(((new Date(day).getUTCDay() + 6) % 7) + 1);
        return (
          <div key={g.id} className="dw-lane">
            <span className="dw-lane__name">{g.name}</span>
            <div className="dw-lane__track">
              {(!works || leave) && <span className="dw-lane__block dw-lane__block--off" style={{ left: 0, right: 0 }}>{leave ? (leave.kind === "sick" ? "Off sick" : "On leave") : "Not working"}</span>}
              {works && !leave && g.working.startMin > start && <span className="dw-lane__block dw-lane__block--off" style={{ left: 0, width: pct(g.working.startMin) }} />}
              {works && !leave && g.working.endMin < end && <span className="dw-lane__block dw-lane__block--off" style={{ left: pct(g.working.endMin), right: 0 }}>Off</span>}
              {mine.map((b: any) => (
                <span key={b.id} className={`dw-lane__block${leave ? " dw-lane__block--call" : b.rescheduledFrom || b.movedReason ? " dw-lane__block--moved" : ""}`} style={{ left: pct(b.startMin), width: `calc(${((b.endMin - b.startMin) / span) * 100}% - 4px)` }} title={`${b.dogName} ${formatTime(b.startMin)}–${formatTime(b.endMin)}`}>
                  {b.dogName}
                </span>
              ))}
            </div>
          </div>
        );
      })}
      </div>
      </div>
      <p className="sub2">Ink: booked · Lilac: moved · Grey: unavailable · Dashed: clash that needs a call</p>
    </div>
  );
}

function GroomerModal({ groomer, onClose, onSaved }: { groomer: Partial<Groomer>; onClose: () => void; onSaved: () => void }) {
  const [g, setG] = useState<Partial<Groomer>>(groomer);
  const [error, setError] = useState<string | null>(null);
  const w = g.working!;
  const times = useMemo(() => Array.from({ length: 17 }, (_, i) => 540 + i * 30), []);
  return (
    <Modal title={g.id ? `Edit ${groomer.name}` : "Add groomer"} onClose={onClose}>
      <div className="grid-2">
        <label className="dw-field">Name<input className="dw-input" value={g.name ?? ""} onChange={(e) => setG({ ...g, name: e.target.value })} /></label>
        <label className="dw-field">Initials<input className="dw-input" maxLength={2} value={g.initials ?? ""} onChange={(e) => setG({ ...g, initials: e.target.value.toUpperCase() })} /></label>
      </div>
      <label className="dw-field">Role<input className="dw-input" value={g.role ?? ""} onChange={(e) => setG({ ...g, role: e.target.value })} /></label>
      <label className="dw-field">Bio<textarea className="dw-input dw-textarea" rows={3} value={g.bio ?? ""} onChange={(e) => setG({ ...g, bio: e.target.value })} /></label>
      <label className="dw-field">
        Sign-in email (optional)
        <input className="dw-input" type="email" autoComplete="off" inputMode="email" value={g.email ?? ""} onChange={(e) => setG({ ...g, email: e.target.value })} />
        <span className="sub2">They sign in to the run-sheet with a code sent to this address.</span>
      </label>
      <label className="dw-field">Photo URL (optional)<input className="dw-input" value={g.avatarUrl ?? ""} onChange={(e) => setG({ ...g, avatarUrl: e.target.value || undefined })} /></label>
      <div className="stack-sm">
        <span className="label">Working days (Mon–Fri only)</span>
        <div className="row wrap" style={{ gap: 8 }}>
          {DAYS.map((d, i) => (
            <button key={d} type="button" className="dw-chip" aria-pressed={w.days.includes(i + 1)} onClick={() => setG({ ...g, working: { ...w, days: w.days.includes(i + 1) ? w.days.filter((x) => x !== i + 1) : [...w.days, i + 1].sort() } })}>{d}</button>
          ))}
        </div>
      </div>
      <div className="grid-2">
        <label className="dw-field">Starts
          <select className="dw-input select" value={w.startMin} onChange={(e) => setG({ ...g, working: { ...w, startMin: Number(e.target.value) } })}>{times.slice(0, -1).map((t) => <option key={t} value={t}>{formatTime(t)}</option>)}</select>
        </label>
        <label className="dw-field">Finishes
          <select className="dw-input select" value={w.endMin} onChange={(e) => setG({ ...g, working: { ...w, endMin: Number(e.target.value) } })}>{times.slice(1).map((t) => <option key={t} value={t}>{formatTime(t)}</option>)}</select>
        </label>
      </div>
      <div className="stack-sm">
        <span className="label">Skills &amp; size tiers</span>
        <div className="row wrap" style={{ gap: 8 }}>
          {skillTags.map((s) => (
            <button key={s.id} type="button" className="dw-chip" aria-pressed={g.skills?.includes(s.id)} onClick={() => setG({ ...g, skills: g.skills?.includes(s.id) ? g.skills.filter((x) => x !== s.id) : [...(g.skills ?? []), s.id as SkillTag] })}>{s.label}</button>
          ))}
        </div>
      </div>
      <ErrorText error={error} />
      <button
        className="dw-btn dw-btn--block"
        onClick={async () => {
          try {
            if (g.id) await patch(`/admin/groomers/${g.id}`, g);
            else await post("/admin/groomers", g);
            onSaved();
          } catch (e) {
            setError((e as Error).message);
          }
        }}
      >
        Save groomer
      </button>
    </Modal>
  );
}

function LeaveModal({ groomer, onClose, onSaved }: { groomer: Groomer; onClose: () => void; onSaved: (affected: number) => void }) {
  const today = salonNow().date;
  const [l, setL] = useState({ from: today, to: today, kind: "holiday" as LeaveKind, note: "", partial: false, start: "09:00", end: "12:00" });
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal title={`Add leave for ${groomer.name}`} onClose={onClose}>
      <div className="row wrap" style={{ gap: 8 }}>
        {(["holiday", "sick", "training", "other"] as LeaveKind[]).map((k) => (
          <button key={k} type="button" className="dw-chip" aria-pressed={l.kind === k} onClick={() => setL({ ...l, kind: k })}>{k === "sick" ? "Sick" : k[0].toUpperCase() + k.slice(1)}</button>
        ))}
      </div>
      <div className="grid-2">
        <label className="dw-field">From<input className="dw-input" type="date" value={l.from} onChange={(e) => setL({ ...l, from: e.target.value, to: e.target.value > l.to ? e.target.value : l.to })} /></label>
        <label className="dw-field">To<input className="dw-input" type="date" value={l.to} onChange={(e) => setL({ ...l, to: e.target.value })} /></label>
      </div>
      <label className="dw-check"><input type="checkbox" checked={l.partial} onChange={(e) => setL({ ...l, partial: e.target.checked })} />Part of the day only</label>
      {l.partial && (
        <div className="grid-2">
          <label className="dw-field">From<input className="dw-input" type="time" step={1800} value={l.start} onChange={(e) => setL({ ...l, start: e.target.value })} /></label>
          <label className="dw-field">Until<input className="dw-input" type="time" step={1800} value={l.end} onChange={(e) => setL({ ...l, end: e.target.value })} /></label>
        </div>
      )}
      <label className="dw-field">Note<input className="dw-input" value={l.note} onChange={(e) => setL({ ...l, note: e.target.value })} /></label>
      <ErrorText error={error} />
      <button
        className="dw-btn dw-btn--block"
        onClick={async () => {
          try {
            const res = await post<any>("/admin/leave", { groomerId: groomer.id, from: l.from, to: l.to, kind: l.kind, note: l.note || undefined, ...(l.partial ? { startMin: parseTime(l.start), endMin: parseTime(l.end) } : {}) });
            onSaved(res.affected.length);
          } catch (e) {
            setError((e as Error).message);
          }
        }}
      >
        Save leave
      </button>
    </Modal>
  );
}

function OneByOne({ groomers, from, rows, name, onClose }: { groomers: Groomer[]; from: Groomer; rows: any[]; name: (id: string | null) => string; onClose: () => void }) {
  const { toast } = useSession();
  const [choice, setChoice] = useState<Record<string, string>>(() => Object.fromEntries(rows.map((r) => [r.bookingId, r.toGroomerId ?? ""])));
  const [result, setResult] = useState<Record<string, string>>({});
  const [details, setDetails] = useState<Record<string, any>>({});
  useEffect(() => {
    Promise.all(rows.map((r) => api<any>(`/bookings/${r.bookingId}`))).then((all) => setDetails(Object.fromEntries(all.map((x) => [x.booking.id, x]))));
  }, [rows]);
  return (
    <Modal title={`Reassign ${from.name}'s bookings`} onClose={onClose}>
      <div className="stack-sm">
        {rows.map((r) => (
          <div key={r.bookingId} className="dw-series" style={{ borderRadius: 24, flexWrap: "wrap" }}>
            <span className="dw-series__text">
              {details[r.bookingId]?.dog?.name ?? "…"} · {formatDate(r.date)} {formatTime(r.startMin)}
              <span>{r.clash ?? `Suggested: ${name(r.toGroomerId)}`}</span>
            </span>
            <select className="dw-input select" style={{ width: 140, height: 44, background: "var(--ground)" }} value={choice[r.bookingId]} onChange={(e) => setChoice({ ...choice, [r.bookingId]: e.target.value })} aria-label="New groomer">
              <option value="">Choose…</option>
              {groomers.filter((g) => g.active && g.id !== from.id).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
            <button
              className="dw-btn dw-btn--sm"
              disabled={!choice[r.bookingId] || result[r.bookingId] === "done"}
              onClick={async () => {
                const res = await post<any>("/admin/reassign", { fromGroomerId: from.id, toGroomerId: choice[r.bookingId], bookingIds: [r.bookingId], apply: true });
                const row = res.rows[0];
                setResult({ ...result, [r.bookingId]: row?.toGroomerId ? "done" : row?.clash ?? "Couldn't move" });
                if (row?.toGroomerId) toast(`Moved to ${name(row.toGroomerId)}`);
              }}
            >
              {result[r.bookingId] === "done" ? "Moved" : "Move"}
            </button>
            {result[r.bookingId] && result[r.bookingId] !== "done" && <span className="sub2" style={{ width: "100%" }}>{result[r.bookingId]}</span>}
            {details[r.bookingId]?.client && <span className="sub2" style={{ width: "100%" }}>Owner: {details[r.bookingId].client.firstName}</span>}
          </div>
        ))}
      </div>
      <button className="dw-btn dw-btn--block" onClick={onClose}>Done</button>
    </Modal>
  );
}
