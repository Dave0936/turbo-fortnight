"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import Image from "next/image";
import { useRef, type ReactNode } from "react";
import type { ResolvedImage } from "@/lib/images";
import { MOTION_OK } from "@/lib/motion";

gsap.registerPlugin(useGSAP);

/**
 * With a mouse, the photograph of whichever service is under the cursor trails
 * it down the ledger, held above the row being read. Decorative: every look is already pictured above.
 */
export function LedgerPreview({ images, children }: { images: ResolvedImage[]; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const media = gsap.matchMedia();
      media.add(`${MOTION_OK} and (hover: hover) and (pointer: fine) and (min-width: 64rem)`, () => {
        const ledger = root.current!;
        const box = frame.current!;
        const looks = gsap.utils.toArray<HTMLElement>(box.children);
        const x = gsap.quickTo(box, "x", { duration: 0.9, ease: "power3.out" });
        const y = gsap.quickTo(box, "y", { duration: 0.9, ease: "power3.out" });
        let showing = -1;
        let layer = 1;

        gsap.set(box, { autoAlpha: 0, scale: 0.92 });

        const move = (event: PointerEvent) => {
          const bounds = ledger.getBoundingClientRect();
          const left = event.clientX - bounds.left + 36;
          const top = event.clientY - bounds.top - box.offsetHeight - 28;
          if (showing < 0) gsap.set(box, { x: left, y: top });
          x(left);
          y(top);

          const row = (event.target as Element).closest<HTMLElement>("[data-look]");
          const next = row ? Number(row.dataset.look) : showing;
          if (next < 0 || next === showing) return;
          if (showing < 0) {
            gsap.to(box, { autoAlpha: 1, scale: 1, duration: 0.6, ease: "power3.out", overwrite: "auto" });
          }
          showing = next;
          gsap.set(looks[next], { zIndex: ++layer });
          gsap.fromTo(
            looks[next],
            { clipPath: "inset(100% 0% 0% 0%)" },
            { clipPath: "inset(0% 0% 0% 0%)", duration: 0.9, ease: "expo.out", overwrite: true },
          );
        };
        const leave = () => {
          showing = -1;
          gsap.to(box, { autoAlpha: 0, scale: 0.92, duration: 0.4, ease: "power2.out", overwrite: "auto" });
        };

        ledger.addEventListener("pointermove", move);
        ledger.addEventListener("pointerleave", leave);
        return () => {
          ledger.removeEventListener("pointermove", move);
          ledger.removeEventListener("pointerleave", leave);
        };
      });
    },
    { scope: root },
  );

  return (
    <div ref={root} className="relative">
      {children}
      <div
        ref={frame}
        aria-hidden="true"
        className="pointer-events-none invisible absolute left-0 top-0 z-20 aspect-[4/5] w-56 overflow-hidden"
      >
        {images.map((image) => (
          <div key={image.src} className="absolute inset-0">
            <Image
              src={image.src}
              alt=""
              fill
              sizes="(min-width: 64rem) 31rem, 1px"
              className="object-cover"
              style={{ objectPosition: image.focus }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
