import { useMemo } from 'react'
import { label, linkName } from './data.ts'
import type { RawNetwork } from './model.ts'
import type { Report } from './check.ts'

const W = 760, H = 620, PAD = 46
/** Share of the driving time on a link that is congestion delay, 0 to 1. */
const delay = (raw: RawNetwork, rep: Report, i: number) => {
  const free = raw.links[i].fft ?? raw.links[i].a ?? 0
  return rep.t[i] > 0 ? 1 - free / rep.t[i] : 0
}
const RAMP = ['#3f8f7a', '#a8a03a', '#d98324', '#c14a1f', '#7d1d1d']
export const colour = (x: number) => RAMP[Math.min(4, Math.floor(x * 5))]

/** Push apart places that would overlap, so that the road between them can be seen and clicked. */
export function spread(at: number[][], height: number, gap = 58) {
  for (let round = 0; round < 200; round++) {
    let moved = false
    for (let i = 0; i < at.length; i++) for (let j = 0; j < i; j++) {
      let dx = at[i][0] - at[j][0], dy = at[i][1] - at[j][1]
      const d = Math.hypot(dx, dy)
      if (d >= gap - 0.5) continue
      if (d < 1e-6) { dx = 1; dy = 0 } else { dx /= d; dy /= d }
      const push = (gap - d) / 2
      at[i][0] += dx * push; at[i][1] += dy * push; at[j][0] -= dx * push; at[j][1] -= dy * push
      moved = true
    }
    for (const p of at) { p[0] = Math.min(W - 20, Math.max(20, p[0])); p[1] = Math.min(height - 20, Math.max(20, p[1])) }
    if (!moved) break
  }
}

interface Props {
  raw: RawNetwork; rep: Report; closed: number[]; focus: number | null
  onFocus: (i: number | null) => void; onToggle: (i: number) => void
}

export function RoadMap({ raw, rep, closed, focus, onFocus, onToggle }: Props) {
  const { pos, height } = useMemo(() => {
    const kx = raw.lonLat ? Math.cos((raw.nodes[0].y * Math.PI) / 180) : 1
    const xs = raw.nodes.map(n => n.x * kx), ys = raw.nodes.map(n => n.y)
    const x0 = Math.min(...xs), y0 = Math.min(...ys), dx = Math.max(...xs) - x0 || 1, dy = Math.max(...ys) - y0 || 1
    const s = Math.min((W - 2 * PAD) / dx, (H - 2 * PAD) / dy)
    const ox = (W - s * dx) / 2, height = s * dy + 2 * PAD
    const at = raw.nodes.map((_, i) => [ox + s * (xs[i] - x0), height - PAD - s * (ys[i] - y0)])
    if (raw.id === 'helsinki') spread(at, height, 28)
    else if (raw.nodes.length <= 60) spread(at, height)
    return { pos: new Map(raw.nodes.map((n, i) => [n.id, at[i]])), height }
  }, [raw])
  const top = Math.max(...rep.v, 1e-9)
  const twin = useMemo(() => new Set(raw.links.map(l => `${l.from}-${l.to}`)), [raw])
  const big = raw.nodes.length > 60
  const r = big ? 5 : raw.nodes.length < 8 ? 24 : 13

  const lines = raw.links.map((l, i) => {
    const [x1, y1] = pos.get(l.from)!, [x2, y2] = pos.get(l.to)!
    const len = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / len, uy = (y2 - y1) / len
    const off = twin.has(`${l.to}-${l.from}`) ? (big ? 2.5 : 6) : 0
    const p = (x: number, y: number, k: number) => [x - uy * off + ux * k, y + ux * off + uy * k]
    const [ax, ay] = p(x1, y1, r + 1), [bx, by] = p(x2, y2, -r - 1)
    return { i, ax, ay, bx, by, ux, uy, off, shut: closed.includes(i) }
  })

  return (
    <svg className="map" viewBox={`0 0 ${W} ${height}`} role="group" aria-label={`Road map of ${raw.name}. Choose a road to close or reopen it.`}>
      {lines.map(({ i, ax, ay, bx, by, ux, uy, off, shut }) => {
        const flow = rep.v[i], w = (big ? 1 : 2) + (big ? 4 : raw.nodes.length < 8 ? 12 : 8) * Math.sqrt(flow / top)
        const mx = (ax + bx) / 2, my = (ay + by) / 2
        const info = shut ? 'closed' : `${Math.round(flow).toLocaleString('en-US')} trips, takes ${rep.t[i].toFixed(1)}`
        return (
          <g
            key={i} className={`road${focus === i ? ' focus' : ''}${shut ? ' shut' : ''}`} role="button" tabIndex={0} data-link={raw.links[i].id}
            aria-pressed={shut} aria-label={`Road ${linkName(raw, i)}: ${info}`}
            onClick={() => onToggle(i)} onMouseEnter={() => onFocus(i)} onMouseLeave={() => onFocus(null)}
            onFocus={() => onFocus(i)} onBlur={() => onFocus(null)}
            onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onToggle(i) } }}
          >
            <line className="hit" x1={ax} y1={ay} x2={bx} y2={by} strokeWidth={off ? (big ? 5 : 11) : 26} />
            <line className="halo" x1={ax} y1={ay} x2={bx} y2={by} strokeWidth={w + 7} />
            {shut
              ? <line className="barrier" x1={ax} y1={ay} x2={bx} y2={by} />
              : <>
                  <line x1={ax} y1={ay} x2={bx} y2={by} stroke={flow < 1e-6 ? '#b9beb4' : colour(delay(raw, rep, i))} strokeWidth={flow < 1e-6 ? 2 : w} strokeLinecap="round" />
                  {!big && <path d={`M${mx - 4 * ux + 4 * uy} ${my - 4 * uy - 4 * ux}L${mx + 4 * ux} ${my + 4 * uy}L${mx - 4 * ux - 4 * uy} ${my - 4 * uy + 4 * ux}`} className="arrow" stroke={flow < 1e-6 ? '#7c8378' : '#fff'} />}
                </>}
            {shut && <g transform={`translate(${mx} ${my})`}><circle r={big ? 5 : 10} className="noentry" /><rect x={big ? -3 : -6} y={big ? -1 : -2} width={big ? 6 : 12} height={big ? 2 : 4} fill="#fff" /></g>}
          </g>
        )
      })}
      {big && lines.filter(l=>l.shut).map(l => <circle key={l.i} cx={(l.ax+l.bx)/2} cy={(l.ay+l.by)/2} r={17}
        stroke="#b3261e" strokeWidth={3} fill="none" pointerEvents="none"/>)}
      {raw.nodes.map(n => {
        const [x, y] = pos.get(n.id)!
        return <g key={n.id} className="place" transform={`translate(${x} ${y})`}><circle r={r} />{!big && <text dy="0.36em" fontSize={n.label ? 15 : 13}>{label(raw, n.id)}</text>}</g>
      })}
    </svg>
  )
}
