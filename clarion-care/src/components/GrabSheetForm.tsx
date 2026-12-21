"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import { Field, Notice } from "@/components/ui";
import { getRepo } from "@/lib/repo";
import { parseList } from "@/lib/format";
import type { CriticalMed, EmergencySheet } from "@/lib/types";

type Row = { key: number; name: string; note: string };
let nextKey = 1;
const toRows = (meds: CriticalMed[]): Row[] =>
  (meds.length ? meds : [{ name: "" }]).map((m) => ({ key: nextKey++, name: m.name, note: m.note ?? "" }));

/**
 * Edits the Emergency Grab-Sheet. Used by the Welfare PoA admin (family app) and the provider (admin portal).
 * "New tonight" sits first: it is the line most likely to change before a 999 call.
 */
export function GrabSheetForm({
  householdId,
  name,
  sheet,
  onDone,
  onCancel,
}: {
  householdId: string;
  name: string;
  sheet: EmergencySheet | null;
  onDone: () => void;
  onCancel?: () => void;
}) {
  const [meds, setMeds] = useState<Row[]>(() => toRows(sheet?.critical_meds ?? []));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const s = (k: string) => String(f.get(k) ?? "").trim() || null;
    setBusy(true);
    setErr(null);
    try {
      await getRepo().saveSheet(householdId, {
        acute_alert: s("acute"),
        baseline_summary: s("baseline"),
        critical_meds: meds
          .filter((m) => m.name.trim())
          .map((m) => (m.note.trim() ? { name: m.name.trim(), note: m.note.trim() } : { name: m.name.trim() })),
        allergies: parseList(String(f.get("allergies") ?? "")),
        lpa_holder: s("lpa"),
        gp_phone: s("gp"),
        agency_phone: s("agency"),
      });
      onDone();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  }

  const setMed = (key: number, patch: Partial<Row>) => setMeds((rows) => rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  return (
    <form onSubmit={submit} className="flex flex-col gap-6" aria-label={`Edit ${name}'s Emergency Grab-Sheet`}>
      <fieldset className="m-0 flex flex-col gap-5 border-0 p-0">
        <legend className="cca-group-h mb-3">How {name} is</legend>
        <Field label="New tonight (what is different from usual)" hint="Leave empty when nothing is new.">
          <textarea name="acute" className="cc-input" rows={2} defaultValue={sheet?.acute_alert ?? ""} placeholder="Sudden confusion after a fall" />
        </Field>
        <Field label="Baseline (a usual day)">
          <textarea name="baseline" className="cc-input" rows={3} defaultValue={sheet?.baseline_summary ?? ""} placeholder="Knows family, walks with a frame, chats happily" />
        </Field>
      </fieldset>

      <fieldset className="m-0 flex flex-col gap-3 border-0 p-0">
        <legend className="cca-group-h mb-3">Critical medication</legend>
        {meds.map((m, i) => (
          <div key={m.key} className="flex flex-col gap-2 rounded-[14px] border-[1.5px] border-line p-3">
            <div className="flex items-center gap-2">
              <input
                className="cc-input min-w-0 flex-1"
                value={m.name}
                onChange={(e) => setMed(m.key, { name: e.target.value })}
                placeholder="Apixaban 5mg"
                aria-label={`Medicine ${i + 1}: name and dose`}
              />
              <button
                type="button"
                className="cca-btn cca-btn--quiet flex-none"
                style={{ minHeight: 48, padding: "0 12px" }}
                aria-label={`Remove medicine ${i + 1}`}
                onClick={() => setMeds((rows) => (rows.length > 1 ? rows.filter((r) => r.key !== m.key) : [{ key: nextKey++, name: "", note: "" }]))}
              >
                <Icon name="x" />
              </button>
            </div>
            <input
              className="cc-input"
              value={m.note}
              onChange={(e) => setMed(m.key, { note: e.target.value })}
              placeholder="Why it matters, e.g. Blood thinner — head-injury alert"
              aria-label={`Medicine ${i + 1}: note for paramedics`}
            />
          </div>
        ))}
        <button
          type="button"
          className="cca-btn cca-btn--secondary w-fit"
          style={{ minHeight: 48 }}
          onClick={() => setMeds((rows) => [...rows, { key: nextKey++, name: "", note: "" }])}
        >
          <Icon name="plus" /> Add medicine
        </button>
        <Field label="Allergies" hint="Separate with commas.">
          <input name="allergies" className="cc-input" defaultValue={sheet?.allergies.join(", ") ?? ""} placeholder="Penicillin" />
        </Field>
      </fieldset>

      <fieldset className="m-0 flex flex-col gap-5 border-0 p-0">
        <legend className="cca-group-h mb-3">Legal authority and contacts</legend>
        <Field label="Health & Welfare LPA holder">
          <input name="lpa" className="cc-input" defaultValue={sheet?.lpa_holder ?? ""} placeholder="David (Son) — 07700 900123" />
        </Field>
        <Field label="GP surgery phone">
          <input name="gp" type="tel" className="cc-input" defaultValue={sheet?.gp_phone ?? ""} placeholder="01786 000000" />
        </Field>
        <Field label="Care agency phone">
          <input name="agency" type="tel" className="cc-input" defaultValue={sheet?.agency_phone ?? ""} placeholder="01786 111111" />
        </Field>
      </fieldset>

      {err ? <Notice tone="flag">{err}</Notice> : null}
      <div className="flex flex-col gap-3 sm:flex-row">
        <button type="submit" className="cca-btn cca-btn--primary" disabled={busy}>
          <Icon name="check" /> {busy ? "Saving…" : "Save grab-sheet"}
        </button>
        {onCancel ? (
          <button type="button" className="cca-btn cca-btn--secondary" onClick={onCancel}>
            Cancel
          </button>
        ) : null}
      </div>
    </form>
  );
}
