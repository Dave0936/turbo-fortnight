import type { ReactNode } from "react";

type Props = {
  title: string;
  /** Chapter number, e.g. "No. 01". */
  number?: string;
  /** Colour of the text, set by the ground it sits on. */
  tone: "text-muted" | "text-muted-taupe" | "text-muted-dark";
  className?: string;
  /** The photograph. */
  children: ReactNode;
  text: string;
};

/** One photograph, one title, a sentence or two, and nothing touching. */
export function Piece({ title, number, tone, className = "", children, text }: Props) {
  return (
    <article className={`grid grid-cols-1 gap-7 ${className}`}>
      {children}
      <div className="grid max-w-100 gap-3">
        {number && <p className="font-display text-lg lining-nums leading-[1.3] text-clay">{number}</p>}
        <h3>{title}</h3>
        <p className={tone}>{text}</p>
      </div>
    </article>
  );
}
