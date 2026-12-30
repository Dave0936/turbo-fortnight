"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Hours } from "@/components/Hours";
import { nav, site } from "@/content/site";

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
      <div className="grid h-19 grid-cols-[1fr_auto_1fr] items-center px-margin text-meta tracking-[0.02em]">
        <button
          ref={trigger}
          type="button"
          aria-expanded={open}
          aria-controls="masthead-drawer"
          onClick={() => setOpen((value) => !value)}
          className="drawn-link cursor-pointer justify-self-start py-3"
        >
          {open ? "Close" : "Menu"}
        </button>
        <Link href="/" onClick={close}>
          {/* Vector logo: nothing for the image optimiser to do. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/wordmark-ink.svg" alt="Du Beau Salon, home" width={107} height={45} />
        </Link>
        <Link href={bookHref} onClick={close} className="drawn-link justify-self-end py-3">
          Book
        </Link>
      </div>

      <div
        id="masthead-drawer"
        inert={!open}
        className={`absolute inset-x-0 top-full grid bg-taupe transition-[grid-template-rows] duration-900 ease-damped ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
      >
        <div
          data-lenis-prevent
          className="max-h-[calc(100svh-4.75rem)] overflow-y-auto overflow-x-hidden overscroll-contain"
        >
          <div className="spread gap-y-12 pb-[max(3.5rem,10vw)] pt-[max(1.75rem,6vw)]">
            <nav
              aria-label="Main"
              className="caps grid justify-items-start gap-3.5 text-[clamp(2rem,2.8vw,3.25rem)] leading-[1.2]"
            >
              {nav.map((item) => (
                <Link key={item.href} href={item.href} onClick={close} className="drawn-link">
                  {item.label}
                </Link>
              ))}
            </nav>
            <div className="grid content-start gap-8">
              <p className="grid justify-items-start font-display text-title lining-nums leading-[1.35]">
                {site.phones.map((phone) => (
                  <a key={phone.href} href={phone.href} className="drawn-link">
                    {phone.label}
                  </a>
                ))}
              </p>
              <address className="not-italic">
                {site.address.street}, {site.address.area}
                <br />
                {site.address.town} {site.address.postcode}
              </address>
              <Hours className="max-w-64" />
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
