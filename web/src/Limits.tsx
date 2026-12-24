import { networks, towns } from './data.ts'

export function Limits() {
  return (
    <div className="prose">
      <h1>What this does not tell you</h1>
      <ul>
        <li><b>These are not today’s streets.</b> Sioux Falls here is a simplified research network from the 1970s. Nothing on this site is advice about closing a real road.</li>
        <li><b>The number of trips is fixed.</b> Real people also change when they travel, how, and whether they go at all.</li>
        <li><b>Traffic is steady.</b> There are no queues spilling back, traffic lights, crashes or time of day.</li>
        <li><b>Drivers are assumed to know every route</b> and to care only about time.</li>
        <li><b>The search is exhaustive only for what it lists:</b> every single closure and every pair at published traffic, and single closures at other traffic levels. Three or more closures were not searched.</li>
        <li><b>Sioux Falls time is shown in plain “units”.</b> The copy of the data we used does not name its unit. Percentages do not depend on it.</li>
      </ul>
      <h2>The model</h2>
      <p>A road’s travel time grows with its traffic: <span className="eq">t(v) = t₀ · (1 + B · (v / capacity)<sup>p</sup>)</span></p>
      <p>Traffic settles when every used route between two places takes the same time and no unused route is quicker. This is Wardrop’s principle. Beckmann showed that it is the minimum of a convex function, so road traffic has one answer when times rise with traffic. That is why two different solvers can be compared.</p>
      <h2>Sources</h2>
      <ul>
        <li>D. Braess, “Über ein Paradoxon aus der Verkehrsplanung”, 1968. The paradox is his, not ours.</li>
        <li>J. G. Wardrop, “Some theoretical aspects of road traffic research”, 1952.</li>
        <li>M. Beckmann, C. B. McGuire and C. B. Winsten, <i>Studies in the Economics of Transportation</i>, 1956.</li>
        <li>L. J. LeBlanc, E. K. Morlok and W. P. Pierskalla, 1975: the Sioux Falls network.</li>
        <li>Sioux Falls data: copied from the <a href="https://www.aequilibrae.com">AequilibraE</a> 2.0.0 package (MIT licence with a credit clause), which takes it from the <a href="https://github.com/bstabler/TransportationNetworks">TransportationNetworks</a> collection. Only traffic levels were changed, and only where the page says so.</li>
        <li>The published objective value was typed in from the AI assistant’s knowledge of that collection, because the build had no access to the site. Compare it with the collection’s Sioux Falls page.</li>
        <li>Generated town: {networks.town.source}. It was chosen from {towns.connected} because its best closure helps most.</li>
      </ul>
      <h2>AI use</h2>
      <p>Claude, an AI coding agent, wrote most of the code, tests and text. No AI model runs in this app.</p>
    </div>
  )
}
