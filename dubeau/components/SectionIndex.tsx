"use client";

import { useEffect, useRef, useState } from "react";

/** Jump links that keep their place as the page is read. */
export function SectionIndex({ items, label }: { items: { id: string; name: string }[]; label: string }) {
  const [here, setHere] = useState(items[0]!.id);
  const nav = useRef<HTMLElement>(null);

  useEffect(() => {
    const sections = items.map((item) => document.getElementById(item.id)).filter((el) => el !== null);
    const eye = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setHere(entry.target.id);
      },
      { rootMargin: "-30% 0px -60% 0px" },
    );
    sections.forEach((el) => eye.observe(el));
    return () => eye.disconnect();
  }, [items]);

  // On a phone the index is a strip: keep the current entry in view.
  useEffect(() => {
    const strip = nav.current;
    const link = strip?.querySelector<HTMLElement>("[aria-current]");
    if (strip && link && strip.scrollWidth > strip.clientWidth) strip.scrollTo({ left: link.offsetLeft - 24, behavior: "smooth" });
  }, [here]);

  return (
    <nav aria-label={label} ref={nav}>
      {items.map((item) => (
        <a key={item.id} href={`#${item.id}`} aria-current={here === item.id ? "true" : undefined}>{item.name}</a>
      ))}
    </nav>
  );
}
