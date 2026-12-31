import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { createPortal } from "react-dom";
import { AnimatePresence, NavPill, motion, spring } from "../motion";
import { closedDaysText, hoursText } from "../../shared/settings";
import { api, post } from "../api";
import { useSession } from "../session";
import { Icon } from "./Icon";

export const LOGO_BLACK = "/assets/logos/doggywood-logo-black.svg";
export const LOGO_WHITE = "/assets/logos/doggywood-logo-white.svg";

/** Load data with loading/error state and a reload function. */
export function useLoad<T>(path: string | null, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const reload = useCallback(async () => {
    if (!path) return;
    setLoading(true);
    try {
      setData(await api<T>(path));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, ...deps]);
  useEffect(() => {
    reload();
  }, [reload]);
  return { data, error, loading, reload, setData };
}

export function BackButton({ to, label = "Back" }: { to?: string; label?: string }) {
  const nav = useNavigate();
  return (
    <button type="button" className="dw-round" aria-label={label} onClick={() => (to ? nav(to) : nav(-1))}>
      <Icon name="arrow-back" />
    </button>
  );
}

export function BottomNav() {
  const items = [
    { to: "/home", icon: "home" as const, label: "Home" },
    { to: "/book", icon: "calendar" as const, label: "Book" },
    { to: "/dogs", icon: "paw" as const, label: "My dogs" },
    { to: "/account", icon: "person" as const, label: "Account" },
  ];
  return (
    <div className="fixed-bottom">
      <nav className="dw-nav" aria-label="Main">
        {items.map((i) => (
          // NavLink sets aria-current="page" when active, which the dw-nav styles key off.
          <NavLink key={i.to} to={i.to}>
            {({ isActive }) => (
              <>
                {isActive && <NavPill id="bottom-nav" />}
                <Icon name={i.icon} size={24} />
                <span>{i.label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

export function Notice({ children, muted, icon = true }: { children: ReactNode; muted?: boolean; icon?: boolean }) {
  return (
    <div className={`dw-notice${muted ? " dw-notice--muted" : ""}`} role="note">
      {icon && <Icon name="info" size={20} />}
      <div>{children}</div>
    </div>
  );
}

export function ErrorText({ error }: { error: string | null }) {
  // Bring a new message into view: on long forms it can appear below the fold.
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (error) ref.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [error]);
  if (!error) return null;
  return (
    <div ref={ref} className="error-text" role="alert">
      {error}
    </div>
  );
}

/** Click-to-call, SMS fallback and callback request. */
export function ContactActions({ compact }: { compact?: boolean }) {
  const { tenant } = useSession();
  const [open, setOpen] = useState(false);
  if (!tenant) return null;
  const smsTo = tenant.phone.smsNumber;
  return (
    <div className="stack-sm">
      <a className={`dw-btn dw-btn--outline dw-btn--block${compact ? " dw-btn--sm" : ""}`} href={`tel:${tenant.phone.e164}`}>
        <Icon name="phone" size={20} /> Call {tenant.phone.display}
      </a>
      <div className="row">
        {smsTo && (
          <a className="dw-btn dw-btn--outline dw-btn--sm" style={{ flex: 1 }} href={`sms:${smsTo}`}>
            Text us
          </a>
        )}
        <button type="button" className="dw-btn dw-btn--outline dw-btn--sm" style={{ flex: 1 }} onClick={() => setOpen(true)}>
          Request a callback
        </button>
      </div>
      {open && <CallbackModal onClose={() => setOpen(false)} />}
    </div>
  );
}

function CallbackModal({ onClose }: { onClose: () => void }) {
  const { toast } = useSession();
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal title="Request a callback" onClose={onClose}>
      <p className="sub2">Busy line or out of hours? Leave your number and we'll ring you back on the next weekday.</p>
      <label className="dw-field">
        Your name
        <input className="dw-input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
      </label>
      <label className="dw-field">
        Mobile
        <input className="dw-input" value={mobile} onChange={(e) => setMobile(e.target.value)} inputMode="tel" autoComplete="tel" />
      </label>
      <label className="dw-field">
        What's it about? (optional)
        <input className="dw-input" value={message} onChange={(e) => setMessage(e.target.value)} />
      </label>
      <ErrorText error={error} />
      <button
        type="button"
        className="dw-btn dw-btn--block"
        onClick={async () => {
          try {
            await post("/callback", { name, mobile, message });
            toast("Thanks! We'll call you back.");
            onClose();
          } catch (e) {
            setError((e as Error).message);
          }
        }}
      >
        Request callback
      </button>
    </Modal>
  );
}

export function FacebookLinks({ variant = "buttons" }: { variant?: "buttons" | "inline" }) {
  const { tenant } = useSession();
  if (!tenant) return null;
  const fb = tenant.facebook;
  const msg = fb.messageUrl ?? fb.followUrl;
  if (variant === "inline")
    return (
      <span className="row wrap" style={{ gap: 14 }}>
        <a className="tap" href={fb.followUrl} target="_blank" rel="noopener">Follow us on Facebook</a>
        <a className="tap" href={msg} target="_blank" rel="noopener">Message us on Facebook</a>
      </span>
    );
  return (
    <a className="dw-btn dw-btn--outline dw-btn--block" href={msg} target="_blank" rel="noopener">
      <Icon name="chat" size={20} /> Message on Facebook
    </a>
  );
}

export function DropOffCard() {
  const { tenant } = useSession();
  if (!tenant) return null;
  return (
    <section className="dw-card" aria-labelledby="dropoff-title">
      <h2 id="dropoff-title" className="h7">{tenant.dropOff.title}</h2>
      <div className="row" style={{ alignItems: "flex-start" }}>
        <Icon name="location" />
        <p className="sub1">{tenant.address.oneLine}</p>
      </div>
      <ul className="stack-sm" style={{ margin: 0, paddingLeft: 20, fontSize: 15, fontWeight: 600, lineHeight: 1.45 }}>
        {tenant.dropOff.notes.slice(1).map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
      <p className="sub2">{tenant.dropOff.disclaimer}</p>
      <a className="link-btn tap" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("Doggywood Pet Grooming, Craigshill Mall, Livingston EH54 5ED")}`} target="_blank" rel="noopener">
        Open in Maps
      </a>
    </section>
  );
}

export function SiteFooter() {
  const { tenant, salon } = useSession();
  if (!tenant) return null;
  return (
    <footer className="site-footer">
      <span>
        {tenant.legalName} · Company no. {tenant.companyNumber}
      </span>
      <span>{tenant.address.oneLine}</span>
      <span>{hoursText(salon.hours)} · Closed {closedDaysText(salon.hours, "Scottish bank holidays")}</span>
      <a className="tap" href={`tel:${tenant.phone.e164}`}>Call {tenant.phone.display}</a>
      <FacebookLinks variant="inline" />
    </footer>
  );
}

export function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  // Closing from inside (X, backdrop, Escape) plays the exit, then tells the parent.
  const [open, setOpen] = useState(true);
  const close = () => setOpen(false);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", k);
      document.body.style.overflow = prev;
    };
  }, []);
  const phone = typeof window !== "undefined" && window.matchMedia("(max-width: 600px)").matches;
  return createPortal(
    <AnimatePresence onExitComplete={onClose}>
      {open && (
        <motion.div
          key="backdrop"
          className="modal-backdrop"
          onClick={(e) => e.target === e.currentTarget && close()}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.2 } }}
        >
          <motion.div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={phone ? { y: "100%" } : { opacity: 0, y: 14, scale: 0.97 }}
            animate={phone ? { y: 0 } : { opacity: 1, y: 0, scale: 1 }}
            exit={phone ? { y: "100%", transition: { duration: 0.24, ease: [0.65, 0, 0.35, 1] } } : { opacity: 0, y: 8, scale: 0.98, transition: { duration: 0.18 } }}
            transition={spring}
          >
            <div className="row row--between">
              <h2 className="h5">{title}</h2>
              <button type="button" className="dw-round dw-round--sm dw-round--outline" aria-label="Close" onClick={close}>
                <Icon name="close" />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

export function LogoButton() {
  return (
    <Link to="/home" className="logo-btn" aria-label="Doggywood home">
      <img src={LOGO_BLACK} alt="" />
    </Link>
  );
}

export function Loading() {
  return (
    <div className="skel-stack" role="status" aria-label="Loading">
      <span className="skel" style={{ height: 220 }} />
      <span className="skel skel--line" style={{ width: "60%" }} />
      <span className="skel skel--line" style={{ width: "40%" }} />
      <span className="skel" style={{ height: 64 }} />
      <span className="skel" style={{ height: 64 }} />
    </div>
  );
}

/** Placeholder rows while a list loads. */
export function SkeletonRows({ n = 3, h = 72 }: { n?: number; h?: number }) {
  return (
    <div className="stack-sm" role="status" aria-label="Loading">
      {Array.from({ length: n }, (_, i) => <span key={i} className="skel" style={{ height: h }} />)}
    </div>
  );
}
