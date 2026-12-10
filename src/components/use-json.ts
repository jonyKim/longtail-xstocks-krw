"use client";
import { useEffect, useRef, useState } from "react";

type Options<T> = {
  /** Lets the caller refresh sooner or later depending on the last answer (e.g. while data is still partial). */
  nextDelay?: (data: T) => number;
};

/**
 * Fetch JSON and refresh every `everyMs`, keeping the last good value on errors.
 * Pauses while the tab is hidden so a background tab does not spend API quota.
 */
export function useJson<T>(url: string | null, everyMs: number, options: Options<T> = {}) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const nextDelay = useRef(options.nextDelay);
  useEffect(() => {
    nextDelay.current = options.nextDelay;
  });

  useEffect(() => {
    if (!url) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const schedule = (ms: number) => {
      if (alive && ms > 0) timer = setTimeout(load, ms);
    };
    const load = async () => {
      timer = null;
      if (document.hidden) return; // resumed by the visibility listener
      setLoading(true);
      let delay = everyMs;
      try {
        const r = await fetch(url);
        const j = await r.json().catch(() => null);
        if (!r.ok || j === null) throw new Error(j?.error || r.statusText || "Request failed");
        if (!alive) return;
        setData(j as T);
        setError(null);
        delay = nextDelay.current?.(j as T) ?? everyMs;
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (alive) setLoading(false);
      }
      schedule(delay);
    };
    const onVisible = () => {
      if (!document.hidden && timer === null) load();
    };

    load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [url, everyMs]);

  return { data, error, loading };
}
