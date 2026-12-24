/** Runs the TypeScript solver on every saved Python case and records the largest differences. */
import { readFileSync, writeFileSync } from 'node:fs'
import { build } from '../src/model.ts'
import { change, optimum, options, settle } from '../src/study.ts'

const root = new URL('../../', import.meta.url)
const read = (p: string) => JSON.parse(readFileSync(new URL(p, root), 'utf8'))
const LEVELS = [0.5, 1, 1.5]
const networks: Record<string, unknown> = {}
for (const name of ['braess', 'town', 'siouxfalls', 'nyc', 'helsinki']) {
  const raw = read(`data/${name}.json`), py = read(`results/${name}.json`)
  let cases = 0, pct = 0, avg = 0, flow = 0, saving = 0, opt = 0
  for (const level of LEVELS) {
    const base = settle(build(raw, level))
    const saved = py.sweep.find((s: { level: number }) => s.level === level)
    avg = Math.max(avg, Math.abs(base.rep.avg / saved.avg - 1)); cases++
    opt = Math.max(opt, Math.abs(optimum(base.net) / saved.optimumAvg - 1))
    if (level === 1) base.rep.v.forEach((v, e) => { flow = Math.max(flow, Math.abs(v - py.base.flows[e])) })
    const all = [...options(raw, false), ...options(raw, true).filter(o => o.length === 2)]
    if (all.length !== saved.pctByOption.length) throw new Error('option lists differ')
    all.forEach((links, i) => {
      const s = settle(base.net, links, base.eq), cut = s.rep.cutOff > 0, want = saved.pctByOption[i]
      if (!s.rep.valid || cut !== (want === null)) throw new Error(`${name}: case ${links} disagrees`)
      cases++
      saving = Math.max(saving, s.rep.maxSaving)
      if (!cut) pct = Math.max(pct, Math.abs(change(base.rep, s.rep) - want))
    })
  }
  networks[name] = {
    cases, largestAvgRelativeDifference: avg, largestPctPointDifference: pct, largestFlowDifferenceTrips: flow,
    largestOptimumRelativeDifference: opt, largestSaving: saving,
  }
  console.log(name, networks[name])
}
writeFileSync(new URL('results/cross_check.json', root), JSON.stringify({ levels: LEVELS, networks }, null, 1) + '\n')
