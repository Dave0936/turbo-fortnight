"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { hours, nav, site } from "@/content/site";

export function Masthead({ bookHref }: { bookHref: string }) {
  const [open, setOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    const onPointer = (event: PointerEvent) => {
      if (!header.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  const close = () => setOpen(false);

  return (
    <header ref={header} className="on-taupe sticky top-0 z-30 bg-taupe">
      <div className="flex h-18 items-center justify-between gap-6 whitespace-nowrap px-margin text-meta">
        <Link href="/" onClick={close} className="flex items-center gap-5">
          {/* Vector logo: nothing for the image optimiser to do. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/wordmark-ink.svg" alt="Du Beau Salon, home" width={114} height={48} />
          <span className="hidden text-sm text-muted-taupe sm:inline">Bellsquarry, Livingston</span>
        </Link>

        <nav aria-label="Main" className="hidden gap-7.5 lg:flex">
          {nav.map((item) => (
            <Link key={item.href} href={item.href} className="drawn-link py-3">
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-7">
          <button
            ref={trigger}
            type="button"
            aria-expanded={open}
            aria-controls="masthead-drawer"
            onClick={() => setOpen((value) => !value)}
            className="drawn-link cursor-pointer py-3"
          >
            <span className="hidden lg:inline">Phone &amp; hours</span>
            <span className="lg:hidden">{open ? "Close" : "Menu"}</span>
          </button>
          <Link href={bookHref} onClick={close} className="quiet-link py-3">
            Book
          </Link>
        </div>
      </div>

      <div
        id="masthead-drawer"
        inert={!open}
        className={`absolute inset-x-0 top-full grid bg-taupe transition-[grid-template-rows] duration-700 ease-damped ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
      >
        <div
          data-lenis-prevent
          className="max-h-[calc(100svh-4.5rem)] overflow-y-auto overflow-x-hidden overscroll-contain"
        >
          <div className="issue-grid gap-y-8 border-t border-rule-taupe px-margin pb-12 pt-8">
            <nav
              aria-label="Sections"
              className="grid gap-1 font-display text-[2.5rem] leading-[1.1] lg:hidden"
            >
              {nav.map((item) => (
                <Link key={item.href} href={item.href} onClick={close} className="py-1">
                  {item.label}
                </Link>
              ))}
            </nav>
            <div className="grid content-start justify-items-start font-display text-[2.5rem] lining-nums leading-[1.1] lg:col-span-5 lg:text-[3.25rem]">
              {site.phones.map((phone) => (
                <a key={phone.href} href={phone.href} className="drawn-link">
                  {phone.label}
                </a>
              ))}
            </div>
            <address className="not-italic lg:col-span-3">
              {site.address.street}
              <br />
              {site.address.area}
              <br />
              {site.address.town} {site.address.postcode}
            </address>
            <dl className="grid max-w-xs grid-cols-[1fr_auto] gap-x-6 tabular-nums lg:col-span-4 lg:max-w-none">
              {hours.map((slot) => (
                <div key={slot.day} className="col-span-2 grid grid-cols-subgrid">
                  <dt>{slot.day}</dt>
                  <dd className="text-right">
                    {slot.opens}–{slot.closes}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </header>
  );
}
