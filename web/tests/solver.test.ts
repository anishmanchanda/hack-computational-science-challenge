import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { build, type RawNetwork } from '../src/model.ts'
import { check } from '../src/check.ts'
import { change, compareTrips, optimum, rank, settle } from '../src/study.ts'
import { parseTntp, toTntp } from '../src/tntp.ts'

const load = (n: string): RawNetwork => JSON.parse(readFileSync(new URL(`../../data/${n}.json`, import.meta.url), 'utf8'))
const braess = load('braess'), sioux = load('siouxfalls')

describe('textbook network', () => {
  it('goes from 80 to 65 minutes when the shortcut closes', () => {
    const net = build(braess), before = settle(net), after = settle(net, [2], before.eq)
    expect(before.rep.avg).toBeCloseTo(80, 8)
    expect(after.rep.avg).toBeCloseTo(65, 8)
    expect(compareTrips(net, before.rep.odTime, after.rep.odTime)).toEqual({ faster: 4000, slower: 0, same: 0, cutOff: 0 })
    // By hand: 2,250 on each congestible road gives 2 * (2250^2 / 100 + 45 * 1750) / 4000
    expect(optimum(net)).toBeCloseTo(64.6875, 8)
  })
  // By hand: open costs T/50 below 4500 drivers and 90 above; closed costs T/200 + 45.
  it.each([[0.5, 40, 55], [0.75, 60, 60], [1.5, 90, 75], [2.25, 90, 90]])('matches the hand formula at %fx demand', (lv, open, shut) => {
    const net = build(braess, lv), a = settle(net), b = settle(net, [2])
    expect(a.rep.avg).toBeCloseTo(open, 6)
    expect(b.rep.avg).toBeCloseTo(shut, 6)
  })
})

describe('Sioux Falls', () => {
  it('reaches the published objective value', () => {
    const net = build(sioux), { rep } = settle(net)
    let z = 0
    rep.v.forEach((v, e) => { z += net.a[e] * v + (net.b[e] * v ** (net.p[e] + 1)) / (net.p[e] + 1) })
    expect(z / 1e5).toBeCloseTo(42.3133528710744, 8)
    expect(rep.valid).toBe(true)
    expect(rep.maxSaving).toBeLessThan(1e-7)
  })
  it('agrees with the saved Python flows', () => {
    const py = JSON.parse(readFileSync(new URL('../../results/siouxfalls.json', import.meta.url), 'utf8'))
    settle(build(sioux)).rep.v.forEach((v, e) => expect(Math.abs(v - py.base.flows[e])).toBeLessThan(1e-3))
  })
  it('gives the same answer from a cold and a warm start', () => {
    const net = build(sioux), base = settle(net)
    const cold = settle(net, [27]), warm = settle(net, [27], base.eq)
    expect(change(cold.rep, warm.rep)).toBeCloseTo(0, 7)
  })
})

describe('checker', () => {
  it('rejects a traffic pattern that is not an equilibrium', () => {
    const net = build(braess)
    const r = check(net, [[{ links: [0, 3], flow: 2000 }, { links: [1, 4], flow: 2000 }]])
    expect(r.valid).toBe(true)
    expect(r.maxSaving).toBeCloseTo(25, 9) // 65 now, 20 + 0 + 20 by the open shortcut
  })
  it('rejects lost trips, broken routes and closed roads', () => {
    const net = build(braess)
    expect(check(net, [[{ links: [0, 3], flow: 100 }]]).valid).toBe(false)
    expect(check(net, [[{ links: [0, 4], flow: 4000 }]]).valid).toBe(false)
    expect(check(net, [[{ links: [0, 2, 4], flow: 4000 }]], [2]).valid).toBe(false)
  })
  it('reports trips that are cut off', () => {
    const { rep } = settle(build(braess), [0, 1])
    expect(rep.cutOff).toBe(4000)
    expect(rep.valid).toBe(true)
  })
})

describe('ranking and files', () => {
  it('ranks the shortcut first', () => {
    const r = [...rank(braess, 1, true)].sort((a, b) => (a.pct ?? 1e9) - (b.pct ?? 1e9))
    expect(r[0].links).toEqual([2])
    expect(r[0].pct).toBeCloseTo(-18.75, 8)
  })
  it('reads back its own TNTP export', () => {
    const f = toTntp(sioux), back = parseTntp('x', f.net, f.trips, f.nodes)
    expect(back.links.length).toBe(76)
    expect(settle(build(back)).rep.avg).toBeCloseTo(settle(build(sioux)).rep.avg, 9)
  })
  it('keeps through traffic out of zones below the first through node', () => {
    const net = '<FIRST THRU NODE> 3\n<END OF METADATA>\n1 2 10 1 1 0 1 ;\n2 4 10 1 1 0 1 ;\n1 3 10 1 5 0 1 ;\n3 4 10 1 5 0 1 ;\n'
    const s = settle(build(parseTntp('x', net, 'Origin 1\n 4 : 10.0;')))
    expect(s.rep.avg).toBe(10)
    expect(s.rep.maxSaving).toBe(0)
  })
  it.each([
    ['', 'Origin 1\n2 : 5;', /No links/],
    ['1 2 0 1 1 0.15 4 ;', 'Origin 1\n2 : 5;', /capacity/],
    ['1 2 x 1 1 0.15 4 ;', 'Origin 1\n2 : 5;', /valid number/],
    ['1 2 5 1 1 0.15 4 ;', '', /No trips/],
    ['1 2 5 1 1 0.15 4 ;', 'Origin 1\n9 : 5;', /node 9/],
  ])('explains bad input %#', (n, t, why) => { expect(() => parseTntp('x', n, t)).toThrow(why) })
})
