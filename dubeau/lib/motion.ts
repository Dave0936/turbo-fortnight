import gsap from "gsap";

/** The lean of the slash in the du/beau logo: run divided by rise. */
const SLASH = 0.36;

/**
 * Uncovers a frame from left to right along the angle of the logo's slash while
 * the photograph inside settles back to size.
 */
export function slashWipe(frame: HTMLElement, vars: gsap.TimelineVars = {}) {
  const lean = ((frame.offsetHeight * SLASH) / frame.offsetWidth) * 100;
  const edge = { x: 0 };
  const cut = () => {
    frame.style.clipPath = `polygon(0% 0%, ${edge.x}% 0%, ${edge.x - lean}% 100%, 0% 100%)`;
  };
  cut();
  return gsap
    .timeline(vars)
    .to(edge, {
      x: 100 + lean,
      duration: 1.4,
      ease: "power3.inOut",
      onUpdate: cut,
      onComplete: () => {
        frame.style.clipPath = "";
      },
    })
    .from(frame.querySelectorAll("img"), { scale: 1.16, duration: 2, ease: "expo.out" }, 0.15);
}

export const MOTION_OK = "(prefers-reduced-motion: no-preference)";
