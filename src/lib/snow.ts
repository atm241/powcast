import { MODELS, type Forecast, type Hourly, type ModelId } from '../api/openmeteo'

export type Method = 'slr' | 'raw'

/**
 * Snow-to-liquid ratio from air temperature (°C). Colder air means fluffier snow.
 * Open-Meteo's raw snowfall assumes ~7:1, which underestimates mountain powder.
 */
export function slr(tC: number): number {
  const pts: [number, number][] = [[2, 0], [1, 5], [0, 8], [-3, 10], [-6, 13], [-10, 16], [-15, 18], [-20, 16], [-30, 12]]
  if (tC >= pts[0][0]) return 0
  for (let i = 1; i < pts.length; i++) {
    const [t1, r1] = pts[i - 1], [t2, r2] = pts[i]
    if (tC >= t2) return r1 + ((tC - t1) / (t2 - t1)) * (r2 - r1)
  }
  return pts[pts.length - 1][1]
}

export function hourSnow(h: Hourly, i: number, method: Method): number | null {
  if (method === 'raw') return h.snow[i]
  const p = h.precip[i], t = h.tempC[i]
  if (p == null || t == null) return null
  // Rain/snow split still comes from the model: never more than raw-ratio snow says is frozen
  // when it's warm, so a model that calls for rain doesn't become snow.
  const raw = h.snow[i] ?? 0
  if (raw === 0 && t > 0.5) return 0
  return p * slr(t)
}

export interface Day {
  key: string          // YYYY-MM-DD: snow from 6am that day to 6am the next (OpenSnow's convention)
  perModel: Partial<Record<ModelId, number>>
  median: number | null
  min: number | null
  max: number | null
  lowTempC: number | null
  highTempC: number | null
  maxGust: number | null
  freezeMinFt: number | null
  freezeMaxFt: number | null
}

const SIX = 7 * 3600e3 // hour-ending time minus 7h → day of the 6am-6am window

export function dayKey(time: string) {
  return new Date(Date.parse(time + ':00Z') - SIX).toISOString().slice(0, 10)
}

/** Local "now" as an ISO string comparable to Open-Meteo's local times. */
export function localNow(utcOffsetSec: number) {
  return new Date(Date.now() + utcOffsetSec * 1000).toISOString().slice(0, 16)
}

export function dailyTotals(f: Forecast, method: Method): Day[] {
  const now = localNow(f.utcOffsetSec)
  const sums = new Map<string, Partial<Record<ModelId, { s: number; n: number; nulls: number }>>>()
  const wx = new Map<string, { lo: number[]; hi: number[]; gust: number[]; fz: number[] }>()
  const any = Object.values(f.models)[0]
  if (!any) return []

  for (const [id, h] of Object.entries(f.models) as [ModelId, Hourly][]) {
    h.time.forEach((t, i) => {
      if (t <= now) return
      const k = dayKey(t)
      const day = sums.get(k) ?? {}
      const acc = day[id] ?? { s: 0, n: 0, nulls: 0 }
      const v = hourSnow(h, i, method)
      if (v == null) acc.nulls++; else { acc.s += v; acc.n++ }
      day[id] = acc; sums.set(k, day)
      const w = wx.get(k) ?? { lo: [], hi: [], gust: [], fz: [] }
      if (h.tempC[i] != null) { w.lo.push(h.tempC[i]!); w.hi.push(h.tempC[i]!) }
      if (h.gust[i] != null) w.gust.push(h.gust[i]!)
      if (h.freezeFt[i] != null) w.fz.push(h.freezeFt[i]!)
      wx.set(k, w)
    })
  }

  return [...sums.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([key, models]) => {
    const perModel: Day['perModel'] = {}
    for (const [id, acc] of Object.entries(models) as [ModelId, { s: number; n: number; nulls: number }][]) {
      // A model counts for a day only if it covers (nearly) all of that day's hours.
      if (acc.n > 0 && acc.nulls <= 1) perModel[id] = acc.s
    }
    const vals = Object.values(perModel) as number[]
    const w = wx.get(key)!
    return {
      key, perModel,
      median: median(vals), min: vals.length ? Math.min(...vals) : null, max: vals.length ? Math.max(...vals) : null,
      lowTempC: w.lo.length ? Math.min(...w.lo) : null, highTempC: w.hi.length ? Math.max(...w.hi) : null,
      maxGust: w.gust.length ? Math.max(...w.gust) : null,
      freezeMinFt: w.fz.length ? Math.min(...w.fz) : null, freezeMaxFt: w.fz.length ? Math.max(...w.fz) : null,
    }
  })
}

/** Median (and range) of each model's total over the first n days; only models covering all n days. */
export function windowTotal(days: Day[], n: number) {
  const win = days.slice(0, n)
  const totals = MODELS.map(m => m.id)
    .filter(id => win.length && win.every(d => d.perModel[id] != null))
    .map(id => win.reduce((s, d) => s + d.perModel[id]!, 0))
  return { median: median(totals), min: totals.length ? Math.min(...totals) : null, max: totals.length ? Math.max(...totals) : null, n: totals.length }
}

export function median(xs: number[]): number | null {
  if (!xs.length) return null
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

export const fmtIn = (v: number | null | undefined) =>
  v == null ? '–' : v < 0.5 ? (v > 0.05 ? '<1' : '0') : `${Math.round(v)}`

export interface Block {
  start: string              // local ISO of the block's first hour
  median: number | null      // snow in the block, median across models
  tempC: number | null       // median of block-mean temps
  gust: number | null        // max gust across models
  snowLevelFt: number | null // median freezing level − 1,000 ft
}

/** Snow timing: `size`-hour blocks over the next `hours`, median across models. */
export function blocks(f: Forecast, method: Method, hours = 72, size = 3): Block[] {
  const now = localNow(f.utcOffsetSec)
  const entries = Object.values(f.models) as Hourly[]
  if (!entries.length) return []
  const t0 = entries[0].time.findIndex(t => t > now)
  if (t0 < 0) return []
  const out: Block[] = []
  for (let s = t0; s + size <= t0 + hours && s + size <= entries[0].time.length; s += size) {
    const snows: number[] = [], temps: number[] = [], gusts: number[] = [], fz: number[] = []
    for (const h of entries) {
      let sum = 0, ok = true, tsum = 0, tn = 0
      for (let i = s; i < s + size; i++) {
        const v = hourSnow(h, i, method)
        if (v == null) { ok = false; break }
        sum += v
        if (h.tempC[i] != null) { tsum += h.tempC[i]!; tn++ }
        if (h.gust[i] != null) gusts.push(h.gust[i]!)
        if (h.freezeFt[i] != null) fz.push(h.freezeFt[i]!)
      }
      if (ok) { snows.push(sum); if (tn) temps.push(tsum / tn) }
    }
    const fzm = median(fz)
    // Hour-ending times: the block covers the hour before its first timestamp.
    out.push({
      start: entries[0].time[s], median: median(snows), tempC: median(temps),
      gust: gusts.length ? Math.max(...gusts) : null, snowLevelFt: fzm == null ? null : Math.max(0, fzm - 1000),
    })
  }
  return out
}

/** Median across models of total snow in the next n hours (models must cover all n). */
export function nextHours(f: Forecast, method: Method, n: number) {
  const now = localNow(f.utcOffsetSec)
  const totals: number[] = []
  for (const h of Object.values(f.models) as Hourly[]) {
    const t0 = h.time.findIndex(t => t > now)
    if (t0 < 0 || t0 + n > h.time.length) continue
    let sum = 0, ok = true
    for (let i = t0; i < t0 + n; i++) { const v = hourSnow(h, i, method); if (v == null) { ok = false; break } sum += v }
    if (ok) totals.push(sum)
  }
  return median(totals)
}
