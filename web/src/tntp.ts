/** Reader and writer for TNTP, the text format used by the TransportationNetworks benchmark collection. */
import type { RawNetwork } from './model.ts'

export const LIMITS = { links: 1500, pairs: 5000, chars: 3_000_000 }

const meta = (text: string, key: string) => {
  const m = text.match(new RegExp(`<${key}>\\s*([\\d.]+)`, 'i'))
  return m ? Number(m[1]) : undefined
}
const num = (s: string | undefined, what: string, line: number) => {
  const x = Number(s)
  if (s === undefined || s === '' || !Number.isFinite(x) || x < 0) throw new Error(`Network file, line ${line}: ${what} is not a valid number`)
  return x
}

export function parseTntp(name: string, netText: string, tripText: string, nodeText = ''): RawNetwork {
  if (netText.length + tripText.length + nodeText.length > LIMITS.chars) throw new Error('These files are too large for the browser')
  const links: RawNetwork['links'] = []
  const endMeta = netText.search(/<END OF METADATA>/i)
  const skip = endMeta < 0 ? 0 : netText.slice(0, endMeta).split('\n').length
  netText.split('\n').forEach((line, i) => {
    const s = line.replace(/;.*/, '').trim()
    if (i < skip || !s || s.startsWith('~') || s.startsWith('<')) return
    const c = s.split(/\s+/)
    if (c.length < 7) throw new Error(`Network file, line ${i + 1}: expected at least 7 columns, found ${c.length}`)
    const [from, to, capacity, , fft, B, power] = c.slice(0, 7).map((x, k) => num(x, `column ${k + 1}`, i + 1))
    if (capacity <= 0) throw new Error(`Network file, line ${i + 1}: capacity must be above zero`)
    links.push({ id: links.length + 1, from, to, fft, capacity, B, power: power === 0 ? 1 : power })
  })
  if (!links.length) throw new Error('No links found in the network file')
  if (links.length > LIMITS.links) throw new Error(`${links.length} links is over the browser limit of ${LIMITS.links}`)

  const ids = [...new Set(links.flatMap(l => [l.from, l.to]))].sort((a, b) => a - b)
  const known = new Set(ids), demand: number[][] = []
  let origin = 0
  for (const part of tripText.replace(/~.*/g, '').split(/(Origin\s+\d+)/i)) {
    const o = part.match(/^Origin\s+(\d+)/i)
    if (o) { origin = Number(o[1]); continue }
    if (!origin) continue
    for (const m of part.matchAll(/(\d+)\s*:\s*([\d.eE+-]+)/g)) {
      const d = Number(m[1]), q = Number(m[2])
      if (!Number.isFinite(q) || q < 0) throw new Error(`Trip table: bad value from ${origin} to ${d}`)
      if (q > 0 && d !== origin) {
        if (!known.has(origin) || !known.has(d)) throw new Error(`Trip table: node ${known.has(origin) ? d : origin} is not in the network`)
        demand.push([origin, d, q])
      }
    }
  }
  if (!demand.length) throw new Error('No trips found in the trip table')
  if (demand.length > LIMITS.pairs) throw new Error(`${demand.length} trip pairs is over the browser limit of ${LIMITS.pairs}`)

  const xy = new Map<number, [number, number]>()
  for (const line of nodeText.split('\n')) {
    const c = line.replace(/;.*/, '').trim().split(/\s+/).map(Number)
    if (c.length >= 3 && c.slice(0, 3).every(Number.isFinite)) xy.set(c[0], [c[1], c[2]])
  }
  const placed = ids.every(i => xy.has(i))
  return {
    id: 'own', name, timeUnit: 'units', source: 'Loaded from your files. They stay in this browser.',
    firstThru: meta(netText, 'FIRST THRU NODE') ?? 1,
    nodes: ids.map((id, i) => {
      const a = (2 * Math.PI * i) / ids.length
      const [x, y] = placed ? xy.get(id)! : [Math.sin(a), Math.cos(a)]
      return { id, x, y }
    }),
    links, demand,
  }
}

export function toTntp(raw: RawNetwork) {
  const head = `<NUMBER OF ZONES> ${raw.nodes.length}\n<NUMBER OF NODES> ${raw.nodes.length}\n<FIRST THRU NODE> ${raw.firstThru ?? 1}\n<NUMBER OF LINKS> ${raw.links.length}\n<END OF METADATA>\n\n`
  const net = head + '~\tinit_node\tterm_node\tcapacity\tlength\tfree_flow_time\tb\tpower\tspeed\ttoll\tlink_type\t;\n'
    + raw.links.map(l => ['', l.from, l.to, l.capacity, l.fft, l.fft, l.B, l.power, 0, 0, 1, ';'].join('\t')).join('\n') + '\n'
  const rows = new Map<number, string[]>()
  for (const [o, d, q] of raw.demand) rows.set(o, [...(rows.get(o) ?? []), `${d} : ${q};`])
  const trips = `<NUMBER OF ZONES> ${raw.nodes.length}\n<END OF METADATA>\n\n` + [...rows].map(([o, r]) => `Origin ${o}\n${r.join(' ')}\n`).join('\n')
  const nodes = 'Node\tX\tY\t;\n' + raw.nodes.map(n => `${n.id}\t${n.x}\t${n.y}\t;`).join('\n') + '\n'
  return { net, trips, nodes }
}
