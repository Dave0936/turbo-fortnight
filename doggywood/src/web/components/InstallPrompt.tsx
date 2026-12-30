import { useEffect, useState } from "react";
import { Icon } from "./Icon";
import { Modal } from "./ui";
import { useSession } from "../session";

/**
 * "Add Doggywood to your home screen" card for clients.
 *
 * - Android / Chrome: the browser's own install sheet, one tap.
 * - iPhone / iPad: Safari has no install prompt, so we show the Share →
 *   Add to Home Screen steps.
 * Hidden when: the client pages are off, the app is already installed,
 * it's a desktop browser, or the client dismissed it (for 30 days).
 */

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

const DISMISS_KEY = "dw-install-dismissed";
const DISMISS_DAYS = 30;

// Chrome can fire this before React mounts, so catch it as soon as the module loads.
let deferred: InstallEvent | null = null;
const listeners = new Set<() => void>();
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as InstallEvent;
    listeners.forEach((f) => f());
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    try { localStorage.setItem(DISMISS_KEY, String(Date.now() + 3650 * 864e5)); } catch { /* private mode */ }
    listeners.forEach((f) => f());
  });
}

function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone === true;
}
function isIos() {
  const ua = navigator.userAgent;
  return /iphone|ipad|ipod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}
function isPhone() {
  return window.matchMedia("(pointer: coarse)").matches;
}
function dismissed() {
  try {
    const until = Number(localStorage.getItem(DISMISS_KEY) ?? 0);
    return until > Date.now();
  } catch {
    return false;
  }
}

export function InstallPrompt() {
  const { tenant } = useSession();
  const [, rerender] = useState(0);
  const [hidden, setHidden] = useState(() => typeof window === "undefined" || isStandalone() || dismissed());
  const [howTo, setHowTo] = useState(false);

  useEffect(() => {
    const f = () => rerender((n) => n + 1);
    listeners.add(f);
    return () => { listeners.delete(f); };
  }, []);

  if (hidden || !tenant || tenant.clientPortal === false || !isPhone()) return null;
  const ios = isIos();
  if (!ios && !deferred) return null;

  const dismiss = () => {
    try { localStorage.setItem(DISMISS_KEY, String(Date.now() + DISMISS_DAYS * 864e5)); } catch { /* private mode */ }
    setHidden(true);
  };
  const install = async () => {
    if (ios) return setHowTo(true);
    const e = deferred;
    if (!e) return;
    await e.prompt();
    const { outcome } = await e.userChoice;
    deferred = null;
    if (outcome === "accepted") setHidden(true);
    else rerender((n) => n + 1);
  };

  return (
    <>
      <section className="install-card" aria-label="Add Doggywood to your home screen">
        <img src="/icons/apple-touch-icon.png" alt="" width={52} height={52} />
        <div className="install-card__text">
          <h2 className="install-card__title">Add Doggywood to your phone</h2>
          <p className="sub2">Book in two taps and follow the groom live. No app store needed.</p>
          <button type="button" className="dw-btn dw-btn--accent dw-btn--sm" onClick={install}>
            {ios ? "Show me how" : "Add to home screen"}
          </button>
        </div>
        <button type="button" className="dw-round dw-round--sm dw-round--outline install-card__close" aria-label="Not now" onClick={dismiss}>
          <Icon name="close" />
        </button>
      </section>
      {howTo && (
        <Modal title="Add to your home screen" onClose={() => setHowTo(false)}>
          <ol className="install-steps">
            <li>
              <span className="install-steps__icon"><Icon name="share" /></span>
              <span>Tap the <b>Share</b> button: at the bottom of Safari, or top right in Chrome.</span>
            </li>
            <li>
              <span className="install-steps__icon"><Icon name="add-box" /></span>
              <span>Scroll down and tap <b>Add to Home Screen</b>.</span>
            </li>
            <li>
              <span className="install-steps__icon install-steps__icon--logo"><img src="/icons/apple-touch-icon.png" alt="" /></span>
              <span>Tap <b>Add</b>. Doggywood is now on your home screen, ready to open like any app.</span>
            </li>
          </ol>
          <button type="button" className="dw-btn dw-btn--block" onClick={() => setHowTo(false)}>Got it</button>
        </Modal>
      )}
    </>
  );
}
