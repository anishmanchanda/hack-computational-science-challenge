import { useState } from 'react'
import { download, fmt, type NetId } from './data.ts'
import { available, clock, profiles, schedule, segments } from './schedule.ts'

const shifts = { Day: [7, 19], Evening: [16, 24], 'All day': [0, 24] }

export function Planner({ open }: { open: (id: NetId, links: number[], level: number) => void }) {
  const [profile, setProfile] = useState<keyof typeof profiles>('Commuter')
  const [shift, setShift] = useState<keyof typeof shifts>('Day')
  const [duration, setDuration] = useState(3)
  const [road, setRoad] = useState(-1)
  const [from, to] = shifts[shift], loads = profiles[profile]
  const plans = schedule(loads, from, to, duration, road)
  const best = plans[0]
  const alternatives = plans.filter(p => p.segment === best.segment)
  const worst = alternatives[alternatives.length - 1]
  const ties = alternatives.filter(p => p !== best && Math.abs(p.delay - best.delay) < 1e-8)
  const csv = () => download('nyc-work-windows.csv',
    'simulated_profile,segment,start,end,net_trip_minutes,faster,same,slower\n' +
    plans.map(p => [profile, p.segment.name, clock(p.start), clock(p.end), p.delay, p.faster, p.same, p.slower].join(',')).join('\n'), 'text/csv')
  return <div className="planner">
    <h1>When should the roadworks start?</h1>
    <p>Upper West Side, NYC · Simulated hourly traffic on a 2022 street map. Pick a segment or compare all feasible jobs.</p>
    <div className="filters">
      <label>Street segment<select value={road} onChange={e => setRoad(+e.target.value)}>
        <option value={-1}>All feasible segments ({available.length})</option>
        {[...available].sort((a,b) => a.name.localeCompare(b.name)).map(s => <option value={s.i} key={s.i}>{s.name}</option>)}
      </select></label>
      <label>Demand pattern<select value={profile} onChange={e => setProfile(e.target.value as keyof typeof profiles)}>
        {Object.keys(profiles).map(k => <option key={k}>{k}</option>)}
      </select></label>
      <label>Work hours<select value={shift} onChange={e => setShift(e.target.value as keyof typeof shifts)}>
        {Object.entries(shifts).map(([k, [a, b]]) => <option key={k} value={k}>{k} · {clock(a)}–{clock(b)}</option>)}
      </select></label>
      <label>Duration<select value={duration} onChange={e => setDuration(+e.target.value)}>
        {[1, 2, 3, 4, 6, 8].map(k => <option key={k} value={k}>{k} {k === 1 ? 'hour' : 'hours'}</option>)}
      </select></label>
    </div>
    <div className="workresult" aria-live="polite">
      <section className="recommend">
        <span>Least total delay · {plans.length} options</span>
        <strong data-testid="window">{clock(best.start)}–{clock(best.end)}</strong>
        <h2>{best.segment.name}</h2>
        <p><b>{fmt(best.delay)} extra trip-minutes</b> across all drivers. {fmt(best.slower, 0)} trips slow down, {fmt(best.faster, 0)} speed up and {fmt(best.same, 0)} stay about the same.</p>
        {ties.length > 0 && <p>Also tied for best at {ties.map(t => clock(t.start)).join(', ')}.</p>}
        {worst.delay - best.delay > 1e-8 && <p>Starting at {clock(worst.start)} on this segment would cost another <b>{fmt(worst.delay - best.delay)} trip-minutes</b>.</p>}
      </section>
      <section className="profile">
        <h2>Hourly demand · {profile}</h2>
        <div className="hours" aria-label="Hourly multiples of baseline demand">
          {loads.map((v,i) => <div key={i}>
            <i className={i >= best.start && i < best.end ? 'chosen' : i >= from && i < to ? 'allowed' : ''} style={{ height: 115 * v }} title={clock(i) + ' · ' + v + '×'}/>
            <small>{i % 3 === 0 ? clock(i).slice(0,2) : ' '}</small>
          </div>)}
        </div>
        <p className="key"><span>Selected</span><span>Available</span><span>Outside shift</span></p>
        <p className="note">Check a selected hour on the map</p>
        <div className="actions">{best.window.map(h => <button key={h.hour} className="plain" onClick={() => open('nyc', best.segment.row.links, h.level)}>{clock(h.hour)} · {h.level}× ↗</button>)}</div>
      </section>
    </div>
    <section className="options">
      <h2>Compare starts on {best.segment.name}</h2>
      <div className="windows">{alternatives.map(p => <div key={p.start}>
        <span>{clock(p.start)}</span><i style={{ width: (p.delay / worst.delay * 100) + '%' }} /><b>{fmt(p.delay)} min</b>
      </div>)}</div>
      <button className="plain" onClick={csv}>Download all {plans.length} options</button>
    </section>
    <p className="note">Each hour scales the same simulated trip table and settles independently. We add the extra minutes versus leaving the street open at that hour. Trip counts are rounded, with changes within 0.1% counted as unchanged. We exclude {segments.length - available.length} segments that disconnect trips. No queue carryover, work costs or detours beyond this boundary. <a href="#/limits">Assumptions and sources</a> · © OpenStreetMap contributors.</p>
  </div>
}
