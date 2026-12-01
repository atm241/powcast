// Small hand-rolled SVG charts. Every mark carries data-tip for the tap/hover tooltip.
export const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))

export interface Col {
  label: string; value: number | null; lo?: number | null; hi?: number | null
  tip?: string
  obs?: boolean          // observed (past) column: neutral fill
  shade?: boolean        // night band behind the column
}
interface ColOpts { height?: number; values?: boolean; grid?: boolean; tips?: boolean }

/**
 * Column chart: 4px rounded data-end, square at baseline, optional min–max whisker.
 * A dashed "now" divider separates observed columns from forecast columns.
 */
export function columns(cols: Col[], { height = 150, values = true, grid = true, tips = true }: ColOpts = {}) {
  const W = 360, H = height, padT = values ? 18 : 4, padB = 20
  const top = Math.max(grid ? 6 : 4, ...cols.map(c => Math.max(c.value ?? 0, c.hi ?? 0)))
  const yMax = niceCeil(top)
  const band = W / cols.length, bw = Math.min(grid ? 24 : 18, band * 0.62)
  const y = (v: number) => H - padB - (v / yMax) * (H - padT - padB)
  const out: string[] = []

  if (grid) {
    for (const t of [yMax / 2, yMax]) {
      out.push(`<line class="grid" x1="0" x2="${W}" y1="${y(t)}" y2="${y(t)}"/>`,
        `<text class="axis" x="${W}" y="${y(t) - 3}" text-anchor="end">${fmt(t)}″</text>`)
    }
  }
  out.push(`<line class="base" x1="0" x2="${W}" y1="${y(0)}" y2="${y(0)}"/>`)
  const firstFc = cols.findIndex(c => !c.obs)
  if (firstFc > 0) out.push(`<line class="now" x1="${band * firstFc}" x2="${band * firstFc}" y1="2" y2="${H - padB + 4}"/>`)

  cols.forEach((c, i) => {
    if (c.shade) out.push(`<rect class="night" x="${band * i}" y="0" width="${band}" height="${H - padB}"/>`)
  })
  cols.forEach((c, i) => {
    const cx = band * i + band / 2, v = c.value ?? 0
    const whisker = grid && c.lo != null && c.hi != null && c.hi - c.lo >= 1
    if (whisker) out.push(`<line class="whisker" x1="${cx}" x2="${cx}" y1="${y(c.lo!)}" y2="${y(c.hi!)}"/>`)
    if (v >= 0.5) out.push(`<path class="bar${c.obs ? ' obs' : ''}" d="${barPath(cx - bw / 2, y(v), bw, y(0) - y(v))}"/>`)
    if (values && v >= 0.5) {
      out.push(`<text class="val" x="${cx}" y="${(whisker ? Math.min(y(v), y(c.hi!)) : y(v)) - 4}" text-anchor="middle">${fmt(v)}</text>`)
    }
    if (c.label) out.push(`<text class="axis${c.obs ? ' past' : ''}" x="${cx}" y="${H - 5}" text-anchor="middle">${esc(c.label)}</text>`)
    // Hit target is the whole column band, bigger than the mark. Charts inside links skip tips.
    if (tips && c.tip) out.push(`<rect class="hit" x="${band * i}" y="0" width="${band}" height="${H}" data-tip="${esc(c.tip)}"/>`)
  })
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">${out.join('')}</svg>`
}

function barPath(x: number, y: number, w: number, h: number) {
  const r = Math.min(4, w / 2, h)
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`
}
function niceCeil(v: number) {
  const steps = [4, 6, 8, 10, 12, 16, 20, 24, 30, 40, 50, 60, 80, 100]
  return steps.find(s => s >= v) ?? Math.ceil(v / 20) * 20
}
const fmt = (v: number) => `${Math.round(v)}`

/** One shared tooltip, shown on hover (desktop) or tap (iPhone). */
export function installTooltip() {
  const tip = document.createElement('div')
  tip.className = 'tip'; tip.hidden = true
  document.body.append(tip)
  let current: Element | null = null
  const show = (el: Element) => {
    current = el
    tip.innerHTML = el.getAttribute('data-tip')!.split('\n').map(esc).join('<br>')
    tip.hidden = false
    const r = el.getBoundingClientRect(), tw = tip.offsetWidth
    tip.style.left = `${Math.max(8, Math.min(innerWidth - tw - 8, r.left + r.width / 2 - tw / 2))}px`
    tip.style.top = `${r.top + scrollY - tip.offsetHeight - 6}px`
  }
  const hide = () => { tip.hidden = true; current = null }
  document.addEventListener('pointerover', e => {
    if ((e as PointerEvent).pointerType !== 'mouse') return
    const el = (e.target as Element).closest('[data-tip]'); el ? show(el) : hide()
  })
  document.addEventListener('click', e => {
    const el = (e.target as Element).closest('[data-tip]')
    if (el && el !== current) { e.preventDefault(); e.stopPropagation(); show(el) } else hide()
  }, true)
  addEventListener('scroll', hide, { passive: true })
}
