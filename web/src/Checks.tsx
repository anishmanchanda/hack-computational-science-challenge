import { useState } from 'react'
import { crossCheck, fmt, networks, results, signed, type NetId } from './data.ts'
import { build } from './model.ts'
import { change, options, settle } from './study.ts'

const PUBLISHED = 42.3133528710744
const sci = (x: number) => (x === 0 ? '0' : x.toExponential(1))
const IDS: NetId[] = ['braess', 'town', 'siouxfalls', 'nyc', 'helsinki']

export function Checks() {
  const sf = results.siouxfalls, z = sf.base.objective / 1e5
  const largest = (id: NetId) => Math.max(results[id].base.maxSaving, ...[...results[id].oneWay, ...results[id].twoWay, ...results[id].sweep, ...Object.values(results[id].pairs)].map(r => r.maxSaving))
  const [live, setLive] = useState<{ done: number; of: number; worst: number; saving: number; ms: number } | null>(null)
  const rerun = () => {
    const raw = networks.siouxfalls, t0 = performance.now(), base = settle(build(raw))
    const list = [...options(raw, false), ...options(raw, true)], saved = [...sf.oneWay, ...sf.twoWay]
    let i = 0, worst = 0, saving = base.rep.maxSaving
    const run = () => {
      const until = performance.now() + 40
      while (i < list.length && performance.now() < until) {
        const s = settle(base.net, list[i], base.eq)
        worst = Math.max(worst, Math.abs(change(base.rep, s.rep) - saved[i].pct!))
        saving = Math.max(saving, s.rep.maxSaving)
        i++
      }
      setLive({ done: i, of: list.length, worst, saving, ms: performance.now() - t0 })
      if (i < list.length) setTimeout(run)
    }
    run()
  }
  return (
    <div className="prose">
      <h1>Why you can trust the numbers</h1>

      <h2>By hand: the textbook network</h2>
      <p>Two roads take (drivers ÷ 100) minutes, two always take 45, and the shortcut is free. There are 4,000 drivers.</p>
      <div className="sums">
        <div><h3>Shortcut open</h3><p>Everyone uses Start → A → B → End.</p><p className="sum">40 + 0 + 40 = <b>80 min</b></p><p>The other way starts with 45 instead of 40, so nobody switches.</p></div>
        <div><h3>Shortcut closed</h3><p>Drivers split 2,000 and 2,000.</p><p className="sum">20 + 45 = <b>65 min</b></p><p>Both routes take the same time, so nobody switches.</p></div>
      </div>
      <p>The program returns {fmt(results.braess.base.avg, 6)} and {fmt(results.braess.oneWay[2].avg!, 6)}. By the same arithmetic the closure should help only between 0.75× and 2.25× traffic. The slider on the map shows that range.</p>

      <h2>Against the published solution: Sioux Falls</h2>
      <table>
        <tbody>
          <tr><th>Published best objective value</th><td>{PUBLISHED.toFixed(10)}</td></tr>
          <tr><th>This project</th><td>{z.toFixed(10)}</td></tr>
          <tr><th>Relative difference</th><td>{sci(Math.abs(z / PUBLISHED - 1))}</td></tr>
        </tbody>
      </table>
      <p className="note">In units of 100,000. This is the Beckmann objective, whose minimum is the equilibrium. The published value comes from the TransportationNetworks collection; see Limits and sources for how it was entered.</p>

      <h2>No driver can do better</h2>
      <p>A checker that shares no code with the solver walks every route, checks that every reachable trip arrives, and finds the quickest route again by another method. This is the most any driver could save, across the saved closures for each network, excluding trips with no route left.</p>
      <table>
        <thead><tr><th>Network</th><th>Average trip</th><th>Largest saving left</th></tr></thead>
        <tbody>{IDS.map(id => <tr key={id}><td>{networks[id].name}</td><td>{fmt(results[id].base.avg, 2)} {networks[id].timeUnit}</td><td>{sci(largest(id))} {networks[id].timeUnit}</td></tr>)}</tbody>
      </table>

      <h2>Two solvers, one answer</h2>
      <p>Python uses Newton steps on all routes together. The browser uses TypeScript and balances one trip pair at a time. They were run on the same cases at {crossCheck.levels.join('×, ')}× traffic.</p>
      <table>
        <thead><tr><th>Network</th><th>Cases</th><th>Largest gap in “% change”</th><th>Largest gap on any road</th></tr></thead>
        <tbody>{IDS.map(id => { const c = crossCheck.networks[id]; return <tr key={id}><td>{networks[id].name}</td><td>{c.cases}</td><td>{sci(c.largestPctPointDifference)} points</td><td>{sci(c.largestFlowDifferenceTrips)} trips</td></tr> })}</tbody>
      </table>

      <h2>Run it here</h2>
      <p>Solve all {sf.oneWay.length + sf.twoWay.length} Sioux Falls closures now, in this browser, and compare them with the saved Python results.</p>
      <button onClick={rerun} disabled={!!live && live.done < live.of}>Solve every closure</button>
      {live && <p data-testid="live" className={live.done === live.of ? 'ok' : ''} aria-live="polite">
        {live.done} of {live.of} solved in {fmt(live.ms / 1000)} s. {live.done === live.of && <>Largest difference from Python: <b>{sci(live.worst)} percentage points</b>. Largest saving left to a driver: <b>{sci(live.saving)} units</b>. The best closure is still {signed(Math.min(...[...sf.oneWay, ...sf.twoWay].map(r => r.pct!)))}.</>}
      </p>}
    </div>
  )
}
