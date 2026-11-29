// Small hand-rolled SVG charts. Every mark carries data-tip for the tap/hover tooltip.
export const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))

export interface Col { label: string; value: number | null; lo?: number | null; hi?: number | null; tip: string }

/** Column chart: 4px rounded data-end, square at baseline, optional min–max whisker. */
export function columns(cols: Col[], { height = 150, labels = true, mini = false } = {}) {
  const W = 360, H = height, padT = labels ? 18 : 4, padB = mini ? 4 : 20
  const top = Math.max(mini ? 4 : 6, ...cols.map(c => Math.max(c.value ?? 0, c.hi ?? 0)))
  const yMax = niceCeil(top)
  const band = W / cols.length, bw = Math.min(mini ? 14 : 24, band * 0.62)
  const y = (v: number) => H - padB - (v / yMax) * (H - padT - padB)
  const out: string[] = []

  if (!mini) {
    for (const t of [yMax / 2, yMax]) {
      out.push(`<line class="grid" x1="0" x2="${W}" y1="${y(t)}" y2="${y(t)}"/>`,
        `<text class="axis" x="${W}" y="${y(t) - 3}" text-anchor="end">${fmt(t)}″</text>`)
    }
  }
  out.push(`<line class="base" x1="0" x2="${W}" y1="${y(0)}" y2="${y(0)}"/>`)

  cols.forEach((c, i) => {
    const cx = band * i + band / 2, v = c.value ?? 0
    if (c.lo != null && c.hi != null && c.hi - c.lo >= 1 && !mini) {
      out.push(`<line class="whisker" x1="${cx}" x2="${cx}" y1="${y(c.lo)}" y2="${y(c.hi)}"/>`)
    }
    if (v >= 0.5) out.push(`<path class="bar" d="${barPath(cx - bw / 2, y(v), bw, y(0) - y(v))}"/>`)
    if (labels && v >= 0.5) {
      out.push(`<text class="val" x="${cx}" y="${Math.min(y(v), c.hi != null && !mini ? y(c.hi) : y(v)) - 4}" text-anchor="middle">${fmt(v)}</text>`)
    }
    if (!mini) out.push(`<text class="axis" x="${cx}" y="${H - 5}" text-anchor="middle">${esc(c.label)}</text>`)
    // Hit target is the whole column band, bigger than the mark. Mini charts sit inside links: no tips.
    if (!mini) out.push(`<rect class="hit" x="${band * i}" y="0" width="${band}" height="${H}" data-tip="${esc(c.tip)}"/>`)
  })
  return `<svg class="chart${mini ? ' mini' : ''}" viewBox="0 0 ${W} ${H}" role="img">${out.join('')}</svg>`
}

/** Single-series line with an end dot, for SNOTEL depth history. */
export function spark(pts: { label: string; value: number | null; tip: string }[], height = 90) {
  const W = 360, H = height, pad = 14
  const vals = pts.map(p => p.value).filter((v): v is number => v != null)
  if (vals.length < 2) return ''
  const lo = Math.max(0, Math.min(...vals) - 2), hi = Math.max(...vals) + 2
  const x = (i: number) => pad + (i / (pts.length - 1)) * (W - pad * 2)
  const y = (v: number) => H - 18 - ((v - lo) / (hi - lo)) * (H - 36)
  const d = pts.map((p, i) => p.value == null ? '' : `${i && pts[i - 1].value != null ? 'L' : 'M'}${x(i)},${y(p.value)}`).join('')
  const last = pts.length - 1, lv = pts[last].value
  const band = (W - pad * 2) / (pts.length - 1)
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">
    <path class="line" d="${d}"/>
    ${lv != null ? `<circle class="dot" cx="${x(last)}" cy="${y(lv)}" r="4"/><text class="val" x="${x(last) - 8}" y="${y(lv) - 8}" text-anchor="end">${lv}″</text>` : ''}
    ${pts.map((p, i) => `<text class="axis" x="${x(i)}" y="${H - 3}" text-anchor="middle">${esc(p.label)}</text>
      <rect class="hit" x="${x(i) - band / 2}" y="0" width="${band}" height="${H}" data-tip="${esc(p.tip)}"/>`).join('')}
  </svg>`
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
