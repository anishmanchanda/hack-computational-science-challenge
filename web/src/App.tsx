import { useEffect, useState } from 'react'
import { Checks } from './Checks.tsx'
import { Explore } from './Explore.tsx'
import { Planner } from './Planner.tsx'
import { Findings } from './Findings.tsx'
import { Limits } from './Limits.tsx'
import { networks, type NetId } from './data.ts'
import type { RawNetwork } from './model.ts'

const PAGES = [['map', 'Map'], ['planner', 'Roadworks'], ['findings', 'Findings'], ['checks', 'Checks'], ['limits', 'Limits and sources']] as const
type Page = (typeof PAGES)[number][0]
const read = (): Page => PAGES.find(p => location.hash === `#/${p[0]}`)?.[0] ?? 'map'

export function App() {
  const [page, setPage] = useState<Page>(read)
  const [raw, setRaw] = useState<RawNetwork>(networks.braess)
  const [initialLevel, setLevel] = useState(1)
  const [start, setStart] = useState<number[]>([])
  useEffect(() => {
    const f = () => { setPage(read()); window.scrollTo(0, 0) }
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])
  const open = (id: NetId, linkIds: number[] = [], level = 1) => {
    setLevel(level)
    setRaw(networks[id])
    setStart(linkIds.map(l => networks[id].links.findIndex(k => k.id === l)))
    location.hash = '#/map'
  }
  return (
    <>
      <header>
        <a className="brand" href="#/map">Close This Road</a>
        <nav aria-label="Pages">
          {PAGES.map(([id, name]) => <a key={id} href={`#/${id}`} aria-current={page === id ? 'page' : undefined}>{name}</a>)}
        </nav>
      </header>
      <main>
        {page === 'map' && <Explore key={raw.id + raw.name + start.join()} raw={raw} start={start} initialLevel={initialLevel} onNetwork={r => { setLevel(1); setStart([]); setRaw(r) }} />}
        {page === 'planner' && <Planner open={open} />}
        {page === 'findings' && <Findings open={open} />}
        {page === 'checks' && <Checks />}
        {page === 'limits' && <Limits />}
      </main>
      <footer>A benchmark model, not advice about today’s streets.</footer>
    </>
  )
}
