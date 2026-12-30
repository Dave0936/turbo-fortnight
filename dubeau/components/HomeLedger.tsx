"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { MOTION_OK, riseOver } from "@/lib/motion";

gsap.registerPlugin(useGSAP, ScrollTrigger);

type Row = { id: string; name: string; note: string; price: string; href: string; picture: ReactNode };

/** Services beside one photograph. Pointing at a row brings its look up over the last. */
export function HomeLedger({ rows, children }: { rows: Row[]; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const top = useRef(1);
  const shown = useRef(rows[0]!.id);
  const [note, setNote] = useState(rows[0]!.note);

  const { contextSafe } = useGSAP({ scope: root });
  const show = contextSafe((id: string) => {
    const frame = root.current?.querySelector<HTMLElement>(`[data-look="${id}"]`);
    if (!frame || shown.current === id) return;
    shown.current = id;
    frame.style.zIndex = String(++top.current);
    setNote(rows.find((row) => row.id === id)!.note);
    if (window.matchMedia(MOTION_OK).matches) riseOver(frame);
  });

  // By touch there is no hover, so each row brings up its photograph as it passes under the frame.
  useGSAP(() => {
    if (!window.matchMedia("(hover: none)").matches) return;
    gsap.utils.toArray<HTMLElement>("[data-row]").forEach((row) =>
      ScrollTrigger.create({ trigger: row, start: "top 72%", end: "bottom 72%", onToggle: (self) => self.isActive && show(row.dataset.row!) }),
    );
  }, { scope: root });

  return (
    <div className="led" ref={root}>
      <div className="led-st" style={{ display: "grid", gap: 18 }}>
        <div className="pl r34 led-fr" data-wipe="scroll">
          {rows.map((row, i) => (
            <div key={row.id} data-look={row.id} style={{ position: "absolute", inset: 0, zIndex: i ? 0 : 1 }}>{row.picture}</div>
          ))}
        </div>
        <p className="d sm hu" aria-hidden="true">{note}</p>
      </div>
      <div>
        <ul className="rows">
          {rows.map((row) => (
            <li key={row.id} data-row={row.id}>
              <Link href={row.href} aria-label={`Book ${row.name}, ${row.price}`} onMouseEnter={() => show(row.id)} onFocus={() => show(row.id)}>
                <h3 className="t3">{row.name}</h3><span className="sm hu nb">{row.price}</span>
              </Link>
            </li>
          ))}
        </ul>
        {children}
      </div>
    </div>
  );
}
