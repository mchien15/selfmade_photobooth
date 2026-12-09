/** Runs `make` once per key and shares the promise; a failed run is forgotten so a later call retries. */
export function keyedCache<V>() {
  const cache = new Map<string, Promise<V>>()
  return (key: string, make: () => Promise<V>): Promise<V> => {
    let entry = cache.get(key)
    if (!entry) {
      entry = make()
      cache.set(key, entry)
      entry.catch(() => cache.delete(key))
    }
    return entry
  }
}
