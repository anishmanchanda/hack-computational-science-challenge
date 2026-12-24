import type { RawNetwork } from './model.ts'
import helsinki from '../../data/helsinki.json'
import rHel from '../../results/helsinki.json'
import nyc from '../../data/nyc.json'
import rNYC from '../../results/nyc.json'
import braess from '../../data/braess.json'
import sioux from '../../data/siouxfalls.json'
import town from '../../data/town.json'
import rBraess from '../../results/braess.json'
import rSioux from '../../results/siouxfalls.json'
import rTown from '../../results/town.json'
import rTowns from '../../results/towns.json'
import cross from '../../results/cross_check.json'

export interface Row {
  links: number[]; cutOffTrips: number; maxSaving: number
  avg: number | null; pct: number | null; faster: number | null; slower: number | null; same: number | null
}
export interface Sweep { impact?: (number | null)[][]; level: number; avg: number; optimumAvg: number; bestPct: number; bestLinks: number[]; helpful: number; tested: number; maxSaving: number; pctByOption: (number | null)[] }
export interface PairSet { tested: number; cutOff: number; helpful: number; best: Row[]; maxSaving: number }
export interface Result {
  network: string; trips: number
  base: { avg: number; total: number; objective: number; maxSaving: number; relativeGap: number; flows: number[]; optimumAvg: number }
  oneWay: Row[]; twoWay: Row[]; sweep: Sweep[]; pairs: Record<string, PairSet>
}
export type NetId = 'braess' | 'siouxfalls' | 'town' | 'nyc' | 'helsinki'
export const networks = { helsinki, nyc, braess, siouxfalls: sioux, town } as unknown as Record<NetId, RawNetwork>
export const results = { helsinki: rHel, nyc: rNYC, braess: rBraess, siouxfalls: rSioux, town: rTown } as unknown as Record<NetId, Result>
export const towns = rTowns
export const crossCheck = cross

export function download(name: string, text: string, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url; a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export const label = (raw: RawNetwork, id: number) => raw.nodes.find(n => n.id === id)?.label ?? String(id)
export const linkName = (raw: RawNetwork, i: number) => `${label(raw, raw.links[i].from)} → ${label(raw, raw.links[i].to)}`
export function closureName(raw: RawNetwork, links: number[]) {
  const seen = new Set<number>(), out: string[] = []
  for (const i of links) {
    if (seen.has(i)) continue
    const j = links.find(k => raw.links[k].from === raw.links[i].to && raw.links[k].to === raw.links[i].from)
    if (j !== undefined) { seen.add(j); out.push(`${label(raw, raw.links[i].from)} ↔ ${label(raw, raw.links[i].to)}`) } else out.push(linkName(raw, i))
  }
  return out.join(', ')
}
/** The most helpful whole-road closure in the generated town, by its saved search. */
export const bestTownClosure = (() => {
  const best = results.town.twoWay.reduce((a, b) => ((b.pct ?? Infinity) < (a.pct ?? Infinity) ? b : a))
  return closureName(networks.town, best.links.map(id => networks.town.links.findIndex(l => l.id === id)))
})()
export const fmt = (x: number, d = 1) => x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })
export const signed = (x: number, d = 1) => {
  const s = fmt(Math.abs(x), d)
  return Number(s.replace(/,/g, '')) === 0 ? `${s}%` : `${x > 0 ? '+' : '−'}${s}%`
}
/** Solver leftovers are far below display precision: show them as a bound, not as a false zero. */
export const tiny = (x: number) => (x < 1e-7 ? 'under 0.0000001' : x < 0.001 ? x.toExponential(1) : fmt(x, 3))

// Match the best connected single direction to its full street closure.
export const helBest = results.helsinki.oneWay.reduce((a,b) => (a.pct ?? Infinity) < (b.pct ?? Infinity) ? a : b)
export const helBoth = results.helsinki.twoWay.find(r => r.links.includes(helBest.links[0]))!
export const helIndex = networks.helsinki.links.findIndex(l => l.id === helBest.links[0])
export const helStreet = networks.helsinki.links[helIndex].street!
export const helMinutes = (results.helsinki.base.avg - helBest.avg!) * results.helsinki.trips
