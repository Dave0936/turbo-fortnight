"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { MOTION_OK, slashWipe } from "@/lib/motion";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/**
 * All homepage movement, driven by data attributes so that the sections stay
 * server-rendered. The markup is always the finished page: with reduced motion,
 * or without JavaScript, nothing here runs and nothing is hidden.
 *
 *   data-head / data-line   headline lines rise from behind their own baseline
 *   data-ink / data-word     a statement is inked in word by word as it is read
 *   data-run                a running title passes from right to left
 *   data-wipe               photographs uncovered along the logo's slash
 *   data-rise               the opening paragraph follows the headline
 *   data-open               the salon floor widens to the full window
 *   data-drift              a column travels slightly slower than its neighbour, in pixels
 */
export function Motion() {
  useGSAP(() => {
    const media = gsap.matchMedia();

    media.add(MOTION_OK, () => {
      delete document.documentElement.dataset.motion;

      const all = (query: string, within: ParentNode = document) =>
        gsap.utils.toArray<HTMLElement>(within.querySelectorAll(query));
      const visible = (el: HTMLElement) => el.offsetWidth > 0;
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
            duration: 1.7,
            ease: "expo.out",
            stagger: 0.14,
            delay: now ? 0.15 : 0,
            clearProps: "clipPath,transform",
            scrollTrigger: now ? undefined : arrives(head, "top 90%"),
          },
        );
      });

      all("[data-wipe]").filter(visible).forEach((frame) => {
        const now = frame.dataset.wipe === "now";
        slashWipe(frame, now ? { delay: 0.1 } : { scrollTrigger: arrives(frame) });
      });

      all("[data-rise]").forEach((el) => {
        gsap.from(el, { y: 28, opacity: 0, duration: 1.4, delay: 0.9, ease: "power3.out" });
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

      const beside = window.matchMedia("(min-width: 48rem)").matches;
      all("[data-drift]").filter(() => beside).forEach((el) => {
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
        all("[data-wipe]").forEach((frame) => {
          frame.style.clipPath = "";
        });
      };
    });
  });

  return null;
}
