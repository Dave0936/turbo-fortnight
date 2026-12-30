import qrcode from "qrcode-generator";
import { useEffect, useMemo, useState } from "react";
import { Icon } from "./Icon";
import { Modal } from "./ui";
import { useSession } from "../session";

/**
 * "Add Doggywood to your home screen" card for clients.
 *
 * - Android / Chrome: the browser's own install sheet, one tap, once Chrome
 *   offers it (it can hold back until the visitor has used the site a bit).
 *   Until then, and in other Android browsers, we show the menu steps.
 * - iPhone / iPad: Safari has no install prompt, so we show the Share →
 *   Add to Home Screen steps.
 * - Computer: the card stays hidden; the compact Welcome button shows a QR
 *   code to open the site on a phone (or Chrome/Edge's own install sheet).
 * `compact` is a single button for the Welcome page; it has no "Not now".
 * A link to `/?install=1` (e.g. a "Get the app" button on another website)
 * opens the steps straight away on a phone.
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

export function InstallPrompt({ compact = false }: { compact?: boolean }) {
  const { tenant } = useSession();
  const [, rerender] = useState(0);
  const [hidden, setHidden] = useState(() => typeof window === "undefined" || isStandalone() || (!compact && dismissed()));
  const [howTo, setHowTo] = useState(() => compact && typeof window !== "undefined" && new URLSearchParams(location.search).get("install") === "1" && isPhone() && !isStandalone());

  useEffect(() => {
    const f = () => rerender((n) => n + 1);
    listeners.add(f);
    return () => { listeners.delete(f); };
  }, []);

  if (hidden || !tenant || tenant.clientPortal === false || (!compact && !isPhone())) return null;
  const ios = isIos();
  const phone = isPhone();

  const dismiss = () => {
    try { localStorage.setItem(DISMISS_KEY, String(Date.now() + DISMISS_DAYS * 864e5)); } catch { /* private mode */ }
    setHidden(true);
  };
  const install = async () => {
    const e = deferred;
    if (ios || !e) return setHowTo(true);
    await e.prompt();
    const { outcome } = await e.userChoice;
    deferred = null;
    if (outcome === "accepted") setHidden(true);
    else rerender((n) => n + 1);
  };

  const steps = howTo && (
    <Modal title={phone ? "Add to your home screen" : "Get Doggywood on your phone"} onClose={() => setHowTo(false)}>
      {!phone ? (
        <div className="install-qr">
          <QrCode text={`${location.origin}/?install=1`} />
          <p className="sub2">Point your phone's camera at the code and tap the link. It opens Doggywood with the steps to add it to your home screen.</p>
        </div>
      ) : ios ? (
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
      ) : (
        <ol className="install-steps">
          <li>
            <span className="install-steps__icon"><Icon name="more-vert" /></span>
            <span>Tap the <b>menu</b> (three dots), top right in Chrome or bottom right in Samsung Internet.</span>
          </li>
          <li>
            <span className="install-steps__icon"><Icon name="add-box" /></span>
            <span>Tap <b>Install app</b> or <b>Add to Home screen</b>.</span>
          </li>
          <li>
            <span className="install-steps__icon install-steps__icon--logo"><img src="/icons/icon-192.png" alt="" /></span>
            <span>Tap <b>Install</b>. Doggywood is now on your home screen, ready to open like any app.</span>
          </li>
        </ol>
      )}
      <button type="button" className="dw-btn dw-btn--block" onClick={() => setHowTo(false)}>Got it</button>
    </Modal>
  );

  if (compact) {
    return (
      <>
        <button type="button" className="install-pill tap" onClick={install}>
          <img src="/icons/icon-192.png" alt="" width={22} height={22} />
          Add Doggywood to your phone
        </button>
        {steps}
      </>
    );
  }

  return (
    <>
      <section className="install-card" aria-label="Add Doggywood to your home screen">
        <img src="/icons/apple-touch-icon.png" alt="" width={52} height={52} />
        <div className="install-card__text">
          <h2 className="install-card__title">Add Doggywood to your phone</h2>
          <p className="sub2">Book in two taps and follow the groom live. No app store needed.</p>
          <button type="button" className="dw-btn dw-btn--accent dw-btn--sm" onClick={install}>
            {ios || !deferred ? "Show me how" : "Add to home screen"}
          </button>
        </div>
        <button type="button" className="dw-round dw-round--sm dw-round--outline install-card__close" aria-label="Not now" onClick={dismiss}>
          <Icon name="close" />
        </button>
      </section>
      {steps}
    </>
  );
}

function QrCode({ text }: { text: string }) {
  const svg = useMemo(() => {
    const q = qrcode(0, "M");
    q.addData(text);
    q.make();
    return q.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
  }, [text]);
  return <div className="install-qr__code" role="img" aria-label="QR code for the Doggywood app" dangerouslySetInnerHTML={{ __html: svg }} />;
}
