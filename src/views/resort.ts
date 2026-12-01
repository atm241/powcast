import { byId, type Resort } from '../resorts'
import { getForecast, MODELS } from '../api/openmeteo'
import { getObs, getSeason } from '../api/snotel'
import { dailyTotals, windowTotal, blocks, nextHours, fmtIn, type Method, type Block } from '../lib/snow'
import { getMethod, setMethod, isFav, toggleFav, beginRender } from '../lib/store'
import { columns, esc } from '../lib/charts'
import { weekday, dateLabel, toF, ft, ago } from '../lib/format'

let elev: 'summit' | 'base' = 'summit'

export async function resortView(app: HTMLElement, id: string, force = false) {
  const r = byId(id)
  if (!r) { app.innerHTML = '<p class="sub">Unknown resort. <a href="#/">Back</a></p>'; return }
  const method = getMethod()
  const current = beginRender()
  app.innerHTML = `
    <header class="top"><a class="icon" href="#/" aria-label="Back">‹</a><h1>${esc(r.name)}</h1>
      <button class="icon star" id="fav" aria-label="Favorite" aria-pressed="${isFav(r.id)}">${isFav(r.id) ? '★' : '☆'}</button></header>
    <p class="sub center">${r.state} · ${r.baseFt.toLocaleString()}′ – ${r.summitFt.toLocaleString()}′</p>
    <nav class="actions">
      <a class="pill primary" href="${r.cams}" target="_blank" rel="noopener">📷 Webcams</a>
      <a class="pill" href="https://forecast.weather.gov/MapClick.php?lat=${r.lat}&lon=${r.lon}" target="_blank" rel="noopener">NWS forecast</a>
      <a class="pill" href="https://avalanche.org/" target="_blank" rel="noopener">Avalanche</a>
    </nav>
    <div class="seg" role="group" aria-label="Elevation">
      <button data-elev="summit" aria-pressed="${elev === 'summit'}">Summit ${r.summitFt.toLocaleString()}′</button>
      <button data-elev="base" aria-pressed="${elev === 'base'}">Base ${r.baseFt.toLocaleString()}′</button>
    </div>
    <div id="body"><p class="sub">Loading…</p></div>`
  app.querySelector('#fav')!.addEventListener('click', () => { toggleFav(r.id); resortView(app, id) })
  app.querySelectorAll<HTMLButtonElement>('[data-elev]').forEach(b => b.addEventListener('click', () => { elev = b.dataset.elev as any; resortView(app, id) }))

  const [fc, obs, season] = await Promise.all([
    getForecast(r, force).catch(e => e as Error),
    r.snotel ? getObs([r.snotel], force).catch(() => null) : Promise.resolve(null),
    r.snotel ? getSeason(r.snotel, force).then(x => x.value).catch(() => null) : Promise.resolve(null),
  ])
  if (!current()) return
  const body = app.querySelector('#body')!
  if (fc instanceof Error) { body.innerHTML = `<p class="err">Forecast failed: ${esc(fc.message)}</p>`; return }

  const f = fc.value[elev]
  const days = dailyTotals(f, method)
  const t5 = windowTotal(days, 5), t10 = windowTotal(days, 10)
  const n24 = nextHours(f, method, 24)
  const avail = MODELS.filter(m => f.models[m.id])
  const o = r.snotel && obs ? obs.value[r.snotel.triplet] : undefined
  const range = (t: ReturnType<typeof windowTotal>) => t.min != null && t.max != null && t.max - t.min >= 1 ? `models ${fmtIn(t.min)}–${fmtIn(t.max)}″` : 'models agree'

  const tiles = [
    tile('Next 24 h', fmtIn(n24), '″', 'forecast'),
    tile('Next 5 days', fmtIn(t5.median), '″', range(t5)),
    o ? tile('Past 3 days', o.new72 != null ? '+' + fmtIn(o.new72) : '–', '″', `last 24 h +${fmtIn(o.new24)}″`, true)
      : tile('Next 10 days', fmtIn(t10.median), '″', range(t10)),
    o ? tile('Snow depth', `${o.depthNow ?? '–'}`, '″', season?.pct != null ? `${season.pct}% of normal snowpack` : 'at the SNOTEL station', true)
      : tile('Observed', '–', '', 'no SNOTEL station nearby', true),
  ]

  body.innerHTML = `
    <section class="tiles">${tiles.join('')}</section>

    <section class="panel">
      <h3>Snow timing <span class="muted">· next 3 days, 3-hour blocks</span></h3>
      ${timing(blocks(f, method, 72, 3))}
      <p class="foot">Shaded columns are night (6pm–6am). Tap a bar for temperature, wind and snow level.</p>
    </section>

    <section class="panel">
      <h3>10-day forecast <span class="muted">· median, line shows model spread</span></h3>
      ${columns(days.slice(0, 10).map(d => ({
        label: weekday(d.key), value: d.median, lo: d.min, hi: d.max,
        tip: `${dateLabel(d.key)}, 6am → 6am\n` + avail.map(m => `${m.label}: ${d.perModel[m.id] != null ? fmtIn(d.perModel[m.id]) + '″' : '–'}`).join('\n'),
      })))}
      <div class="seg small" role="group" aria-label="Snow ratio">
        <button data-method="slr" aria-pressed="${method === 'slr'}">Temp-based ratio</button>
        <button data-method="raw" aria-pressed="${method === 'raw'}">Model raw (~7:1)</button>
      </div>
    </section>

    ${r.snotel ? observed(r, o, season) : ''}

    <details class="panel">
      <summary><h3>By model</h3><span class="muted">ECMWF · GFS · GEM · HRRR</span></summary>
      <div class="scroll"><table>
        <thead><tr><th>Day</th>${avail.map(m => `<th><i class="sw" style="background:var(--m-${m.id})"></i>${m.label}</th>`).join('')}<th>Median</th></tr></thead>
        <tbody>${days.slice(0, 10).map(d => `<tr><td>${dateLabel(d.key)}</td>${avail.map(m => `<td>${d.perModel[m.id] != null ? fmtIn(d.perModel[m.id]) : ''}</td>`).join('')}<td><b>${fmtIn(d.median)}</b></td></tr>`).join('')}</tbody>
      </table></div>
      <p class="foot">Inches of snow at ${f.elevFt.toLocaleString()}′. HRRR only runs about 48 h ahead.</p>
    </details>

    <details class="panel">
      <summary><h3>Weather</h3><span class="muted">temps · wind · snow level</span></summary>
      <div class="scroll"><table>
        <thead><tr><th>Day</th><th>Low/High</th><th>Max gust</th><th>Snow level*</th></tr></thead>
        <tbody>${days.slice(0, 10).map(d => `<tr><td>${dateLabel(d.key)}</td><td>${toF(d.lowTempC)} / ${toF(d.highTempC)}</td><td>${d.maxGust != null ? Math.round(d.maxGust) + ' mph' : '–'}</td><td>${snowLevel(d.freezeMinFt, d.freezeMaxFt, f.elevFt)}</td></tr>`).join('')}</tbody>
      </table></div>
      <p class="foot">*Snow level ≈ freezing level − 1,000′, the rough elevation where rain turns to snow. 🌧 means it reaches above ${f.elevFt.toLocaleString()}′, so rain or wet snow is possible here.</p>
    </details>

    <p class="foot center">Forecast updated ${ago(fc.fetchedAt)}${fc.stale ? ' · offline, showing saved data' : ''} · <button class="link" id="reload">Refresh</button></p>`

  body.querySelectorAll<HTMLButtonElement>('[data-method]').forEach(b => b.addEventListener('click', () => { setMethod(b.dataset.method as Method); resortView(app, id) }))
  body.querySelector('#reload')!.addEventListener('click', () => resortView(app, id, true))
}

function tile(label: string, value: string, unit: string, sub: string, obs = false) {
  return `<div class="tile${obs ? ' obs' : ''}"><span class="lbl">${label}</span><b>${value}<small>${unit}</small></b><span class="muted">${esc(sub)}</span></div>`
}

const hourLabel = (h: number) => h === 0 ? '12a' : h === 12 ? '12p' : h < 12 ? `${h}a` : `${h - 12}p`

function timing(bs: Block[]) {
  if (!bs.length) return '<p class="sub">No hourly data.</p>'
  return columns(bs.map(b => {
    const d = new Date(Date.parse(b.start + ':00Z') - 3600e3)  // hour-ending → block start
    const h = d.getUTCHours(), key = d.toISOString().slice(0, 10)
    const end = (h + 3) % 24
    return {
      label: h < 3 ? weekday(key) : h >= 12 && h < 15 ? '12p' : '',
      value: b.median, shade: h >= 18 || h < 6,
      tip: `${weekday(key)} ${hourLabel(h)}–${hourLabel(end)}\nSnow: ${b.median != null ? (b.median < 0.05 ? '0' : b.median.toFixed(1)) + '″' : '–'}\nTemp: ${toF(b.tempC)}F · gusts ${b.gust != null ? Math.round(b.gust) + ' mph' : '–'}\nSnow level: ${ft(b.snowLevelFt)}`,
    }
  }), { height: 120, values: false, grid: true })
}

function observed(r: Resort, o: Awaited<ReturnType<typeof getObs>>['value'][string] | undefined, season: Awaited<ReturnType<typeof getSeason>>['value'] | null) {
  return `<section class="panel">
    <h3>Observed <span class="muted">· ${esc(r.snotel!.name)} SNOTEL, ${r.snotel!.elevFt.toLocaleString()}′</span></h3>
    ${o ? `
      ${columns(o.daily.map(d => ({
        label: weekday(d.date), value: d.newSnow, obs: true,
        tip: `${dateLabel(d.date)}\nNew snow: ${d.newSnow != null ? fmtIn(d.newSnow) + '″' : '–'}\nDepth: ${d.depth ?? '–'}″`,
      })), { height: 110, grid: false })}
      ${season ? `<p class="season">Season so far: <b>≈${season.snowfall ?? '–'}″</b> snowfall${season.pct != null ? ` · snowpack <b>${season.pct}%</b> of normal` : ''}</p>` : ''}
      <p class="foot">New snow by day for the last week, estimated from the rise in depth (settling makes it read a little low). Last reading ${esc(o.lastReading ?? '–')}, station time.
        <a href="https://wcc.sc.egov.usda.gov/nwcc/site?sitenum=${r.snotel!.triplet.split(':')[0]}" target="_blank" rel="noopener">Station page ↗</a></p>`
    : '<p class="err">SNOTEL data unavailable right now.</p>'}
  </section>`
}

function snowLevel(minFt: number | null, maxFt: number | null, elevFt: number) {
  if (minFt == null || maxFt == null) return '–'
  const lo = Math.max(0, minFt - 1000), hi = Math.max(0, maxFt - 1000)
  return `${hi > elevFt ? '🌧 ' : ''}${ft(lo)}–${ft(hi)}`
}
