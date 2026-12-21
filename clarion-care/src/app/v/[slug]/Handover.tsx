"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { Mark } from "@/components/Logo";
import { getRepo } from "@/lib/repo";
import { useLive, useNow } from "@/lib/hooks";
import { getRecogniser } from "@/lib/speech";
import { time12 } from "@/lib/time";
import { QUICK_UPDATES, type QrContext } from "@/lib/types";

type Visitor = { id: string | null; name: string; role: string };

const PILL: React.CSSProperties = { borderRadius: 999, minHeight: 56, paddingInline: 22 };

export function Handover({ slug }: { slug: string }) {
  const now = useNow(15_000);
  const { data: ctx, error } = useLive<QrContext | null>((repo) => repo.getQrContext(slug), null, [slug]);

  const [visitor, setVisitor] = useState<Visitor | null>(null);
  const [chips, setChips] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState<{ visitor: string; name: string; at: Date } | null>(null);

  if (ctx === undefined && !error) return <Shell now={now} busy />;
  if (!ctx) {
    return (
      <Shell now={now}>
        <div className="cca-sent">
          <p className="cca-sent__t">This card isn&rsquo;t active</p>
          <p className="cca-sent__s">
            It may have been replaced with a new one. Please let the care team know, and pass any update on to the family by phone today.
          </p>
        </div>
      </Shell>
    );
  }

  if (done) {
    return (
      <Shell now={now} home={done.name}>
        <div className="cca-sent cc-fade" role="status">
          <span className="cca-sent__ico" aria-hidden="true">
            <Icon name="check" />
          </span>
          <p className="cca-sent__t">Thank you, {done.visitor}</p>
          <p className="cca-sent__s">{done.name}&rsquo;s screen and family have been updated.</p>
          <span className="cca-sent__time">Sent {time12(done.at)}</span>
          <ul className="cca-sent__list">
            <li><Icon name="tablet" /><p>The living-room screen shows your visit.</p></li>
            <li><Icon name="users" /><p>The family can see your update in their Care Circle.</p></li>
            <li><Icon name="lock" /><p>Nothing about {done.name}&rsquo;s history is stored on this phone.</p></li>
          </ul>
        </div>
        <button
          type="button"
          className="cca-btn cca-btn--secondary cca-btn--block"
          onClick={() => {
            setDone(null);
            setVisitor(null);
            setChips([]);
            setNote("");
          }}
        >
          Log another visit
        </button>
      </Shell>
    );
  }

  const roster: Visitor[] = [
    ...ctx.roster.map((r) => ({ id: r.id, name: r.name, role: r.role_label })),
    { id: null, name: "Neighbour", role: "Neighbour" },
  ];

  const toggle = (c: string) => setChips((cs) => (cs.includes(c) ? cs.filter((x) => x !== c) : [...cs, c]));

  async function submit() {
    if (!visitor) return;
    setSending(true);
    setProblem(null);
    const res = await getRepo()
      .submitQrVisit({ slug, visitor_name: visitor.name, visitor_role: visitor.role, member_id: visitor.id, status_chips: chips, note })
      .catch((e: unknown) => ({ ok: false as const, error: e instanceof Error ? e.message : "Could not send. Please try again." }));
    setSending(false);
    if (res.ok) setDone({ visitor: visitor.name, name: res.display_name, at: now });
    else setProblem(res.error);
  }

  return (
    <Shell now={now} home={ctx.display_name}>
      <fieldset className="cca-card m-0 flex flex-col gap-4">
        <legend className="sr-only">Who is visiting?</legend>
        <p className="m-0 text-[19px] font-bold" aria-hidden="true">Who is visiting?</p>
        <div className="flex flex-wrap gap-3">
          {roster.map((v) => {
            const on = visitor?.name === v.name;
            return (
              <button key={v.name + v.role} type="button" className="cca-chip" style={PILL} aria-pressed={on} onClick={() => setVisitor(on ? null : v)}>
                {v.name === "Neighbour" ? "Neighbour" : `${v.name} — ${v.role}`}
                {on ? <Icon name="check" /> : null}
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="cca-card m-0 flex flex-col gap-4">
        <legend className="sr-only">Quick updates (tap all that apply)</legend>
        <p className="m-0 text-[19px] font-bold" aria-hidden="true">Quick updates (tap all that apply)</p>
        <div className="grid grid-cols-2 gap-3">
          {[...QUICK_UPDATES, ...(ctx.updates ?? []).map((u) => u.label).filter((l) => !(QUICK_UPDATES as readonly string[]).includes(l))].map((c) => {
            const on = chips.includes(c);
            return (
              <button key={c} type="button" className="cca-chip" style={{ ...PILL, paddingInline: 14, gap: 6, fontSize: 16, lineHeight: 1.2, textAlign: "left", justifyContent: "flex-start" }} aria-pressed={on} onClick={() => toggle(c)}>
                <span className={on ? "" : "opacity-40"}><Icon name="check" size={18} /></span>
                {c}
              </button>
            );
          })}
        </div>
      </fieldset>

      <NoteField value={note} onChange={setNote} />

      {problem ? (
        <div role="alert" className="rounded-[14px] border-2 border-accent-ink bg-accent-tint px-4 py-3 text-[16px]">
          {problem}
        </div>
      ) : null}

      {/* Pinned so the carer always sees the step that sends the update. */}
      <div className="sticky bottom-0 -mx-4 mt-auto flex flex-col gap-2 border-t border-line bg-canvas px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-3">
        <button type="button" className="cca-btn cca-btn--primary cca-btn--block" disabled={!visitor || sending} onClick={submit}>
          {sending ? "Sending…" : chips.length ? `Complete Visit Handover (${chips.length})` : "Complete Visit Handover"}
        </button>
        {!visitor ? <p className="m-0 text-center text-[15px] text-ink-2">Choose who is visiting to send.</p> : null}
      </div>
    </Shell>
  );
}

function NoteField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [listening, setListening] = useState(false);
  const [unsupported, setUnsupported] = useState(false);
  const rec = useRef<ReturnType<typeof getRecogniser>>(null);
  const base = useRef("");

  useEffect(() => () => rec.current?.stop(), []);

  function toggleMic() {
    if (listening) {
      rec.current?.stop();
      return;
    }
    const r = getRecogniser();
    if (!r) {
      setUnsupported(true);
      return;
    }
    rec.current = r;
    base.current = value ? value.trimEnd() + " " : "";
    r.onresult = (e) => {
      let text = "";
      for (let i = 0; i < e.results.length; i++) text += e.results[i][0].transcript;
      onChange(base.current + text);
    };
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    setListening(true);
    r.start();
  }

  return (
    <div className="cca-card flex flex-col gap-4">
      <label htmlFor="note" className="block text-[19px] font-bold">
        Voice or text note
      </label>
      <div className="relative">
        <textarea
          id="note"
          className="cc-input"
          style={{ paddingRight: 64 }}
          rows={4}
          maxLength={1000}
          placeholder="e.g. Ate half her sandwich, very settled today."
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <button
          type="button"
          onClick={toggleMic}
          aria-pressed={listening}
          aria-label={listening ? "Stop dictation" : "Dictate a note"}
          className="absolute right-1 top-1 flex h-14 w-14 items-center justify-center rounded-full"
          style={listening ? { background: "var(--brand-primary)", color: "var(--on-brand-primary)" } : { color: "var(--brand-primary)" }}
        >
          <Icon name="mic" />
        </button>
      </div>
      <p className="m-0 -mt-2 text-[14px] text-ink-2 empty:hidden" role="status">
        {listening ? "Listening… speak now, then tap the microphone to stop." : unsupported ? "Voice notes aren't available in this browser. Please type instead." : ""}
      </p>
    </div>
  );
}

function Shell({ now, children, busy, home }: { now: Date; children?: React.ReactNode; busy?: boolean; home?: string }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col gap-6 px-4 pb-0 pt-5" aria-busy={busy}>
      <header className="flex flex-col items-start gap-4 pt-6">
        <span className="text-brand"><Mark size={48} /></span>
        <div>
          <h1 className="m-0 font-display text-[32px] font-bold leading-tight">{home ? `${home}\u2019s home` : "Quick Visit Check-In"}</h1>
          {home ? <p className="m-0 mt-1 text-[18px] text-ink-2">Quick visit check-in. Check this is the right home.</p> : null}
        </div>
        <span className="inline-flex min-h-10 items-center gap-2 rounded-full bg-accent-tint px-4 font-mono text-[16px] font-medium text-accent-ink" suppressHydrationWarning>
          <Icon name="clock" size={20} />
          {now.getTime() ? time12(now) : "--:--"} • Under 20 seconds
        </span>
      </header>
      {children}
    </main>
  );
}
