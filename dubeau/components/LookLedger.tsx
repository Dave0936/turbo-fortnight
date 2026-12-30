"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Image from "next/image";
import { useRef, useState } from "react";
import { BookLink } from "@/components/BookLink";
import { PRICE_TERMS, priceLabel, type Service } from "@/content/services";
import type { ResolvedImage } from "@/lib/images";
import { MOTION_OK, slashWipe } from "@/lib/motion";

gsap.registerPlugin(useGSAP, ScrollTrigger);

type Look = { service: Service; image: ResolvedImage };

/**
 * One frame, seven looks. The photograph follows whichever service is under the
 * cursor or has focus. By touch, it follows the row passing beneath the frame.
 */
export function LookLedger({ looks }: { looks: Look[] }) {
  const root = useRef<HTMLDivElement>(null);
  const frames = useRef<(HTMLDivElement | null)[]>([]);
  const wipes = useRef<(gsap.core.Timeline | undefined)[]>([]);
  const shown = useRef(0);
  const layer = useRef(1);
  const [active, setActive] = useState(0);

  const { contextSafe } = useGSAP(
    () => {
      const media = gsap.matchMedia();
      media.add("(hover: none)", () => {
        gsap.utils.toArray<HTMLElement>("[data-row]").forEach((row, i) => {
          ScrollTrigger.create({
            trigger: row,
            start: "top 70%",
            end: "bottom 70%",
            onToggle: ({ isActive }) => isActive && show(i),
          });
        });
      });
    },
    { scope: root },
  );

  const show = contextSafe((next: number) => {
    const frame = frames.current[next];
    if (!frame || next === shown.current) return;
    shown.current = next;
    setActive(next);
    frame.style.zIndex = String(++layer.current);
    if (!window.matchMedia(MOTION_OK).matches) return;
    // Finish an interrupted wipe first, or the photograph keeps its half-way size.
    wipes.current[next]?.progress(1).kill();
    wipes.current[next] = slashWipe(frame).timeScale(1.4);
  });

  return (
    <div
      ref={root}
      className="flex flex-col gap-7 px-margin md:grid md:grid-cols-[30vw_46vw] md:items-end md:justify-between lg:grid-cols-[36vw_37vw]"
    >
      <div className="z-10 bg-plaster max-md:sticky max-md:top-19 max-md:pb-5">
        <div data-wipe="scroll" className="relative isolate aspect-square overflow-hidden md:aspect-[3/4] md:max-lg:aspect-[3/5]">
          {looks.map(({ service, image }, i) => (
            <div
              key={service.id}
              ref={(el) => {
                frames.current[i] = el;
              }}
              className="absolute inset-0 overflow-hidden"
              style={i === 0 ? { zIndex: 1 } : undefined}
              aria-hidden={i !== active}
            >
              <Image
                src={image.src}
                alt={image.alt}
                fill
                sizes={
                  image.width > image.height
                    ? "(min-width: 48rem) 86vw, 146vw"
                    : "(min-width: 48rem) 36vw, 82vw"
                }
                quality={82}
                className="object-cover"
                style={{ objectPosition: image.focus }}
              />
            </div>
          ))}
        </div>
        <p className="mt-4.5 text-meta text-muted max-md:hidden">{looks[active].service.note}</p>
      </div>

      <div>
        <ul className="border-b border-rule">
          {looks.map(({ service }, i) => (
            <li
              key={service.id}
              data-row={i}
              onPointerEnter={(event) => event.pointerType === "mouse" && show(i)}
              className="border-t border-rule"
            >
              <BookLink
                service={service.id}
                onFocus={() => show(i)}
                className="group flex items-baseline justify-between gap-4 py-4 md:gap-6"
              >
                <h3 className="transition-colors max-md:text-[1.375rem] duration-600 ease-damped group-hover:text-umber">
                  <span className="sr-only">Book </span>
                  {service.name}
                </h3>
                <span className="flex-none text-meta text-muted">{priceLabel(service)}</span>
              </BookLink>
            </li>
          ))}
        </ul>
        <p className="mt-7 max-w-105 text-meta text-muted">
          Every price is {PRICE_TERMS}. The one you choose is waiting on the booking form.
        </p>
      </div>
    </div>
  );
}
