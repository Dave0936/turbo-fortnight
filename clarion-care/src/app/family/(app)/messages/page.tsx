"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import { Field, Notice } from "@/components/ui";
import { getRepo } from "@/lib/repo";
import { firstName } from "@/lib/summary";
import { fromLocalInputValue, time12, toLocalInputValue } from "@/lib/time";
import { useFamily } from "../FamilyContext";

/** A message to the living-room screen: who is coming next, when, and a friendly line. */
export default function MessagesPage() {
  const { bundle, isPoa } = useFamily();
  const h = bundle.household;
  const [label, setLabel] = useState(h.next_visit_label ?? "");
  const [when, setWhen] = useState(toLocalInputValue(h.next_visit_time));
  const [note, setNote] = useState(h.next_visit_note ?? "");
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    setLabel(h.next_visit_label ?? "");
    setWhen(toLocalInputValue(h.next_visit_time));
    setNote(h.next_visit_note ?? "");
  }, [h.next_visit_label, h.next_visit_time, h.next_visit_note]);

  const previewTime = fromLocalInputValue(when);
  const name = label.trim() ? firstName(label.trim()) : null;

  return (
    <>
      <header className="px-5 pb-2 pt-8">
        <h1 className="m-0 font-display text-[30px] font-bold leading-tight">Messages</h1>
        <p className="m-0 mt-1 text-[16px] text-ink-2">Tell {h.display_name} who is coming next. It shows on the living-room screen straight away.</p>
      </header>

      <main className="flex flex-col gap-6 px-5 pt-4">
        <section aria-label="How it looks on the screen" className="relative flex flex-col items-center gap-2 rounded-[20px] border-[3px] border-upcoming bg-accent-tint px-5 py-6 text-center">
          <span className="absolute left-4 top-4 text-upcoming" aria-hidden="true"><Icon name="clock" size={28} /></span>
          <span className="cca-av" style={{ width: 72, height: 72, fontSize: 30, background: "var(--bg-elevated)" }} aria-hidden="true">{name?.slice(0, 1) ?? "?"}</span>
          <p className="m-0 font-display text-[22px] font-bold leading-tight">
            {name && previewTime ? `${name} is visiting at ${time12(previewTime)}` : "Nothing else planned today"}
          </p>
          {note.trim() ? <p className="m-0 text-[16px] text-ink-2">{note.trim()}</p> : null}
          <p className="m-0 mt-1 flex items-center gap-1 text-[13px] font-bold uppercase tracking-wide text-ink-2"><Icon name="tablet" size={16} /> Living-room screen</p>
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
          <Field label="Name">
            <input className="cc-input" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="David" disabled={!isPoa} maxLength={60} />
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
