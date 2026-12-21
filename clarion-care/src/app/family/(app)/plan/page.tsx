"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { Segmented, SettingRow, Switch } from "@/components/ui";
import { useHighContrast } from "@/lib/contrast";
import { getRepo } from "@/lib/repo";
import type { AccessibilityPrefs, Dock } from "@/lib/types";
import { useFamily } from "../FamilyContext";

export default function CarePlanPage() {
  const { bundle } = useFamily();
  const h = bundle.household;
  return (
    <>
      <header className="px-5 pb-2 pt-8">
        <h1 className="m-0 font-display text-[30px] font-bold leading-tight">Care Plan</h1>
        <p className="m-0 mt-1 text-[16px] text-ink-2">Everything about {h.display_name}&rsquo;s care, in one place.</p>
      </header>
      <main className="flex flex-col gap-6 px-5 pt-4">
        <nav className="flex flex-col gap-3" aria-label="Care Plan">
          <PlanLink href="/family/emergency" icon="medkit" title="Emergency Grab-Sheet" sub="Medication, allergies and who to call. Show it to a paramedic." tone="emergency" />
          <PlanLink href="/family/setup" icon="users" title="Care Circle Setup" sub="Who has access, and their roles." />
          <PlanLink href="/family/setup/qr" icon="qr" title={`${h.display_name}'s QR Card`} sub={h.qr_active ? "The cupboard card carers scan. It's working." : "The cupboard card is switched off."} />
        </nav>
        <ScreenSettings />
        <PhoneSettings />
      </main>
    </>
  );
}

function PlanLink({ href, icon, title, sub, tone }: { href: string; icon: IconName; title: string; sub: string; tone?: "emergency" }) {
  return (
    <Link href={href} className="flex min-h-[76px] items-center gap-4 rounded-[18px] border-[1.5px] border-line bg-elevated px-4 py-3 text-ink no-underline">
      <span className={`flex h-12 w-12 flex-none items-center justify-center rounded-[14px] ${tone ? "bg-emergency text-on-emergency" : "bg-brand-tint text-brand"}`} aria-hidden="true">
        <Icon name={icon} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[18px] font-bold">{title}</span>
        <span className="block text-[15px] leading-snug text-ink-2">{sub}</span>
      </span>
      <span className="text-ink-2"><Icon name="chevron" /></span>
    </Link>
  );
}

/** Live controls for the living-room screen. Changes reach the tablet within a second. */
function ScreenSettings() {
  const { bundle } = useFamily();
  const h = bundle.household;
  const [prefs, setPrefs] = useState<AccessibilityPrefs>(h.accessibility_prefs);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => setPrefs(h.accessibility_prefs), [h.accessibility_prefs]);

  const setPref = async <K extends keyof AccessibilityPrefs>(k: K, v: AccessibilityPrefs[K]) => {
    const next = { ...prefs, [k]: v };
    setPrefs(next);
    setSaving(true);
    setErr(null);
    try {
      await getRepo().updateHousehold(h.id, { accessibility_prefs: next });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't update the screen.");
      setPrefs(h.accessibility_prefs);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="cca-card mb-4 flex flex-col gap-4" aria-labelledby="screen-h">
      <div className="flex items-center justify-between gap-3">
        <h2 id="screen-h" className="cca-card__title flex items-center gap-2">
          <Icon name="tablet" /> Living-room screen
        </h2>
        <span className="cca-pill cca-pill--quiet" role="status">{saving ? "Updating…" : "Live"}</span>
      </div>
      <div>
        <SettingRow title="Tremor-safe buttons" sub="Buttons act on release after a steady press, with wider gaps.">
          <Switch label="Tremor-safe buttons" checked={prefs.tremor_debounce} onChange={(v) => void setPref("tremor_debounce", v)} />
        </SettingRow>
        <SettingRow title="High contrast" sub="Bright yellow on dark with bolder outlines. Tough Day is always high contrast.">
          <Switch label="High contrast living-room screen" checked={!!prefs.high_contrast} onChange={(v) => void setPref("high_contrast", v)} />
        </SettingRow>
        <SettingRow title="Spoken updates" sub="A soft chime, then the screen says what's new: a carer has just been, who's coming next, or that someone has seen a help message.">
          <Switch label="Spoken updates" checked={prefs.voice_on} onChange={(v) => void setPref("voice_on", v)} />
        </SettingRow>
        <SettingRow title="Bedtime reminder" sub="At this time a gentle bedtime message shows on the screen with a chime and is said out loud, then once more after 15 minutes. Nothing to tap: it goes by itself after 30 minutes.">
          <Switch label="Bedtime reminder" checked={!!prefs.bedtime} onChange={(v) => void setPref("bedtime", v ? "21:30" : null)} />
        </SettingRow>
        {prefs.bedtime ? <BedtimeFields prefs={prefs} onTime={(t) => void setPref("bedtime", t)} onNote={(n) => void setPref("bedtime_note", n || null)} /> : null}
        <div className="cca-setting flex-col items-stretch">
          <div className="cca-setting__txt">
            <p className="cca-setting__t">One-handed buttons</p>
            <p className="cca-setting__s">Puts the Call button on the side of the stronger hand.</p>
          </div>
          <Segmented<Dock>
            label="One-handed docking"
            value={prefs.one_handed_dock}
            onChange={(v) => void setPref("one_handed_dock", v)}
            options={[
              { value: "left", label: "Left" },
              { value: "none", label: "Centre" },
              { value: "right", label: "Right" },
            ]}
          />
        </div>
      </div>
      {err ? <p role="alert" className="m-0 text-[15px] font-bold text-accent-ink">{err}</p> : null}
    </section>
  );
}

function BedtimeFields({ prefs, onTime, onNote }: { prefs: AccessibilityPrefs; onTime: (t: string) => void; onNote: (n: string) => void }) {
  const [note, setNote] = useState(prefs.bedtime_note ?? "");
  useEffect(() => setNote(prefs.bedtime_note ?? ""), [prefs.bedtime_note]);
  return (
    <div className="flex flex-col gap-3 border-b border-line pb-4">
      <label className="flex flex-col gap-1">
        <span className="text-[16px] font-bold">Time</span>
        <input
          type="time"
          className="cc-input w-40"
          value={prefs.bedtime ?? "21:30"}
          onChange={(e) => /^\d{2}:\d{2}$/.test(e.target.value) && onTime(e.target.value)}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-[16px] font-bold">Something to add (optional)</span>
        <input
          className="cc-input"
          value={note}
          maxLength={140}
          placeholder="Lock the back door and take a glass of water up."
          onChange={(e) => setNote(e.target.value)}
          onBlur={() => note !== (prefs.bedtime_note ?? "") && onNote(note.trim())}
        />
        <span className="text-[15px] text-ink-2">Said after &ldquo;Time to start getting ready for bed.&rdquo;</span>
      </label>
    </div>
  );
}

/** Per-device choices for whoever is holding this phone. */
function PhoneSettings() {
  const [hc, setHc] = useHighContrast();
  return (
    <section className="cca-card mb-4 flex flex-col gap-4" aria-labelledby="phone-h">
      <h2 id="phone-h" className="cca-card__title flex items-center gap-2">
        <Icon name="contrast" /> This phone
      </h2>
      <SettingRow title="High contrast" sub="Easier to read in bright light or with low vision. Only changes this phone.">
        <Switch label="High contrast on this phone" checked={hc} onChange={setHc} />
      </SettingRow>
    </section>
  );
}
