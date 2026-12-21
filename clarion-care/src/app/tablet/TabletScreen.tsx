"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Icon } from "@/components/Icon";
import { Logo } from "@/components/Logo";
import { TabletRoomTag } from "@/components/DemoRoom";
import { Avatar, ReleaseButton } from "@/components/ui";
import { DEMO_SLUG, isSupabaseConfigured } from "@/lib/config";
import { getRepo } from "@/lib/repo";
import { useLive, useMounted, useNow } from "@/lib/hooks";
import { announce, soundUnlocked, speak, unlockSound } from "@/lib/speech";
import { firstName } from "@/lib/summary";
import { dayAnchor, isSameLondonDay, londonDateKey, londonMinutes, time12, untilText, dayWords } from "@/lib/time";
import { REMINDER_SHOW_MS } from "@/lib/reminders";
import type { TabletPayload } from "@/lib/types";

const TOKEN_KEY = "clarion-tablet-token";

/** Resolves which household this screen shows: ?t=<tablet token>, remembered for kiosk reloads. */
function useTabletKey(): string | null | undefined {
  const params = useSearchParams();
  const [key, setKey] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    if (!isSupabaseConfigured) return setKey(params.get("t") ?? DEMO_SLUG);
    const fromUrl = params.get("t");
    if (fromUrl) localStorage.setItem(TOKEN_KEY, fromUrl);
    setKey(fromUrl ?? localStorage.getItem(TOKEN_KEY));
  }, [params]);
  return key;
}

/**
 * Keeps a kiosk tablet awake while the screen is showing. Safari can refuse the first request
 * until the screen is touched, and drops the lock when the screen hides, so ask again on every
 * touch and whenever the screen comes back. The iPad's Auto-Lock setting is the backstop.
 */
function useWakeLock() {
  useEffect(() => {
    type Lock = { released: boolean; release(): Promise<void>; addEventListener(t: "release", f: () => void): void };
    let lock: Lock | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request(t: "screen"): Promise<Lock> } };
    const get = () => {
      if (!nav.wakeLock || document.visibilityState !== "visible" || (lock && !lock.released)) return;
      nav.wakeLock
        .request("screen")
        .then((l) => {
          lock = l;
          l.addEventListener("release", () => (lock = null));
        })
        .catch(() => {});
    };
    get();
    const onVis = () => get();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pointerdown", get);
    window.addEventListener("focus", get);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pointerdown", get);
      window.removeEventListener("focus", get);
      void lock?.release();
    };
  }, []);
}

export function TabletScreen() {
  const key = useTabletKey();
  const mounted = useMounted();
  const now = useNow(10_000);
  useWakeLock();

  const { data, error } = useLive<TabletPayload | null>(
    (repo) => (key ? repo.getTablet(key) : Promise.resolve(null)),
    key ? (repo, cb) => repo.subscribeTablet(key, cb) : null,
    [key],
  );

  const [calling, setCalling] = useState(false);
  const [helpShownFor, setHelpShownFor] = useState<string | null>(null);
  const [helpDismissed, setHelpDismissed] = useState<string | null>(null);
  const [voiceOverride, setVoiceOverride] = useState<boolean | null>(null);
  const voiceOn = voiceOverride ?? data?.accessibility_prefs.voice_on ?? false;

  // When the family changes the voice setting remotely, follow it.
  const remoteVoice = data?.accessibility_prefs.voice_on;
  useEffect(() => setVoiceOverride(null), [remoteVoice]);

  const lastSpoken = useRef<string>("");
  const sound = useSoundUnlock();
  useSpokenUpdates(key ?? null, data ?? null, now, voiceOn && sound);
  const reminder = data?.reminder ?? null;
  // It stays for 30 minutes, then goes by itself: she may not be able to reach the screen to tap it.
  const showReminder = !!reminder && now.getTime() - Date.parse(reminder.sent_at) < REMINDER_SHOW_MS;
  // A reminder someone has just sent comes first; the bedtime prompt waits behind it.
  const bedtime = useBedtime(key ?? null, data ?? null, now, sound && !showReminder);
  useRepeatAnnounce(
    showReminder && reminder ? `reminder:${reminder.id}` : null,
    reminder ? Date.parse(reminder.sent_at) : 0,
    now,
    sound,
    () => (data && reminder ? `${data.display_name}, here's a message from ${reminder.sent_by}. ${sentence(reminder.message)}` : ""),
    REMINDER_REPEATS,
  );

  if (!mounted || key === undefined || (data === undefined && !error)) {
    return <div className="cc-tablet bg-canvas" aria-busy="true" />;
  }
  if (!key || data === null) return <NotPaired />;
  if (!data) return <NotPaired message={error ?? undefined} />;

  const prefs = data.accessibility_prefs;
  const tough = data.display_mode === "tough_day";
  const nextName = data.next_visit ? firstName(data.next_visit.label) : null;
  const callName = nextName ?? "family";

  // The help screen stays up until Margaret goes back, and comes back after a reload while the alert is fresh.
  const helpAt = data.help?.raised_at ?? helpShownFor;
  const showHelp = !!helpAt && helpAt !== helpDismissed && (helpShownFor !== null || !data.help?.acknowledged_by);

  async function askForHelp() {
    setHelpDismissed(null);
    setHelpShownFor(new Date().toISOString());
    if (key) await getRepo().raiseHelp(key).catch(() => false);
    if (voiceOn && sound) speak("Your message has gone to your family's app. If it's an emergency, ring 999.");
  }

  const soundBtn = sound ? null : <SoundPrompt />;
  const soundBtnShort = sound ? null : <SoundPrompt short />;
  // Reminders and bedtime show inside the normal screen, like a message from family, and never change its look.
  const prompt: Prompt | null =
    showReminder && reminder
      ? {
          title: sentence(reminder.message),
          sub: `From ${reminder.sent_by} at ${time12(reminder.sent_at)}`,
          who: reminder.sent_by,
          at: time12(reminder.sent_at),
          photo: reminder.photo,
          bed: /\bbed/i.test(reminder.message),
        }
      : bedtime.show
        ? {
            title: `Time for bed, ${data.display_name}`,
            sub: data.accessibility_prefs.bedtime_note?.trim() || "Time to start getting ready for bed.",
            who: null,
            at: null,
            photo: null,
            bed: true,
          }
        : null;

  return (
    <main
      className="cc-tablet"
      data-demo={isSupabaseConfigured ? undefined : ""}
      data-mode={tough && !showHelp ? "tough-day" : undefined}
      data-theme={!tough && prefs.high_contrast ? "high-contrast" : undefined}
    >
      {showHelp ? (
        <HelpScreen
          data={data}
          now={now}
          onBack={() => {
            setHelpDismissed(helpAt);
            setHelpShownFor(null);
          }}
        />
      ) : calling ? (
        <CallScreen name={callName} photo={data.next_visit?.photo ?? null} onEnd={() => setCalling(false)} tremor={prefs.tremor_debounce} now={now} />
      ) : tough ? (
        <ToughDay
          data={data}
          now={now}
          voiceOn={voiceOn}
          onVoice={(v) => {
            setVoiceOverride(v);
            if (v) {
              unlockSound();
              lastSpoken.current = announcement(data, now);
              speak(lastSpoken.current);
            } else window.speechSynthesis?.cancel();
          }}
          onCall={() => setCalling(true)}
          extra={soundBtnShort}
          prompt={prompt}
        />
      ) : (
        <GoodDay data={data} now={now} onCall={() => setCalling(true)} onHelp={askForHelp} extra={soundBtn} prompt={prompt} />
      )}
      {isSupabaseConfigured ? null : <TabletRoomTag />}
    </main>
  );
}

/** Sound is only allowed after the screen has been touched, so listen for the first touch. */
function useSoundUnlock(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (soundUnlocked()) return setOn(true);
    const go = (e: Event) => {
      if (!unlockSound()) return;
      // Confirm out loud only when the "turn on sound" button itself was pressed.
      if ((e.target as Element | null)?.closest?.("[data-sound-prompt]")) speak("Sound is on. New updates will be read out.");
      setOn(true);
    };
    const evs = ["pointerup", "touchend", "click", "keydown"] as const;
    evs.forEach((e) => window.addEventListener(e, go, { capture: true }));
    return () => evs.forEach((e) => window.removeEventListener(e, go, { capture: true }));
  }, []);
  return on;
}

type Said = { visit?: string; next?: string; soon?: string; help?: string };

/**
 * A gentle chime and a spoken line when something new happens: a carer has just been,
 * the next visit has changed or is 15 minutes away, or someone has seen a help message.
 * What has been said is remembered on the tablet, so a reload never repeats old news.
 */
function useSpokenUpdates(key: string | null, data: TabletPayload | null, now: Date, canSpeak: boolean) {
  const minute = Math.floor(now.getTime() / 60_000);
  useEffect(() => {
    if (!key || !data || now.getTime() === 0) return;
    const store = `clarion-said:${key}`;
    let said: Said | null = null;
    try {
      said = JSON.parse(localStorage.getItem(store) ?? "null") as Said | null;
    } catch {
      /* start afresh */
    }
    const fresh: Said = {
      visit: data.latest_visit?.logged_at,
      // Who, when and the friendly line: a change to any of them is news worth saying.
      next: data.next_visit?.time ? [data.next_visit.label, data.next_visit.time, data.next_visit.note ?? ""].join("|") : undefined,
      help: data.help?.acknowledged_by ? data.help.raised_at : undefined,
    };
    if (!said) {
      // First time on this tablet: start from what is already on screen.
      localStorage.setItem(store, JSON.stringify(fresh));
      return;
    }
    const lines: string[] = [];
    const v = data.latest_visit;
    if (v && v.logged_at !== said.visit) {
      if (now.getTime() - Date.parse(v.logged_at) < 60 * 60_000) lines.push(`${v.visitor_name} has just visited. ${v.summary}`);
    }
    const n = data.next_visit;
    const who = n ? firstName(n.label) : null;
    const nextAt = n?.time ? Date.parse(n.time) : null;
    if (who && n?.time && nextAt && nextAt > now.getTime()) {
      const mins = Math.round((nextAt - now.getTime()) / 60_000);
      // Tablets set up before the friendly line was tracked stored the time alone.
      const changed = said.next?.includes("|") ? fresh.next !== said.next : n.time !== said.next;
      if (changed && mins > 15) {
        const day = dayWords(now, n.time);
        lines.push(`${who} is visiting ${day ? `${day} ` : ""}at ${time12(n.time)}.` + (n.note?.trim() ? ` ${sentence(n.note)}` : ""));
      } else if (mins <= 15 && said.soon !== n.time) {
        lines.push(`${who} will be here in about ${mins <= 2 ? "a minute or two" : `${mins} minutes`}.`);
      }
    }
    if (data.help?.acknowledged_by && fresh.help !== said.help) {
      lines.push(`${data.help.acknowledged_by} has seen your message and is sorting it out.`);
    }
    const soon = nextAt && nextAt > now.getTime() && nextAt - now.getTime() <= 15 * 60_000 ? n!.time! : said.soon;
    localStorage.setItem(store, JSON.stringify({ ...fresh, soon }));
    if (lines.length && canSpeak) announce(lines.join(" "));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, data?.latest_visit?.logged_at, data?.next_visit?.time, data?.next_visit?.label, data?.next_visit?.note, data?.help?.acknowledged_by, minute]);
}

const BED_WINDOW_MIN = 30;
const BED_REPEATS = [0, 15];
/** A reminder is said when it arrives and once more after 10 minutes. */
const REMINDER_REPEATS = [0, 10];

/**
 * The bedtime reminder. From the set time it shows in the "Next" card, chimes and says it aloud,
 * and asks once more after 15 minutes. No tap is needed: it goes by itself after 30 minutes.
 */
function useBedtime(key: string | null, data: TabletPayload | null, now: Date, canSpeak: boolean) {
  const bedtime = data?.accessibility_prefs.bedtime;
  const m = bedtime ? /^(\d{1,2}):(\d{2})$/.exec(bedtime) : null;
  const start = m ? Number(m[1]) * 60 + Number(m[2]) : null;
  const since = start === null || now.getTime() === 0 ? null : (londonMinutes(now) - start + 1440) % 1440;
  const active = since !== null && since < BED_WINDOW_MIN;
  const day = active ? londonDateKey(new Date(now.getTime() - since! * 60_000)) : null;
  const show = active;

  useRepeatAnnounce(show && day ? `bedtime:${key}:${day}` : null, now.getTime() - (since ?? 0) * 60_000, now, canSpeak, () => (data ? bedtimeLine(data, now) : ""), BED_REPEATS);

  return { show };
}

/**
 * Says a prompt with the chime when it appears, then again at each repeat (minutes after `startMs`)
 * while it's still on screen. Remembered on the tablet, so a reload doesn't say it twice.
 */
function useRepeatAnnounce(tag: string | null, startMs: number, now: Date, canSpeak: boolean, line: () => string, repeats: number[]) {
  const since = (now.getTime() - startMs) / 60_000;
  // Each repeat has ten minutes to be said, so a screen that wakes late still asks once.
  const slot = tag ? repeats.findIndex((r) => since >= r - 1 && since < r + 10) : -1;
  useEffect(() => {
    if (!tag || !canSpeak || slot < 0 || now.getTime() === 0) return;
    const store = `clarion-prompt-said:${tag}`;
    const mark = String(slot);
    if (localStorage.getItem(store) === mark) return;
    const text = line();
    if (!text) return;
    localStorage.setItem(store, mark);
    announce(text);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tag, canSpeak, slot]);
}

function sentence(t: string): string {
  const s = t.trim();
  return /[.!?]$/.test(s) ? s : `${s}.`;
}

function bedtimeLine(d: TabletPayload, now: Date): string {
  const note = d.accessibility_prefs.bedtime_note?.trim();
  return `It's ${time12(now)}, ${d.display_name}. Time to start getting ready for bed.` + (note ? ` ${note.replace(/([^.!?])$/, "$1.")}` : "");
}

function Moon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M20.5 14.6A8.5 8.5 0 0 1 9.4 3.5a8.5 8.5 0 1 0 11.1 11.1z" />
    </svg>
  );
}

/** A reminder from family, or the bedtime reminder, shown inside the normal screen. */
type Prompt = { title: string; sub: string; who: string | null; at: string | null; photo: string | null; bed: boolean };

/** The round picture for a prompt: the sender's photo, their initial, or a moon or bell. */
function PromptAvatar({ prompt, tone, size = AV }: { prompt: Prompt; tone: "plain" | "tough"; size?: string }) {
  if (prompt.photo || (prompt.who && !prompt.bed)) return <BigAvatar name={prompt.who ?? "?"} tone={tone} photo={prompt.photo} size={size} />;
  const style: React.CSSProperties =
    tone === "tough"
      ? { background: "var(--bg-canvas)", color: "var(--brand-primary)", boxShadow: "0 0 0 5px var(--brand-primary)" }
      : { background: "var(--bg-elevated)", color: "var(--accent-upcoming)" };
  return (
    <span className="cca-av" style={{ width: size, height: size, ...style }} aria-hidden="true">
      {prompt.bed ? <Moon size={56} /> : <Icon name="bell" size={56} />}
    </span>
  );
}

/** Shown in the header until the screen is first touched, because tablets keep sound off until then. */
function SoundPrompt({ short }: { short?: boolean }) {
  return (
    <button
      type="button"
      data-sound-prompt=""
      className="flex min-h-14 flex-none items-center gap-3 whitespace-nowrap rounded-full px-6 text-[22px] font-bold"
      style={{ background: "var(--bg-elevated)", color: "var(--text-primary)", boxShadow: "inset 0 0 0 3px var(--border-strong)" }}
    >
      <Icon name="speaker" size={32} /> {short ? "Turn on sound" : "Tap here to turn on sound"}
    </button>
  );
}

function announcement(d: TabletPayload, now: Date): string {
  const who = d.next_visit ? firstName(d.next_visit.label) : null;
  const when = d.next_visit?.time ? time12(d.next_visit.time) : null;
  if (d.display_mode === "tough_day") {
    return `You are safe at home, ${d.display_name}.` + (who && when ? ` ${who} arrives at ${when}.` : "");
  }
  const parts: string[] = [];
  if (d.latest_visit && isSameLondonDay(d.latest_visit.logged_at, now)) {
    parts.push(`${d.latest_visit.visitor_name} visited at ${time12(d.latest_visit.logged_at)}. ${d.latest_visit.summary}`);
  }
  if (who && when) parts.push(`${who} is visiting at ${when}.`);
  return parts.join(" ");
}

function Header({ now }: { now: Date }) {
  return (
    <div className="flex items-center justify-between gap-8">
      <h1 className="cca-lr__day m-0">{dayAnchor(now)}</h1>
      <span className="cca-lr__clock whitespace-nowrap">{time12(now)}</span>
    </div>
  );
}

/** One-handed docking: the Call button goes on the stronger-hand side. */
function callFirst(dock: TabletPayload["accessibility_prefs"]["one_handed_dock"]): boolean {
  return dock !== "right";
}

const AV = "clamp(76px, 13vh, 160px)";
/** Smaller, when a reminder shares its card with the next visit. */
const AV_SMALL = "clamp(64px, 10vh, 120px)";

/** A small heading in the top corner of a card: what the card is about, in words as well as an icon. */
function CardLabel({ icon, tone, children }: { icon: React.ReactNode; tone?: "upcoming"; children: React.ReactNode }) {
  return (
    <span
      className={`absolute left-6 top-[2.2vh] flex items-center gap-2 text-[clamp(18px,2.6vh,24px)] font-bold ${tone ? "text-ink-2" : ""}`}
      style={tone ? undefined : { color: "var(--on-brand-muted)" }}
    >
      <span className={tone ? "text-upcoming" : ""} aria-hidden="true">{icon}</span>
      {children}
    </span>
  );
}

function BigAvatar({ name, tone, photo, size = AV }: { name: string; tone: "on-brand" | "plain" | "tough"; photo?: string | null; size?: string }) {
  const style: React.CSSProperties =
    tone === "on-brand"
      ? { background: "var(--brand-tint)", color: "var(--brand-primary)" }
      : tone === "tough"
        ? { background: "var(--bg-canvas)", color: "var(--brand-primary)", boxShadow: "0 0 0 5px var(--brand-primary)" }
        : { background: "var(--bg-elevated)", color: "var(--brand-primary)" };
  return (
    <span className="cca-av" style={{ width: size, height: size, fontSize: `calc(${size} * 0.42)`, ...style }} aria-hidden="true">
      {photo ? <img src={photo} alt="" draggable={false} /> : name.slice(0, 1)}
    </span>
  );
}

function GoodDay({ data, now, onCall, onHelp, extra, prompt }: { data: TabletPayload; now: Date; onCall: () => void; onHelp: () => void; extra?: React.ReactNode; prompt?: Prompt | null }) {
  const prefs = data.accessibility_prefs;
  const visit = data.latest_visit && isSameLondonDay(data.latest_visit.logged_at, now) ? data.latest_visit : null;
  const next = data.next_visit?.time && new Date(data.next_visit.time) > now ? data.next_visit : null;
  const nextName = next ? firstName(next.label) : null;
  const gap = prefs.tremor_debounce ? 56 : 32;

  const call = (
    <ReleaseButton key="call" className="cca-lr-btn cca-lr-btn--call" tremor={prefs.tremor_debounce} onActivate={onCall} style={{ minHeight: "clamp(96px, 13vh, 120px)", fontSize: 36 }}>
      <Icon name="phone" size={40} />
      Call {nextName ?? "Family"}
    </ReleaseButton>
  );
  const help = (
    <ReleaseButton key="help" className="cca-lr-btn cca-lr-btn--help" tremor={prefs.tremor_debounce} onActivate={onHelp} style={{ minHeight: "clamp(96px, 13vh, 120px)", fontSize: 36 }}>
      <Icon name="medkit" size={40} />
      I Need Help
    </ReleaseButton>
  );

  return (
    <div className="cca-lr cc-fade">
      <div className="flex items-start justify-between gap-8">
        {/* Her own screen: the day and time say it all, so no logo competing with them. */}
        <h1 className="cca-lr__day">{dayAnchor(now)}</h1>
        <div className="flex flex-col items-end gap-3">
          <span className="cca-lr__clock whitespace-nowrap">{time12(now)}</span>
          {extra}
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-2" style={{ gap }}>
        {/* Earlier: filled heather */}
        <section className="relative flex min-h-0 flex-col items-center justify-center gap-[1.8vh] rounded-[20px] bg-brand px-8 pb-[2.5vh] pt-[7vh] text-center text-on-brand" aria-label="Earlier">
          <CardLabel icon={<Icon name="check" size={26} />}>Earlier</CardLabel>
          {visit ? (
            <>
              <BigAvatar name={visit.visitor_name} tone="on-brand" photo={visit.photo} />
              <p className="m-0 font-display text-[clamp(30px,5vh,46px)] font-bold leading-tight">
                {visit.visitor_name} visited at <span className="whitespace-nowrap">{time12(visit.logged_at)}</span>
              </p>
              <p className="m-0 text-[clamp(22px,3.4vh,30px)] leading-snug" style={{ color: "var(--on-brand-muted)" }}>{visit.summary.replace(/\.$/, "")}</p>
            </>
          ) : (
            <p className="m-0 font-display text-[clamp(30px,5vh,46px)] font-bold leading-tight">A quiet day so far</p>
          )}
        </section>

        {/* Next: marigold. A reminder from family takes its place for a while, then it comes back. */}
        <section
          className="relative flex min-h-0 flex-col items-center justify-center gap-[1.8vh] rounded-[20px] border-[3px] border-upcoming bg-accent-tint px-8 pb-[2.5vh] pt-[7vh] text-center"
          aria-label={prompt ? "Message" : "Next"}
          role={prompt ? "status" : undefined}
        >
          <CardLabel icon={prompt?.bed && !prompt.who ? <Moon size={26} /> : <Icon name={prompt ? "bell" : "clock"} size={26} />} tone="upcoming">
            {prompt ? (prompt.who ? `Message from ${prompt.who} · ${prompt.at}` : "Bedtime") : "Next"}
          </CardLabel>
          {prompt ? (
            <>
              <PromptAvatar prompt={prompt} tone="plain" size={AV_SMALL} />
              <p className="m-0 font-display text-[clamp(28px,4.6vh,44px)] font-bold leading-tight text-brand">{prompt.title}</p>
              {/* A reminder's sender and time are in the label above; bedtime has its own line. */}
              {prompt.who ? null : <p className="m-0 text-[clamp(20px,3vh,28px)] leading-snug text-ink-2">{prompt.sub}</p>}
              {/* The next visit stays on screen underneath, so a new family message is never hidden. */}
              <p className="m-0 line-clamp-2 w-full border-t-2 border-upcoming pt-[1.6vh] text-[clamp(20px,3vh,28px)] font-semibold leading-snug">
                {next && nextName ? (
                  <>
                    Next: {nextName}, {dayWords(now, next.time!) ? `${dayWords(now, next.time!)} ` : ""}<span className="whitespace-nowrap">{time12(next.time!)}</span>
                    {/* Bedtime already has its own line, so keep this to one line there. */}
                    {next.note && prompt.who ? <span className="font-normal text-ink-2"> · {next.note}</span> : null}
                  </>
                ) : (
                  "Nothing else planned today"
                )}
              </p>
            </>
          ) : next && nextName ? (
            <>
              <BigAvatar name={nextName} tone="plain" photo={next.photo} />
              <p className="m-0 font-display text-[clamp(30px,5vh,46px)] font-bold leading-tight">
                {nextName} is visiting {dayWords(now, next.time!) ? `${dayWords(now, next.time!)} ` : ""}at <span className="whitespace-nowrap">{time12(next.time!)}</span>
              </p>
              {next.note ? <p className="m-0 text-[clamp(22px,3.4vh,30px)] leading-snug text-ink-2">{next.note}</p> : null}
            </>
          ) : (
            <p className="m-0 font-display text-[clamp(30px,5vh,46px)] font-bold leading-tight">Nothing else planned today. Time to put your feet up.</p>
          )}
        </section>
      </div>

      <div className="grid grid-cols-2" style={{ gap }}>
        {callFirst(prefs.one_handed_dock) ? [call, help] : [help, call]}
      </div>
    </div>
  );
}

function ToughDay({
  data,
  now,
  voiceOn,
  onVoice,
  onCall,
  extra,
  prompt,
}: {
  data: TabletPayload;
  now: Date;
  voiceOn: boolean;
  onVoice: (v: boolean) => void;
  onCall: () => void;
  extra?: React.ReactNode;
  prompt?: Prompt | null;
}) {
  const prefs = data.accessibility_prefs;
  const next = data.next_visit;
  const name = next ? firstName(next.label) : null;
  const future = next?.time && new Date(next.time) > now;
  const dock = prefs.one_handed_dock;

  return (
    <div className="cca-lr cc-fade items-center">
      <div className="flex w-full items-center justify-between gap-6">
        {/* Same size as Good Day, in bright yellow: the time is the first thing to read from across the room. */}
        <span className="cca-lr__clock whitespace-nowrap text-brand">{time12(now)}</span>
        {/* Until the screen is first touched, the sound button stands in for the voice switch. */}
        {extra ?? (
        <button
          type="button"
          aria-pressed={voiceOn}
          onClick={() => onVoice(!voiceOn)}
          className="flex min-h-16 flex-none items-center gap-3 rounded-full px-5 text-[28px] font-bold"
          style={{ color: "#FFFFFF" }}
        >
          <span className="text-brand"><Icon name="wave" size={36} /></span>
          {voiceOn ? "Voice On" : "Voice Off"}
        </button>
        )}
      </div>

      <section className="flex min-h-0 w-full max-w-[1100px] flex-1 flex-col items-center justify-center gap-[3vh] rounded-[28px] border-[4px] border-brand bg-elevated px-[5%] py-[3vh] text-center">
        <p className="m-0 font-display text-[clamp(40px,7vh,72px)] font-bold leading-[1.1] text-brand">
          You are safe at home, {data.display_name}.
        </p>
        {prompt ? (
          <div className="flex items-center gap-10" role="status">
            <PromptAvatar prompt={prompt} tone="tough" />
            <div className="flex flex-col items-start gap-3 text-left">
              <p className="m-0 text-[clamp(32px,5.4vh,50px)] font-bold leading-snug" style={{ color: "#FFFFFF" }}>{prompt.title}</p>
              <p className="m-0 text-[clamp(22px,3.2vh,28px)] leading-snug" style={{ color: "#FFFFFF" }}>{prompt.sub}</p>
              {name && future ? (
                <p className="m-0 text-[clamp(22px,3.2vh,28px)] font-bold leading-snug text-brand">
                  {name} is coming {dayWords(now, next!.time!) ? `${dayWords(now, next!.time!)} ` : ""}at {time12(next!.time!)}
                </p>
              ) : null}
            </div>
          </div>
        ) : name ? (
          <div className="flex items-center gap-10">
            <BigAvatar name={name} tone="tough" photo={next?.photo} />
            <p className="m-0 text-left text-[clamp(34px,6vh,54px)] font-bold leading-snug" style={{ color: "#FFFFFF" }}>
              {future && !dayWords(now, next!.time!) ? (
                <>
                  {name} arrives in
                  <br />
                  {untilText(now, next!.time!)} ({time12(next!.time!)})
                </>
              ) : future ? (
                <>
                  {name} is coming
                  <br />
                  {dayWords(now, next!.time!)} at {time12(next!.time!)}
                </>
              ) : (
                <>{name} is thinking of you.</>
              )}
            </p>
          </div>
        ) : null}
        <ReleaseButton
          className="flex items-center justify-center rounded-[20px] bg-brand font-bold text-on-brand"
          tremor={prefs.tremor_debounce}
          onActivate={onCall}
          style={{
            minHeight: "clamp(96px, 14vh, 128px)",
            fontSize: "clamp(32px, 5vh, 46px)",
            width: dock === "none" ? "100%" : "62%",
            alignSelf: dock === "left" ? "flex-start" : dock === "right" ? "flex-end" : "stretch",
          }}
        >
          Speak to {name ?? "Family"} Now
        </ReleaseButton>
      </section>
    </div>
  );
}

/** Shown after I Need Help. Red is reserved for this, per the design system. */
function HelpScreen({ data, now, onBack }: { data: TabletPayload; now: Date; onBack: () => void }) {
  const who = data.next_visit ? firstName(data.next_visit.label) : null;
  const seenBy = data.help?.acknowledged_by;
  return (
    <div className="cca-lr cc-fade">
      <div className="cca-help-bar">
        <span className="cca-help-bar__t"><Icon name="medkit" /> {seenBy ? "Help is on its way" : "Message sent"}</span>
        <span className="cca-lr__clock font-mono">{time12(now)}</span>
      </div>
      <div className="cca-help" role="status" style={{ width: "min(1000px, 100%)" }}>
        <Icon name={seenBy ? "check" : "bell"} />
        <p className="cca-help__t" style={{ fontSize: "clamp(40px, 6.5vh, 60px)" }}>
          {seenBy ? `${seenBy} has seen your message` : "Your message has gone to your family\u2019s app"}
        </p>
        <p className="cca-help__s" style={{ fontSize: "clamp(24px, 3.8vh, 32px)" }}>
          {seenBy
            ? `${seenBy} is sorting it out now. Stay where you are and keep warm.`
            : `${who ? `${who} or the` : "Your family or the"} care team will see it when they next look. If it\u2019s an emergency, ring 999.`}
        </p>
      </div>
      <div className="mx-auto w-full max-w-[640px]">
        <ReleaseButton className="cca-lr-btn cca-lr-btn--cancel w-full" tremor={data.accessibility_prefs.tremor_debounce} onActivate={onBack}>
          Back to my screen
        </ReleaseButton>
      </div>
    </div>
  );
}

/** Stopgap until real call requests exist: this screen can't place calls, so it says so plainly. */
function CallScreen({ name, photo, onEnd, tremor, now }: { name: string; photo: string | null; onEnd: () => void; tremor: boolean; now: Date }) {
  const who = name === "family" ? "your family" : name;
  return (
    <div className="cca-lr cc-fade">
      <Header now={now} />
      <div className="cca-call">
        <span className="cca-av" aria-hidden="true">{photo ? <img src={photo} alt="" draggable={false} /> : name.slice(0, 1).toUpperCase()}</span>
        <p className="cca-call__t" role="status">Please ring {who} on your telephone</p>
        <p className="cca-call__hint">This screen can&rsquo;t make phone calls yet. If it&rsquo;s an emergency, ring 999.</p>
      </div>
      <div className="mx-auto w-full max-w-[640px]">
        <ReleaseButton className="cca-lr-btn cca-lr-btn--cancel w-full" tremor={tremor} onActivate={onEnd}>
          Back to my screen
        </ReleaseButton>
      </div>
    </div>
  );
}

function NotPaired({ message }: { message?: string }) {
  return (
    <main className="cc-tablet">
      <div className="cca-lr items-center justify-center text-center">
        <Logo height={56} />
        <p className="m-0 max-w-[24ch] font-display text-[40px] font-bold leading-tight">This screen isn&rsquo;t linked to a home yet</p>
        <p className="m-0 max-w-[40ch] text-[24px] leading-snug text-ink-2">
          Ask the care team to open the household in Clarion Care and use its tablet link on this device.
        </p>
        {message ? <p className="m-0 text-[18px] text-ink-2">({message})</p> : null}
      </div>
    </main>
  );
}
