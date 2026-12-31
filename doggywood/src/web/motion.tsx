// Shared motion: one soft spring and one ease for the whole app.
// Movement follows the user's reduced-motion setting (MotionConfig "user").
import { AnimatePresence, LazyMotion, MotionConfig, m as motion, type Transition } from "motion/react";
import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";

const loadFeatures = () => import("./motion-features").then((r) => r.default);

export const spring: Transition = { type: "spring", stiffness: 420, damping: 38, mass: 0.9 };
export const softSpring: Transition = { type: "spring", stiffness: 260, damping: 30 };
export const ease: Transition = { duration: 0.32, ease: [0.22, 1, 0.36, 1] };

export function MotionRoot({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={loadFeatures} strict>
      <MotionConfig reducedMotion="user" transition={ease}>{children}</MotionConfig>
    </LazyMotion>
  );
}

/** A soft cross-fade between routes. Sections inside then rise in via CSS. */
export function RouteFade({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const area = pathname.startsWith("/admin") ? "admin" : pathname; // admin tabs share one frame
  return (
    <motion.div key={area} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </motion.div>
  );
}

/** The sliding highlight behind the active bottom-nav item or admin tab. */
export function NavPill({ id }: { id: string }) {
  return <motion.span layoutId={id} className="nav-pill" transition={softSpring} aria-hidden="true" />;
}

/** Toast that springs up and fades away. */
export function ToastHost({ message }: { message: string | null }) {
  return (
    <AnimatePresence>
      {message && (
        <motion.div
          key={message}
          className="toast"
          role="status"
          initial={{ opacity: 0, y: 16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.98, transition: { duration: 0.2 } }}
          transition={spring}
        >
          {message}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Something that's about to happen, with a few seconds to stop it. */
export function UndoHost({ message, seconds, onUndo }: { message: string | null; seconds: number; onUndo: () => void }) {
  return (
    <AnimatePresence>
      {message && (
        <motion.div key={message} className="toast toast--undo" role="status" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8, transition: { duration: 0.2 } }} transition={spring}>
          <span>{message}</span>
          <button type="button" className="dw-btn dw-btn--accent dw-btn--sm" onClick={onUndo}>Undo</button>
          <i aria-hidden="true" style={{ animationDuration: `${seconds}s` }} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export { AnimatePresence, motion };
