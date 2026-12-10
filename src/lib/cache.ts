// Tiny in-memory TTL cache with in-flight de-duplication.
// Keeps us well under CoinGecko rate limits when many people load the page.
type Entry = { at: number; value: unknown };
const store = new Map<string, Entry>();
const inflight = new Map<string, Promise<unknown>>();

export async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = store.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as T;
  const running = inflight.get(key);
  // Stale-while-revalidate: answer at once with the last value and refresh in the background.
  if (hit && Date.now() - hit.at < ttlMs * 10) {
    if (!running) refresh(key, load);
    return hit.value as T;
  }
  if (running) return running as Promise<T>;
  const p = load()
    .then((value) => {
      store.set(key, { at: Date.now(), value });
      return value;
    })
    .catch((err) => {
      // Serve stale data rather than nothing if we have it.
      if (hit) return hit.value as T;
      throw err;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

function refresh<T>(key: string, load: () => Promise<T>) {
  const p = load()
    .then((value) => {
      store.set(key, { at: Date.now(), value });
      return value;
    })
    .catch(() => store.get(key)?.value)
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
}
