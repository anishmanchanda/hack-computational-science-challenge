import { available, segments } from './schedule.ts'
import { Sensitivity } from './Sensitivity.tsx'
import { helBest, helBoth, helMinutes, helStreet, closureName, download, fmt, networks, results, signed, towns, type NetId, type Row } from './data.ts'

const names = (id: NetId, ids: number[]) => closureName(networks[id], ids.map(l => networks[id].links.findIndex(k => k.id === l)))
const ranked = (rows: Row[]) => rows.filter(r => r.pct !== null).sort((a, b) => a.pct! - b.pct!)

export function Findings({ open }: { open: (id: NetId, links?: number[]) => void }) {
  const hel = results.helsinki
  const trials = [...hel.oneWay, ...hel.twoWay]
  const ny = [...results.nyc.oneWay, ...results.nyc.twoWay]
  const sf = results.siouxfalls, bestSf = ranked([...sf.oneWay, ...sf.twoWay])[0]
  const roads = ranked(sf.twoWay), worst = roads.slice(-5).reverse()
  const levels = sf.sweep, helpfulLevels = levels.filter(s => s.helpful > 0).length
  const pairs = Object.values(sf.pairs), pairTested = pairs.reduce((s, p) => s + p.tested, 0), pairHelp = pairs.reduce((s, p) => s + p.helpful, 0)
  const quiet = levels.reduce((a, b) => (Math.abs(b.level - 0.3) < Math.abs(a.level - 0.3) ? b : a))
  const nOne = sf.oneWay.length
  const cheapest = (lv: number) => {
    const s = levels.find(l => l.level === lv)!, all = s.pctByOption.slice(nOne)
    const i = all.reduce<number>((a, x, k) => (x !== null && (all[a] === null || x < all[a]!) ? k : a), 0)
    return { pct: all[i]!, links: sf.twoWay[i].links }
  }
  const share = (100 * towns.withHelpful) / towns.connected
  const gains = towns.towns.filter(t => t.connected && (t.helpful ?? 0) > 0).map(t => -t.bestPct!)
  const bins = [[0, 0.1], [0.1, 0.25], [0.25, 0.5], [0.5, 1], [1, 2]], counts = bins.map(([a, b]) => gains.filter(g => g > a && g <= b).length)
  return (
    <div className="prose">
      <h1>One direction saves {fmt(helMinutes,0)} trip-minutes. Closing both costs time.</h1>
      <p className="big">In our Helsinki simulation, closing <button className="link" onClick={()=>open('helsinki',helBest.links)}>{helStreet} {names('helsinki',helBest.links)}</button> cuts the average by {fmt((hel.base.avg-helBest.avg!)*60,2)} seconds. That adds up over {fmt(hel.trips,0)} hourly trips, but {fmt(helBest.slower!,0)} get slower.</p>
      <p>Close <button className="link" onClick={()=>open('helsinki',helBoth.links)}>both directions</button> and average time rises {fmt(helBoth.pct!,2)}%. We tested {trials.length} closures at baseline. {trials.filter(r=>r.pct!==null && r.pct < -0.01).length} helped. The model uses assumed traffic and a simplified map. <a href="#/limits">See the calibration</a>.</p>

      <table>
        <thead><tr><th>Network</th><th>Closures tested</th><th>That help</th><th>Best result</th></tr></thead>
        <tbody>
          <tr><td>Textbook, 4 places</td><td>{results.braess.oneWay.length + results.braess.twoWay.length}</td><td>1</td><td><button className="link" onClick={() => open('braess', [3])}>{signed(results.braess.oneWay[2].pct!)}</button></td></tr>
          <tr><td>Helsinki, simulated baseline</td><td>{trials.length}</td><td>{trials.filter(r=>r.pct!==null && r.pct < -0.01).length}</td><td><button className="link" onClick={()=>open('helsinki',helBest.links)}>{signed(helBest.pct!,2)}</button></td></tr>
          <tr><td>NYC, simulated baseline</td><td>{ny.length}</td><td>{ny.filter(r => r.pct !== null && r.pct < -0.01).length}</td><td><button className="link" onClick={() => open('nyc', ranked(ny)[0].links)}>{signed(ranked(ny)[0].pct!, 2)}</button></td></tr>
          <tr><td>Sioux Falls, published traffic</td><td>{sf.oneWay.length + sf.twoWay.length}</td><td>{[...sf.oneWay, ...sf.twoWay].filter(r => r.pct !== null && r.pct < -0.01).length}</td><td><button className="link" onClick={() => open('siouxfalls', bestSf.links)}>{signed(bestSf.pct!)}</button></td></tr>
          <tr><td>Sioux Falls, same-kind pairs</td><td>{fmt(pairTested, 0)}</td><td>{pairHelp}</td><td>{signed(Math.min(...pairs.map(p => p.best[0].pct!)))}</td></tr>
          <tr><td>Sioux Falls, {levels.length} traffic levels from {levels[0].level}× to {levels[levels.length - 1].level}×</td><td>{fmt(levels.reduce((s, l) => s + l.tested, 0), 0)}</td><td>{levels.reduce((s, l) => s + l.helpful, 0)}</td><td>{signed(Math.min(...levels.map(l => l.bestPct)))}</td></tr>
          <tr><td>{towns.connected} generated towns</td><td>{fmt(towns.closuresTested, 0)}</td><td>{towns.helpfulClosures}</td><td><button className="link" onClick={() => open('town', results.town.twoWay.reduce((a, b) => ((b.pct ?? 9) < (a.pct ?? 9) ? b : a)).links)}>{signed(towns.bestPct)}</button></td></tr>
        </tbody>
      </table>
      <p className="note">Minus means faster. Singles cover each direction and each two-way segment. Pairs combine two directions or two whole two-way roads. A gain must exceed 0.01%. Disconnections count as tests and never as gains.</p>

      <h2>Manhattan · who pays for a detour?</h2>
      <p>We used a 2022 OpenStreetMap snapshot of the Upper West Side with {fmt(results.nyc.trips,0)} simulated trips per hour. Of {segments.length} whole segments, {segments.length - available.length} disconnect trips when closed. Here are the smallest and largest delays among the remaining {available.length}.</p>
      {[available[0], available[available.length-1]].map(({name,row}) => <p key={name}>
        <button className="link" onClick={() => open('nyc', row.links)}>{name}</button> · <b>{signed(row.pct!,2)}</b><br/>
        {fmt(row.slower!,0)} trips slower, {fmt(row.faster!,0)} faster, {fmt(row.same!,0)} within 0.1%.
      </p>)}
      <p>No single closure helped at any of the {results.nyc.sweep.length} simulated demand levels. <a href="#/planner">Schedule a repair</a> to compare delay by hour.</p>
      <h2>Sioux Falls: {helpfulLevels === 0 ? 'no gains in the tested cases' : `closures help at ${helpfulLevels} traffic levels`}</h2>
      <p>{helpfulLevels === 0 && pairHelp === 0
        ? 'No single closure or tested pair shortens the average trip at published traffic, and no single closure does at any traffic level tested.'
        : 'Changed traffic is needed for some of these results; the level is shown in the table above.'} Perfect coordination would save only {fmt(100 * (1 - sf.base.optimumAvg / sf.base.avg))}%, so there was little room for a closure to win.</p>

      <h2>The roads to protect</h2>
      <p>The same search ranks which roads the network can least afford to lose, for example to flooding or a bridge repair.</p>
      <ol className="worst">
        {worst.map(r => <li key={r.links.join()}><button className="link" onClick={() => open('siouxfalls', r.links)}>{names('siouxfalls', r.links)}</button><i style={{ width: `${(60 * r.pct!) / worst[0].pct!}%` }} /><b>{signed(r.pct!)}</b></li>)}
      </ol>

      <h2>When a road has to close anyway</h2>
      <p>For roadworks, the useful questions are which road and when. At published traffic the least harmful whole-road closure is {names('siouxfalls', cheapest(1).links)}, at {signed(cheapest(1).pct)}. At {quiet.level}× traffic it is {names('siouxfalls', cheapest(quiet.level).links)}, at {signed(cheapest(quiet.level).pct, 2)}.</p>

      <h2>The original generated towns</h2>
      <p>We generated {towns.seeds} towns from fixed random rules; {towns.connected} were fully connected. <b>{towns.withHelpful} of them ({fmt(share)}%)</b> had at least one helpful closure, and the largest gain was {fmt(-towns.bestPct)}%.</p>
      <div className="hist" role="img" aria-label={`Best gain among the ${gains.length} towns with a helpful closure: ${bins.map(([a, b], i) => `${counts[i]} between ${a} and ${b} percent`).join(', ')}`}>
        {counts.map((c, i) => <div key={i}><b>{c}</b><i style={{ height: `${(110 * c) / Math.max(...counts)}px` }} /><span>{bins[i][0]}–{bins[i][1]}%</span></div>)}
      </div>
      <p className="note">Best gain in each of the {gains.length} towns where a closure helps. These towns are generated, not real, so the share describes our rules, not cities.</p>

      <Sensitivity />
      <h2>Take the results</h2>
      <div className="actions">
        {(['helsinki', 'nyc', 'siouxfalls', 'braess', 'town'] as const).map(id => <button key={id} className="plain" onClick={() => download(`${id}.json`, JSON.stringify(results[id], null, 1))}>{networks[id].name}</button>)}
        <button className="plain" onClick={() => download('towns.json', JSON.stringify(towns, null, 1))}>All generated towns</button>
      </div>
      <p className="note"><code>./reproduce.sh</code> in the repository recomputes every figure on this page.</p>
    </div>
  )
}
