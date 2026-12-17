"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { isSupabaseConfigured } from "./config";
import { getRepo, type Repo } from "./repo";
import { demoClockOffset } from "./repo/local";

/**
 * Loads data and reloads whenever `subscribe` signals a change (Realtime or the local sync channel).
 * Keeps showing the last good data while it refreshes.
 */
export function useLive<T>(
  load: (repo: Repo) => Promise<T>,
  subscribe: ((repo: Repo, onChange: () => void) => () => void) | null,
  deps: unknown[],
) {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const loadRef = useRef(load);
  loadRef.current = load;

  const refresh = useCallback(async () => {
    try {
      const v = await loadRef.current(getRepo());
      setData(v);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    void refresh();
    if (!subscribe) return;
    return subscribe(getRepo(), () => void refresh());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, error, loading: data === undefined && !error, refresh };
}

/** "Now", ticking. In demo mode the clock starts at 1:35 PM from the last reset. */
export function useNow(intervalMs = 15_000): Date {
  const read = () => new Date(Date.now() + (isSupabaseConfigured ? 0 : demoClockOffset()));
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(read());
    const t = setInterval(() => setNow(read()), intervalMs);
    const onChange = () => setNow(read());
    window.addEventListener("clarion-demo-change", onChange);
    return () => {
      clearInterval(t);
      window.removeEventListener("clarion-demo-change", onChange);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intervalMs]);
  return now ?? new Date(0);
}

/** True once mounted in the browser; avoids hydration mismatches for clock and storage reads. */
export function useMounted() {
  const [m, setM] = useState(false);
  useEffect(() => setM(true), []);
  return m;
}
