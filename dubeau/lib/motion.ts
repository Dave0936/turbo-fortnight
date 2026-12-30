import gsap from "gsap";

export const MOTION_OK = "(prefers-reduced-motion: no-preference)";

const COVERED = "inset(100% 0% 0% 0%)";
const CLEAR = "inset(0% 0% 0% 0%)";

/** One photograph rises over another laid beneath it. */
export function riseOver(frame: HTMLElement, duration = 0.65) {
  gsap.killTweensOf(frame);
  return gsap.fromTo(frame, { clipPath: COVERED }, { clipPath: CLEAR, duration, ease: "power3.out", clearProps: "clipPath" });
}

/**
 * Uncovers a photograph from its foot upwards. The picture eases up with the
 * edge, by less than the edge travels, so it never shows a gap.
 */
export function uncover(frame: HTMLElement, { size, duration = 0.95, ...vars }: gsap.TimelineVars & { size?: number; duration?: number } = {}) {
  const together = { duration, ease: "power3.out" };
  const timeline = gsap.timeline(vars).fromTo(frame, { clipPath: COVERED }, { clipPath: CLEAR, ...together, clearProps: "clipPath" }, 0);
  frame.querySelectorAll("img").forEach((img) => {
    const rest = size ?? Number(gsap.getProperty(img, "scale"));
    timeline.fromTo(img, { y: frame.offsetHeight * 0.12, scale: rest * 1.06 }, { y: 0, scale: rest, ...together }, 0);
  });
  return timeline;
}
