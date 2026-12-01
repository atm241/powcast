import { RESORTS, byId, type Resort } from '../resorts'
import { getForecast } from '../api/openmeteo'
import { getObs, type Obs } from '../api/snotel'
import { dailyTotals, windowTotal, fmtIn, type Day } from '../lib/snow'
import { getFavs, setFavs, getMethod, getRank, setRank, RANKS, beginRender, type Rank } from '../lib/store'
import { esc } from '../lib/charts'
import { weekday, dateLabel, ago } from '../lib/format'

const STEPS = [0.5, 2.5, 5.5, 9.5, 14.5]  // shade thresholds (inches): 1–2, 3–5, 6–9, 10–14, 15+
const shade = (v: number | null) => v == null ? 's0' : `s${STEPS.filter(t => v >= t).length}`

interface Row { r: Resort; days: Day[]; o?: Obs; totals: Record<Rank, number | null>; err?: string; at?: number; stale?: boolean }

export async function dashboard(app: HTMLElement, force = false) {
  const favs = getFavs().map(byId).filter((r): r is Resort => !!r)
  const rank = getRank()
  const current = beginRender()
  app.innerHTML = `
    <header class="top"><span></span><h1>Powcast</h1>
      <button class="icon" id="refresh" aria-label="Refresh">↻</button></header>
    <section id="bet" class="bet skeleton"><p class="muted">Finding the best snow…</p></section>
    <div class="seg small" role="group" aria-label="Rank by">
      ${RANKS.map(k => `<button data-rank="${k.id}" aria-pressed="${k.id === rank}">${k.label}</button>`).join('')}
    </div>
    <section class="panel flush"><div id="grid" class="grid-wrap"><p class="sub pad">Loading forecasts…</p></div></section>
    <div class="legend" aria-hidden="true"><span class="sw obs"></span>observed
      <span class="gap"></span>${['s1', 's2', 's3', 's4', 's5'].map(c => `<span class="sw ${c}"></span>`).join('')} 1 → 15+″ forecast</div>
    <p class="sub" id="status"></p>
    <a class="btn" href="#/edit">Edit resorts</a>
    <p class="foot">Forecasts are for the summit, using the median of ECMWF, GFS, GEM &amp; HRRR for each 6am-to-6am day. Observed snow comes from the nearest SNOTEL station. Tap a resort for details and webcams.</p>`
  app.querySelector('#refresh')!.addEventListener('click', () => dashboard(app, true))
  app.querySelectorAll<HTMLButtonElement>('[data-rank]').forEach(b => b.addEventListener('click', () => { setRank(b.dataset.rank as Rank); dashboard(app) }))
  if (!favs.length) {
    app.querySelector('#grid')!.innerHTML = '<p class="sub pad">No resorts yet: tap Edit resorts.</p>'
    app.querySelector('#bet')!.remove(); return
  }

  const method = getMethod()
  const [forecasts, obs] = await Promise.all([
    Promise.allSettled(favs.map(r => getForecast(r, force))),
    getObs(favs.flatMap(r => r.snotel ? [r.snotel] : []), force).catch(() => null),
  ])
  if (!current()) return

  const rows: Row[] = favs.map((r, i) => {
    const f = forecasts[i]
    const o = r.snotel ? obs?.value[r.snotel.triplet] : undefined
    const blank = { n3: null, n5: null, n10: null, p3: o?.new72 ?? null }
    if (f.status === 'rejected') return { r, days: [], o, totals: blank, err: String(f.reason) }
    const days = dailyTotals(f.value.value.summit, method)
    return {
      r, days, o, at: f.value.fetchedAt, stale: f.value.stale,
      totals: { n3: windowTotal(days, 3).median, n5: windowTotal(days, 5).median, n10: windowTotal(days, 10).median, p3: o?.new72 ?? null },
    }
  }).sort((a, b) => (b.totals[rank] ?? -1) - (a.totals[rank] ?? -1))

  app.querySelector('#bet')!.outerHTML = bestBet(rows)
  app.querySelector('#grid')!.innerHTML = grid(rows, rank)
  app.querySelectorAll<HTMLElement>('tr[data-href]').forEach(tr => tr.addEventListener('click', () => { location.hash = tr.dataset.href! }))

  const times = rows.map(x => x.at).filter((t): t is number => !!t)
  const stale = rows.some(x => x.stale) || obs?.stale
  app.querySelector('#status')!.textContent = times.length
    ? `Updated ${ago(Math.min(...times))}${stale ? ' · offline, showing saved data' : ''}`
    : 'Could not load forecasts.'
}

function bestBet(rows: Row[]) {
  const today = rows.find(x => x.days.length)?.days[0]?.key
  const when = (key: string) => {
    if (key === today) return 'today & tonight'
    const tmrw = new Date(Date.parse(today + 'T12:00:00Z') + 86400e3).toISOString().slice(0, 10)
    return key === tmrw ? 'tomorrow' : dateLabel(key)
  }
  let best: { row: Row; day: Day } | null = null
  for (const row of rows) for (const day of row.days.slice(0, 3)) {
    if (day.median != null && (!best || day.median > best.day.median!)) best = { row, day }
  }
  const recent = [...rows].filter(x => (x.o?.new72 ?? 0) >= 1).sort((a, b) => b.o!.new72! - a.o!.new72!)[0]
  const headline = best && best.day.median! >= 2.5
    ? `<p class="kicker">Best bet · next 3 days</p>
       <a class="bet-main" href="#/r/${best.row.r.id}"><b>${esc(best.row.r.name)}</b>
         <span class="big">${fmtIn(best.day.median)}<small>″</small></span><span class="when">${when(best.day.key)}</span></a>`
    : `<p class="kicker">Next 3 days</p><p class="bet-quiet">No big storms coming for your resorts.</p>`
  const sub = recent ? `<p class="bet-sub">Most fresh snow: <b>${esc(recent.r.name)}</b>, +${fmtIn(recent.o!.new72)}″ in the past 3 days</p>` : ''
  return `<section class="bet">${headline}${sub}</section>`
}

function grid(rows: Row[], rank: Rank) {
  const ref = rows.find(x => x.days.length)?.days ?? []
  const days = ref.slice(0, 10)
  const today = days[0]?.key
  const label = RANKS.find(k => k.id === rank)!.label
  const head = `<tr><th class="name">Resort <span class="muted">· ${label}</span></th><th class="past">Past<br>3d</th>${days.map(d => `<th>${d.key === today ? 'Today' : weekday(d.key)}<br><span class="muted">${+d.key.slice(8)}</span></th>`).join('')}</tr>`
  const body = rows.map(x => {
    const total = x.totals[rank]
    const byKey = new Map(x.days.map(d => [d.key, d.median]))
    const p3 = x.o?.new72 ?? null
    return `<tr data-href="#/r/${x.r.id}" tabindex="0">
      <th class="name" scope="row"><span class="nm">${esc(x.r.name)}</span><span class="tot">${rank === 'p3' && total != null ? '+' : ''}${fmtIn(total)}″ <span class="muted">${x.r.state}</span></span></th>
      <td class="past ${p3 != null && p3 >= 0.5 ? 'obs' : 's0'}">${x.r.snotel ? (p3 != null ? fmtIn(p3) : '–') : ''}</td>
      ${x.err ? `<td class="err" colspan="${days.length}">Forecast failed</td>` : days.map(d => {
        const v = byKey.get(d.key) ?? null
        return `<td class="${shade(v)}">${v != null && v >= 0.5 ? fmtIn(v) : ''}</td>`
      }).join('')}
    </tr>`
  }).join('')
  return `<table class="compare"><thead>${head}</thead><tbody>${body}</tbody></table>`
}

export function editView(app: HTMLElement) {
  beginRender()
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
