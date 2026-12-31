import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { formatDate, formatTime, salonNow } from "../../../shared/calendar";
import { statusFlow, statusLabels } from "../../../shared/status";
import { groomLabel } from "../../../shared/settings";
import { post } from "../../api";
import { Icon } from "../../components/Icon";
import { BackButton, Loading, Notice, useLoad } from "../../components/ui";
import { useSession } from "../../session";

const steps = statusFlow.slice(1, 5); // checked_in → ready_for_collection

export function Status() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const t = params.get("t") ?? "";
  const { tenant, salon, toast } = useSession();
  const { data, error, reload } = useLoad<any>(`/bookings/${id}?t=${encodeURIComponent(t)}`);
  const [sent, setSent] = useState(false);
  useEffect(() => {
    const i = setInterval(reload, 20000); // live updates
    return () => clearInterval(i);
  }, [reload]);
  if (error) return <div className="phone"><main className="screen"><Notice>{error}</Notice></main></div>;
  if (!data) return <div className="phone"><Loading /></div>;
  const b = data.booking;
  const idx = statusFlow.indexOf(b.status);
  const texts = salon.texts.steps.length;
  const isToday = b.date === salonNow().date;
  return (
    <div className="phone">
      <main className="screen screen--sheet">
        <section className="dog-card" style={{ height: 340 }} aria-label="Live groom">
          <img src="/assets/photos/drying.jpg" alt="" />
          <span className="dog-card__back"><BackButton to="/home" /></span>
          {isToday && b.status !== "collected" && b.status !== "booked" && <span className="dog-card__live">Live</span>}
          <div className="dog-card__strip strip-center">
            {data.dog?.name} · with {data.groomer?.name} · {groomLabel(salon, b)}
          </div>
        </section>
        <div className="stack-sm">
          <span className="sub2">{isToday ? "Today" : formatDate(b.date)} · ready about {formatTime(b.readyMin)}</span>
          <h1 className="h5">{b.status === "booked" ? (isToday ? `See you at ${formatTime(b.startMin)}` : `Booked for ${formatDate(b.date)}, ${formatTime(b.startMin)}`) : statusLabels[b.status as keyof typeof statusLabels].headline}</h1>
        </div>
        <ol className="stack-sm" style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {steps.map((s, i) => {
            const stepIdx = i + 1;
            const state = idx > stepIdx || b.status === "collected" ? "done" : idx === stepIdx ? "current" : "todo";
            return (
              <li key={s} className={`dw-step${state === "done" ? " dw-step--done" : state === "current" ? " dw-step--current" : ""}`} aria-current={state === "current" ? "step" : undefined}>
                <span className="dw-step__text">
                  {statusLabels[s].label}
                  <span>{state === "done" ? "Done" : state === "current" ? "Now" : "Coming up"}</span>
                </span>
                <span className="dw-step__dot" aria-hidden="true">{state === "done" ? "✓" : state === "current" ? "•" : ""}</span>
              </li>
            );
          })}
        </ol>
        <p className="sub2">{texts === 3 ? "We text you at each step, and always when" : texts ? "We text you along the way, and always when" : "We'll text you when"} {data.dog?.name} is ready for collection. This page updates itself.</p>
      </main>
      <div className="fixed-bottom">
        <div className="dw-sheet">
          <a className="dw-btn dw-btn--outline" href={`tel:${tenant?.phone.e164}`} style={{ flex: 1 }}>
            <Icon name="phone" size={20} /> Call salon
          </a>
          <button
            type="button"
            className="dw-btn dw-btn--accent"
            style={{ flex: 1 }}
            disabled={sent}
            onClick={async () => {
              await post(`/bookings/${b.id}/on-my-way?t=${encodeURIComponent(t)}`);
              setSent(true);
              toast("We've let the salon know you're on your way");
            }}
          >
            {sent ? "Salon told" : "I'm on my way"}
          </button>
        </div>
      </div>
    </div>
  );
}
