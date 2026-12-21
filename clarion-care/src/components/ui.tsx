"use client";

import { useRef, type ReactNode } from "react";
import { initials } from "@/lib/summary";
import { isSupabaseConfigured } from "@/lib/config";

export function Avatar({ name, size = "md", carer = false }: { name: string; size?: "md" | "lg"; carer?: boolean }) {
  return (
    <span className={`cca-av ${size === "lg" ? "cca-av--lg" : ""} ${carer ? "cca-av--carer" : ""}`} aria-hidden="true">
      {initials(name)}
    </span>
  );
}

/** Design-system switch inside a 64px hit area. */
export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <span className="cca-switch-hit">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        className="cca-switch"
        onClick={() => onChange(!checked)}
        style={disabled ? { opacity: 0.5, cursor: "default" } : undefined}
      />
    </span>
  );
}

export function SettingRow({ title, sub, children, note, lead }: { title: string; sub?: ReactNode; children?: ReactNode; note?: ReactNode; lead?: ReactNode }) {
  return (
    <div className="cca-setting items-center">
      {lead}
      <div className="cca-setting__txt">
        <p className="cca-setting__t">{title}</p>
        {sub ? <p className="cca-setting__s">{sub}</p> : null}
        {note ? <div className="cca-setting__note">{note}</div> : null}
      </div>
      {children}
    </div>
  );
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="cca-mode" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} className="cca-mode__opt" onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Living-room button. Fires on release, not on touch, so resting a hand on the screen does nothing.
 * Sliding off the button before lifting cancels. With tremor debounce on, a press must be held for
 * 300ms before release counts, and repeat taps within 600ms are ignored.
 */
export function ReleaseButton({
  onActivate,
  tremor,
  className,
  children,
  ariaLabel,
  style,
}: {
  onActivate: () => void;
  tremor: boolean;
  className: string;
  children: ReactNode;
  ariaLabel?: string;
  style?: React.CSSProperties;
}) {
  const downAt = useRef<number | null>(null);
  const lastFire = useRef(0);
  const inside = useRef(false);

  const fire = () => {
    const now = Date.now();
    if (tremor && now - lastFire.current < 600) return;
    lastFire.current = now;
    onActivate();
  };

  return (
    <button
      type="button"
      aria-label={ariaLabel}
      className={className}
      style={style}
      onPointerDown={(e) => {
        downAt.current = Date.now();
        inside.current = true;
        (e.currentTarget as HTMLButtonElement).setPointerCapture?.(e.pointerId);
      }}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        inside.current = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      }}
      onPointerUp={() => {
        const held = downAt.current === null ? 0 : Date.now() - downAt.current;
        downAt.current = null;
        if (!inside.current) return;
        if (tremor && held < 300) return;
        fire();
      }}
      onPointerCancel={() => (downAt.current = null)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          fire();
        }
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
    </button>
  );
}

export function DemoBadge() {
  if (isSupabaseConfigured) return null;
  return (
    <span className="cca-pill cca-pill--flag" title="Running on this device only. Add Supabase keys to go live.">
      <span className="cca-pill__dot" /> Demo mode
    </span>
  );
}

export function Notice({ children, tone = "calm" }: { children: ReactNode; tone?: "calm" | "flag" }) {
  return (
    <div
      role="status"
      className={`rounded-[14px] px-4 py-3 text-[16px] leading-snug ${tone === "flag" ? "bg-accent-tint text-ink border-[1.5px] border-upcoming" : "bg-brand-tint text-ink"}`}
    >
      {children}
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="cca-label">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-[14px] text-ink-2">{hint}</span> : null}
    </label>
  );
}
