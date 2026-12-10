"use client";
import { useEffect, useState } from "react";

/** Fetch JSON, refresh every `everyMs`, keep the last good value on errors. */
export function useJson<T>(url: string | null, everyMs = 60000) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!url) return;
    let alive = true;
    const load = async () => {
      setLoading(true);
      try {
        const r = await fetch(url);
        const j = await r.json().catch(() => null);
        if (!r.ok || j === null) throw new Error(j?.error || r.statusText || "Request failed");
        if (alive) {
          setData(j);
          setError(null);
        }
      } catch (e) {
        if (alive) setError(String((e as Error).message || e));
      } finally {
        if (alive) setLoading(false);
      }
    };
    load();
    const i = everyMs ? setInterval(load, everyMs) : null;
    return () => {
      alive = false;
      if (i) clearInterval(i);
    };
  }, [url, everyMs]);
  return { data, error, loading };
}
