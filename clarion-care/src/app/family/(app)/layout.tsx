"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { Logo } from "@/components/Logo";
import { getRepo } from "@/lib/repo";
import { FamilyProvider, useFamily } from "./FamilyContext";

const TABS: { href: string; label: string; icon: IconName; match: (p: string) => boolean }[] = [
  { href: "/family", label: "Timeline", icon: "clock", match: (p) => p === "/family" },
  { href: "/family/plan", label: "Care Plan", icon: "clipboard", match: (p) => p.startsWith("/family/plan") },
  { href: "/family/messages", label: "Messages", icon: "message", match: (p) => p.startsWith("/family/messages") },
];

/** Flows with their own back arrow and full-width action don't show the tab bar. */
const FLOW = ["/family/setup", "/family/emergency"];

export default function FamilyLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const inFlow = FLOW.some((f) => path.startsWith(f));

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[520px] flex-col bg-canvas">
      <FamilyProvider
        fallback={(state, error) => (
          <main className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
            <Logo height={36} />
            {state === "loading" ? (
              <p className="text-[17px] text-ink-2" aria-busy="true">Opening the Care Circle…</p>
            ) : (
              <>
                <p className="m-0 font-display text-[22px] font-semibold">You&rsquo;re not in a Care Circle yet</p>
                <p className="m-0 text-[16px] text-ink-2">
                  Ask the care team or the Power of Attorney holder to invite this email address. {error ? `(${error})` : ""}
                </p>
                <button
                  type="button"
                  className="cca-btn cca-btn--secondary"
                  onClick={async () => {
                    await getRepo().signOut("family");
                    router.replace("/family/login");
                  }}
                >
                  Sign out
                </button>
              </>
            )}
          </main>
        )}
      >
        <div className={`flex-1 ${inFlow ? "" : "pb-[112px]"}`}>{children}</div>
        {inFlow ? null : (
          <nav
            className="no-print fixed inset-x-0 bottom-0 z-20 mx-auto grid w-full max-w-[520px] grid-cols-4 border-t-[1.5px] border-line bg-elevated px-1 pt-1"
            style={{ minHeight: "var(--tabbar-height)", paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}
            aria-label="Care Circle"
          >
            {TABS.map((t) => (
              <Link key={t.href} href={t.href} className="cca-tab cc-tab no-underline" aria-current={t.match(path) ? "page" : undefined}>
                <Icon name={t.icon} />
                <span>{t.label}</span>
              </Link>
            ))}
            <ToughDayToggle />
          </nav>
        )}
      </FamilyProvider>
    </div>
  );
}

/** The one control families reach for most. It asks first and offers Undo, because it changes the screen in someone's home. */
function ToughDayToggle() {
  const { bundle, me } = useFamily();
  const h = bundle.household;
  const calls = me?.calls_them || h.display_name;
  const [pending, setPending] = useState<boolean | null>(null);
  const [asking, setAsking] = useState(false);
  const [undo, setUndo] = useState<boolean | null>(null);
  const on = pending ?? h.display_mode === "tough_day";

  useEffect(() => {
    if (undo === null) return;
    const t = setTimeout(() => setUndo(null), 10_000);
    return () => clearTimeout(t);
  }, [undo]);

  async function apply(tough: boolean) {
    setPending(tough);
    await getRepo()
      .updateHousehold(h.id, { display_mode: tough ? "tough_day" : "good_day" })
      .catch(() => {})
      .finally(() => setPending(null));
  }

  return (
    <>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label="Tough Day Mode on the living-room screen"
        onClick={() => {
          setUndo(null);
          setAsking(true);
        }}
        className="cca-tab cc-tab"
        style={on ? { color: "var(--text-primary)" } : undefined}
      >
        <span className="cca-switch cc-switch-sm pointer-events-none" aria-hidden="true" data-on={on} />
        <span>Tough Day</span>
      </button>
      {asking || undo !== null ? (
        <div className="fixed inset-x-0 bottom-[calc(var(--tabbar-height)+12px)] z-30 mx-auto w-full max-w-[520px] px-3 cc-fade">
          <div className="rounded-[18px] border-[1.5px] border-line bg-elevated p-4 shadow-[var(--shadow-card)]" role={asking ? "dialog" : "status"} aria-label={asking ? "Confirm Tough Day change" : undefined}>
            {asking ? (
              <>
                <p className="m-0 text-[17px] font-bold leading-snug">
                  {on ? `Switch ${calls}\u2019s screen back to Good Day?` : `Switch ${calls}\u2019s screen to Tough Day?`}
                </p>
                <p className="m-0 mt-1 text-[15px] leading-snug text-ink-2">
                  {on ? "The full screen comes back, with visits and the help button." : "The screen goes very simple: the time, who is coming and one big call button."}
                </p>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <button type="button" className="cca-btn cca-btn--secondary" onClick={() => setAsking(false)}>Cancel</button>
                  <button
                    type="button"
                    className="cca-btn cca-btn--primary"
                    autoFocus
                    onClick={() => {
                      setAsking(false);
                      setUndo(on);
                      void apply(!on);
                    }}
                  >
                    Switch
                  </button>
                </div>
              </>
            ) : (
              <div className="flex items-center gap-3">
                <p className="m-0 flex-1 text-[16px] leading-snug">{calls}&rsquo;s screen is now on {undo ? "Good Day" : "Tough Day"}.</p>
                <button
                  type="button"
                  className="min-h-11 rounded-[12px] px-4 text-[16px] font-bold text-brand"
                  onClick={() => {
                    const back = undo!;
                    setUndo(null);
                    void apply(back);
                  }}
                >
                  Undo
                </button>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
