// Tiny in-memory TTL cache with in-flight de-duplication and stale-while-revalidate.
// Keeps us well under upstream rate limits when many people load the page.
// Per process: on serverless each instance has its own. Bounded so it cannot grow without limit.
import { CACHE_MAX_ENTRIES, STALE_FACTOR } from "./config";

type Entry = { at: number; value: unknown };
const store = new Map<string, Entry>();
const inflight = new Map<string, Promise<unknown>>();

function put(key: string, value: unknown) {
  store.delete(key); // re-insert so the newest entry is last
  store.set(key, { at: Date.now(), value });
  while (store.size > CACHE_MAX_ENTRIES) store.delete(store.keys().next().value as string);
}

function run<T>(key: string, load: () => Promise<T>, keepMs: number, fallback?: Entry): Promise<T> {
  const p = load()
    .then((value) => {
      put(key, value);
      return value;
    })
    .catch((err) => {
      // Serve the last value rather than nothing, but only inside its stale window: an answer hours old
      // must not go out looking fresh just because the source is down.
      if (fallback && Date.now() - fallback.at < keepMs) return fallback.value as T;
      throw err;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

/**
 * Returns the cached value for `key`, loading it when missing or older than `ttlMs`.
 * A value older than the TTL but younger than `ttlMs * staleFactor` is returned at once and refreshed in the background.
 */
export async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>, staleFactor = STALE_FACTOR): Promise<T> {
  const keepMs = ttlMs * staleFactor;
  const hit = store.get(key);
  const age = hit ? Date.now() - hit.at : Infinity;
  if (hit && age < ttlMs) return hit.value as T;
  const running = inflight.get(key) as Promise<T> | undefined;
  if (hit && age < keepMs) {
    if (!running) run(key, load, keepMs, hit).catch(() => {});
    return hit.value as T;
  }
  return running ?? run(key, load, keepMs, hit);
}

/** Test helper. */
export function clearCache() {
  store.clear();
  inflight.clear();
}
