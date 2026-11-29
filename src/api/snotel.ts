import type { Snotel } from '../resorts'
import { cached } from '../lib/cache'

export interface Obs {
  triplet: string
  depthNow: number | null      // in
  new24: number | null         // in, from depth rise
  new72: number | null
  swe24: number | null         // in of water gained
  swe72: number | null
  lastReading: string | null   // station-local time
  daily: { date: string; depth: number | null }[]  // last 7 days, daily max depth
}

type Pt = { date: string; value: number | null }
const API = 'https://wcc.sc.egov.usda.gov/awdbRestApi/services/v1/data'

/** Fetch observations for many stations in one request. */
export async function getObs(stations: Snotel[], force = false) {
  const triplets = [...new Set(stations.map(s => s.triplet))].sort()
  return cached<Record<string, Obs>>(`c:sn:${triplets.join(',')}`, force ? 0 : 30 * 60e3, async () => {
    if (!triplets.length) return {}
    const end = new Date(Date.now() + 86400e3), begin = new Date(Date.now() - 8 * 86400e3)
    const d = (x: Date) => x.toISOString().slice(0, 10)
    const q = new URLSearchParams({
      stationTriplets: triplets.join(','), elements: 'SNWD,WTEQ', duration: 'HOURLY',
      beginDate: `${d(begin)} 00:00`, endDate: `${d(end)} 00:00`,
    })
    const res = await fetch(`${API}?${q}`)
    if (!res.ok) throw new Error(`SNOTEL ${res.status}`)
    const json: any[] = await res.json()
    const out: Record<string, Obs> = {}
    for (const st of json) {
      const el = (code: string): Pt[] => st.data.find((e: any) => e.stationElement.elementCode === code)?.values ?? []
      out[st.stationTriplet] = summarize(st.stationTriplet, el('SNWD'), el('WTEQ'))
    }
    return out
  })
}

// Snow depth sensors are noisy hour to hour: median-of-3 smooth, drop impossible values.
function smooth(pts: Pt[]): { t: number; date: string; v: number }[] {
  const clean = pts.filter(p => p.value != null && p.value >= 0 && p.value < 400)
    .map(p => ({ t: Date.parse(p.date.replace(' ', 'T') + 'Z'), date: p.date, v: p.value as number }))
  return clean.map((p, i) => {
    const w = clean.slice(Math.max(0, i - 1), i + 2).map(x => x.v).sort((a, b) => a - b)
    return { ...p, v: w[Math.floor(w.length / 2)] }
  })
}

function gain(series: { t: number; v: number }[], hours: number) {
  if (series.length < 2) return null
  const last = series[series.length - 1]
  const win = series.filter(p => p.t >= last.t - hours * 3600e3)
  if (!win.length) return null
  // Largest rise inside the window: compares each point to the lowest point before it.
  let low = win[0].v, best = 0
  for (const p of win) { low = Math.min(low, p.v); best = Math.max(best, p.v - low) }
  return Math.round(best * 10) / 10
}

function summarize(triplet: string, depthRaw: Pt[], sweRaw: Pt[]): Obs {
  const depth = smooth(depthRaw), swe = smooth(sweRaw)
  const last = depth[depth.length - 1] ?? null
  const byDay = new Map<string, number>()
  for (const p of depth) {
    const day = p.date.slice(0, 10)
    byDay.set(day, Math.max(byDay.get(day) ?? 0, p.v))
  }
  const daily = [...byDay.entries()].slice(-7).map(([date, depth]) => ({ date, depth }))
  return {
    triplet,
    depthNow: last ? Math.round(last.v) : null,
    new24: gain(depth, 24), new72: gain(depth, 72),
    swe24: gain(swe, 24), swe72: gain(swe, 72),
    lastReading: last?.date ?? null,
    daily,
  }
}
