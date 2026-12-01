// Tiny localStorage cache: fresh within ttl, stale copy returned if the network fails or is slow.
interface Entry<T> { t: number; v: T }

export interface Cached<T> { value: T; fetchedAt: number; stale: boolean }

// How long to wait on the network before showing an expired saved copy instead.
const STALE_GRACE_MS = 4000

function read<T>(key: string): Entry<T> | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : null
  } catch {
    localStorage.removeItem(key)  // corrupt entry: drop it rather than fail every load
    return null
  }
}

function write<T>(key: string, v: T) {
  const s = JSON.stringify({ t: Date.now(), v })
  try { localStorage.setItem(key, s) } catch {
    pruneCache()
    try { localStorage.setItem(key, s) } catch { /* still full: skip caching */ }
  }
}

export async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<Cached<T>> {
  const hit = read<T>(key)
  if (hit && Date.now() - hit.t < ttlMs) return { value: hit.v, fetchedAt: hit.t, stale: false }

  const fresh = load().then(v => { write(key, v); return { value: v, fetchedAt: Date.now(), stale: false } })
  if (!hit) return fresh

  // With a saved copy, don't keep the user waiting on a slow phone connection:
  // show the saved copy after a short wait, and let the request finish in the background to update the cache.
  const staleCopy = { value: hit.v, fetchedAt: hit.t, stale: true }
  return Promise.race([
    fresh.catch(() => staleCopy),
    new Promise<Cached<T>>(res => setTimeout(() => res(staleCopy), STALE_GRACE_MS)),
  ])
}

/** fetch that gives up after `ms`, so a hung mobile connection fails instead of loading forever. */
export async function fetchWithTimeout(url: string, ms = 15000): Promise<Response> {
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), ms)
  try {
    return await fetch(url, { signal: ctl.signal })
  } catch (err) {
    throw ctl.signal.aborted ? new Error('Request timed out') : err
  } finally {
    clearTimeout(timer)
  }
}

function pruneCache() {
  Object.keys(localStorage).filter(k => k.startsWith('c:')).forEach(k => localStorage.removeItem(k))
}
