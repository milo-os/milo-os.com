type Store = {
  get<T>(key: string): T | null;
  set(key: string, value: unknown, expiresIn?: number): void;
};

const FRESH_MS = 1000 * 60 * 20;
const RETRY_MS = 1000 * 60;

// Serves a cached list while it is fresh. When a reload fails, serves the last good
// copy and waits before trying again, so an outage upstream does not empty the page.
export async function loadWithFallback<T>(
  cache: Store,
  key: string,
  load: () => Promise<T[]>
): Promise<T[]> {
  const fresh = cache.get<T[]>(key);
  if (fresh) return fresh;

  const lastGoodKey = `${key}-last-good`;
  try {
    const value = await load();
    cache.set(key, value, FRESH_MS);
    cache.set(lastGoodKey, value);
    return value;
  } catch (error) {
    console.error(`Failed to load ${key}:`, error);
    const lastGood = cache.get<T[]>(lastGoodKey) ?? [];
    cache.set(key, lastGood, RETRY_MS);
    return lastGood;
  }
}
