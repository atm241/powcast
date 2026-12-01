import type { Resort } from '../resorts'
import { cached, fetchWithTimeout } from '../lib/cache'

export const MODELS = [
  { id: 'ecmwf_ifs025', label: 'ECMWF' },
  { id: 'gfs_seamless', label: 'GFS' },
  { id: 'gem_seamless', label: 'GEM' },
  { id: 'ncep_hrrr_conus', label: 'HRRR' }, // ~48h only
] as const
export type ModelId = typeof MODELS[number]['id']

export interface Hourly {
  time: string[]                    // local ISO, hour-ending
  snow: (number | null)[]           // model snowfall, inches
  precip: (number | null)[]         // liquid, inches
  tempC: (number | null)[]
  freezeFt: (number | null)[]
  wind: (number | null)[]           // mph
  gust: (number | null)[]
}
export interface Forecast {
  elevFt: number
  utcOffsetSec: number
  models: Partial<Record<ModelId, Hourly>>
}
export interface ResortForecast { summit: Forecast; base: Forecast }

const VARS = ['snowfall', 'precipitation', 'temperature_2m', 'freezing_level_height', 'wind_speed_10m', 'wind_gusts_10m']
const FT = 3.28084
// Bump when the cached shape or units change, so old cached forecasts are ignored.
const V = 2

export async function getForecast(r: Resort, force = false) {
  return cached<ResortForecast>(`c:om${V}:${r.id}`, force ? 0 : 30 * 60e3, async () => {
    const elevM = [r.summitFt, r.baseFt].map(f => Math.round(f / FT))
    const q = new URLSearchParams({
      latitude: `${r.lat},${r.lat}`,
      longitude: `${r.lon},${r.lon}`,
      elevation: elevM.join(','),
      hourly: VARS.join(','),
      models: MODELS.map(m => m.id).join(','),
      forecast_days: '10',
      timezone: 'auto',
      precipitation_unit: 'inch',
      wind_speed_unit: 'mph',
    })
    const res = await fetchWithTimeout(`https://api.open-meteo.com/v1/forecast?${q}`)
    if (!res.ok) throw new Error(`Open-Meteo ${res.status}`)
    const json = await res.json()
    const [summit, base] = (Array.isArray(json) ? json : [json]).map((loc: any, i: number) => parse(loc, [r.summitFt, r.baseFt][i]))
    return { summit, base }
  })
}

function parse(loc: any, elevFt: number): Forecast {
  const h = loc.hourly
  const models: Forecast['models'] = {}
  for (const { id } of MODELS) {
    const snow = h[`snowfall_${id}`]
    if (!snow || snow.every((v: number | null) => v == null)) continue
    // Length units follow precipitation_unit: freezing level comes back in ft when we ask for inches.
    const fz = loc.hourly_units?.[`freezing_level_height_${id}`] === 'm' ? FT : 1
    models[id] = {
      time: h.time,
      snow,
      precip: h[`precipitation_${id}`],
      tempC: h[`temperature_2m_${id}`],
      freezeFt: (h[`freezing_level_height_${id}`] ?? h.time.map(() => null)).map((v: number | null) => v == null ? null : v * fz),
      wind: h[`wind_speed_10m_${id}`],
      gust: h[`wind_gusts_10m_${id}`],
    }
  }
  return { elevFt, utcOffsetSec: loc.utc_offset_seconds, models }
}
