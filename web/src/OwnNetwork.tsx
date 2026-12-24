import { useState } from 'react'
import { download, networks } from './data.ts'
import type { RawNetwork } from './model.ts'
import { parseTntp, toTntp } from './tntp.ts'

export function OwnNetwork({ loaded, onLoad }: { loaded: string | null; onLoad: (r: RawNetwork) => void }) {
  const [files, setFiles] = useState<Record<string, File | undefined>>({})
  const [error, setError] = useState('')
  const pick = (key: string, name: string) => (
    <label>{name}<input type="file" accept=".tntp,.txt" onChange={e => setFiles({ ...files, [key]: e.target.files?.[0] })} /></label>
  )
  const load = async () => {
    try {
      const [n, t, x] = await Promise.all([files.net?.text() ?? '', files.trips?.text() ?? '', files.nodes?.text() ?? ''])
      const raw = parseTntp(files.net!.name.replace(/(_net)?\.\w+$/, ''), n, t, x)
      setError('')
      onLoad(raw)
    } catch (e) { setError((e as Error).message) }
  }
  const sample = () => {
    const f = toTntp(networks.siouxfalls)
    download('SiouxFalls_net.tntp', f.net, 'text/plain')
    setTimeout(() => download('SiouxFalls_trips.tntp', f.trips, 'text/plain'), 300)
    setTimeout(() => download('SiouxFalls_node.tntp', f.nodes, 'text/plain'), 600)
  }
  return (
    <section className="own">
      <h2>{loaded ? `Loaded: ${loaded}` : 'Load your own network'}</h2>
      <p>Use TNTP text files, the format of the public TransportationNetworks collection. They are read in this browser and sent nowhere.</p>
      <div className="files">{pick('net', 'Network')}{pick('trips', 'Trip table')}{pick('nodes', 'Positions (optional)')}</div>
      <div className="actions">
        <button disabled={!files.net || !files.trips} onClick={load}>Load network</button>
        <button className="plain" onClick={sample}>Get sample files</button>
      </div>
      {error && <p className="warn" role="alert">{error}</p>}
    </section>
  )
}
