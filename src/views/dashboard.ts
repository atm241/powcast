import { RESORTS, byId, type Resort } from '../resorts'
import { getForecast } from '../api/openmeteo'
import { getObs, type Obs } from '../api/snotel'
import { dailyTotals, windowTotal, fmtIn, type Day } from '../lib/snow'
import { getFavs, setFavs, getMethod, getRank, setRank, RANKS, type Rank } from '../lib/store'
import { columns, esc, type Col } from '../lib/charts'
import { weekday, ago } from '../lib/format'

export async function dashboard(app: HTMLElement, force = false) {
  const favs = getFavs().map(byId).filter((r): r is Resort => !!r)
  const rank = getRank()
  app.innerHTML = `
    <header class="top"><h1>Powcast</h1>
      <button class="icon" id="refresh" aria-label="Refresh">↻</button></header>
    <div class="seg small" role="group" aria-label="Rank by">
      ${RANKS.map(k => `<button data-rank="${k.id}" aria-pressed="${k.id === rank}">${k.label}</button>`).join('')}
    </div>
    <p class="sub" id="status">Loading forecasts…</p>
    <div id="cards">${favs.map(r => `<a class="card skeleton" href="#/r/${r.id}"><div class="row"><div><h2>${esc(r.name)}</h2><span class="muted">${r.state}</span></div></div></a>`).join('')}</div>
    <a class="btn" href="#/edit">Edit resorts</a>
    <p class="foot">Grey bars: snow measured at the nearest SNOTEL station. Blue bars: summit forecast, the median of ECMWF, GFS, GEM &amp; HRRR, for 6am-to-6am days.</p>`
  app.querySelector('#refresh')!.addEventListener('click', () => dashboard(app, true))
  app.querySelectorAll<HTMLButtonElement>('[data-rank]').forEach(b => b.addEventListener('click', () => { setRank(b.dataset.rank as Rank); dashboard(app) }))
  if (!favs.length) { app.querySelector('#status')!.textContent = 'No resorts yet: tap Edit resorts.'; return }

  const method = getMethod()
  const [forecasts, obs] = await Promise.all([
    Promise.allSettled(favs.map(r => getForecast(r, force))),
    getObs(favs.flatMap(r => r.snotel ? [r.snotel] : []), force).catch(() => null),
  ])

  const rows = favs.map((r, i) => {
    const f = forecasts[i]
    const o = r.snotel ? obs?.value[r.snotel.triplet] : undefined
    if (f.status === 'rejected') return { score: -1, html: errCard(r, String(f.reason)) }
    const days = dailyTotals(f.value.value.summit, method)
    const totals = { n3: windowTotal(days, 3).median, n5: windowTotal(days, 5).median, n10: windowTotal(days, 10).median, p3: o?.new72 ?? null }
    return { score: totals[rank] ?? -0.5, html: card(r, days, totals, rank, o), at: f.value.fetchedAt, stale: f.value.stale }
  }).sort((a, b) => b.score - a.score)

  app.querySelector('#cards')!.innerHTML = rows.map(x => x.html).join('')
  const times = rows.map(x => x.at).filter((t): t is number => !!t)
  const stale = rows.some(x => x.stale) || obs?.stale
  const long = RANKS.find(k => k.id === rank)!.long
  app.querySelector('#status')!.textContent = times.length
    ? `Updated ${ago(Math.min(...times))}${stale ? ' · offline, showing saved data' : ''} · ranked by ${long}`
    : 'Could not load forecasts.'
}

function card(r: Resort, days: Day[], totals: Record<Rank, number | null>, rank: Rank, o?: Obs) {
  const long = RANKS.find(k => k.id === rank)!.long
  const today = days[0]?.key
  // Observed: last 3 station days (today so far is the last one), then 7 forecast days.
  const past: Col[] = (o?.daily ?? []).slice(-3).map(d => ({
    label: d.date === today ? 'Tdy' : weekday(d.date), value: d.newSnow, obs: true,
  }))
  const fc: Col[] = days.slice(0, 7).map((d, i) => ({ label: i === 0 && d.key === today ? 'Now' : weekday(d.key), value: d.median }))
  const chip = rank === 'p3'
    ? `<span class="chip">next 5 days ${fmtIn(totals.n5)}″</span>`
    : !r.snotel ? '' : o
      ? `<span class="chip" title="${esc(r.snotel.name)} SNOTEL">past 3 days ${o.new72 != null ? '+' + fmtIn(o.new72) : '–'}″ · depth ${o.depthNow ?? '–'}″</span>`
      : `<span class="chip">SNOTEL unavailable</span>`
  return `<a class="card" href="#/r/${r.id}">
    <div class="row">
      <div><h2>${esc(r.name)}</h2><span class="muted">${r.state} · ${r.summitFt.toLocaleString()}′</span><br>${chip}</div>
      <div class="hero"><b>${rank === 'p3' && totals.p3 != null ? '+' : ''}${fmtIn(totals[rank])}<small>″</small></b><span class="muted">${long}</span></div>
    </div>
    ${columns([...past, ...fc], { height: 78, grid: false, tips: false })}
  </a>`
}

function errCard(r: Resort, err: string) {
  return `<a class="card" href="#/r/${r.id}"><div class="row"><div><h2>${esc(r.name)}</h2><span class="muted">${r.state}</span></div></div><p class="err">${esc(err)}</p></a>`
}

export function editView(app: HTMLElement) {
  const favs = new Set(getFavs())
  const states = [...new Set(RESORTS.map(r => r.state))]
  app.innerHTML = `
    <header class="top"><a class="icon" href="#/" aria-label="Back">‹</a><h1>Your resorts</h1><span></span></header>
    ${states.map(s => `<h3 class="group">${s}</h3><div class="list">${RESORTS.filter(r => r.state === s).map(r => `
      <label class="item"><span>${esc(r.name)}${r.snotel ? '' : ' <span class="muted">(no SNOTEL)</span>'}</span>
        <input type="checkbox" data-id="${r.id}" ${favs.has(r.id) ? 'checked' : ''}></label>`).join('')}</div>`).join('')}`
  app.querySelectorAll<HTMLInputElement>('input[data-id]').forEach(cb => cb.addEventListener('change', () => {
    const cur = getFavs().filter(id => id !== cb.dataset.id)
    setFavs(cb.checked ? [...cur, cb.dataset.id!] : cur)
  }))
}
