import type { ReactNode } from "react";

/** One line of a headline. Lines rise into place one after another. */
export function Line({ className = "", children }: { className?: string; children: ReactNode }) {
  return (
    <span data-line className={`block ${className}`}>
      {children}
    </span>
  );
}
