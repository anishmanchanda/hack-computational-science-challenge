/**
 * User equilibrium by gradient projection: a different method from the Python solver.
 * It works on one trip pair at a time, moving drivers from slower routes to the
 * quickest one by a Newton-sized amount and updating road times after every move.
 */
import { linkTime, type Net } from './model.ts'

export interface Route { links: number[]; flow: number }
export interface Equilibrium { v: Float64Array; routes: Route[][]; sweeps: number; gap: number }

/** Dijkstra from one origin with a small binary heap. */
function tree(net: Net, t: Float64Array, out: number[][], origin: number, dist: Float64Array, pred: Int32Array) {
  dist.fill(Infinity); pred.fill(-1); dist[origin] = 0
  const heapD: number[] = [0], heapN: number[] = [origin]
  while (heapD.length) {
    const d = heapD[0], u = heapN[0]
    const ld = heapD.pop()!, ln = heapN.pop()!
    if (heapD.length) {
      let i = 0
      for (;;) {
        let c = 2 * i + 1
        if (c >= heapD.length) break
        if (c + 1 < heapD.length && heapD[c + 1] < heapD[c]) c++
        if (heapD[c] >= ld) break
        heapD[i] = heapD[c]; heapN[i] = heapN[c]; i = c
      }
      heapD[i] = ld; heapN[i] = ln
    }
    if (d > dist[u] || (u < net.thruFrom && u !== origin)) continue
    for (const e of out[u]) {
      const w = net.head[e], nd = d + t[e]
      if (nd < dist[w]) {
        dist[w] = nd; pred[w] = e
        let i = heapD.length
        heapD.push(nd); heapN.push(w)
        while (i > 0) {
          const q = (i - 1) >> 1
          if (heapD[q] <= nd) break
          heapD[i] = heapD[q]; heapN[i] = heapN[q]; i = q
        }
        heapD[i] = nd; heapN[i] = w
      }
    }
  }
}

export function solve(net: Net, closed: Iterable<number> = [], warm?: Equilibrium, tol = 1e-8, maxSweeps = 4000): Equilibrium {
  const shut = new Set(closed)
  const out: number[][] = Array.from({ length: net.n }, () => [])
  for (let e = 0; e < net.m; e++) if (!shut.has(e)) out[net.tail[e]].push(e)
  const v = new Float64Array(net.m), t = new Float64Array(net.m)
  const routes: Route[][] = net.od.map((od, k) => {
    const keep = (warm?.routes[k] ?? []).filter(r => !r.links.some(e => shut.has(e)))
    const sum = keep.reduce((s, r) => s + r.flow, 0)
    return sum > 0 ? keep.map(r => ({ links: r.links, flow: (r.flow * od.q) / sum })) : []
  })
  const byOrigin = new Map<number, number[]>()
  net.od.forEach((od, k) => byOrigin.set(od.o, [...(byOrigin.get(od.o) ?? []), k]))
  const reload = () => {
    v.fill(0)
    for (const rs of routes) for (const r of rs) for (const e of r.links) v[e] += r.flow
    for (let e = 0; e < net.m; e++) t[e] = linkTime(net, e, v[e])
  }
  const dist = new Float64Array(net.n), pred = new Int32Array(net.n)
  const time = (r: Route) => { let s = 0; for (const e of r.links) s += t[e]; return s }
  const slope = (e: number) => (net.b[e] === 0 ? 0 : net.b[e] * net.p[e] * v[e] ** (net.p[e] - 1))
  const mark = new Int8Array(net.m)

  /** Bring one trip pair's routes to equal time. */
  const balance = (k: number) => {
    const rs = routes[k]
    let lo = 0, best = Infinity
    rs.forEach((r, i) => { const c = time(r); if (c < best) { best = c; lo = i } })
    const target = rs[lo]
    for (const r of rs) {
      if (r === target || r.flow === 0) continue
      const diff = time(r) - time(target)
      if (diff <= 0) continue
      for (const e of r.links) mark[e] = 1
      for (const e of target.links) mark[e] -= 1
      let h = 0
      for (const e of r.links) if (mark[e] === 1) h += slope(e)
      for (const e of target.links) if (mark[e] === -1) h += slope(e)
      const move = h > 0 ? Math.min(r.flow, diff / h) : r.flow
      for (const list of [r.links, target.links]) for (const e of list) {
        if (mark[e] === 0) continue
        v[e] = Math.max(0, v[e] - mark[e] * move)
        t[e] = linkTime(net, e, v[e])
        mark[e] = 0
      }
      r.flow = move === r.flow ? 0 : r.flow - move
      target.flow += move
    }
  }

  reload()
  let gap = Infinity, sweeps = 0
  const active: number[] = []
  while (sweeps < maxSweeps) {
    // look for quicker routes and measure how far from equilibrium we are
    gap = 0; active.length = 0
    for (const [o, ks] of byOrigin) {
      tree(net, t, out, o, dist, pred)
      for (const k of ks) {
        const { d, q } = net.od[k]
        if (dist[d] === Infinity) { routes[k] = []; continue }
        const links: number[] = []
        for (let x = d; x !== o; x = net.tail[pred[x]]) links.push(pred[x])
        links.reverse()
        const rs = routes[k]
        if (!rs.length) { rs.push({ links, flow: q }); gap = Infinity; active.push(k); continue }
        for (const r of rs) if (r.flow > 0) gap = Math.max(gap, time(r) - dist[d])
        const key = links.join()
        if (!rs.some(r => r.links.join() === key)) rs.push({ links, flow: 0 })
        if (rs.length > 1) active.push(k)
      }
    }
    if (gap === Infinity) { reload(); sweeps++; if (sweeps === 1) { for (const k of active) balance(k) } ; continue }
    if (gap <= tol) break
    for (let i = 0; i < 12; i++) { for (const k of active) balance(k); sweeps++ }
    for (const k of active) routes[k] = routes[k].filter(r => r.flow > 0)
    reload() // clears rounding drift
  }
  routes.forEach((rs, k) => { routes[k] = rs.filter(r => r.flow > 0) })
  reload()
  return { v, routes, sweeps, gap }
}
