"use client";

import { useEffect, useState } from "react";

/** High contrast for the phone and admin apps. A per-device choice, kept in this browser. */
const KEY = "clarion-high-contrast";
const EVENT = "clarion-contrast-change";

export function applyContrast(on: boolean) {
  document.documentElement.dataset.theme = on ? "high-contrast" : "good-day";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", on ? "#110E16" : "#5B3765");
}

export function useHighContrast(): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const read = () => setOn(localStorage.getItem(KEY) === "1");
    read();
    window.addEventListener(EVENT, read);
    window.addEventListener("storage", read);
    return () => {
      window.removeEventListener(EVENT, read);
      window.removeEventListener("storage", read);
    };
  }, []);
  const set = (v: boolean) => {
    localStorage.setItem(KEY, v ? "1" : "0");
    applyContrast(v);
    window.dispatchEvent(new Event(EVENT));
  };
  return [on, set];
}

/** Runs before first paint (see app/layout.tsx) so the page never flashes the light theme. */
export const CONTRAST_BOOT = `try{if(localStorage.getItem("${KEY}")==="1"&&!location.pathname.startsWith("/tablet"))document.documentElement.dataset.theme="high-contrast"}catch(e){}`;
