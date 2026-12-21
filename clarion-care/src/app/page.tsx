"use client";

import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Icon, type IconName } from "@/components/Icon";
import { Logo } from "@/components/Logo";
import { DemoBadge, Notice } from "@/components/ui";
import { LinkDevicesCard, useDemoRoom } from "@/components/DemoRoom";
import { DEMO_COOKIES, DEMO_SITE_URL, DEMO_SLUG, DEMO_TABLET_TOKEN, isSupabaseConfigured } from "@/lib/config";
import { getRepo } from "@/lib/repo";

type Launch = { href: string; title: string; who: string; body: string; icon: IconName; area?: "admin" | "family"; ui: string };

const LAUNCHES: Launch[] = [
  { href: "/admin", area: "admin", icon: "home", ui: "Admin", title: "Provider & council portal", who: "Care coordinators", body: "Client roster, new households, family invites and QR cards." },
  { href: isSupabaseConfigured ? `/tablet?t=${DEMO_TABLET_TOKEN}` : "/tablet", icon: "tablet", ui: "UI-01 · UI-02", title: "Living-room screen", who: "Margaret, at home", body: "Who has been, who is next, and one big button. Tough Day on request." },
  { href: `/v/${DEMO_SLUG}`, icon: "qr", ui: "UI-05", title: "20-second carer handover", who: "Visiting carers", body: "Scanned from the cupboard card. No login, write-only." },
  { href: "/family", area: "family", icon: "users", ui: "UI-03 · UI-04 · UI-06", title: "Family Care Circle", who: "David (Son, Welfare PoA)", body: "Timeline, remote screen control and the printable QR card." },
  { href: "/family/emergency", area: "family", icon: "alert", ui: "UI-07", title: "Emergency Grab-Sheet", who: "Paramedics at 2 AM", body: "Baseline vs acute, critical medication, allergies and LPA." },
];

const TABLET_HREF = LAUNCHES.find((l) => l.icon === "tablet")!.href;

export default function DemoHub() {
  const [resetMsg, setResetMsg] = useState<string | null>(null);
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const room = useDemoRoom();
  const tabletLink = origin + TABLET_HREF + (!isSupabaseConfigured && room ? `?room=${room.code}` : "");

  function prepare(l: Launch) {
    // One-click demo: skip the login screens when Supabase isn't connected yet.
    if (!isSupabaseConfigured && l.area) {
      document.cookie = `${DEMO_COOKIES[l.area]}=1; Max-Age=${60 * 60 * 24 * 30}; path=/; SameSite=Lax`;
    }
  }

  async function reset() {
    if (!confirm("Reset the demo to the start of Margaret's day? This clears any visits you've logged.")) return;
    try {
      await getRepo().resetDemo();
      setResetMsg("Demo reset. Every open screen has been updated.");
    } catch (e) {
      setResetMsg(`Couldn't reset: ${e instanceof Error ? e.message : String(e)}. Sign in as an admin or as David first.`);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-[1120px] flex-col gap-10 px-6 py-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <Logo height={52} />
        <DemoBadge />
      </header>

      <section className="max-w-[760px]">
        <p className="m-0 font-mono text-[14px] font-medium text-accent-ink">Demo hub · Forth Valley Care</p>
        <h1 className="m-0 mt-2 font-display text-[44px] font-bold leading-[1.1]">Calm clarity for good days and tough days.</h1>
        <p className="m-0 mt-4 text-[19px] leading-normal text-ink-2">
          Clarion Care helps care providers and councils coordinate support at home. Margaret, 82, lives on her own with help from
          Sarah from the care team, her son David and her sister Claire. Open the screens below side by side to watch them update together.
        </p>
        {isSupabaseConfigured ? (
          <div className="mt-6 flex flex-wrap items-center gap-4 rounded-[18px] bg-brand-tint px-5 py-4">
            <p className="m-0 min-w-0 flex-1 text-[17px] leading-snug">
              <b>Just looking?</b> Try every screen with made-up people. No sign-in, and nothing you do is sent anywhere.
            </p>
            <a className="cca-btn cca-btn--primary" href={DEMO_SITE_URL}>
              <Icon name="external" /> Try the demo
            </a>
          </div>
        ) : null}
      </section>

      {isSupabaseConfigured ? null : <LinkDevicesCard origin={origin} />}

      <ul className="m-0 grid list-none gap-5 p-0 sm:grid-cols-2 xl:grid-cols-3">
        {LAUNCHES.map((l) => (
          <li key={l.href} className="flex min-w-0">
            <div className="flex min-w-0 flex-1 flex-col gap-4 rounded-[20px] border-[1.5px] border-line bg-elevated p-5">
              <div className="flex items-start justify-between gap-3">
                <span className="cca-tile__ico"><Icon name={l.icon} /></span>
              </div>
              <div className="flex-1">
                <h2 className="m-0 font-display text-[21px] font-semibold leading-snug">{l.title}</h2>
                <p className="m-0 mt-1 text-[14px] font-bold text-brand">{l.who}</p>
                <p className="m-0 mt-2 text-[16px] leading-normal text-ink-2">{l.body}</p>
              </div>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
                <a className="cca-btn cca-btn--primary min-w-0" style={{ whiteSpace: "normal" }} href={l.href} target="_blank" rel="noopener" onClick={() => prepare(l)}>
                  <Icon name="external" /> Open in new tab
                </a>
                <a className="cca-btn cca-btn--secondary" href={l.href} onClick={() => prepare(l)} aria-label={`Open ${l.title} here`}>
                  Here
                </a>
              </div>
            </div>
          </li>
        ))}
        <li className="flex min-w-0">
          <div className="flex min-w-0 flex-1 flex-col justify-between gap-4 rounded-[20px] bg-surface p-5">
            <div>
              <h2 className="m-0 font-display text-[21px] font-semibold">Try the live sync</h2>
              <ol className="cca-howto mt-3 list-decimal">
                <li>Open the living-room screen in one window.</li>
                <li>Log a visit on the carer handover in another.</li>
                <li>Switch to Tough Day from the Family Care Circle.</li>
              </ol>
            </div>
            <button type="button" className="cca-btn cca-btn--secondary cca-btn--block" onClick={reset}>
              <Icon name="refresh" /> Reset Demo Data
            </button>
          </div>
        </li>
      </ul>

      {resetMsg ? <Notice>{resetMsg}</Notice> : null}

      <section className="flex flex-wrap items-center gap-6 rounded-[20px] border-[1.5px] border-line bg-elevated p-6" aria-labelledby="ipad-h">
        <div className="flex-none rounded-[12px] bg-white p-3">
          {origin ? (
            <QRCodeSVG value={tabletLink} size={148} marginSize={0} fgColor="#1E1926" title="QR code to open the living-room screen on an iPad" />
          ) : (
            <span className="block h-[148px] w-[148px]" />
          )}
        </div>
        <div className="min-w-[260px] flex-1">
          <h2 id="ipad-h" className="m-0 font-display text-[24px] font-semibold">Set up a living-room iPad</h2>
          {!isSupabaseConfigured && !room ? (
            <p className="m-0 mt-2 rounded-[12px] bg-accent-tint px-4 py-3 text-[16px] font-semibold text-accent-ink">
              Start a room above first, so the iPad shows what you do on your phone. (It can also be linked later from the iPad.)
            </p>
          ) : null}
          <ol className="cca-howto mt-3 list-decimal text-[17px]">
            <li>
              Point the iPad&rsquo;s camera at this code and tap the link. It opens the living-room screen in Safari
              {!isSupabaseConfigured && room ? `, already in room ${room.code}` : ""}.
            </li>
            <li>Tap the Share button, then <span className="font-bold">Add to Home Screen</span>. Open Clarion Care from the home screen and it fills the whole screen.</li>
            <li>Turn the iPad sideways and stand it up. To keep it on this screen, turn on <span className="font-bold">Guided Access</span> in Settings, under Accessibility.</li>
            <li>So the screen never goes dark, set <span className="font-bold">Auto-Lock</span> to <span className="font-bold">Never</span> in Settings, under Display &amp; Brightness, and keep the iPad plugged in. If Never isn&rsquo;t offered, turn off Low Power Mode in Settings, under Battery.</li>
          </ol>
        </div>
      </section>

      <footer className="mt-auto border-t-[1.5px] border-line pt-6 text-[14px] text-ink-2">
        {isSupabaseConfigured
          ? "Connected to Supabase (London). Sign in to the portal and Care Circle with your seeded accounts."
          : "This is a demo with made-up people. Anything you do stays in this browser and isn't sent anywhere. Use Reset Demo Data to start again."}
      </footer>
    </main>
  );
}
