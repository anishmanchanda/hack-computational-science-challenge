import { observedWindows } from '../src/counts.ts'
import { expect, it } from 'vitest'
import { networks, results } from '../src/data.ts'
import { build } from '../src/model.ts'
import { available, profiles, schedule, segments } from '../src/schedule.ts'
import { compareTrips, options, settle } from '../src/study.ts'

it('enumerates whole streets once, blocks cutoffs and fits every shift', () => {
  const streets = options(networks.nyc, true)
  expect(segments.map(s => s.row.links.join()).sort()).toEqual(
    streets.map(edges => edges.map(i => networks.nyc.links[i].id).join()).sort())
  expect(available.length).toBeLessThan(segments.length)
  for (const loads of Object.values(profiles)) {
    for (const segment of segments) {
      const options = schedule(loads, 7, 19, 3, segment.i)
      expect(options).toHaveLength(segment.row.cutOffTrips ? 0 : 10)
      expect(options.every(p => p.segment.i === segment.i)).toBe(true)
    }
    const plans = available.flatMap(s => schedule(loads,7,19,3,s.i)).sort((a,b) => a.delay-b.delay)
    expect(plans.length).toBe(available.length * 10)
    expect(new Set(plans.map(p => [p.start, p.segment.i].join())).size).toBe(plans.length)
    for (const [i,p] of plans.entries()) {
      expect(p.segment.row.cutOffTrips).toBe(0)
      expect(p.start >= 7 && p.end <= 19 && p.end === p.start + 3).toBe(true)
      expect(p.delay).toBeGreaterThanOrEqual(plans[i - 1]?.delay ?? -Infinity)
      expect(p.faster + p.slower + p.same).toBeCloseTo(p.window.reduce((s,h) => s + h.trips, 0))
    }
  }
})

it('reproduces scheduled delay and the burden on trips by solving each hour anew', () => {
  for (const road of [available[0].i, available.at(-1)!.i]) {
    const plan = schedule(profiles.Commuter, 7, 19, 3, road)[0]
    const links = plan.segment.row.links.map(id => networks.nyc.links.findIndex(l => l.id === id))
    let minutes = 0, slower = 0, same = 0, faster = 0
    for (const h of plan.window) {
      const base = settle(build(networks.nyc, profiles.Commuter[h.hour]))
      const after = settle(base.net, links)
      expect(after.rep.maxSaving).toBeLessThan(1e-5)
      minutes += after.rep.totalTime - base.rep.totalTime
      const impact = compareTrips(base.net, base.rep.odTime, after.rep.odTime)
      slower += impact.slower
      faster += impact.faster
      same += impact.same
    }
    expect(plan.delay).toBeCloseTo(minutes, 3)
    expect(plan.faster).toBeCloseTo(faster)
    expect(plan.slower).toBeCloseTo(slower)
    expect(plan.same).toBeCloseTo(same)
  }
  expect(results.nyc.sweep.every(s => s.helpful === 0)).toBe(true)
})

it('chooses starts from earlier sensor counts and evaluates on separate dates', () => {
  const r = observedWindows(false,7,19,3)
  expect(r.trainingDays).toBe(182)
  expect(r.testDays).toBe(188)
  expect(r.wins).toBe(186)
  expect(r.best.start).toBe(10)
  expect(r.comparison.start).toBe(15)
  expect(Math.round(r.best.observed)).toBe(13893)
  expect(Math.round(r.comparison.observed)).toBe(17781)
  expect(observedWindows(true,7,19,3).best.start).toBe(7)
  // Holding out a year matters. The winning start may differ.
  for (const weekend of [true,false]) for (const duration of [1,2,3,4,6,8]) {
    const {plans} = observedWindows(weekend,0,24,duration)
    expect(plans).toHaveLength(25-duration)
    expect(plans.every((p,i) => p.end <= 24 && p.expected >= (plans[i-1]?.expected ?? 0))).toBe(true)
  }
})
