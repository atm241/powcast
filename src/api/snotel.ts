import type { Snotel } from '../resorts'
import { cached, fetchWithTimeout } from '../lib/cache'

export interface Obs {
  triplet: string
  depthNow: number | null      // in
  new24: number | null         // in, from depth rise
  new48: number | null         // sum of the last 2 station days' new snow (matches the daily bars)
  new72: number | null         // sum of the last 3 station days
  swe24: number | null         // in of water gained
  swe72: number | null
  lastReading: string | null   // station-local time
  daily: { date: string; depth: number | null; newSnow: number | null }[]  // last 7 station-local days
}

export interface Season {
  snowfall: number | null      // in, sum of daily depth rises since Oct 1 (underestimates: settling)
  swe: number | null
  sweMedian: number | null     // 1991–2020 median for today's date
  pct: number | null           // swe / median
}

type Pt = { date: string; value: number | null }
const API = 'https://wcc.sc.egov.usda.gov/awdbRestApi/services/v1/data'

/** Fetch observations for many stations in one request. */
export async function getObs(stations: Snotel[], force = false) {
  const triplets = [...new Set(stations.map(s => s.triplet))].sort()
  return cached<Record<string, Obs>>(`c:sn2:${triplets.join(',')}`, force ? 0 : 30 * 60e3, async () => {
    if (!triplets.length) return {}
    const end = new Date(Date.now() + 86400e3), begin = new Date(Date.now() - 8 * 86400e3)
    const d = (x: Date) => x.toISOString().slice(0, 10)
    const q = new URLSearchParams({
      stationTriplets: triplets.join(','), elements: 'SNWD,WTEQ', duration: 'HOURLY',
      beginDate: `${d(begin)} 00:00`, endDate: `${d(end)} 00:00`,
    })
    const res = await fetchWithTimeout(`${API}?${q}`)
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
  // Group by station-local day; each day's new snow is the largest rise from the previous day's last reading.
  const byDay = new Map<string, typeof depth>()
  for (const p of depth) {
    const day = p.date.slice(0, 10)
    byDay.set(day, [...(byDay.get(day) ?? []), p])
  }
  const keys = [...byDay.keys()]
  const daily = keys.map((date, i) => {
    const pts = byDay.get(date)!, prev = i ? byDay.get(keys[i - 1])! : []
    const series = prev.length ? [prev[prev.length - 1], ...pts] : pts
    let low = series[0].v, best = 0
    for (const p of series) { low = Math.min(low, p.v); best = Math.max(best, p.v - low) }
    return { date, depth: Math.max(...pts.map(p => p.v)), newSnow: i || prev.length ? Math.round(best * 10) / 10 : null }
  }).slice(-7)
  return {
    triplet,
    depthNow: last ? Math.round(last.v) : null,
    new24: gain(depth, 24), new48: sumDays(daily, 2), new72: sumDays(daily, 3),
    swe24: gain(swe, 24), swe72: gain(swe, 72),
    lastReading: last?.date ?? null,
    daily,
  }
}

/** Season-to-date stats from daily data, with the SWE median for "% of normal". */
export async function getSeason(st: Snotel, force = false) {
  return cached<Season>(`c:ss:${st.triplet}`, force ? 0 : 3 * 3600e3, async () => {
    const now = new Date()
    const year = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1
    const q = new URLSearchParams({
      stationTriplets: st.triplet, elements: 'SNWD,WTEQ', duration: 'DAILY', centralTendencyType: 'MEDIAN',
      beginDate: `${year}-10-01`, endDate: new Date(Date.now() + 86400e3).toISOString().slice(0, 10),
    })
    const res = await fetchWithTimeout(`${API}?${q}`)
    if (!res.ok) throw new Error(`SNOTEL ${res.status}`)
    const [stn] = await res.json()
    const el = (code: string): (Pt & { median?: number })[] =>
      (stn?.data.find((e: any) => e.stationElement.elementCode === code)?.values ?? []).filter((p: Pt) => p.value != null)
    const sd = el('SNWD'), we = el('WTEQ')
    let snowfall = 0
    for (let i = 1; i < sd.length; i++) snowfall += Math.max(0, sd[i].value! - sd[i - 1].value!)
    const last = we[we.length - 1]
    const withMedian = [...we].reverse().find(p => p.median != null)  // today's partial day may lack one
    const swe = last?.value ?? null
    const sweMedian = withMedian?.median ?? null
    const pctBase = withMedian?.value ?? null
    return {
      snowfall: sd.length > 1 ? Math.round(snowfall) : null, swe, sweMedian,
      pct: pctBase != null && sweMedian ? Math.round((pctBase / sweMedian) * 100) : null,
    }
  })
}

function sumDays(daily: Obs['daily'], n: number) {
  const vals = daily.slice(-n).map(d => d.newSnow).filter((v): v is number => v != null)
  return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) * 10) / 10 : null
}
