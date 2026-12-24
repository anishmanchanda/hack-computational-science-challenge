import sample from '../../results/sensitivity.json'
import { download, fmt } from './data.ts'

const connected = sample.filter(r => r.connected)
// Match the two powers on all remaining inputs, including the actual random draw.
const keyOf = (r: typeof sample[number]) => [r.seed, r.layout, r.side, r.load].join('/')
const low = new Map(connected.filter(r => r.power === 2).map(r => [keyOf(r), !!r.helpful]))
const high = connected.filter(r => r.power === 4)
const gained = high.filter(r => r.helpful && low.get(keyOf(r)) === false).length
const lost = high.filter(r => !r.helpful && low.get(keyOf(r))).length

function rate(group: typeof sample) {
  const count = group.filter(r => r.helpful! > 0).length
  return `${count}/${group.length} (${fmt(100 * count / group.length)}%)`
}
const layouts = { grid: 'Full grid', sparse: 'Gaps + diagonals', rings: 'Rings + spokes' }

export function Sensitivity() {
  return <>
    <h2>Which simulated layouts had more gains?</h2>
    <p>We changed layout, size, demand and the exponent in the congestion curve. Each cell counts connected scenarios with at least one helpful single closure. The same seeds repeat across settings.</p>
    <table>
      <thead><tr><th>Layout</th><th>Power 2</th><th>Power 4</th></tr></thead>
      <tbody>{Object.entries(layouts).map(([key, name]) => <tr key={key}><th>{name}</th>
        {[2,4].map(p => <td key={p}>{rate(connected.filter(r => r.layout === key && r.power === p))}</td>)}</tr>)}</tbody>
    </table>
    <p>Rings with spokes had the highest share at both powers. One hypothesis is that a steeper curve rewards rerouting off bottlenecks. Another is that rings benefit from more candidate closures. We did not measure bottleneck relief or match the number of candidates, so neither mechanism is established.</p>
    <table>
      <thead><tr><th>Factor</th><th>Settings and helpful shares</th></tr></thead>
      <tbody>{(['side', 'load', 'power'] as const).map(key => <tr key={key}>
        <th>{{side:'Junctions', load:'Load', power:'Power'}[key]}</th>
        <td>{[...new Set(connected.map(r => r[key]))].sort().map(v => <div key={v}><b>{key === 'side' ? v*v : key === 'load' ? fmt(v*100,0)+'%' : v}</b> · {rate(connected.filter(r => r[key] === v))}</div>)}</td>
      </tr>)}</tbody>
    </table>
    <p><b>Hold streets and demand fixed.</b> Of {high.length} matched comparisons, switching from power 2 to 4 introduced a helpful closure in {gained} cases and removed the last helpful closure in {lost}. The other {high.length - gained - lost} kept the same yes or no result.</p>
    <p>Higher load alone didn’t predict more gains. Load sets free-flow trip time as a share of capacity-weighted street time, before rounding trips. Each comparison pools the other settings.</p>
    <p className="note">{connected.length} of {sample.length} scenarios were connected, covering {fmt(connected.reduce((s,r) => s + r.tested!, 0), 0)} closure tests. These are repeated simulations on generated maps. They cannot estimate a frequency for cities.</p>
    <button className="plain" onClick={() => download('sensitivity.json', JSON.stringify(sample))}>Download sensitivity study</button>
  </>
}
