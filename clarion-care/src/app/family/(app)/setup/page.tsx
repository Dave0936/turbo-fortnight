"use client";

import Link from "next/link";
import { useState } from "react";
import { PhotoPicker } from "@/components/Photo";
import { Notice, Switch } from "@/components/ui";
import { getRepo } from "@/lib/repo";
import type { CircleMember } from "@/lib/types";
import { FlowHeader } from "../FlowHeader";
import { useFamily } from "../FamilyContext";

const BADGE: Record<CircleMember["role"], { text: string; cls: string }> = {
  poa_admin: { text: "Welfare PoA Admin", cls: "bg-brand text-on-brand" },
  family: { text: "Family Member", cls: "bg-surface text-ink-2" },
  carer_qr: { text: "QR Write-Only", cls: "bg-accent-tint text-accent-ink" },
};

export default function SetupPage() {
  const { bundle, isPoa, me } = useFamily();
  const h = bundle.household;
  const [err, setErr] = useState<string | null>(null);
  const people = bundle.members.filter((m) => m.role !== "carer_qr");
  const carers = bundle.members.filter((m) => m.role === "carer_qr");
  const run = (p: Promise<unknown>) => p.then(() => setErr(null)).catch((e: unknown) => setErr(e instanceof Error ? e.message : String(e)));

  return (
    <>
      <FlowHeader title="Care Circle Setup" back="/family/plan" />
      <main className="flex min-h-[calc(100dvh-90px)] flex-col gap-4 px-5 pb-8 pt-6">
        {err ? <Notice tone="flag">{err}</Notice> : null}

        <h2 className="m-0 font-display text-[24px] font-bold">{h.display_name}&rsquo;s Profile</h2>
        <Row
          title={<span className="font-display text-[20px] font-bold">Tough Day</span>}
          sub="A very simple living-room screen for harder days. Same as the Tough Day switch in the menu."
        >
          <Switch
            label="Tough Day on the living-room screen"
            checked={h.display_mode === "tough_day"}
            onChange={(v) => void run(getRepo().updateHousehold(h.id, { display_mode: v ? "tough_day" : "good_day" }))}
          />
        </Row>

        <h2 className="m-0 mt-4 font-display text-[24px] font-bold">Who Has Access</h2>
        {!isPoa ? <Notice>Only the Power of Attorney holder can change who has access.</Notice> : null}
        {people.map((m) => (
          <Row
            key={m.id}
            lead={<PhotoPicker member={m} canEdit={isPoa} />}
            title={
              <>
                {m.name}
                {m.relationship ? ` — ${m.relationship}` : ""} <Badge role={m.role} />
              </>
            }
            sub={m.id === me?.id ? "This is you." : m.is_active ? undefined : "Access paused."}
          >
            <Switch label={`${m.name} has access`} checked={m.is_active} disabled={!isPoa || m.id === me?.id} onChange={(v) => void run(getRepo().setMemberActive(m.id, v))} />
          </Row>
        ))}
        <Row
          title={<>Agency Carers <Badge role="carer_qr" /></>}
          sub={`No login or medical history visible${carers.length ? `. Quick-pick: ${carers.map((c) => c.name).join(", ")}` : ""}`}
        >
          <Switch label="Agency carers can use the QR card" checked={h.qr_active} disabled={!isPoa} onChange={(v) => void run(getRepo().updateHousehold(h.id, { qr_active: v }))} />
        </Row>
        {carers.length ? (
          <div className="rounded-[18px] border-[1.5px] border-line bg-elevated px-5 py-4">
            <p className="m-0 text-[17px] font-bold">Carer photos</p>
            <p className="m-0 mt-1 text-[15px] leading-snug text-ink-2">
              So {h.display_name} can see who has visited. Photos stay private to the Care Circle and the living-room screen.
            </p>
            <div className="mt-4 flex flex-wrap gap-5">
              {carers.map((c) => (
                <div key={c.id} className="flex flex-col items-center gap-1">
                  <PhotoPicker member={c} canEdit={isPoa} />
                  <span className="text-[15px] font-semibold">{c.name}</span>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <div className="mt-auto pt-8">
          <Link href="/family/setup/qr" className="cca-btn cca-btn--primary cca-btn--block no-underline">
            Next: Generate QR Card
          </Link>
        </div>
      </main>
    </>
  );
}

function Badge({ role }: { role: CircleMember["role"] }) {
  const b = BADGE[role];
  return <span className={`ml-1 inline-flex min-h-8 items-center whitespace-nowrap rounded-full px-3 align-middle text-[15px] font-semibold ${b.cls}`}>{b.text}</span>;
}

function Row({ title, sub, children, lead }: { title: React.ReactNode; sub?: string; children: React.ReactNode; lead?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-[18px] border-[1.5px] border-line bg-elevated px-4 py-4">
      {lead}
      <div className="min-w-0 flex-1">
        <p className="m-0 text-[19px] font-bold leading-snug">{title}</p>
        {sub ? <p className="m-0 mt-1 text-[16px] leading-snug text-ink-2">{sub}</p> : null}
      </div>
      {children}
    </div>
  );
}
