/**
 * Equilibrium check. Shares no routing code with the solver: it rebuilds link flows
 * from the claimed routes, walks every route, and finds shortest times by Bellman-Ford.
 */
import type { Net } from './model.ts'
import type { Route } from './solver.ts'

export interface Report {
  valid: boolean; problems: string[]
  /** The most any single driver could save by changing route. */
  maxSaving: number
  relativeGap: number
  totalTime: number; served: number; cutOff: number; avg: number
  odTime: Float64Array; v: Float64Array; t: Float64Array
}

export function check(net: Net, routes: Route[][], closed: Iterable<number> = []): Report {
  const shut = new Set(closed), problems: string[] = []
  const v = new Float64Array(net.m)
  for (const rs of routes) for (const r of rs) for (const e of r.links) v[e] += r.flow
  const t = v.map((x, e) => net.a[e] + net.b[e] * Math.pow(x, net.p[e]))
  const shortest = new Map<number, Float64Array>()
  const from = (o: number) => {
    let d = shortest.get(o)
    if (d) return d
    d = new Float64Array(net.n).fill(Infinity); d[o] = 0
    for (let changed = true; changed;) {
      changed = false
      for (let e = 0; e < net.m; e++) {
        const u = net.tail[e]
        if (shut.has(e) || (u < net.thruFrom && u !== o)) continue
        if (d[u] + t[e] < d[net.head[e]] - 1e-13) { d[net.head[e]] = d[u] + t[e]; changed = true }
      }
    }
    shortest.set(o, d)
    return d
  }
  let maxSaving = 0, excess = 0, served = 0, cutOff = 0, totalTime = 0
  for (let e = 0; e < net.m; e++) totalTime += v[e] * t[e]
  const odTime = Float64Array.from(net.od, ({ o, d, q }, k) => {
    const best = from(o)[d]
    if (best === Infinity) { cutOff += q; if (routes[k].length) problems.push(`trips ${k} use a closed road`); return best }
    served += q
    let carried = 0
    for (const r of routes[k]) {
      let at = o, time = 0
      for (const e of r.links) {
        if (shut.has(e) || net.tail[e] !== at || (at !== o && at < net.thruFrom)) problems.push(`trips ${k}: broken route`)
        at = net.head[e]; time += t[e]
      }
      if (at !== d || r.flow < 0) problems.push(`trips ${k}: route does not arrive`)
      carried += r.flow
      if (r.flow > 0) { maxSaving = Math.max(maxSaving, time - best); excess += r.flow * (time - best) }
    }
    if (Math.abs(carried - q) > 1e-6 * Math.max(1, q)) problems.push(`trips ${k}: ${carried} carried, ${q} wanted`)
    return best
  })
  return {
    valid: problems.length === 0, problems, maxSaving, relativeGap: totalTime ? excess / totalTime : 0,
    totalTime, served, cutOff, avg: served ? totalTime / served : 0, odTime, v, t,
  }
}

/** Trips whose time falls, rises, or changes by less than 0.1%. */
export function compareTrips(net: Net, before: Float64Array, after: Float64Array) {
  const r = { faster: 0, slower: 0, same: 0, cutOff: 0 }
  net.od.forEach(({ q }, k) => {
    const rel = after[k] / before[k] - 1
    r[after[k] === Infinity ? 'cutOff' : rel < -0.001 ? 'faster' : rel > 0.001 ? 'slower' : 'same'] += q
  })
  return r
}
