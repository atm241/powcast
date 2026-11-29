const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export const weekday = (key: string) => WD[new Date(key + 'T12:00:00Z').getUTCDay()]
export const dateLabel = (key: string) => {
  const d = new Date(key + 'T12:00:00Z')
  return `${WD[d.getUTCDay()]} ${d.getUTCMonth() + 1}/${d.getUTCDate()}`
}
export const toF = (c: number | null) => c == null ? '–' : `${Math.round(c * 9 / 5 + 32)}°`
export const ft = (v: number | null) => v == null ? '–' : `${(Math.round(v / 100) * 100).toLocaleString()}′`
export const ago = (t: number) => {
  const m = Math.round((Date.now() - t) / 60e3)
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`
}
