"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/Icon";
import { Field, Notice, Segmented } from "@/components/ui";
import { lastVisitText, parseList, parseMeds } from "@/lib/format";
import { useLive, useNow } from "@/lib/hooks";
import { getRepo } from "@/lib/repo";
import { fromLocalInputValue } from "@/lib/time";
import type { DisplayMode, HouseholdSummary } from "@/lib/types";

export default function AdminDashboard() {
  const now = useNow(30_000);
  const [creating, setCreating] = useState(false);
  const { data, error } = useLive((repo) => repo.listHouseholds(), (repo, cb) => repo.subscribeOrg(cb), []);
  const rows = data ?? [];
  const tough = rows.filter((r) => r.household.display_mode === "tough_day").length;
  const qrOff = rows.filter((r) => !r.household.qr_active).length;

  return (
    <main className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="m-0 font-display text-[32px] font-bold leading-tight">Client households</h1>
          <p className="m-0 mt-1 text-[16px] text-ink-2">
            {rows.length} active · {tough} on Tough Day · {qrOff} QR card{qrOff === 1 ? "" : "s"} switched off
          </p>
        </div>
        <button type="button" className="cca-btn cca-btn--primary" onClick={() => setCreating((c) => !c)} aria-expanded={creating}>
          <Icon name={creating ? "x" : "plus"} /> {creating ? "Close" : "New Client Household"}
        </button>
      </div>

      {error ? <Notice tone="flag">{error}</Notice> : null}
      {creating ? <NewHousehold onDone={() => setCreating(false)} /> : null}

      {/* Phones: one card per client, nothing to scroll sideways. */}
      <ul className="m-0 flex list-none flex-col gap-3 p-0 md:hidden" aria-label="Client households">
        {data === undefined ? (
          <li className="cca-card p-5 text-center text-ink-2">Loading households…</li>
        ) : rows.length === 0 ? (
          <li className="cca-card p-5 text-center text-ink-2">No households yet. Add your first client above.</li>
        ) : (
          rows.map((r) => <MobileRow key={r.household.id} r={r} now={now} />)
        )}
      </ul>

      <div className="hidden rounded-[20px] border-[1.5px] border-line bg-elevated md:block">
        <table className="w-full border-collapse text-left text-[16px]">
          <thead>
            <tr className="border-b-[1.5px] border-line text-[14px] text-ink-2">
              <th scope="col" className="px-5 py-3 font-bold">Client</th>
              <th scope="col" className="px-5 py-3 font-bold">Screen</th>
              <th scope="col" className="px-5 py-3 font-bold">Last carer visit</th>
              <th scope="col" className="px-5 py-3 font-bold">QR card</th>
              <th scope="col" className="px-5 py-3 font-bold">Care Circle</th>
              <th scope="col" className="px-5 py-3"><span className="sr-only">Open</span></th>
            </tr>
          </thead>
          <tbody>
            {data === undefined ? (
              <tr><td colSpan={6} className="px-5 py-8 text-center text-ink-2">Loading households…</td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={6} className="px-5 py-8 text-center text-ink-2">No households yet. Add your first client above.</td></tr>
            ) : (
              rows.map((r) => <Row key={r.household.id} r={r} now={now} />)
            )}
          </tbody>
        </table>
      </div>
      <p className="m-0 text-[14px] text-ink-2">Everyone you see here belongs to your organisation only. Other providers and councils cannot see these records.</p>
    </main>
  );
}

function ModePill({ tough }: { tough: boolean }) {
  return tough ? (
    <span className="cca-pill" style={{ background: "#120F17", color: "#FFE600" }}><span className="cca-pill__dot" />Tough Day</span>
  ) : (
    <span className="cca-pill cca-pill--quiet"><span className="cca-pill__dot" />Good Day</span>
  );
}

function QrPill({ on }: { on: boolean }) {
  return on ? (
    <span className="cca-pill cca-pill--calm" style={{ boxShadow: "inset 0 0 0 2px var(--brand-primary)" }}><Icon name="check" size={16} />QR active</span>
  ) : (
    <span className="cca-pill cca-pill--flag"><Icon name="lock" size={16} />QR off</span>
  );
}

function MobileRow({ r, now }: { r: HouseholdSummary; now: Date }) {
  const h = r.household;
  return (
    <li>
      <Link href={`/admin/households/${h.id}`} className="cca-card flex flex-col gap-3 p-5 text-ink no-underline">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="m-0 text-[19px] font-bold">
              {h.display_name}
              {h.age ? <span className="font-normal text-ink-2"> ({h.age})</span> : null}
            </p>
            <p className="m-0 mt-1 text-[15px] text-ink-2">
              Last visit <span className="font-mono">{lastVisitText(r.last_visit_at, now)}</span>
              {r.last_visitor ? ` · ${r.last_visitor}` : ""}
            </p>
          </div>
          <span className="mt-1 flex-none text-brand" aria-hidden="true"><Icon name="chevron" /></span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ModePill tough={h.display_mode === "tough_day"} />
          <QrPill on={h.qr_active} />
          <span className="text-[15px] text-ink-2">{r.member_count} {r.member_count === 1 ? "person" : "people"}</span>
        </div>
      </Link>
    </li>
  );
}

function Row({ r, now }: { r: HouseholdSummary; now: Date }) {
  const h = r.household;
  return (
    <tr className="border-b-[1.5px] border-line last:border-0">
      <td className="px-5 py-4">
        <Link href={`/admin/households/${h.id}`} className="inline-flex min-h-11 items-center font-bold text-ink no-underline hover:underline">
          {h.display_name}
          {h.age ? <span className="font-normal text-ink-2"> ({h.age})</span> : null}
        </Link>
        <div className="font-mono text-[14px] text-ink-2">/v/{h.slug}</div>
      </td>
      <td className="px-5 py-4">
        {h.display_mode === "tough_day" ? (
          <span className="cca-pill" style={{ background: "#120F17", color: "#FFE600" }}><span className="cca-pill__dot" />Tough Day</span>
        ) : (
          <span className="cca-pill cca-pill--quiet"><span className="cca-pill__dot" />Good Day</span>
        )}
      </td>
      <td className="px-5 py-4">
        <span className="font-mono text-[15px]">{lastVisitText(r.last_visit_at, now)}</span>
        {r.last_visitor ? <div className="text-[14px] text-ink-2">{r.last_visitor}</div> : null}
      </td>
      <td className="px-5 py-4">
        {h.qr_active ? (
          <span className="cca-pill cca-pill--calm" style={{ boxShadow: "inset 0 0 0 2px var(--brand-primary)" }}><Icon name="check" size={16} />Active</span>
        ) : (
          <span className="cca-pill cca-pill--flag"><Icon name="lock" size={16} />Off</span>
        )}
      </td>
      <td className="px-5 py-4 text-[15px]">{r.member_count} {r.member_count === 1 ? "person" : "people"}</td>
      <td className="px-5 py-4 text-right">
        <Link href={`/admin/households/${h.id}`} className="cca-btn cca-btn--secondary" style={{ minHeight: 48 }}>
          Manage <Icon name="chevron" />
        </Link>
      </td>
    </tr>
  );
}

function NewHousehold({ onDone }: { onDone: () => void }) {
  const router = useRouter();
  const [mode, setMode] = useState<DisplayMode>("good_day");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const s = (k: string) => String(f.get(k) ?? "").trim();
    if (!s("display_name")) return setErr("Add the person's first name.");
    setBusy(true);
    setErr(null);
    try {
      const h = await getRepo().createHousehold({
        display_name: s("display_name"),
        age: s("age") ? Number(s("age")) : null,
        display_mode: mode,
        baseline_summary: s("baseline"),
        acute_alert: s("acute"),
        critical_meds: parseMeds(s("meds")),
        allergies: parseList(s("allergies")),
        next_visit_label: s("next_label"),
        next_visit_time: fromLocalInputValue(s("next_time")),
        next_visit_note: s("next_note"),
      });
      onDone();
      router.push(`/admin/households/${h.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="cca-card cc-fade flex flex-col gap-6 p-6" aria-labelledby="new-h">
      <div>
        <h2 id="new-h" className="m-0 font-display text-[22px] font-semibold">New client household</h2>
        <p className="m-0 mt-1 text-[15px] text-ink-2">A private, write-only QR link is created automatically. You can invite family next.</p>
      </div>
      <div className="grid gap-5 md:grid-cols-3">
        <Field label="First name (as shown on their screen)"><input name="display_name" className="cc-input" required maxLength={60} placeholder="Margaret" /></Field>
        <Field label="Age"><input name="age" className="cc-input" type="number" min={0} max={130} placeholder="82" /></Field>
        <div>
          <span className="cca-label">Starting screen mode</span>
          <Segmented<DisplayMode> label="Starting screen mode" value={mode} onChange={setMode} options={[{ value: "good_day", label: "Good Day" }, { value: "tough_day", label: "Tough Day" }]} />
        </div>
      </div>
      <fieldset className="m-0 grid gap-5 border-0 p-0 md:grid-cols-2">
        <legend className="cca-group-h mb-3">Emergency Grab-Sheet</legend>
        <Field label="Baseline (a usual day)"><textarea name="baseline" className="cc-input" rows={2} placeholder="Recognises family, walks with wheeled frame" /></Field>
        <Field label="Acute alert (what would be new)"><textarea name="acute" className="cc-input" rows={2} placeholder="Sudden disorientation + fall" /></Field>
        <Field label="Critical medication" hint="One per line. Add a note after a dash.">
          <textarea name="meds" className="cc-input" rows={3} placeholder={"Apixaban 5mg — Blood Thinner / Head-Injury Alert\nDonepezil 10mg"} />
        </Field>
        <Field label="Allergies" hint="Separate with commas."><input name="allergies" className="cc-input" placeholder="Penicillin" /></Field>
      </fieldset>
      <fieldset className="m-0 grid gap-5 border-0 p-0 md:grid-cols-3">
        <legend className="cca-group-h mb-3">Next visit</legend>
        <Field label="Who"><input name="next_label" className="cc-input" placeholder="David" /></Field>
        <Field label="When"><input name="next_time" className="cc-input" type="datetime-local" /></Field>
        <Field label="A friendly line"><input name="next_note" className="cc-input" placeholder="Bringing fish and chips for tea" /></Field>
      </fieldset>
      {err ? <Notice tone="flag">{err}</Notice> : null}
      <div className="flex flex-wrap gap-6">
        <button type="submit" className="cca-btn cca-btn--primary" disabled={busy}>{busy ? "Creating…" : "Create household"}</button>
        <button type="button" className="cca-btn cca-btn--secondary" onClick={onDone}>Cancel</button>
      </div>
    </form>
  );
}
