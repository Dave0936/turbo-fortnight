"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import Link from "next/link";
import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { lookFilters, type LookFilter } from "@/content/looks";
import { MOTION_OK } from "@/lib/motion";

gsap.registerPlugin(useGSAP);

export type GalleryItem = { key: string; filter: LookFilter; finish: string; tone: string; href: string | null; ratio: number; picture: ReactNode };

/** Portrait and landscape share each row's height, whichever filter is on. */
export function Gallery({ items }: { items: GalleryItem[] }) {
  const [filter, setFilter] = useState<LookFilter>("all");
  const list = useRef<HTMLUListElement>(null);
  const first = useRef(true);
  const shown = items.filter((item) => filter === "all" || item.filter === filter);

  useGSAP(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const top = list.current!.getBoundingClientRect().top;
    if (top < 0) window.scrollTo({ top: window.scrollY + top - 150 });
    if (window.matchMedia(MOTION_OK).matches) {
      gsap.fromTo("li:not([hidden])", { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.6, ease: "power3.out", stagger: 0.05, clearProps: "opacity,transform" });
    }
  }, { scope: list, dependencies: [filter] });

  return (
    <>
      <div className="fil sm" role="group" aria-label="Show">
        {lookFilters.map((item) => (
          <button key={item.id} type="button" data-show={item.id} aria-pressed={filter === item.id} onClick={() => setFilter(item.id)}>{item.name}</button>
        ))}
      </div>
      <p className="sr" role="status">{shown.length} photographs</p>
      <ul className="gal" ref={list}>
        {items.map((item) => (
          <li key={item.key} data-kind={item.filter} hidden={!shown.includes(item)} style={{ "--r": item.ratio } as CSSProperties}>
            {item.picture}
            <div className="cp">
              <h2 className="t3">{item.finish}</h2>
              <p className="sm hu">{item.tone}</p>
              {item.href && <Link className="ln sm" href={item.href} aria-label={`Book this look: ${item.finish}`}>Book this look</Link>}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
