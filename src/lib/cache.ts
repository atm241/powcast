// Tiny localStorage cache: fresh within ttl, stale copy returned if the network fails (offline).
interface Entry<T> { t: number; v: T }

export interface Cached<T> { value: T; fetchedAt: number; stale: boolean }

export async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<Cached<T>> {
  const raw = localStorage.getItem(key)
  const hit: Entry<T> | null = raw ? JSON.parse(raw) : null
  if (hit && Date.now() - hit.t < ttlMs) return { value: hit.v, fetchedAt: hit.t, stale: false }
  try {
    const v = await load()
    try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), v })) } catch { pruneCache() }
    return { value: v, fetchedAt: Date.now(), stale: false }
  } catch (err) {
    if (hit) return { value: hit.v, fetchedAt: hit.t, stale: true }
    throw err
  }
}

function pruneCache() {
  Object.keys(localStorage).filter(k => k.startsWith('c:')).forEach(k => localStorage.removeItem(k))
}
