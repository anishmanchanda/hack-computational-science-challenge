import { useState } from 'react'
import { download, fmt, type NetId } from './data.ts'
import { available, clock, profiles, schedule, segments } from './schedule.ts'
import { observedWindows } from './counts.ts'

const shifts = { Day: [7, 19], Evening: [16, 24], 'All day': [0, 24] }
const initial = available.find(s => s.row.links.includes(53))!
const byName = [...segments].sort((a,b) => a.name.localeCompare(b.name))

type HoursProps = { loads: number[]; from: number; to: number; start: number; end: number; measured?: boolean }
function Hours({ loads, from, to, start, end, measured }: HoursProps) {
  const max = Math.max(...loads)
  return <>
    <div className="hours" aria-label={measured ? 'Mean hourly vehicle counts' : 'Hourly multiples of baseline demand'}>
      {loads.map((v,i) => <div key={i}>
        <i className={i >= start && i < end ? 'chosen' : i >= from && i < to ? 'allowed' : ''}
          style={{ height: 148 * v / max }} title={clock(i) + ' · ' + (measured ? fmt(v,0)+' vehicles' : v+'×')}/>
        <small>{i % 3 === 0 ? clock(i).slice(0,2) : ' '}</small>
      </div>)}
    </div>
    <p className="key"><span>Selected</span><span>Available</span><span>Outside shift</span></p>
  </>
}

function Observed({ weekend, from, to, duration }: {weekend: boolean; from: number; to: number; duration: number}) {
  const {plans,best,comparison,hourly,wins,trainingDays,testDays} = observedWindows(weekend,from,to,duration)
  const delta = comparison.observed - best.observed
  const csv = () => download('i94-inspection.csv',
    'day_type,start,end,mean_vehicles_2017,mean_vehicles_2018\n' +
    plans.map(p => [weekend ? 'weekend' : 'weekday',clock(p.start),clock(p.end),p.expected,p.observed].join(',')).join('\n'), 'text/csv')
  return <>
    <div className="workresult" aria-live="polite">
      <section className="recommend">
        <span>Lightest traffic in 2017 · {plans.length} starts</span>
        <strong data-testid="window">{clock(best.start)}–{clock(best.end)}</strong>
        <h2>Westbound I-94 · Minneapolis–St. Paul</h2>
        <p>Suppose a crew needs a lane for an inspection. At this time an average of <b>{fmt(best.expected,0)} vehicles</b> passed the sensor during the work window.</p>
        <p>The busiest option started at {clock(comparison.start)} with {fmt(comparison.expected,0)} vehicles.</p>
      </section>
      <section className="profile">
        <h2>Vehicles per hour · {trainingDays} {weekend?'weekend days':'weekdays'} in 2017</h2>
        <Hours loads={hourly} from={from} to={to} {...best} measured />
        <h2>Did it hold up in 2018?</h2>
        {plans.length === 1 ? <p>Only one start fits this shift.</p> : <p data-testid="holdout">
          <b>{fmt(best.observed,0)} vs {fmt(comparison.observed,0)} vehicles</b> on average at the two starts.
          The selected window saw {fmt(Math.abs(delta) / comparison.observed * 100)}% {delta >= 0 ? 'fewer' : 'more'} vehicles on average and was quieter on {wins} of {testDays} days.
        </p>}
      </section>
    </div>
    <section className="options">
      <h2>Compare starts by average vehicle count in 2017</h2>
      <div className="windows">{plans.map(p => <div key={p.start}>
        <span>{clock(p.start)}</span><i style={{width:p.expected/comparison.expected*100+'%'}}/><b>{fmt(p.expected,0)}</b>
      </div>)}</div>
      <button className="plain" onClick={csv}>Download both years</button>
    </section>
    <p className="note">Observed traffic · Hypothetical job. We compare January through September in both years at station 301, keeping complete days with positive counts. We use 2017 alone to select both starts. Passing vehicles measure exposure to potential work, without estimating delays, detours or the effects of an actual closure. <a href="#/limits">Source and exclusions</a></p>
  </>
}

export function Planner({ open, link }: { open: (id: NetId, links: number[], level: number) => void; link?: number }) {
  const [profile, setProfile] = useState<keyof typeof profiles>('Commuter')
  const [shift, setShift] = useState<keyof typeof shifts>('Day')
  const [duration, setDuration] = useState(3)
  const [road, setRoad] = useState(segments.find(s => link !== undefined && s.row.links.includes(link))?.i ?? initial.i)
  const [from, to] = shifts[shift], loads = profiles[profile]
  const measured = road === -1
  const plans = schedule(loads, from, to, duration, road)
  const best = plans[0], worst = plans.at(-1)
  const ties = plans.filter(p => p !== best && Math.abs(p.delay - best.delay) < 1e-8)
  const csv = () => download('nyc-work-windows.csv',
    'simulated_profile,segment,start,end,net_trip_minutes,faster,same,slower\n' +
    plans.map(p => [profile, p.segment.name, clock(p.start), clock(p.end), p.delay, p.faster, p.same, p.slower].join(',')).join('\n'), 'text/csv')
  return <div className="planner">
    <h1>When should the roadworks start?</h1>
    <p>Choose the street that needs work, then compare start times for the same job.</p>
    <div className="tabs jobs" role="group" aria-label="Work site">
      <button aria-pressed={!measured} onClick={() => setRoad(initial.i)}>NYC · Simulated detours</button>
      <button aria-pressed={measured} onClick={() => setRoad(-1)}>I-94 · Observed counts</button>
    </div>
    <div className="filters">
      <label>Street segment<select value={road} onChange={e => setRoad(+e.target.value)}>
        <option value={-1}>I-94 westbound · Station 301</option>
        <optgroup label="Upper West Side, NYC">{byName.map(s => <option value={s.i} key={s.i}>{s.name}{s.row.cutOffTrips ? ' · cuts off trips' : ''}</option>)}</optgroup>
      </select></label>
      <label>{measured ? 'Days' : 'Demand pattern'}<select value={profile} onChange={e => setProfile(e.target.value as keyof typeof profiles)}>
        <option value="Commuter">{measured ? 'Weekdays' : 'Commuter'}</option><option>Weekend</option>
      </select></label>
      <label>Work hours<select value={shift} onChange={e => setShift(e.target.value as keyof typeof shifts)}>
        {Object.entries(shifts).map(([k, [a, b]]) => <option key={k} value={k}>{k} · {clock(a)}–{clock(b)}</option>)}
      </select></label>
      <label>Duration<select value={duration} onChange={e => setDuration(+e.target.value)}>
        {[1, 2, 3, 4, 6, 8].map(k => <option key={k} value={k}>{k} {k === 1 ? 'hour' : 'hours'}</option>)}
      </select></label>
    </div>
    {measured ? <Observed weekend={profile==='Weekend'} from={from} to={to} duration={duration}/> :
    !best || !worst ? <section className="options" role="status"><h2>No feasible start</h2>
      <p>This closure strands trips at every tested demand. Check access and detours before scheduling.</p>
      <button onClick={() => open('nyc',segments.find(s=>s.i===road)!.row.links,1)}>Inspect cutoff on map</button>
    </section> : <>
    <div className="workresult" aria-live="polite">
      <section className="recommend">
        <span>Least simulated delay · {plans.length} starts</span>
        <strong data-testid="window">{clock(best.start)}–{clock(best.end)}</strong>
        <h2>{best.segment.name}</h2>
        <p><b>{fmt(best.delay)} extra trip-minutes</b> across all drivers. {fmt(best.slower, 0)} trips slow down, {fmt(best.faster, 0)} speed up and {fmt(best.same, 0)} stay about the same.</p>
        {ties.length > 0 && <p>Also tied for best at {ties.map(t => clock(t.start)).join(', ')}.</p>}
        {worst.delay - best.delay > 1e-8 && <p>Starting at {clock(worst.start)} would cost another <b>{fmt(worst.delay - best.delay)} trip-minutes</b>.</p>}
      </section>
      <section className="profile">
        <h2>Hourly demand · {profile}</h2>
        <Hours loads={loads} from={from} to={to} start={best.start} end={best.end} />
        <p className="note">Check a selected hour on the map</p>
        <div className="actions">{best.window.map(h => <button key={h.hour} className="plain" onClick={() => open('nyc', best.segment.row.links, h.level)}>{clock(h.hour)} · {h.level}× ↗</button>)}</div>
      </section>
    </div>
    <section className="options">
      <h2>Compare starts on {best.segment.name}</h2>
      <div className="windows">{plans.map(p => <div key={p.start}>
        <span>{clock(p.start)}</span><i style={{ width: (p.delay / worst.delay * 100) + '%' }} /><b>{fmt(p.delay)} min</b>
      </div>)}</div>
      <button className="plain" onClick={csv}>Download all {plans.length} options</button>
    </section>
    <p className="note">Each hour scales the same simulated trip table and settles independently. We add the extra minutes versus leaving the street open at that hour. Trip counts are rounded, with changes within 0.1% counted as unchanged. No queue carryover, work costs or detours beyond this boundary. <a href="#/limits">Assumptions and sources</a> · © OpenStreetMap contributors.</p>
    </>}
  </div>
}
