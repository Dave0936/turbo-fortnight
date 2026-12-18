"use client";

import Link from "next/link";
import { Icon } from "@/components/Icon";
import { useNow } from "@/lib/hooks";
import { isSameLondonDay, partOfDay, time24 } from "@/lib/time";
import { useFamily } from "../FamilyContext";

/** One-page summary for paramedics and A&E, readable in ten seconds at 2 AM. */
export default function EmergencyPage() {
  const { bundle, isPoa } = useFamily();
  const { household: h, sheet } = bundle;
  const now = useNow(60_000);
  const meds = sheet?.critical_meds ?? [];
  const tel = (n: string | null | undefined) => (n ? `tel:${n.replace(/[^\d+]/g, "")}` : undefined);

  // "Updated tonight at 02:14" / "Updated this afternoon at 13:15" / "Updated 14 Dec at 09:00"
  const updated = sheet ? new Date(sheet.updated_at) : null;
  const updatedText = updated
    ? isSameLondonDay(updated, now)
      ? `Updated ${partOfDay(updated) === "Night" ? "tonight" : `this ${partOfDay(updated).toLowerCase()}`} at ${time24(updated)}`
      : `Updated ${updated.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Europe/London" })} at ${time24(updated)}`
    : null;

  return (
    <div className="print-area min-h-dvh">
      <header className="bg-emergency px-5 pb-6 pt-8 text-on-emergency">
        <div className="flex items-center justify-between gap-3">
          <p className="m-0 flex items-center gap-2 text-[15px] font-bold uppercase tracking-[0.14em]">
            <Icon name="medkit" size={20} /> Clarion Care
          </p>
          <Link href="/family/plan" className="no-print -mr-2 flex h-11 items-center gap-1 rounded-full px-3 text-[15px] font-bold text-on-emergency no-underline">
            <Icon name="x" size={20} /> Close
          </Link>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <h1 className="m-0 font-display text-[28px] font-bold leading-tight">
            Emergency Grab-Sheet — {h.display_name}
            {h.age ? ` (${h.age})` : ""}
          </h1>
          <span className="inline-flex min-h-11 items-center gap-2 rounded-full bg-on-emergency px-4 text-[17px] font-bold text-emergency">
            <Icon name="medkit" size={20} /> Show to paramedic
          </span>
        </div>
      </header>

      <main className="flex flex-col gap-5 px-5 py-6">
        {!sheet ? (
          <>
            <p className="m-0 text-[17px]">
              No grab-sheet has been set up yet. {isPoa ? "Add the details paramedics need." : "Ask the care team or the Welfare PoA admin to add one."}
            </p>
            {isPoa ? (
              <Link href="/family/emergency/edit" className="cca-btn cca-btn--primary no-print">
                <Icon name="pencil" /> Set up the grab-sheet
              </Link>
            ) : null}
          </>
        ) : (
          <>
            <Card accent="var(--brand-primary)" title="Baseline vs. new tonight">
              <p className="m-0 text-[18px] leading-relaxed">
                <b>Baseline:</b> {sheet.baseline_summary || "Not recorded"}.
              </p>
              <p className="m-0 mt-3 text-[18px] leading-relaxed">
                <b>New tonight:</b> {sheet.acute_alert ? `${sheet.acute_alert}.` : "Describe what is different from usual."}
              </p>
            </Card>

            <Card accent="var(--alert-emergency)" title="Critical medication">
              {meds.length ? (
                <ul className="m-0 flex list-none flex-col gap-3 p-0">
                  {meds.map((m) => (
                    <li key={m.name} className="text-[18px] leading-snug">
                      <Dose text={m.name} />
                      {m.note ? ` (${m.note})` : "."}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="m-0 text-[18px]">No critical medication recorded.</p>
              )}
            </Card>

            <Card accent="var(--alert-emergency)">
              {sheet.allergies.length ? (
                <div className="flex flex-wrap gap-3">
                  {sheet.allergies.map((a) => (
                    <span
                      key={a}
                      className="inline-flex min-h-14 items-center gap-3 rounded-full border-[2.5px] border-emergency px-6 font-display text-[22px] font-bold text-emergency"
                      style={{ background: "color-mix(in srgb, var(--alert-emergency) 7%, var(--bg-elevated))" }}
                    >
                      <Icon name="alert" /> Allergy: {a}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="m-0 text-[18px] font-bold">No known allergies</p>
              )}
            </Card>

            <Card accent="var(--brand-primary)" title="Legal authority and contacts">
              <p className="m-0 text-[18px] leading-snug">
                {sheet.lpa_holder ? <>Registered Health &amp; Welfare LPA: {sheet.lpa_holder}</> : "No Health & Welfare LPA recorded."}
              </p>
              <div className="no-print mt-5 flex flex-wrap gap-4">
                <a className="inline-flex min-h-14 items-center gap-2 rounded-full bg-brand px-6 text-[18px] font-semibold text-on-brand no-underline" href={tel(sheet.gp_phone)} aria-disabled={!sheet.gp_phone}>
                  <Icon name="phone" /> Call GP Surgery
                </a>
                <a className="inline-flex min-h-14 items-center gap-2 rounded-full bg-brand px-6 text-[18px] font-semibold text-on-brand no-underline" href={tel(sheet.agency_phone)} aria-disabled={!sheet.agency_phone}>
                  <Icon name="phone" /> Call Care Agency
                </a>
              </div>
              <p className="m-0 mt-3 hidden font-mono text-[15px] print:block">
                GP surgery {sheet.gp_phone ?? "—"} · Care agency {sheet.agency_phone ?? "—"}
              </p>
            </Card>

            <p className="m-0 text-center text-[16px] text-ink-2" suppressHydrationWarning>
              Clarion Care <span aria-hidden="true">•</span> {updatedText}
            </p>
            <div className="no-print flex flex-col gap-3">
              {isPoa ? (
                <Link href="/family/emergency/edit" className="cca-btn cca-btn--primary cca-btn--block">
                  <Icon name="pencil" /> Edit details
                </Link>
              ) : (
                <p className="m-0 text-center text-[15px] text-ink-2">Something wrong? Ask the care team or the Welfare PoA admin to update it.</p>
              )}
              <button type="button" className="cca-btn cca-btn--secondary cca-btn--block" onClick={() => window.print()}>
                <Icon name="print" /> Print / Share PDF
              </button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

/** Doses in mono so 5mg and 10mg can't be misread. */
function Dose({ text }: { text: string }) {
  const parts = text.split(/(\d+(?:\.\d+)?\s?(?:mg|mcg|g|ml|units?))/i);
  return <>{parts.map((p, i) => (i % 2 ? <span key={i} className="font-mono">{p}</span> : p))}</>;
}

function Card({ accent, title, children }: { accent: string; title?: string; children: React.ReactNode }) {
  return (
    <section className="relative overflow-hidden rounded-[18px] border-[1.5px] border-line bg-elevated py-6 pl-8 pr-5">
      <span className="absolute inset-y-0 left-0 w-[6px]" style={{ background: accent }} aria-hidden="true" />
      {title ? (
        <h2 className="m-0 mb-4 font-display text-[24px] font-bold leading-tight" style={{ color: accent }}>
          {title}
        </h2>
      ) : null}
      {children}
    </section>
  );
}
