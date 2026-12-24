import { closureName, networks, results } from './data.ts'

const raw = networks.nyc
const study = results.nyc
const rows = [...study.oneWay, ...study.twoWay]
// Include a one-way street once, but only the combined closure for two-way streets.
const paired = new Set(study.twoWay.flatMap(row => row.links))
export const segments = rows.flatMap((row, i) => {
  if (row.links.length === 1 && paired.has(row.links[0])) return []
  const indices = row.links.map(id => raw.links.findIndex(l => l.id === id))
  const name = raw.links[indices[0]].street + ' ' + closureName(raw, indices)
  return [{ i, name, row }]
})
export const available = segments.filter(s => !s.row.cutOffTrips).sort((a, b) => a.row.pct! - b.row.pct!)

// Illustrative hourly demand multipliers, midnight through 23:00 local time.
export const profiles = {
  Commuter: [0.3,0.2,0.2,0.2,0.3,0.4,0.7,1,1.3,1.1,0.8,0.7,0.8,0.8,0.7,0.9,1.1,1.4,1.2,0.9,0.7,0.6,0.5,0.4],
  Weekend:  [0.5,0.4,0.3,0.2,0.2,0.2,0.3,0.4,0.6,0.7,0.9,1,1.2,1.1,1,1,0.9,0.8,0.9,0.8,0.8,0.7,0.6,0.5],
}
export const clock = (hour: number) => String(hour).padStart(2, '0') + ':00'

/** Enumerate contiguous windows in a shift. Sum trip-minutes against each hour's open network. */
export function schedule(profile: number[], start: number, end: number, duration: number, road = -1) {
  const hours = profile.map((level, hour) => {
    const saved = study.sweep.find(s => s.level === level)!
    return { hour, level, saved, trips: study.trips * level }
  })
  const plans = []
  for (const s of available) {
    if (road !== -1 && road !== s.i) continue
    for (let h = start; h + duration <= end; h++) {
      let delay = 0, faster = 0, slower = 0, same = 0
      const window = hours.slice(h, h + duration)
      for (const { saved, trips } of window) {
        const pct = saved.pctByOption[s.i]
        if (pct === null) throw Error('Inaccessible segment in candidates')
        delay += trips * saved.avg * pct / 100
        const counts = saved.impact![s.i]
        faster += counts[0]!
        same += counts[1]!
        slower += counts[2]!
      }
      plans.push({ segment: s, start: h, end: h + duration, delay, faster, slower, same, window })
    }
  }
  return plans.sort((a, b) => a.delay - b.delay || a.start - b.start || a.segment.i - b.segment.i)
}
