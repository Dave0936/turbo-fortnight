"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Address, HoursShort, Phones } from "@/components/Facts";
import { closedDays, hours, nav, phone } from "@/content/site";

/** The name at the top of the page, then the crest once the page moves. */
const Mark = ({ still }: { still?: boolean }) => (
  <Link href="/" className="wm">
    {/* Vector logos: nothing for the image optimiser to do. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src="/brand/wordmark-ink.svg" alt="Du Beau Salon, home" />
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src="/brand/wordmark-light.svg" alt="" />
    {/* Drawn for this size: the full crest closes over below about 100px. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {!still && <img className="wm-c" src="/brand/crest-small-ink.svg" alt="" />}
  </Link>
);

export function Masthead({ bookHref }: { bookHref: string }) {
  const path = usePathname();
  const [open, setOpen] = useState<"menu" | "hours" | null>(null);
  const header = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);

  useEffect(() => setOpen(null), [path]);

  // Clear over the opening, then a ground of its own once the title has gone by.
  useEffect(() => {
    const bar = header.current;
    const title = document.querySelector("[data-clear]");
    if (!bar) return;
    if (!title) {
      bar.toggleAttribute("data-on", true);
      return;
    }
    const eye = new IntersectionObserver(
      ([entry]) => bar.toggleAttribute("data-on", !entry!.isIntersecting && entry!.boundingClientRect.top < 200),
      { rootMargin: "-90px 0px 0px 0px", threshold: 1 },
    );
    eye.observe(title);
    return () => eye.disconnect();
  }, [path]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(null);
      trigger.current?.focus();
    };
    const onPointer = (event: PointerEvent) => {
      if (!header.current?.contains(event.target as Node)) setOpen(null);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  // The phone menu takes the whole screen: the page behind it stays put, and out of reach.
  useEffect(() => {
    const bar = header.current;
    if (open !== "menu" || !bar) return;
    const behind = [...(bar.parentElement?.children ?? [])].filter((el) => el !== bar);
    const wide = window.matchMedia("(min-width: 821px)");
    const close = () => setOpen(null);
    behind.forEach((el) => el.toggleAttribute("inert", true));
    document.documentElement.style.overflow = "hidden";
    wide.addEventListener("change", close);
    return () => {
      behind.forEach((el) => el.toggleAttribute("inert", false));
      document.documentElement.style.overflow = "";
      // The bar keeps its pale lettering until the leather has lifted clear of it.
      bar.toggleAttribute("data-shut", true);
      setTimeout(() => bar.toggleAttribute("data-shut", false), 520);
      wide.removeEventListener("change", close);
    };
  }, [open]);

  if (path === "/book") {
    return (
      <header className="hd hd--still">
        <div className="hd-in">
          <Link href="/hair" style={{ justifySelf: "start", padding: "12px 0" }}>Services</Link>
          <Mark still />
          <a href={phone.href} aria-label={`Phone ${phone.label}`} style={{ justifySelf: "end", padding: "12px 0" }}>
            <span className="d">{phone.label}</span><span className="m">Call</span>
          </a>
        </div>
      </header>
    );
  }

  const toggle = (which: "menu" | "hours") => (event: MouseEvent<HTMLButtonElement>) => {
    trigger.current = event.currentTarget;
    setOpen(open === which ? null : which);
  };
  const current = (href: string) => (path === href || path.startsWith(`${href}/`) ? "page" : undefined);

  return (
    <header ref={header} className="hd" data-open={open ?? undefined} data-tone={path === "/" ? "pale" : undefined}>
      <div className="hd-in">
        <nav className="d nv" aria-label="Main">
          {nav.slice(0, 3).map((item) => (
            <Link key={item.href} href={item.href} aria-current={current(item.href)}>{item.label}</Link>
          ))}
        </nav>
        <button type="button" className="m bg" aria-label="Menu" aria-expanded={open === "menu"} aria-controls="bar-menu" onClick={toggle("menu")}>
          <span /><span />
        </button>
        <Mark />
        <div className="nv nv--end">
          <Link className="d" href="/faq" aria-current={current("/faq")}>Good to know</Link>
          <button type="button" className="d" aria-expanded={open === "hours"} aria-controls="bar-hours" onClick={toggle("hours")}>Hours</button>
          <Link href={bookHref}>Book</Link>
        </div>
      </div>
      <div className="d dr" id="bar-hours" inert={open !== "hours"}>
        <div className="dr-in">
          <div>
            <Phones size={25} />
            <Address />
            <p className="tn">
              {hours.map((slot) => <span key={slot.day} style={{ display: "block" }}>{slot.day} {slot.opens}–{slot.closes}</span>)}
              {closedDays.length > 0 && <span style={{ display: "block" }}>Closed {closedDays.join(", ")}</span>}
            </p>
          </div>
        </div>
      </div>
      <div className="m mu dk" id="bar-menu" inert={open !== "menu"} data-lenis-prevent>
        <nav aria-label="Main">
          {nav.map((item) => (
            <Link key={item.href} href={item.href} aria-current={current(item.href)} onClick={() => setOpen(null)}><span>{item.label}</span></Link>
          ))}
        </nav>
        <div className="mu-ft">
          <Phones size={25} />
          <Address />
          <HoursShort />
        </div>
      </div>
    </header>
  );
}
