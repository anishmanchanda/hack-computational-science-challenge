/** Road network. Each link has travel time a + b * v^p; the BPR curve is a special case. */
export interface RawLink {
  id: number; from: number; to: number; power: number
  street?: string
  a?: number; b?: number
  fft?: number; capacity?: number; B?: number
}
export interface RawNetwork {
  id: string; name: string; timeUnit: string; source: string
  nodes: { id: number; x: number; y: number; label?: string }[]
  links: RawLink[]
  demand: number[][]
  /** Nodes numbered below this may start or end trips but not carry through traffic. */
  firstThru?: number
  calibration?: { free:number; target:number; tripsPerPair:number; index:number }
  lonLat?: boolean
}
export interface Net {
  n: number; m: number
  tail: Int32Array; head: Int32Array
  a: Float64Array; b: Float64Array; p: Float64Array
  od: { o: number; d: number; q: number }[]
  thruFrom: number
}

export function build(raw: RawNetwork, level = 1): Net {
  const ix = new Map(raw.nodes.map((n, i) => [n.id, i]))
  const at = (id: number) => {
    const i = ix.get(id)
    if (i === undefined) throw new Error(`Node ${id} is used but not defined`)
    return i
  }
  const L = raw.links
  return {
    n: raw.nodes.length, m: L.length,
    tail: Int32Array.from(L, l => at(l.from)), head: Int32Array.from(L, l => at(l.to)),
    a: Float64Array.from(L, l => l.fft ?? l.a ?? 0),
    b: Float64Array.from(L, l => l.fft !== undefined ? (l.fft * l.B!) / l.capacity! ** l.power : l.b ?? 0),
    p: Float64Array.from(L, l => l.power),
    od: raw.demand.filter(d => d[2] > 0 && d[0] !== d[1]).map(d => ({ o: at(d[0]), d: at(d[1]), q: d[2] * level })),
    thruFrom: raw.firstThru ? raw.nodes.filter(n => n.id < raw.firstThru!).length : 0,
  }
}

/** The same network with marginal social costs: its equilibrium is the best any planner could do. */
export const marginal = (net: Net): Net => ({ ...net, b: net.b.map((b, i) => b * (net.p[i] + 1)) })

export const linkTime = (net: Net, e: number, v: number) => net.a[e] + net.b[e] * v ** net.p[e]

export function reverseOf(raw: RawNetwork, i: number): number | null {
  const l = raw.links[i]
  const j = raw.links.findIndex(k => k.from === l.to && k.to === l.from)
  return j < 0 ? null : j
}
