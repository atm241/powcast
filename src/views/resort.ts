import { byId } from '../resorts'
import { getForecast, MODELS } from '../api/openmeteo'
import { getObs, getSeason } from '../api/snotel'
import { dailyTotals, windowTotal, fmtIn, type Method } from '../lib/snow'
import { getMethod, setMethod, isFav, toggleFav } from '../lib/store'
import { columns, esc } from '../lib/charts'
import { weekday, dateLabel, toF, ft, ago } from '../lib/format'

let elev: 'summit' | 'base' = 'summit'

export async function resortView(app: HTMLElement, id: string, force = false) {
  const r = byId(id)
  if (!r) { app.innerHTML = '<p class="sub">Unknown resort. <a href="#/">Back</a></p>'; return }
  const method = getMethod()
  app.innerHTML = `
    <header class="top"><a class="icon" href="#/" aria-label="Back">‹</a><h1>${esc(r.name)}</h1>
      <button class="icon star" id="fav" aria-label="Favorite" aria-pressed="${isFav(r.id)}">${isFav(r.id) ? '★' : '☆'}</button></header>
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
  const body = app.querySelector('#body')!
  if (fc instanceof Error) { body.innerHTML = `<p class="err">Forecast failed: ${esc(fc.message)}</p>`; return }

  const f = fc.value[elev]
  const days = dailyTotals(f, method)
  const t3 = windowTotal(days, 3), t5 = windowTotal(days, 5), t10 = windowTotal(days, 10)
  const avail = MODELS.filter(m => f.models[m.id])
  const range = (t: ReturnType<typeof windowTotal>) => t.min != null && t.max != null && t.max - t.min >= 1 ? `${fmtIn(t.min)}–${fmtIn(t.max)}″` : ''

  const o = r.snotel && obs ? obs.value[r.snotel.triplet] : undefined

  body.innerHTML = `
    <section class="heroes">
      ${[['3 days', t3], ['5 days', t5], ['10 days', t10]].map(([l, t]: any) => `
        <div><b>${fmtIn(t.median)}<small>″</small></b><span>${l}</span><span class="muted">${range(t) || '&nbsp;'}</span></div>`).join('')}
    </section>

    <section class="panel">
      <h3>Daily snow <span class="muted">· median, line shows model spread</span></h3>
      ${columns(days.slice(0, 10).map(d => ({
        label: weekday(d.key), value: d.median, lo: d.min, hi: d.max,
        tip: `${dateLabel(d.key)} 6am → 6am\n` + avail.map(m => `${m.label}: ${d.perModel[m.id] != null ? fmtIn(d.perModel[m.id]) + '″' : '–'}`).join('\n'),
      })))}
      <div class="seg small" role="group" aria-label="Snow ratio">
        <button data-method="slr" aria-pressed="${method === 'slr'}">Temp-based ratio</button>
        <button data-method="raw" aria-pressed="${method === 'raw'}">Model raw (~7:1)</button>
      </div>
    </section>

    <section class="panel">
      <h3>By model</h3>
      <div class="scroll"><table>
        <thead><tr><th>Day</th>${avail.map(m => `<th><i class="sw" style="background:var(--m-${m.id})"></i>${m.label}</th>`).join('')}<th>Median</th></tr></thead>
        <tbody>${days.slice(0, 10).map(d => `<tr><td>${dateLabel(d.key)}</td>${avail.map(m => `<td>${d.perModel[m.id] != null ? fmtIn(d.perModel[m.id]) : ''}</td>`).join('')}<td><b>${fmtIn(d.median)}</b></td></tr>`).join('')}</tbody>
      </table></div>
      <p class="foot">Inches of snow at ${f.elevFt.toLocaleString()}′. HRRR only runs about 48 h ahead.</p>
    </section>

    <section class="panel">
      <h3>Weather <span class="muted">· across all models</span></h3>
      <div class="scroll"><table>
        <thead><tr><th>Day</th><th>Low/High</th><th>Max gust</th><th>Snow level*</th></tr></thead>
        <tbody>${days.slice(0, 10).map(d => `<tr><td>${dateLabel(d.key)}</td><td>${toF(d.lowTempC)} / ${toF(d.highTempC)}</td><td>${d.maxGust != null ? Math.round(d.maxGust) + ' mph' : '–'}</td><td>${snowLevel(d.freezeMinFt, d.freezeMaxFt, f.elevFt)}</td></tr>`).join('')}</tbody>
      </table></div>
      <p class="foot">*Snow level ≈ freezing level − 1,000′, the rough elevation where rain turns to snow. 🌧 means it reaches above ${f.elevFt.toLocaleString()}′, so rain or wet snow is possible here.</p>
    </section>

    ${r.snotel ? `<section class="panel">
      <h3>Observed <span class="muted">· ${esc(r.snotel.name)} SNOTEL, ${r.snotel.elevFt.toLocaleString()}′</span></h3>
      ${o ? `
        <div class="obs">
          <div><b>${o.new24 != null ? '+' + fmtIn(o.new24) : '–'}″</b><span>24 h</span></div>
          <div><b>${o.new48 != null ? '+' + fmtIn(o.new48) : '–'}″</b><span>48 h</span></div>
          <div><b>${o.new72 != null ? '+' + fmtIn(o.new72) : '–'}″</b><span>72 h</span></div>
          <div><b>${o.depthNow ?? '–'}″</b><span>depth</span></div>
        </div>
        ${season ? `<p class="season">Season so far: <b>≈${season.snowfall ?? '–'}″</b> snowfall${season.pct != null ? ` · snowpack <b>${season.pct}%</b> of normal` : ''}</p>` : ''}
        <h4>New snow by day, last 7 days</h4>
        ${columns(o.daily.map(d => ({
          label: weekday(d.date), value: d.newSnow, obs: true,
          tip: `${dateLabel(d.date)}\nNew snow: ${d.newSnow != null ? fmtIn(d.newSnow) + '″' : '–'}\nDepth: ${d.depth ?? '–'}″`,
        })), { height: 110, grid: false })}
        <p class="foot">Last reading ${esc(o.lastReading ?? '–')} (station time). New snow is estimated from the rise in depth, and settling makes it read a little low.${season?.swe != null ? ` Snow water equivalent (SWE) is ${season.swe}″${season.sweMedian != null ? `, against a median of ${season.sweMedian}″ for this date` : ' (this station is too new to have a 30-year normal)'}.` : ''}
          <a href="https://wcc.sc.egov.usda.gov/nwcc/site?sitenum=${r.snotel.triplet.split(':')[0]}" target="_blank" rel="noopener">Station page ↗</a></p>`
      : '<p class="err">SNOTEL data unavailable right now.</p>'}
    </section>` : ''}

    <section class="panel links">
      <a href="https://forecast.weather.gov/MapClick.php?lat=${r.lat}&lon=${r.lon}" target="_blank" rel="noopener">NWS point forecast ↗</a>
      <a href="https://avalanche.org/" target="_blank" rel="noopener">Avalanche forecasts ↗</a>
    </section>
    <p class="foot">Forecast updated ${ago(fc.fetchedAt)}${fc.stale ? ' · offline, showing saved data' : ''}. <button class="link" id="reload">Refresh</button></p>`

  body.querySelectorAll<HTMLButtonElement>('[data-method]').forEach(b => b.addEventListener('click', () => { setMethod(b.dataset.method as Method); resortView(app, id) }))
  body.querySelector('#reload')!.addEventListener('click', () => resortView(app, id, true))
}

function snowLevel(minFt: number | null, maxFt: number | null, elevFt: number) {
  if (minFt == null || maxFt == null) return '–'
  const lo = Math.max(0, minFt - 1000), hi = Math.max(0, maxFt - 1000)
  return `${hi > elevFt ? '🌧 ' : ''}${ft(lo)}–${ft(hi)}`
}
