"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import { PersonAvatar } from "@/components/Photo";
import { Field, Notice } from "@/components/ui";
import { getRepo } from "@/lib/repo";
import { firstName } from "@/lib/summary";
import { useNow } from "@/lib/hooks";
import { fromLocalInputValue, isSameLondonDay, time12, toLocalInputValue } from "@/lib/time";
import { reminderStatus } from "@/lib/reminders";
import type { Reminder } from "@/lib/types";
import { useFamily } from "../FamilyContext";

/** A message to the living-room screen: who is coming next, when, and a friendly line. */
export default function MessagesPage() {
  const { bundle, isPoa, me } = useFamily();
  const h = bundle.household;
  const [label, setLabel] = useState(h.next_visit_label ?? "");
  const [memberId, setMemberId] = useState<string | null>(h.next_visit_member_id);
  const [when, setWhen] = useState(toLocalInputValue(h.next_visit_time));
  const [note, setNote] = useState(h.next_visit_note ?? "");
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    setLabel(h.next_visit_label ?? "");
    setMemberId(h.next_visit_member_id);
    setWhen(toLocalInputValue(h.next_visit_time));
    setNote(h.next_visit_note ?? "");
  }, [h.next_visit_label, h.next_visit_time, h.next_visit_note, h.next_visit_member_id]);
  const people = bundle.members.filter((m) => m.is_active);
  const chosen = people.find((m) => m.id === memberId) ?? null;

  const previewTime = fromLocalInputValue(when);
  const name = label.trim() ? firstName(label.trim()) : null;

  return (
    <>
      <header className="px-5 pb-2 pt-8">
        <h1 className="m-0 font-display text-[30px] font-bold leading-tight">Messages</h1>
        <p className="m-0 mt-1 text-[16px] text-ink-2">Send {me?.calls_them || h.display_name} a reminder, or say who is coming next. Both show on the living-room screen straight away.</p>
      </header>

      <main className="flex flex-col gap-6 px-5 pt-4">
        <SendReminder />

        <section aria-label="How it looks on the screen" className="relative flex flex-col items-center gap-2 rounded-[20px] border-[3px] border-upcoming bg-accent-tint px-5 py-6 text-center">
          <span className="absolute left-4 top-4 text-upcoming" aria-hidden="true"><Icon name="clock" size={28} /></span>
          <PersonAvatar name={name ?? "?"} avatarUrl={chosen?.avatar_url} size={72} style={{ background: "var(--bg-elevated)" }} />
          <p className="m-0 font-display text-[22px] font-bold leading-tight">
            {name && previewTime ? `${name} is visiting at ${time12(previewTime)}` : "Nothing else planned today"}
          </p>
          {note.trim() ? <p className="m-0 text-[16px] text-ink-2">{note.trim()}</p> : null}
          <p className="m-0 mt-1 flex items-center gap-1 text-[14px] font-bold uppercase tracking-wide text-ink-2"><Icon name="tablet" size={16} /> Living-room screen</p>
        </section>

        {!isPoa ? <Notice>Only the Power of Attorney holder can change this message.</Notice> : null}
        {err ? <Notice tone="flag">{err}</Notice> : null}

        <form
          className="cca-card mb-6 flex flex-col gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setErr(null);
            try {
              await getRepo().updateHousehold(h.id, {
                next_visit_label: label.trim() || null,
                next_visit_member_id: label.trim() ? memberId : null,
                next_visit_time: previewTime,
                next_visit_note: note.trim() || null,
              });
              setSaved(true);
              setTimeout(() => setSaved(false), 2500);
            } catch (e2) {
              setErr(e2 instanceof Error ? e2.message : "Couldn't update the screen.");
            }
          }}
        >
          <h2 className="cca-group-h flex items-center gap-2"><Icon name="calendar" /> Who&rsquo;s coming next</h2>
          <fieldset className="m-0 border-0 p-0">
            <legend className="cca-label">Who is it?</legend>
            <div className="flex flex-wrap gap-2">
              {people.map((m) => {
                const on = memberId === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    disabled={!isPoa}
                    aria-pressed={on}
                    className="cca-chip"
                    style={{ borderRadius: 999, paddingLeft: 6 }}
                    onClick={() => {
                      setMemberId(on ? null : m.id);
                      setLabel(on ? "" : m.name);
                    }}
                  >
                    <PersonAvatar name={m.name} avatarUrl={m.avatar_url} size={36} carer={m.role === "carer_qr"} />
                    {m.name}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <Field label="Or type a name" hint={chosen && !chosen.avatar_url ? `Add a photo of ${chosen.name} in Care Circle Setup so ${h.display_name} can see their face.` : undefined}>
            <input
              className="cc-input"
              value={label}
              onChange={(e) => {
                setLabel(e.target.value);
                // A typed name that isn't the chosen person unlinks the photo.
                if (chosen && e.target.value.trim() !== chosen.name) setMemberId(null);
              }}
              placeholder="David"
              disabled={!isPoa}
              maxLength={60}
            />
          </Field>
          <Field label="Day and time">
            <input className="cc-input" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} disabled={!isPoa} />
          </Field>
          <Field label="A friendly line">
            <input className="cc-input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Bringing fish and chips for tea" disabled={!isPoa} maxLength={120} />
          </Field>
          <button type="submit" className="cca-btn cca-btn--primary cca-btn--block" disabled={!isPoa}>
            {saved ? <><Icon name="check" /> Sent to the screen</> : "Send to the screen"}
          </button>
        </form>
      </main>
    </>
  );
}

const PRESETS = [
  "Time to start getting ready for bed.",
  "Time for a drink of water.",
  "Time for something to eat.",
  "Remember to lock the back door.",
];

/** A reminder that pops up on the living-room screen with a soft chime and is read aloud. */
function SendReminder() {
  const { bundle, me } = useFamily();
  const h = bundle.household;
  const calls = me?.calls_them || h.display_name;
  const now = useNow(30_000);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [justSent, setJustSent] = useState(false);
  const today = bundle.reminders.filter((r) => now.getTime() > 0 && isSameLondonDay(r.sent_at, now)).slice(0, 5);

  return (
    <form
      id="remind"
      className="cca-card flex flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!text.trim()) return;
        setBusy(true);
        setErr(null);
        try {
          await getRepo().sendReminder(h.id, text.trim());
          setText("");
          setJustSent(true);
          setTimeout(() => setJustSent(false), 3000);
        } catch (e2) {
          setErr(e2 instanceof Error ? e2.message : "Couldn't send the reminder.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <h2 className="cca-group-h flex items-center gap-2"><Icon name="bell" /> Send a reminder</h2>
      <p className="m-0 text-[16px] leading-snug text-ink-2">
        It shows on {h.display_name}&rsquo;s screen for 30 minutes with a soft chime, is read out loud, and is said once more after 10 minutes. {calls} doesn&rsquo;t need to tap anything: the next visit stays on the screen underneath it, and the screen goes back to normal by itself.
      </p>
      <fieldset className="m-0 border-0 p-0">
        <legend className="cca-label">Choose one</legend>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button key={p} type="button" className="cca-chip text-left" style={{ whiteSpace: "normal" }} aria-pressed={text === p} onClick={() => setText(text === p ? "" : p)}>
              {p}
            </button>
          ))}
        </div>
      </fieldset>
      <Field label="Or write your own">
        <input className="cc-input" value={text} onChange={(e) => setText(e.target.value)} maxLength={140} placeholder={`Night night ${calls}, speak tomorrow.`} />
      </Field>
      {err ? <Notice tone="flag">{err}</Notice> : null}
      <button type="submit" className="cca-btn cca-btn--primary cca-btn--block" disabled={busy || !text.trim()}>
        {justSent ? <><Icon name="check" /> Sent to the screen</> : busy ? "Sending…" : "Send to the screen"}
      </button>
      {today.length ? (
        <div>
          <p className="cca-label m-0">Today</p>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {today.map((r) => <ReminderLine key={r.id} r={r} now={now} calls={calls} />)}
          </ul>
        </div>
      ) : null}
    </form>
  );
}

function ReminderLine({ r, now, calls }: { r: Reminder; now: Date; calls: string }) {
  const st = reminderStatus(r, now, calls);
  return (
    <li className="rounded-[14px] border-[1.5px] border-line bg-elevated px-4 py-3">
      <p className="m-0 text-[16px] font-bold leading-snug">&ldquo;{r.message}&rdquo;</p>
      <p className="m-0 mt-1 flex items-center gap-1 text-[15px] text-ink-2">
        {st.done ? <span className="text-brand"><Icon name="check" size={18} /></span> : null}
        Sent {time12(r.sent_at)} by {r.sent_by}. {st.text}.
      </p>
    </li>
  );
}
