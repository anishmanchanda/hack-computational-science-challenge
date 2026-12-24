import { fmt, networks, results, towns } from './data.ts'

export function Limits() {
  return (
    <div className="prose">
      <h1>What this does not tell you</h1>
      <ul>
        <li><b>These are not today’s streets.</b> Sioux Falls here is a simplified research network from the 1970s. Nothing on this site is advice about closing a real road.</li>
        <li><b>The number of trips is fixed.</b> Real people also change when they travel, how, and whether they go at all.</li>
        <li><b>Traffic is steady.</b> Roadworks treats each hour as a new equilibrium, with a simulated demand multiplier. There are no queues spilling back, traffic lights or crashes.</li>
        <li><b>Drivers are assumed to know every route</b> and to care only about time.</li>
        <li><b>The search is exhaustive only for what it lists:</b> single directions and whole segments. Sioux Falls pairs combine two directions or two two-way roads at published demand. No mixed pairs or triples were searched.</li>
        <li><b>Sioux Falls time is shown in plain “units”.</b> The copy of the data we used does not name its unit. Percentages do not depend on it.</li>
      </ul>
      <h2>The model</h2>
      <p>A road’s travel time grows with its traffic: <span className="eq">t(v) = t₀ · (1 + B · (v / capacity)<sup>p</sup>)</span></p>
      <p>Traffic settles when every used route between two places takes the same time and no unused route is quicker. This is Wardrop’s principle. Beckmann showed that it is the minimum of a convex function, so road traffic has one answer when times rise with traffic. That is why two different solvers can be compared.</p>
      <h2>How busy are the mapped streets?</h2>
      <p>We chose a moderately congested scenario. For each map we varied a uniform hourly trip count per ordered pair, picking the whole number nearest a 35% increase over free-flow shortest paths. The target is an assumption. No local counts were used.</p>
      <table><thead><tr><th>Map</th><th>Free (min)</th><th>1× (min)</th><th>Increase</th></tr></thead>
        <tbody>{(['nyc','helsinki'] as const).map(id=>{
          const raw = networks[id], c = raw.calibration!, avg = results[id].base.avg
          return <tr key={id}><td>{raw.name}</td><td>{fmt(c.free,3)}</td><td>{fmt(avg,3)}</td><td>{fmt(100*(avg/c.free-1))}%</td></tr>
        })}</tbody>
      </table>
      <p>These small networks omit outside detours, turn restrictions and signals. A road near the boundary can have an outsized effect. Extreme delays are stress tests of the assumed capacity curve.</p>
      <h2>Observed work-window example</h2>
      <p>Westbound I-94 in Minnesota, ATR station 301. <a href="https://doi.org/10.24432/C5X60B">UCI Metro Interstate Traffic Volume</a> · CC BY 4.0, via <a href="https://pypi.org/project/greykite/1.1.0/">Greykite</a>. We collapse duplicate weather rows, discard incomplete days, zeros and conflicting readings, and use January–September in 2017 and 2018. The proposed inspection is hypothetical. Counts cannot tell us how long a detour would take.</p>
      <h2>Sources</h2>
      <ul>
        <li>D. Braess, “Über ein Paradoxon aus der Verkehrsplanung”, 1968. The paradox is his, not ours.</li>
        <li>J. G. Wardrop, “Some theoretical aspects of road traffic research”, 1952.</li>
        <li>M. Beckmann, C. B. McGuire and C. B. Winsten, <i>Studies in the Economics of Transportation</i>, 1956.</li>
        <li>L. J. LeBlanc, E. K. Morlok and W. P. Pierskalla, 1975: the Sioux Falls network.</li>
        <li>Sioux Falls data: copied from the <a href="https://www.aequilibrae.com">AequilibraE</a> 2.0.0 package (MIT licence with a credit clause), which takes it from the <a href="https://github.com/bstabler/TransportationNetworks">TransportationNetworks</a> collection. Only traffic levels were changed, and only where the page says so.</li>
        <li>The published objective value was typed in from the AI assistant’s knowledge of that collection, because the build had no access to the site. Compare it with the collection’s Sioux Falls page.</li>
        <li>Upper West Side · {networks.nyc.source} <a href="https://www.openstreetmap.org/copyright">Map licence</a> · <a href="https://pypi.org/project/momepy/1.0.0/">Source package</a>. We use the recorded lengths and directions, with junctions spaced apart for display. Detours outside this small area are excluded.</li>
        <li>Helsinki · {networks.helsinki.source} <a href="https://www.openstreetmap.org/copyright">Map licence</a> · <a href="https://pypi.org/project/pyrosm/0.29.1/">Source package</a>. We simplified junctions and chose widely separated trip endpoints. Only trips between these endpoints count toward disconnection.</li>
        <li>NYC assumes {networks.nyc.calibration!.tripsPerPair} trips per ordered pair per hour across all junctions. Helsinki uses {networks.helsinki.calibration!.tripsPerPair} between each pair of {new Set(networks.helsinki.demand.map(d=>d[0])).size} zones. Assumed speeds in km/h and capacities per hour per direction are primary 25/1200, secondary 22/900, tertiary 20/700 and residential or unclassified 18/500. The BPR coefficient is 0.15 and the exponent is 4. The street map may have changed. No traffic counts were used.</li>
        <li>Generated town: {networks.town.source}. It was chosen from {towns.connected} because its best closure helps most.</li>
      </ul>
      <h2>AI use</h2>
      <p>Claude wrote most of the initial code, tests and text. OpenAI Codex developed the NYC, scheduling and sensitivity work and demo materials. No AI model runs in this app.</p>
    </div>
  )
}
