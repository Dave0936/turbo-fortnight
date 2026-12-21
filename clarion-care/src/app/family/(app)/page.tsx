"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import { DemoBadge } from "@/components/ui";
import { useNow } from "@/lib/hooks";
import { getRepo } from "@/lib/repo";
import { PersonAvatar } from "@/components/Photo";
import { firstName, shoppingFlags, statusChips } from "@/lib/summary";
import { isSameLondonDay, partOfDay, shortDate, time12 } from "@/lib/time";
import { reminderStatus } from "@/lib/reminders";
import type { CustomUpdate, HelpAlert, Reminder, VisitLog } from "@/lib/types";
import { useFamily } from "./FamilyContext";

const DAY = 86_400_000;
const TOAST_MS = 8000;

export default function TimelinePage() {
  const { bundle, me } = useFamily();
  const { household: h, visits, alerts, reminders } = bundle;
  const now = useNow(30_000);
  const [dayOffset, setDayOffset] = useState(0);
  const day = new Date(now.getTime() + dayOffset * DAY);
  const isToday = dayOffset === 0;
  const calls = me?.calls_them || h.display_name;

  // Privacy-safe "push" banner: says that something happened, never what.
  const [banner, setBanner] = useState(false);
  // Remembered per phone, so the banner only appears for updates this phone hasn't shown yet.
  const latest = visits[0]?.logged_at ?? null;
  const clockReady = now.getTime() > 0;
  useEffect(() => {
    if (!latest || !clockReady) return;
    const key = `clarion-seen-visit:${h.id}`;
    const seen = localStorage.getItem(key);
    localStorage.setItem(key, latest);
    if ((!seen || latest > seen) && isSameLondonDay(latest, now)) setBanner(true);
    // `now` is read, not watched: the banner is about new visits, not the clock ticking.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latest, h.id, clockReady]);
  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanner(false), TOAST_MS);
    return () => clearTimeout(t);
  }, [banner, latest]);

  const memberPhoto = (id: string | null) => (id ? bundle.members.find((m) => m.id === id)?.avatar_url ?? null : null);
  const dayVisits = visits.filter((v) => isSameLondonDay(v.logged_at, day));
  const dayAlerts = alerts.filter((a) => a.acknowledged_at && isSameLondonDay(a.raised_at, day));
  const openAlerts = alerts.filter((a) => !a.acknowledged_at);
  const upcoming = isToday && h.next_visit_time && new Date(h.next_visit_time) > now ? h : null;

  // Oldest first, so the day reads top to bottom and "Upcoming" comes last.
  const items: ({ kind: "visit"; at: string; v: VisitLog } | { kind: "help"; at: string; a: HelpAlert } | { kind: "reminder"; at: string; r: Reminder })[] = [
    ...dayVisits.map((v) => ({ kind: "visit" as const, at: v.logged_at, v })),
    ...dayAlerts.map((a) => ({ kind: "help" as const, at: a.raised_at, a })),
    ...reminders.filter((r) => isSameLondonDay(r.sent_at, day)).map((r) => ({ kind: "reminder" as const, at: r.sent_at, r })),
  ].sort((x, y) => x.at.localeCompare(y.at));

  return (
    <>
      {banner ? (
        <div className="sticky top-3 z-10 mx-4 mt-3 cc-fade" role="status">
          <div className="relative overflow-hidden rounded-[18px] border-[1.5px] border-line bg-elevated px-4 py-4 shadow-[var(--shadow-card)]">
            <div className="flex items-center gap-3">
              <span className="text-brand"><Icon name="bellHeart" /></span>
              <p className="m-0 min-w-0 flex-1 text-[16px] leading-snug">
                <b className="text-brand">Care Circle</b> <span className="text-ink-2" aria-hidden="true">•</span> New visit update logged for {calls}
              </p>
              <button type="button" className="-my-2 -mr-2 flex h-11 w-11 flex-none items-center justify-center rounded-full text-ink-2" aria-label="Dismiss" onClick={() => setBanner(false)}>
                <Icon name="x" size={20} />
              </button>
            </div>
            <span className="cc-toast-bar absolute bottom-0 left-0 h-[3px] bg-brand-tint" style={{ animationDuration: `${TOAST_MS}ms` }} aria-hidden="true" />
          </div>
        </div>
      ) : null}

      {openAlerts.map((a) => <HelpBanner key={a.id} a={a} calls={calls} />)}

      <header className="grid grid-cols-[48px_1fr_48px] items-center px-3 pt-6">
        <button type="button" className="flex h-12 w-12 items-center justify-center rounded-full text-brand" aria-label="Previous day" onClick={() => setDayOffset((d) => Math.max(d - 1, -6))}>
          <Icon name="back" size={28} />
        </button>
        <div className="text-center">
          <h1 className="m-0 font-display text-[30px] font-bold leading-tight">{h.display_name}&rsquo;s Day</h1>
          <p className="m-0 mt-1 text-[17px] text-ink-2" suppressHydrationWarning>
            {now.getTime() ? shortDate(day) : ""}
          </p>
        </div>
        {isToday ? (
          <Link href="/family/setup" className="flex h-12 w-12 items-center justify-center rounded-full text-brand" aria-label="Care Circle">
            <Icon name="users" size={30} />
          </Link>
        ) : (
          <button type="button" className="flex h-12 w-12 items-center justify-center rounded-full text-brand" aria-label="Next day" onClick={() => setDayOffset((d) => Math.min(d + 1, 0))}>
            <Icon name="chevron" size={28} />
          </button>
        )}
      </header>
      <main className="px-4 pt-5">
        <div className="-mt-3 mb-4 flex justify-center"><DemoBadge /></div>
        {isToday ? (
          <Link href="/family/messages#remind" className="cca-btn cca-btn--secondary cca-btn--block mb-5 no-underline">
            <Icon name="bell" /> Send {calls} a reminder
          </Link>
        ) : null}
        {items.length === 0 && !upcoming ? (
          <p className="m-0 rounded-[18px] border-[1.5px] border-line bg-elevated px-5 py-6 text-center text-[17px] text-ink-2">
            {isToday ? "No visits logged yet today." : "No visits were logged this day."}
          </p>
        ) : (
          <>
          {dayVisits.length ? (
            <p className="m-0 mb-4 flex items-center gap-2 text-[15px] text-ink-2">
              <Icon name="tablet" size={18} /> Each visit shows on the living-room screen straight away.
            </p>
          ) : null}
          <ol className="relative m-0 flex list-none flex-col gap-5 p-0">
            {items.map((it, i) => (
              <Row key={it.kind + it.at} dot="done" last={i === items.length - 1 && !upcoming}>
                {it.kind === "visit" ? (
                  <VisitCard v={it.v} photo={memberPhoto(it.v.visitor_member_id)} custom={h.custom_updates ?? []} />
                ) : it.kind === "help" ? (
                  <HelpCard a={it.a} />
                ) : (
                  <ReminderCard r={it.r} now={now} calls={calls} />
                )}
              </Row>
            ))}
            {upcoming ? (
              <Row dot="next" last>
                <UpcomingCard
                  label={upcoming.next_visit_label ?? "Someone"}
                  time={upcoming.next_visit_time!}
                  note={upcoming.next_visit_note}
                  photo={memberPhoto(upcoming.next_visit_member_id)}
                />
              </Row>
            ) : null}
          </ol>
          </>
        )}
      </main>
    </>
  );
}

function Row({ dot, last, children }: { dot: "done" | "next"; last?: boolean; children: React.ReactNode }) {
  return (
    <li className="relative grid grid-cols-[32px_1fr] gap-2">
      <span className="relative flex justify-center pt-7" aria-hidden="true">
        <span className={`relative z-[1] h-4 w-4 rounded-full ${dot === "done" ? "bg-brand" : "bg-line"}`} style={dot === "done" ? { boxShadow: "0 0 0 5px var(--brand-tint)" } : undefined} />
        {last ? null : <span className="absolute bottom-[-20px] top-9 w-[2px] bg-line" />}
      </span>
      {children}
    </li>
  );
}

function VisitCard({ v, photo, custom }: { v: VisitLog; photo: string | null; custom: CustomUpdate[] }) {
  const status = statusChips(v, custom);
  const shopping = shoppingFlags(v, custom);
  return (
    <article className="cc-fade rounded-[20px] border-[1.5px] border-line bg-brand-tint p-5">
      <div className="flex items-start justify-between gap-3">
        <span className="pt-1 font-mono text-[22px] font-medium text-brand">{time12(v.logged_at)}</span>
        <PersonAvatar name={v.visitor_name} avatarUrl={photo} size={56} carer={v.visitor_role === "Care Team"} />
      </div>
      <h2 className="m-0 mt-2 font-display text-[23px] font-bold leading-tight">
        {v.visitor_name} visited
      </h2>
      {v.visitor_role && v.visitor_role !== "Care Team" ? <p className="m-0 mt-1 text-[15px] text-ink-2">{v.visitor_role}</p> : null}
      {status.length ? (
        <ul className="m-0 mt-4 flex list-none flex-wrap gap-2 p-0">
          {status.map((c) => (
            <li key={c} className="inline-flex min-h-10 items-center rounded-full border-[1.5px] border-brand px-4 text-[16px] font-semibold">{c}</li>
          ))}
        </ul>
      ) : null}
      {shopping.map((c) => (
        <p key={c} className="m-0 mt-4 flex items-center gap-2 rounded-[12px] bg-accent-tint px-4 py-3 text-[16px] font-semibold text-accent-ink">
          <Icon name="alert" size={22} /> {c} — worth picking some up
        </p>
      ))}
      {v.note ? <p className="m-0 mt-4 text-[17px] italic leading-relaxed">&ldquo;{v.note}&rdquo;</p> : null}
    </article>
  );
}

function ReminderCard({ r, now, calls }: { r: Reminder; now: Date; calls: string }) {
  const st = reminderStatus(r, now, calls);
  return (
    <article className="rounded-[20px] border-[1.5px] border-line bg-elevated p-5">
      <div className="flex items-center justify-between gap-3">
        <span className="font-mono text-[22px] font-medium text-brand">{time12(r.sent_at)}</span>
        <span className="text-brand" aria-hidden="true"><Icon name="bell" /></span>
      </div>
      <h2 className="m-0 mt-2 font-display text-[21px] font-bold leading-tight">Reminder from {r.sent_by}</h2>
      <p className="m-0 mt-1 text-[17px] leading-snug">&ldquo;{r.message}&rdquo;</p>
      <p className={`m-0 mt-3 flex items-center gap-1 text-[16px] font-semibold ${st.done ? "text-brand" : "text-ink-2"}`}>
        {st.done ? <Icon name="check" size={20} /> : null}
        {st.text}
      </p>
    </article>
  );
}

function UpcomingCard({ label, time, note, photo }: { label: string; time: string; note: string | null; photo: string | null }) {
  const name = firstName(label);
  return (
    <article className="relative overflow-hidden rounded-[20px] border-[1.5px] border-line bg-elevated p-5 pl-6">
      <span className="absolute inset-y-0 left-0 w-[6px] bg-upcoming" aria-hidden="true" />
      <div className="flex items-start justify-between gap-3">
        <span className="pt-1 font-mono text-[22px] font-medium text-ink-2">{time12(time)}</span>
        {photo ? (
          <PersonAvatar name={name} avatarUrl={photo} size={56} />
        ) : (
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-surface text-ink-2" aria-hidden="true">
            <Icon name="user" size={30} />
          </span>
        )}
      </div>
      <h2 className="m-0 mt-2 font-display text-[23px] font-bold leading-tight text-ink-2">Upcoming: {name} visiting</h2>
      <p className="m-0 mt-1 text-[17px] text-ink-2">Scheduled {partOfDay(new Date(time)).toLowerCase()} check-in</p>
      {note ? <p className="m-0 mt-2 text-[16px] italic text-ink-2">&ldquo;{note}&rdquo;</p> : null}
    </article>
  );
}

function HelpCard({ a }: { a: HelpAlert }) {
  return (
    <article className="relative overflow-hidden rounded-[20px] border-[1.5px] border-line bg-elevated p-5 pl-6">
      <span className="absolute inset-y-0 left-0 w-[6px] bg-emergency" aria-hidden="true" />
      <span className="font-mono text-[22px] font-medium text-emergency">{time12(a.raised_at)}</span>
      <h2 className="m-0 mt-2 font-display text-[21px] font-bold leading-tight">&ldquo;I Need Help&rdquo; was pressed</h2>
      <p className="m-0 mt-1 text-[16px] text-ink-2">
        {a.acknowledged_by ?? "Someone"} picked it up at {a.acknowledged_at ? time12(a.acknowledged_at) : "—"}.
      </p>
    </article>
  );
}

/** Red is reserved for this alert. Copy follows the design system: "Mum pressed "I Need Help" at 14:12." */
function HelpBanner({ a, calls }: { a: HelpAlert; calls: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="mx-4 mt-3 rounded-[18px] bg-emergency p-4 text-on-emergency" role="alert">
      <p className="m-0 flex items-start gap-2 text-[18px] font-bold leading-snug">
        <Icon name="medkit" /> {calls} pressed &ldquo;I Need Help&rdquo; at {time12(a.raised_at)}.
      </p>
      <p className="m-0 mt-1 text-[15px]">Tell everyone you&rsquo;re on it, then call or go round. The screen will say who picked it up.</p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <button
          type="button"
          disabled={busy}
          className="min-h-12 rounded-[12px] bg-on-emergency px-3 text-[16px] font-bold text-emergency"
          onClick={async () => {
            setBusy(true);
            await getRepo().acknowledgeHelp(a.id).catch(() => {});
            setBusy(false);
          }}
        >
          {busy ? "Sending…" : "I'm on it"}
        </button>
        <Link href="/family/emergency" className="flex min-h-12 items-center justify-center rounded-[12px] border-2 border-on-emergency px-3 text-[16px] font-bold text-on-emergency no-underline">
          Grab-Sheet
        </Link>
      </div>
      <a href="tel:999" className="mt-3 flex min-h-12 items-center justify-center gap-2 rounded-[12px] border-2 border-on-emergency px-3 text-[16px] font-bold text-on-emergency no-underline">
        <Icon name="phone" size={20} /> Ring 999 if it&rsquo;s an emergency
      </a>
    </div>
  );
}
