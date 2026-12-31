import { Link, useNavigate, useParams } from "react-router-dom";
import { formatDate, formatTime, salonNow } from "../../../shared/calendar";
import { dogPhoto } from "../../../shared/breeds";
import { statusLabels } from "../../../shared/status";
import { groomLabel, sizeLabel } from "../../../shared/settings";
import { temperamentTags } from "../../../shared/tenant";
import { patch } from "../../api";
import { BackButton, BottomNav, Loading, Notice, useLoad } from "../../components/ui";
import { useSession } from "../../session";

function age(birth?: string) {
  if (!birth) return null;
  const days = (Date.parse(salonNow().date) - Date.parse(birth)) / 86400000;
  const y = Math.floor(days / 365.25);
  const m = Math.floor((days - y * 365.25) / 30.44);
  return `${y} year${y === 1 ? "" : "s"}${m ? ` ${m} month${m === 1 ? "" : "s"}` : ""}`;
}

export function Profile() {
  const { id } = useParams();
  const { toast, salon, setDraft } = useSession();
  const nav = useNavigate();
  const { data, error, setData } = useLoad<any>(`/dogs/${id}`);
  if (error) return <div className="phone"><main className="screen"><Notice>{error}</Notice><Link to="/account?signin=1">Sign in</Link></main></div>;
  if (!data) return <div className="phone"><Loading /></div>;
  const d = data.dog;
  const today = salonNow().date;
  const live = data.upcoming.find((b: any) => b.date === today && b.status !== "booked");
  const series = data.series[0];
  const seriesVisits = series ? data.upcoming.filter((b: any) => b.seriesId === series.id).slice(0, 3) : [];
  const vacc = d.vaccinationNotes ?? "";
  return (
    <div className="phone">
      <div className="profile-top">
        <div style={{ padding: 20 }}><BackButton to="/dogs" /></div>
      </div>
      <main className="profile-sheet screen--nav">
        <img className="profile-photo" src={dogPhoto(d) ?? "/assets/photos/after.jpg"} alt={d.name} />
        <div className="stack-sm" style={{ alignItems: "center", textAlign: "center" }}>
          <h1 className="h5">{d.name} · {d.breed}</h1>
          <span className="sub2">{[age(d.birthDate), d.weightKg ? `${d.weightKg}kg` : null, sizeLabel(salon, d.size)].filter(Boolean).join(" · ")}</span>
          {d.sex && <span className="dw-tag dw-tag--outline">{d.sex === "male" ? "Male" : "Female"}</span>}
        </div>
        {live && (
          <Link to={`/status/${live.id}?t=${live.accessToken}`} className="dw-step dw-step--current" style={{ textDecoration: "none", color: "inherit" }}>
            <span className="dw-step__text">
              {statusLabels[live.status as keyof typeof statusLabels].headline}
              <span>Ready about {formatTime(live.readyMin)} · tap for live status</span>
            </span>
            <span className="dw-step__dot" aria-hidden="true">•</span>
          </Link>
        )}
        {d.coatNotes && <p className="sub1" style={{ lineHeight: 1.5 }}>{d.coatNotes}</p>}
        <div className="row wrap" style={{ gap: 8 }}>
          {d.temperament.map((t: string) => {
            const tag = temperamentTags.find((x) => x.id === t);
            return <span key={t} className="dw-tag dw-tag--ink">{tag?.label}{tag && salon.rules.extraMin && salon.rules.extraFor.includes(tag.id) ? `: extra ${salon.rules.extraMin}m` : ""}</span>;
          })}
          {data.past[0]?.intake.coat !== "good" && data.past[0] && <span className="dw-tag dw-tag--pale">{data.past[0].intake.coat === "matted" ? "Matting last visit" : "Tangles last visit"}</span>}
        </div>

        <section className="section">
          <h2 className="h6">Health information</h2>
          <div className="health-grid">
            <div className="health-card">
              <span className={`dot ${/due/i.test(vacc) ? "dot--pale" : "dot--accent-strong"}`} aria-hidden="true">{/due/i.test(vacc) ? "!" : "✓"}</span>
              <h3 className="h8">Booster vaccine</h3>
              <span className="sub2" style={{ fontSize: 12 }}>{/due/i.test(vacc) ? "Due soon" : vacc ? "Up to date" : "Not recorded"}</span>
            </div>
            <div className="health-card">
              <span className={`dot ${/kennel/i.test(vacc) ? "dot--accent-strong" : "dot--pale"}`} aria-hidden="true">{/kennel/i.test(vacc) ? "✓" : "!"}</span>
              <h3 className="h8">Kennel cough</h3>
              <span className="sub2" style={{ fontSize: 12 }}>{/kennel/i.test(vacc) ? "Done" : "Ask at drop-off"}</span>
            </div>
            <div className="health-card">
              <span className={`dot ${d.vetNotes ? "dot--pale" : "dot--accent-strong"}`} aria-hidden="true">{d.vetNotes ? "!" : "✓"}</span>
              <h3 className="h8">Skin notes</h3>
              <span className="sub2" style={{ fontSize: 12 }}>{d.vetNotes ?? "Nothing flagged"}</span>
            </div>
          </div>
        </section>

        {series && (
          <section className="dw-card dw-card--ink" aria-label="Yearly plan">
            <div className="row row--between">
              <h2 className="h7" style={{ color: "var(--ground)" }}>Yearly plan · every {series.intervalWeeks} weeks</h2>
              <span className="dw-tag dw-tag--accent">{series.remaining} left</span>
            </div>
            <span style={{ fontSize: 14, fontWeight: 600, color: "var(--grey-subtle)" }}>{groomLabel(salon, series)} with {series.groomerName}</span>
            <div className="row wrap" style={{ gap: 8 }}>
              {seriesVisits.map((b: any, i: number) => (
                <span key={b.id} className="dw-tag" style={i === 0 ? { background: "var(--accent)" } : { background: "var(--ink-soft)", color: "var(--ground)" }}>
                  {formatDate(b.date)} {formatTime(b.startMin)}
                </span>
              ))}
            </div>
          </section>
        )}

        {!series && data.upcoming.length > 0 && (
          <Notice muted>Next groom: {formatDate(data.upcoming[0].date)} at {formatTime(data.upcoming[0].startMin)} with {data.upcoming[0].groomerName}.</Notice>
        )}
        {data.rebookReminder && (
          <Notice>
            {data.rebookReminder.overdue ? `${d.name} is due a groom` : `Rebook by ${formatDate(data.rebookReminder.by)} to keep ${d.name}'s coat in shape`}.{" "}
            <Link to="/book">Book now</Link>
          </Notice>
        )}

        <section className="section">
          <h2 className="h6">Grooming history</h2>
          {data.past.length ? (
            <div className="grid-2">
              {data.past.slice(0, 4).map((b: any) => (
                <div key={b.id} className="history-card">
                  <img src={dogPhoto(d) ?? "/assets/photos/after.jpg"} alt="" />
                  <span>{formatDate(b.date)} · {groomLabel(salon, b)}{b.groomerName ? ` · ${b.groomerName}` : ""}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="sub2">No grooms yet. We can't wait to meet {d.name}!</p>
          )}
        </section>

        <button
          className="dw-btn dw-btn--block"
          onClick={() => {
            setDraft({ dog: { id: d.id, name: d.name, breed: d.breed, size: d.size, weightKg: d.weightKg, photoUrl: d.photoUrl, birthDate: d.birthDate }, temperament: d.temperament, ...(data.past[0] ? { packageId: data.past[0].packageId } : {}) });
            nav("/book");
          }}
        >
          {data.past.length ? `Book ${d.name} again` : `Book ${d.name}'s first groom`}
        </button>

        <label className="switch-row">
          <span>Staff can post {d.name}'s makeovers on Facebook</span>
          <input
            type="checkbox"
            role="switch"
            checked={d.socialPhotoConsent}
            onChange={async (e) => {
              const res = await patch<any>(`/dogs/${d.id}/consent`, { socialPhotoConsent: e.target.checked });
              setData({ ...data, dog: res.dog });
              toast(res.dog.socialPhotoConsent ? "Thanks! We may share their makeovers." : "Got it: no photos on Facebook.");
            }}
          />
        </label>
      </main>
      <BottomNav />
    </div>
  );
}
