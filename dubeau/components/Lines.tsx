import type { ReactNode } from "react";

/**
 * A headline set line by line, so each can rise on its own. The house voice is
 * one line in capitals and the next in italic.
 */
export function Title({ as: Tag = "h1", className = "t1", caps, soft, now, id }: {
  as?: "h1" | "h2";
  className?: string;
  caps: ReactNode;
  soft?: ReactNode;
  /** Plays on load rather than on arrival. */
  now?: boolean;
  id?: string;
}) {
  return (
    <Tag className={className} data-head={now ? "now" : ""} data-clear={now ? "" : undefined} id={id}>
      <span data-line><b>{caps}</b></span>{" "}
      {soft && <span data-line><em>{soft}</em></span>}
    </Tag>
  );
}

/** A chapter title in capitals. */
export function Chapter({ lines, id, className = "" }: { lines: string[]; id?: string; className?: string }) {
  return (
    <h2 className={`t2 ${className}`} data-head="" id={id}>
      {lines.map((line, i) => (
        <span data-line key={line}>{line}{i < lines.length - 1 ? " " : ""}</span>
      ))}
    </h2>
  );
}
