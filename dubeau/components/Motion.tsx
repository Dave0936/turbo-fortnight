"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { usePathname } from "next/navigation";
import { MOTION_OK, uncover } from "@/lib/motion";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/**
 * All page movement, driven by data attributes so the pages stay
 * server-rendered. The markup is always the finished page: with reduced motion,
 * or without JavaScript, nothing here runs and nothing is hidden.
 *
 *   data-title / data-line  the opening title comes up as if a light passed over it
 *   data-head / data-line   headline lines rise from behind their own baseline
 *   data-part               the opening photograph, uncovered with the title
 *   data-wipe               photographs are uncovered from the foot upwards
 *   data-rise               whatever follows the opening title fades in after it
 *   data-ink / data-word    a statement is inked in word by word as it is read
 *   data-run                a running title passes from right to left
 *   data-open               the salon floor widens to the full window
 *   data-drift              a column travels slightly slower than its neighbour, in pixels
 */
export function Motion() {
  const path = usePathname();
  useGSAP(() => {
    const media = gsap.matchMedia();

    media.add(MOTION_OK, () => {
      delete document.documentElement.dataset.motion;

      const all = (query: string, within: ParentNode = document) =>
        gsap.utils.toArray<HTMLElement>(within.querySelectorAll(query));
      const visible = (el: HTMLElement) => el.offsetWidth > 0;
      const wide = window.matchMedia("(min-width: 821px)").matches;
      const arrives = (trigger: Element, start = "top 94%"): ScrollTrigger.Vars => ({
        trigger,
        start,
        once: true,
      });
      const scrubbed = (trigger: Element, start: string, end: string): ScrollTrigger.Vars => ({
        trigger,
        start,
        end,
        scrub: 1.1,
      });

      // Damped scrolling, on the same clock as everything else.
      const lenis = new Lenis({ lerp: 0.085 });
      const raf = (time: number) => lenis.raf(time * 1000);
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add(raf);
      gsap.ticker.lagSmoothing(0);

      // Chapter links glide. Focus moves with them, as a native jump would.
      const glide = (event: MouseEvent) => {
        if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const link = (event.target as Element).closest?.<HTMLAnchorElement>("a[href*='#']");
        if (!link || link.pathname !== location.pathname || link.host !== location.host) return;
        const target = document.getElementById(link.hash.slice(1));
        if (!target) return;
        event.preventDefault();
        history.pushState(null, "", link.hash);
        lenis.scrollTo(target, {
          duration: 1.6,
          onComplete: () => {
            target.tabIndex = -1;
            target.focus({ preventScroll: true });
          },
        });
      };
      window.addEventListener("click", glide, true);

      all("[data-head]").filter(visible).forEach((head) => {
        const now = head.dataset.head === "now";
        gsap.fromTo(
          all("[data-line]", head),
          { yPercent: 108, clipPath: "inset(-40% -12% 104% -12%)" },
          {
            yPercent: 0,
            clipPath: "inset(-40% -12% -45% -12%)",
            duration: 1.1,
            ease: "expo.out",
            stagger: 0.09,
            delay: now ? 0.15 : 0,
            clearProps: "clipPath,transform",
            scrollTrigger: now ? undefined : arrives(head, "top 90%"),
          },
        );
      });

      // Photographs side by side follow one another, left to right. The larger
      // ones then travel a little inside their frames as the page moves.
      const frames = all("[data-wipe]").filter(visible).map((frame) => ({ frame, box: frame.getBoundingClientRect() }));
      frames.forEach(({ frame, box }) => {
        const now = frame.dataset.wipe === "now";
        const before = frames.filter((other) => other.box.left < box.left - 8 && Math.abs(other.box.top - box.top) < 120).length;
        const photo = frame.querySelectorAll("img");
        const floats = wide && box.width > 300 && photo.length === 1 && !photo[0]!.style.transform && !frame.closest("[data-drift]");
        uncover(frame, { size: floats ? 1.07 : undefined, delay: (now ? 0.1 : 0) + before * 0.1, scrollTrigger: now ? undefined : arrives(frame, "top 88%") });
        if (floats) gsap.fromTo(photo, { yPercent: -2.8 }, { yPercent: 2.8, ease: "none", scrollTrigger: scrubbed(frame, "top bottom", "bottom top") });
      });

      all("[data-rise]").forEach((el, i) => {
        gsap.from(el, { opacity: 0, duration: 0.8, delay: 0.5 + i * 0.08, ease: "power2.out", clearProps: "opacity" });
      });

      // As the page moves off, the lines ease into the same steps as the statement below.
      all("[data-title]").forEach((title) => {
        const lines = all("[data-line]", title);
        const veil = "linear-gradient(100deg, #000 var(--lit), transparent calc(var(--lit) + 38%))";
        gsap.set(lines, { "--lit": "-40%", maskImage: veil, webkitMaskImage: veil, padding: "0.3em 0.25em", margin: "-0.3em -0.25em" });
        gsap.to(lines, { "--lit": "102%", duration: 1.3, ease: "sine.inOut", delay: 0.1, stagger: 0.16, clearProps: "maskImage,webkitMaskImage,padding,margin,--lit" });
        gsap.fromTo(lines, { y: 16, filter: "blur(5px)" }, { y: 0, filter: "blur(0px)", duration: 1.3, ease: "power3.out", delay: 0.1, stagger: 0.16, clearProps: "filter" });
        if (wide) {
          gsap.to(lines, {
            x: (i: number) => -window.innerWidth * [0.026, 0.013, 0][i]!,
            ease: "none",
            scrollTrigger: { ...scrubbed(title, "top 30%", "bottom 6%"), scrub: 1.6 },
          });
        }
      });

      all("[data-part]").forEach((frame) => {
        uncover(frame, { duration: 1.1 });
      });

      all("[data-open]").forEach((frame) => {
        gsap.fromTo(
          frame,
          { clipPath: "inset(9% 9% 9% 9%)" },
          {
            clipPath: "inset(0% 0% 0% 0%)",
            ease: "none",
            scrollTrigger: scrubbed(frame, "top 92%", "top 12%"),
          },
        );
        gsap.fromTo(
          frame.querySelectorAll("img"),
          { scale: 1.22 },
          { scale: 1, ease: "none", scrollTrigger: scrubbed(frame, "top bottom", "bottom 40%") },
        );
      });

      all("[data-ink]").forEach((statement) => {
        gsap.fromTo(
          all("[data-word]", statement),
          { opacity: 0.14 },
          {
            opacity: 1,
            ease: "none",
            duration: 1,
            stagger: 0.7,
            scrollTrigger: scrubbed(statement, "top 84%", "bottom 62%"),
          },
        );
      });

      // Far enough for the whole phrase to be read, however narrow the window.
      all("[data-run]").forEach((title) => {
        const reach = () => {
          const spare = (title.firstElementChild as HTMLElement).offsetWidth - window.innerWidth;
          return Math.max(0, spare / 2) + window.innerWidth * 0.12;
        };
        gsap.fromTo(
          title,
          { x: reach },
          {
            x: () => -reach(),
            ease: "none",
            scrollTrigger: {
              ...scrubbed(title.parentElement!, "top 96%", "bottom 8%"),
              invalidateOnRefresh: true,
            },
          },
        );
      });

      all("[data-drift]").filter(() => wide).forEach((el) => {
        const distance = Number(el.dataset.drift);
        gsap.fromTo(
          el,
          { y: distance },
          { y: -distance, ease: "none", scrollTrigger: scrubbed(el, "top bottom", "bottom top") },
        );
      });

      return () => {
        window.removeEventListener("click", glide, true);
        gsap.ticker.remove(raf);
        gsap.ticker.lagSmoothing(500, 33);
        lenis.destroy();
      };
    });
  }, { dependencies: [path], revertOnUpdate: true });

  return null;
}
