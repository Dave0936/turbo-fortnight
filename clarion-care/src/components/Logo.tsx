import { MARK_PATH, MARK_TRANSFORM, WORD_CARE, WORD_CLARION } from "./brand-paths";

type Variant = "default" | "reversed" | "tough";

const COLOURS: Record<Variant, { mark: string; clarion: string; care: string; tab: string }> = {
  default: { mark: "#5B3765", clarion: "#5B3765", care: "#4D4559", tab: "#C7771A" },
  reversed: { mark: "#FFFFFF", clarion: "#FFFFFF", care: "#FFFFFF", tab: "#F2B661" },
  tough: { mark: "#FFE600", clarion: "#FFE600", care: "#FFFFFF", tab: "#FFE600" },
};

/** Horizontal lockup: bugle-and-heart mark plus wordmark. */
export function Logo({ variant = "default", height = 40, className }: { variant?: Variant; height?: number; className?: string }) {
  const c = COLOURS[variant];
  return (
    <svg viewBox="20 20 323 78" height={height} className={className} role="img" aria-label="Clarion Care" style={{ width: "auto" }}>
      <g transform="translate(28.16 28.16) scale(0.9680)">
        <path fill={c.mark} fillRule="evenodd" transform={MARK_TRANSFORM} d={MARK_PATH} />
      </g>
      <path fill={c.clarion} d={WORD_CLARION} />
      <path fill={c.care} d={WORD_CARE} />
      <rect x="277.92" y="79.57" width="28.99" height="3" rx="1.5" fill={c.tab} />
    </svg>
  );
}

/** The mark on its own, for places where the name is already nearby. Inherits currentColor. */
export function Mark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={className} role="img" aria-label="Clarion Care">
      <path fill="currentColor" fillRule="evenodd" transform={MARK_TRANSFORM} d={MARK_PATH} />
    </svg>
  );
}
