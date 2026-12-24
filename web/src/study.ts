/** Closure study built on the solver and the checker. Every result carries its own check. */
import { build, marginal, reverseOf, type Net, type RawNetwork } from './model.ts'
import { solve, type Equilibrium } from './solver.ts'
import { check, compareTrips, type Report } from './check.ts'

export interface State { net: Net; eq: Equilibrium; rep: Report }
export interface Ranked { links: number[]; pct: number | null; avg: number | null; maxSaving: number; valid: boolean }

export function settle(net: Net, closed: number[] = [], warm?: Equilibrium): State {
  const eq = solve(net, closed, warm)
  return { net, eq, rep: check(net, eq.routes, closed) }
}
export const change = (before: Report, after: Report) => 100 * (after.avg / before.avg - 1)
export const optimum = (net: Net) => {
  const { v } = solve(marginal(net))
  let total = 0
  for (let e = 0; e < net.m; e++) total += v[e] * (net.a[e] + net.b[e] * v[e] ** net.p[e])
  return total / net.od.reduce((s, o) => s + o.q, 0)
}

/** All closures of one direction, or of whole two-way roads (one-way links stay single). */
export function options(raw: RawNetwork, whole: boolean): number[][] {
  if (!whole) return raw.links.map((_, i) => [i])
  return raw.links.flatMap((_, i) => {
    const j = reverseOf(raw, i)
    return j === null ? [[i]] : j > i ? [[i, j]] : []
  })
}

export function* rank(raw: RawNetwork, level: number, whole: boolean): Generator<Ranked> {
  const base = settle(build(raw, level))
  for (const links of options(raw, whole)) {
    const s = settle(base.net, links, base.eq)
    const cut = s.rep.cutOff > base.rep.cutOff
    yield { links, pct: cut ? null : change(base.rep, s.rep), avg: cut ? null : s.rep.avg, maxSaving: s.rep.maxSaving, valid: s.rep.valid }
  }
}

export const sortRanked = (r: Ranked[]) => [...r].sort((a, b) => (a.pct ?? Infinity) - (b.pct ?? Infinity) || 0)
export { compareTrips }
