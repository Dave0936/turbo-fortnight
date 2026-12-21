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
import { speak } from "@/lib/speech";
import { firstName } from "@/lib/summary";
import { dayAnchor, isSameLondonDay, time12, untilText, dayWords } from "@/lib/time";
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

  // Announce changes out loud when Voice On is set.
  const lastSpoken = useRef<string>("");
  useEffect(() => {
    if (!data || !voiceOn) return;
    const line = announcement(data, now);
    if (line && line !== lastSpoken.current) {
      lastSpoken.current = line;
      speak(line);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.display_mode, data?.latest_visit?.logged_at, data?.next_visit?.time, voiceOn]);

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
    if (voiceOn) speak("Your message has been sent to your family's app. If it's an emergency, ring 999.");
  }

  return (
    <main className="cc-tablet" data-mode={tough && !showHelp ? "tough-day" : undefined} data-theme={!tough && prefs.high_contrast ? "high-contrast" : undefined}>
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
              lastSpoken.current = announcement(data, now);
              speak(lastSpoken.current);
            } else window.speechSynthesis?.cancel();
          }}
          onCall={() => setCalling(true)}
        />
      ) : (
        <GoodDay data={data} now={now} onCall={() => setCalling(true)} onHelp={askForHelp} />
      )}
      {isSupabaseConfigured ? null : <TabletRoomTag />}
    </main>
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

const AV = "clamp(84px, 15vh, 176px)";

function BigAvatar({ name, tone, photo }: { name: string; tone: "on-brand" | "plain" | "tough"; photo?: string | null }) {
  const style: React.CSSProperties =
    tone === "on-brand"
      ? { background: "var(--brand-tint)", color: "var(--brand-primary)" }
      : tone === "tough"
        ? { background: "var(--bg-canvas)", color: "var(--brand-primary)", boxShadow: "0 0 0 5px var(--brand-primary)" }
        : { background: "var(--bg-elevated)", color: "var(--brand-primary)" };
  return (
    <span className="cca-av" style={{ width: AV, height: AV, fontSize: `calc(${AV} * 0.42)`, ...style }} aria-hidden="true">
      {photo ? <img src={photo} alt="" draggable={false} /> : name.slice(0, 1)}
    </span>
  );
}

function GoodDay({ data, now, onCall, onHelp }: { data: TabletPayload; now: Date; onCall: () => void; onHelp: () => void }) {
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
        <div className="flex flex-col items-start gap-3">
          <h1 className="cca-lr__day">{dayAnchor(now)}</h1>
          <span className="block"><Logo height={40} variant={prefs.high_contrast ? "tough" : "default"} /></span>
        </div>
        <span className="cca-lr__clock whitespace-nowrap">{time12(now)}</span>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-2" style={{ gap }}>
        {/* Earlier: filled heather */}
        <section className="relative flex min-h-0 flex-col items-center justify-center gap-[2vh] rounded-[20px] bg-brand px-8 py-[2.5vh] text-center text-on-brand" aria-label="Earlier">
          <span className="absolute left-7 top-7 flex h-12 w-12 items-center justify-center rounded-full bg-on-brand text-brand" aria-hidden="true">
            <Icon name="check" size={28} />
          </span>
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

        {/* Next: marigold */}
        <section className="relative flex min-h-0 flex-col items-center justify-center gap-[2vh] rounded-[20px] border-[3px] border-upcoming bg-accent-tint px-8 py-[2.5vh] text-center" aria-label="Next">
          <span className="absolute left-7 top-7 text-upcoming" aria-hidden="true">
            <Icon name="clock" size={48} />
          </span>
          {next && nextName ? (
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
}: {
  data: TabletPayload;
  now: Date;
  voiceOn: boolean;
  onVoice: (v: boolean) => void;
  onCall: () => void;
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
      </div>

      <section className="flex min-h-0 w-full max-w-[1100px] flex-1 flex-col items-center justify-center gap-[4vh] rounded-[28px] border-[4px] border-brand bg-elevated px-[5%] py-[4vh] text-center">
        <p className="m-0 font-display text-[clamp(44px,8vh,72px)] font-bold leading-[1.1] text-brand">
          You are safe at home, {data.display_name}.
        </p>
        {name ? (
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
