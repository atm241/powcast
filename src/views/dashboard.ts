import { RESORTS, byId, type Resort } from '../resorts'
import { getForecast } from '../api/openmeteo'
import { getObs, type Obs } from '../api/snotel'
import { dailyTotals, windowTotal, fmtIn } from '../lib/snow'
import { getFavs, setFavs, getMethod } from '../lib/store'
import { columns, esc } from '../lib/charts'
import { weekday, ago } from '../lib/format'

export async function dashboard(app: HTMLElement, force = false) {
  const favs = getFavs().map(byId).filter((r): r is Resort => !!r)
  app.innerHTML = `
    <header class="top"><h1>Powcast</h1>
      <button class="icon" id="refresh" aria-label="Refresh">↻</button></header>
    <p class="sub" id="status">Loading forecasts…</p>
    <div id="cards">${favs.map(r => `<a class="card skeleton" href="#/r/${r.id}"><div class="row"><div><h2>${esc(r.name)}</h2><span class="muted">${r.state}</span></div></div></a>`).join('')}</div>
    <a class="btn" href="#/edit">Edit resorts</a>
    <p class="foot">Summit forecasts. Each number is the median of ECMWF, GFS, GEM &amp; HRRR. A "day" runs 6am to 6am.</p>`
  app.querySelector('#refresh')!.addEventListener('click', () => dashboard(app, true))
  if (!favs.length) { app.querySelector('#status')!.textContent = 'No resorts yet: tap Edit resorts.'; return }

  const method = getMethod()
  const [forecasts, obs] = await Promise.all([
    Promise.allSettled(favs.map(r => getForecast(r, force))),
    getObs(favs.flatMap(r => r.snotel ? [r.snotel] : []), force).catch(() => null),
  ])

  const rows = favs.map((r, i) => {
    const f = forecasts[i]
    if (f.status === 'rejected') return { r, total: -1, html: card(r, null, obs?.value[r.snotel?.triplet ?? ''], String(f.reason)) }
    const days = dailyTotals(f.value.value.summit, method)
    const t5 = windowTotal(days, 5)
    return { r, total: t5.median ?? 0, html: card(r, { days, t5 }, obs?.value[r.snotel?.triplet ?? '']) , at: f.value.fetchedAt, stale: f.value.stale }
  }).sort((a, b) => b.total - a.total)

  app.querySelector('#cards')!.innerHTML = rows.map(x => x.html).join('')
  const times = rows.map(x => x.at).filter((t): t is number => !!t)
  const stale = rows.some(x => x.stale) || obs?.stale
  app.querySelector('#status')!.textContent = times.length
    ? `Updated ${ago(Math.min(...times))}${stale ? ' · offline, showing saved data' : ''} · ranked by 5-day snow`
    : 'Could not load forecasts.'
}

function card(r: Resort, f: { days: ReturnType<typeof dailyTotals>; t5: ReturnType<typeof windowTotal> } | null, o?: Obs, err?: string) {
  const obsChip = !r.snotel ? '' : o
    ? `<span class="chip" title="${esc(r.snotel.name)} SNOTEL">24h ${o.new24 != null ? '+' + fmtIn(o.new24) + '″' : '–'} · depth ${o.depthNow ?? '–'}″</span>`
    : `<span class="chip">SNOTEL unavailable</span>`
  if (!f) return `<a class="card" href="#/r/${r.id}"><div class="row"><div><h2>${esc(r.name)}</h2><span class="muted">${r.state}</span></div></div><p class="err">${esc(err ?? '')}</p></a>`
  const ten = f.days.slice(0, 10)
  return `<a class="card" href="#/r/${r.id}">
    <div class="row">
      <div><h2>${esc(r.name)}</h2><span class="muted">${r.state} · ${r.summitFt.toLocaleString()}′</span> ${obsChip}</div>
      <div class="hero"><b>${fmtIn(f.t5.median)}<small>″</small></b><span class="muted">next 5 days</span></div>
    </div>
    ${columns(ten.map(d => ({ label: weekday(d.key), value: d.median, tip: '' })), { height: 46, labels: false, mini: true })}
    <div class="minilabels">${ten.map(d => `<span>${weekday(d.key)[0]}</span>`).join('')}</div>
  </a>`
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
