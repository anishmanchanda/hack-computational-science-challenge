import { useEffect, useMemo, useRef, useState } from 'react'
import { OwnNetwork } from './OwnNetwork.tsx'
import { RoadMap, colour } from './RoadMap.tsx'
import { helIndex, helStreet, helMinutes, bestTownClosure, closureName, download, fmt, label, linkName, networks, results, signed, tiny, towns, type NetId } from './data.ts'
import { build, reverseOf, type RawNetwork } from './model.ts'
import { change, compareTrips, optimum, rank, settle, sortRanked, type Ranked, type State } from './study.ts'

const TABS: [NetId, string][] = [['braess', 'Textbook'], ['siouxfalls', 'Sioux Falls'], ['nyc', 'NYC'], ['helsinki', 'Helsinki'], ['town', 'Generated town']]
const INTRO: Record<string, string> = {
  braess: '4,000 drivers go from Start to End. The road from A to B is a free shortcut. Close it and see what happens.',
  siouxfalls: 'The standard research network: 24 places, 76 one-way links, 360,600 trips. Try to find a road worth closing. Crowded places are drawn slightly apart.',
  nyc: 'Upper West Side · Simulated demand on a 2022 map. Close a segment to plan repairs.',
  helsinki: 'Helsinki · Simulated trips on a simplified street map. Compare one direction with both.',
  town: `A made-up town, picked because it has the most helpful closure of the ${towns.connected} we generated. Close ${bestTownClosure} first.`,
}
const maxLevel = (raw: RawNetwork) => (raw.id === 'braess' ? 2.5 : 2)

export function Explore({ raw, start, initialLevel, onNetwork, schedule }: { schedule: (link:number) => void; initialLevel: number; raw: RawNetwork; start: number[]; onNetwork: (r: RawNetwork, closed?: number[]) => void }) {
  const [level, setLevel] = useState(initialLevel)
  const [whole, setWhole] = useState(start.length !== 1 || reverseOf(raw,start[0]) === null)
  const [closed, setClosed] = useState<number[]>(start)
  const [focus, setFocus] = useState<number | null>(null)
  const [own, setOwn] = useState(raw.id === 'own')

  const before = useMemo(() => settle(build(raw, level)), [raw, level])
  const after = useMemo(() => (closed.length ? settle(before.net, closed, before.eq) : before), [before, closed])
  const best = useMemo(() => optimum(before.net), [before])
  const toggle = (i: number) => {
    const j = whole ? reverseOf(raw, i) : null, set = j === null ? [i] : [i, j]
    setClosed(c => (c.includes(i) ? c.filter(x => !set.includes(x)) : [...c.filter(x => !set.includes(x)), ...set]))
  }
  const pick = (id: NetId) => { setOwn(false); onNetwork(networks[id]) }
  const shown = focus ?? null
  const hel = raw.id === 'helsinki'
  const compare = (both: boolean) => {
    setWhole(both)
    setClosed(both ? [helIndex, reverseOf(raw, helIndex)!] : [helIndex])
  }
  const job = raw.id === 'nyc' && closed.length && closed.every(i => i === closed[0] || i === reverseOf(raw,closed[0])) ? raw.links[closed[0]].id : null

  return (
    <>
      <div className="lead">
        <h1>{hel ? 'One direction or both?' : raw.id === 'braess' && level === 1 ? `Close a shortcut. Save ${fmt(results.braess.base.avg-results.braess.oneWay[2].avg!,0)} minutes.` : 'Which road would you close?'}</h1>
        <div className="tabs" role="group" aria-label="Network">
          {TABS.map(([id, name]) => <button key={id} aria-pressed={!own && raw.id === id} onClick={() => pick(id)}>{name}</button>)}
          <button aria-pressed={own} onClick={() => setOwn(true)}>Your own</button>
        </div>
      </div>
      {!own && raw.id === 'braess' && <div className="discovery">
        <div><b>Helsinki simulation</b> · Closing one direction saves {fmt(helMinutes,0)} trip-minutes in an hour. Closing both slows traffic.</div>
        <button onClick={() => onNetwork(networks.helsinki,[helIndex])}>Try {helStreet} →</button>
      </div>}
      {own && <OwnNetwork loaded={raw.id === 'own' ? raw.name : null} onLoad={onNetwork} />}
      <div className="explore">
        <section className="mapcard" aria-label="Map">
          <p className="intro">{INTRO[raw.id] ?? `${raw.name}: ${raw.nodes.length} places, ${raw.links.length} links. Click a road to close it.`}{(raw.id === 'nyc' || hel) && <> <a className="note" href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a></>}</p>
          {hel && <div className="actions contrast">
            <button className={closed.length===1 && closed.includes(helIndex) ? '' : 'plain'} onClick={() => compare(false)}>{helStreet} {linkName(raw, helIndex)}</button>
            <button className={closed.length===2 && closed.includes(helIndex) && closed.includes(reverseOf(raw, helIndex)!) ? '' : 'plain'} onClick={() => compare(true)}>Both directions</button>
            <button className="plain" onClick={() => setClosed([])}>All open</button>
          </div>}
          <RoadMap raw={raw} rep={after.rep} closed={closed} focus={focus} onFocus={setFocus} onToggle={toggle} />
          <p className="readout" aria-live="off">
            {shown === null
              ? 'Point at a road for its traffic. Click to close it, click again to reopen.'
              : closed.includes(shown)
                ? <><b>{raw.links[shown].street} {linkName(raw, shown)}</b> is closed. It carried {fmt(before.rep.v[shown], 0)} trips.</>
                : <><b>{raw.links[shown].street} {linkName(raw, shown)}</b> carries {fmt(after.rep.v[shown], 0)} trips and takes {fmt(after.rep.t[shown])} {raw.timeUnit}, against {fmt(raw.links[shown].fft ?? raw.links[shown].a ?? 0)} when empty.</>}
          </p>
          {job !== null && <div className="actions"><button onClick={() => schedule(job)}>Plan work on this whole segment →</button></div>}
          <div className="mapfoot">
            <div className="legend" aria-label="Road colour shows the share of driving time that is congestion delay">
              <span>Delay share of driving time: 0%</span>
              {[0.1, 0.3, 0.5, 0.7, 0.9].map(x => <i key={x} style={{ background: colour(x) }} />)}
              <span>100%. Wider means more trips.</span>
            </div>
            <label><input type="checkbox" checked={whole} onChange={e => { setWhole(e.target.checked); setClosed([]) }} /> Close both directions</label>
            <button className="plain" disabled={!closed.length} onClick={() => setClosed([])}>Reopen all roads</button>
          </div>
        </section>
        <Outcome raw={raw} before={before} after={after} closed={closed} best={best} level={level} />
      </div>
      <Demand raw={raw} closed={closed} level={level} setLevel={setLevel} />
      <div className="pair">
        <Ranking raw={raw} level={level} whole={whole} closed={closed} setClosed={setClosed} />
        <Trip raw={raw} state={after} before={before} closed={closed} />
      </div>
    </>
  )
}

function Outcome({ raw, before, after, closed, best, level }: { raw: RawNetwork; before: State; after: State; closed: number[]; best: number; level: number }) {
  const u = raw.timeUnit, cut = after.rep.cutOff - before.rep.cutOff
  const pct = change(before.rep, after.rep), who = compareTrips(before.net, before.rep.odTime, after.rep.odTime)
  const trips = who.faster + who.slower + who.same + who.cutOff
  const kind = !closed.length ? '' : cut > 0 ? 'bad' : pct < -0.01 ? 'good' : pct > 0.01 ? 'bad' : ''
  const digits = raw.id === 'braess' ? 1 : raw.id === 'helsinki' ? 3 : 2
  const ok = after.rep.valid && after.rep.maxSaving < 1e-5
  return (
    <aside className={`outcome ${kind}`} aria-label="Result">
      <div className="sign" aria-live="polite">
        <span>Average trip{level !== 1 && ` at ${fmt(level, 2)}× traffic`}</span>
        <strong data-testid="avg">{fmt(after.rep.avg, digits)}<small> {u}</small></strong>
        {closed.length > 0 && <em data-testid="verdict">
          {cut > 0 ? `${fmt(cut, 0)} trips have no route left` : Math.abs(pct) <= 0.01 ? 'No change worth naming' : `${fmt(Math.abs(pct), Math.abs(pct) < 1 ? 2 : 1)}% ${pct < 0 ? 'faster' : 'slower'}, was ${fmt(before.rep.avg, digits)}`}
        </em>}
      </div>
      {closed.length > 0 && <p className="closedlist">Closed: {closed.length <= 2 && new Set(closed.map(i => raw.links[i].street)).size === 1 && raw.links[closed[0]].street ? raw.links[closed[0]].street + ' ' : ''}{closureName(raw, closed)}</p>}
      {raw.id === 'helsinki' && closed.length > 0 && !cut && Math.abs(pct)>0.01 && <p><b>{fmt(Math.abs(before.rep.totalTime - after.rep.totalTime))} trip-minutes {pct < 0 ? 'saved' : 'added'}</b> across {fmt(trips,0)} simulated trips in one hour.</p>}
      {closed.length > 0 && (
        <div className="who">
          <h2>Who gains, who pays</h2>
          <div className="split" aria-hidden="true">
            {(['faster', 'same', 'slower', 'cutOff'] as const).map(k => who[k] > 0 && <i key={k} className={k} style={{ flexGrow: who[k] / trips }} />)}
          </div>
          <dl>
            <div><dt className="faster">Faster</dt><dd data-testid="faster">{fmt(who.faster, 0)}</dd></div>
            <div><dt className="same">Same</dt><dd>{fmt(who.same, 0)}</dd></div>
            <div><dt className="slower">Slower</dt><dd data-testid="slower">{fmt(who.slower, 0)}</dd></div>
            {who.cutOff > 0 && <div><dt className="cutOff">Cut off</dt><dd>{fmt(who.cutOff, 0)}</dd></div>}
          </dl>
          <p className="note">Trips. “Same” is a change under 0.1%.{cut > 0 && ' The average covers only trips that still have a route.'}</p>
        </div>
      )}
      <div>
        <h2>Room to improve</h2>
        <p>If a planner chose every driver’s route with all roads open, the average would be <b>{fmt(best, 2)} {u}</b>. {before.rep.avg - best < 0.005 * best
          ? 'Drivers choosing for themselves are already about that good.'
          : `No closure can beat that. Selfish choice costs ${fmt(100 * (before.rep.avg / best - 1))}%.`}</p>
      </div>
      <div>
        <h2>Has traffic settled?</h2>
        <p data-testid="proof" className={ok ? 'ok' : 'warn'}>
          {ok ? 'Yes. ' : 'Not fully; treat this result with care. '}The most any driver could still save by switching route is <b>{tiny(after.rep.maxSaving)} {u}</b>, found by a separate checker.
        </p>
      </div>
    </aside>
  )
}

function Demand({ raw, closed, level, setLevel }: { raw: RawNetwork; closed: number[]; level: number; setLevel: (x: number) => void }) {
  const max = maxLevel(raw), key = closed.join()
  const [curve, setCurve] = useState<{ x: number; y: number | null }[]>([])
  const [text, setText] = useState(level)
  useEffect(() => setText(level), [level])
  useEffect(() => {
    setCurve([])
    if (!closed.length) return
    let live = true, k = 1
    const steps = raw.id === 'braess' ? 50 : raw.links.length > 200 && raw.id !== 'helsinki' ? 8 : 20, got: { x: number; y: number | null }[] = []
    const run = () => {
      if (!live) return
      const until = performance.now() + 25
      while (k <= steps && performance.now() < until) {
        const x = (max * k++) / steps, b = settle(build(raw, x)), a = settle(b.net, closed, b.eq)
        got.push({ x, y: a.rep.cutOff > b.rep.cutOff ? null : change(b.rep, a.rep) })
      }
      setCurve([...got])
      if (k <= steps) setTimeout(run)
    }
    const timer = setTimeout(run, 60)
    return () => { live = false; clearTimeout(timer) }
  }, [raw, key, max]) // eslint-disable-line

  const pts = curve.filter((p): p is { x: number; y: number } => p.y !== null)
  const lo = Math.min(0, ...pts.map(p => p.y)), top = Math.max(0, ...pts.map(p => p.y))
  // where a closure helps, keep the dip readable: cut off a tall rise elsewhere, and say so
  const hi = lo < -0.01 ? Math.min(top, -3 * lo) : top, cropped = top > hi
  const pad = (hi - lo) * 0.12 || 1, y0 = lo - pad, y1 = hi + pad
  const X = (x: number) => 76 + (x / max) * 710, Y = (y: number) => 12 + ((y1 - y) / (y1 - y0)) * 176
  const helps = pts.filter(p => p.y < -0.01)
  const near = pts.length ? pts.reduce((a, b) => (Math.abs(b.x - level) < Math.abs(a.x - level) ? b : a)) : null
  return (
    <section className="demand">
      <div>
        <h2>Change the traffic</h2>
        <label htmlFor="level"><b>{fmt(text, 2)}×</b> the {raw.id === 'siouxfalls' ? 'published' : raw.id === 'nyc' || raw.id === 'helsinki' ? 'simulated baseline' : 'normal'} number of trips</label>
        <input id="level" type="range" min={0.1} max={max} step={0.05} value={text}
          onChange={e => { setText(Number(e.target.value)); setLevel(Number(e.target.value)) }} />
        {level !== 1 && <button className="plain" onClick={() => setLevel(1)}>Back to 1×</button>}
        <p data-testid="range">{!closed.length ? 'Close a road to see at which traffic levels it helps or hurts.'
          : !pts.length ? curve.length ? 'Some trips are cut off. There is no comparable average.' : 'Working…'
          : helps.length && raw.id === 'helsinki' ? <>Helpful at these tested levels: <b>{helps.map(p=>fmt(p.x,1)+'×').join(', ')}</b>.</>
          : helps.length ? <>This closure helps from about <b>{fmt(helps[0].x, 2)}×</b> to <b>{fmt(helps[helps.length - 1].x, 2)}×</b>{helps[helps.length - 1].x >= max && ' (the end of this scale)'} and not at the other levels tested.</>
          : <>This closure does not help at any of the {pts.length} traffic levels tested.</>}</p>
      </div>
      <svg viewBox="0 0 800 226" role="img" aria-label="Change in average trip time from this closure, by traffic level">
        <rect x={76} y={Y(0)} width={710} height={Math.max(0, 188 - Y(0))} className="zone" />
        {pts.length > 0 && [y0 + pad, y1 - pad].filter(v => Math.abs(v) > (y1 - y0) * 0.08).map(v => <text key={v} x={70} y={Y(v) + 4} textAnchor="end">{signed(v, Math.abs(v) >= 100 ? 0 : 1)}</text>)}
        <text x={70} y={Y(0) + 4} textAnchor="end">0%</text>
        <line x1={76} x2={786} y1={Y(0)} y2={Y(0)} className="axis" />
        {[0.5, 1, 1.5, 2, 2.5].filter(x => x <= max).map(x => <text key={x} x={X(x)} y={208} textAnchor="middle">{x}×</text>)}
        <line x1={X(level)} x2={X(level)} y1={12} y2={190} className="now" />
        <clipPath id="plot"><rect x={70} y={10} width={722} height={182} /></clipPath>
        {pts.length > 1 && <polyline clipPath="url(#plot)" points={pts.map(p => `${X(p.x)},${Y(p.y)}`).join(' ')} className="curve" />}
        {near && <circle cx={X(near.x)} cy={Math.max(12, Y(near.y))} r={5} className="dot" />}
        <text x={cropped ? 780 : 84} y={24} textAnchor={cropped ? 'end' : 'start'}>Slower with the road closed{cropped && ` (rises to ${signed(top, 0)}, off this chart)`}</text>
        <text x={84} y={183}>Faster with the road closed</text>
      </svg>
    </section>
  )
}

function Ranking({ raw, level, whole, closed, setClosed }: { raw: RawNetwork; level: number; whole: boolean; closed: number[]; setClosed: (c: number[]) => void }) {
  const [rows, setRows] = useState<Ranked[]>([]), [running, setRunning] = useState(false), [all, setAll] = useState(false)
  const saved = results[raw.id as NetId], stop = useRef(false)
  const start = () => {
    stop.current = false
    setRunning(true)
    const it = rank(raw, level, whole), got: Ranked[] = []
    const run = () => {
      if (stop.current) return
      const until = performance.now() + 40
      let end = false
      while (!end && performance.now() < until) { const n = it.next(); if (n.done) end = true; else got.push(n.value) }
      if (end) { setRows(sortRanked(got)); setRunning(false) } else setTimeout(run)
    }
    setTimeout(run)
  }
  useEffect(() => {
    // small networks are ranked straight away; larger ones on request
    setRows([]); setRunning(false)
    let t = 0
    if (raw.links.length <= 100) t = window.setTimeout(start, 350)
    return () => { stop.current = true; clearTimeout(t) }
  }, [raw, level, whole]) // eslint-disable-line
  const helpful = rows.filter(r => r.pct !== null && r.pct < -0.01).length
  const view = all || rows.length <= 11 ? rows.map((r, i) => [i, r] as const) : [...rows.slice(0, 5).map((r, i) => [i, r] as const), ...rows.slice(-5).map((r, i) => [rows.length - 5 + i, r] as const)]
  const top = Math.max(...rows.map(r => Math.abs(r.pct ?? 0)), 1e-9)
  const csv = () => download(`${raw.id}-closures.csv`, 'rank,closed,avg_time,change_pct,max_saving\n' + rows.map((r, i) => `${i + 1},"${closureName(raw, r.links)}",${r.avg ?? 'cut off'},${r.pct ?? 'cut off'},${r.maxSaving}`).join('\n') + '\n', 'text/csv')
  return (
    <section className="ranking">
      <h2>Every closure, best to worst</h2>
      <p>{rows.length
        ? <>{rows.length} closures tested here at {fmt(level, 2)}× traffic. <b>{helpful === 0 ? 'None helps.' : `${helpful} ${helpful === 1 ? 'helps' : 'help'}.`}</b></>
        : running || raw.links.length <= 100 ? 'Testing every closure…' : `This network has ${raw.links.length} links, so the full search may take a while.`}</p>
      {!rows.length && !running && raw.links.length > 100 && <button onClick={start}>Test every closure</button>}
      <ol>
        {view.map(([i, r]) => {
          const on = r.links.length === closed.length && r.links.every(l => closed.includes(l))
          return (
            <li key={r.links.join()} className={!all && i === rows.length - 5 && rows.length > 11 ? 'jump' : ''}>
              <button aria-pressed={on} onClick={() => setClosed(on ? [] : r.links)}>
                <span>{i + 1}</span><span>{closureName(raw, r.links)}{raw.links[r.links[0]].street && <small className="street">{raw.links[r.links[0]].street}</small>}</span>
                <span className="bar"><i className={(r.pct ?? 1) < 0 ? 'faster' : 'slower'} style={{ width: `${r.pct === null ? 100 : (100 * Math.abs(r.pct)) / top}%` }} /></span>
                <span>{r.pct === null ? 'cuts off trips' : signed(r.pct, Math.abs(r.pct) < 1 ? 2 : 1)}</span>
              </button>
            </li>
          )
        })}
      </ol>
      {rows.length > 0 && <div className="actions">
        {rows.length > 11 && <button className="plain" onClick={() => setAll(!all)}>{all ? 'Show only the ends' : `Show all ${rows.length}`}</button>}
        <button className="plain" onClick={csv}>Download CSV</button>
        {saved && <button className="plain" onClick={() => download(`${raw.id}-python-results.json`, JSON.stringify(saved, null, 1))}>Download saved search</button>}
      </div>}
    </section>
  )
}

function Trip({ raw, state, before, closed }: { raw: RawNetwork; state: State; before: State; closed: number[] }) {
  const biggest = useMemo(() => raw.demand.reduce((a, d) => (d[2] > a[2] ? d : a)), [raw])
  const [o, setO] = useState(biggest[0]), [d, setD] = useState(biggest[1])
  const ids = raw.nodes.map(n => n.id)
  const k = state.net.od.findIndex(x => ids[x.o] === o && ids[x.d] === d)
  const origins = [...new Set(raw.demand.map(x => x[0]))], dests = raw.demand.filter(x => x[0] === o).map(x => x[1])
  const routes = k < 0 ? [] : [...state.eq.routes[k]].sort((a, b) => b.flow - a.flow)
  const best = k < 0 ? 0 : state.rep.odTime[k]
  return (
    <section className="trip">
      <h2>Check any trip</h2>
      <p>At equilibrium every route in use takes the same time, and nothing quicker exists.</p>
      <div className="choose">
        <label>From <select value={o} onChange={e => { const v = Number(e.target.value); setO(v); const ds = raw.demand.filter(x => x[0] === v).map(x => x[1]); if (!ds.includes(d)) setD(ds[0]) }}>{origins.map(i => <option key={i} value={i}>{label(raw, i)}</option>)}</select></label>
        <label>to <select value={d} onChange={e => setD(Number(e.target.value))}>{dests.map(i => <option key={i} value={i}>{label(raw, i)}</option>)}</select></label>
      </div>
      {best === Infinity ? <p className="warn">No open route is left for these {fmt(state.net.od[k].q, 0)} trips.</p> : (
        <>
          <ul className="routes">
            {routes.map(r => (
              <li key={r.links.join()}>
                <b>{label(raw, o)}{r.links.map(e => ` → ${label(raw, raw.links[e].to)}`)}</b>
                <span>{fmt(r.flow, r.flow < 10 ? 1 : 0)} trips</span>
                <small>{r.links.map(e => fmt(state.rep.t[e], 2)).join(' + ')} = <b>{fmt(r.links.reduce((s, e) => s + state.rep.t[e], 0), 2)} {raw.timeUnit}</b></small>
              </li>
            ))}
          </ul>
          <p>Quickest possible now: <b>{fmt(best, 2)} {raw.timeUnit}</b>{closed.length > 0 && <>. Before the closure: <b>{fmt(before.rep.odTime[k], 2)} {raw.timeUnit}</b></>}</p>
        </>
      )}
    </section>
  )
}
