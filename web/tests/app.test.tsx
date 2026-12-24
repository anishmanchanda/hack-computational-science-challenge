// @vitest-environment jsdom
/** Clicks through the real app without a browser. Layout and real rendering are covered by e2e/. */
import { cleanup, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import { App } from '../src/App.tsx'
import { spread } from '../src/RoadMap.tsx'
import { bestTownClosure, results } from '../src/data.ts'

// The suites run side by side, so allow for a busy machine.
configure({ asyncUtilTimeout: 30_000 })
vi.setConfig({ testTimeout: 90_000 })
beforeAll(() => { window.scrollTo = vi.fn() as typeof window.scrollTo })
afterEach(() => { cleanup(); location.hash = '' })
const open = (page = 'map') => { location.hash = `#/${page}`; return render(<App />).container }
const text = (id: string) => screen.getByTestId(id).textContent
const road = (c: Element, id: number) => fireEvent.click(c.querySelector(`[data-link="${id}"]`)!)
const tab = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const pcts = (rows: { pct: number | null }[]) => rows.flatMap(r => (r.pct === null ? [] : [r.pct]))

it('closing the shortcut takes 80 to 65 and reopening restores it', async () => {
  const c = open()
  expect(text('avg')).toBe('80.0 min')
  road(c, 3)
  expect(text('avg')).toBe('65.0 min')
  expect(text('verdict')).toBe('18.8% faster, was 80.0')
  expect(text('faster')).toBe('4,000')
  expect(text('proof')).toMatch(/^Yes\. /)
  await waitFor(() => expect(text('range')).toContain('helps from about 0.80× to 2.20×'))
  tab('Reopen all roads')
  expect(text('avg')).toBe('80.0 min')
})

it('the traffic slider removes the benefit', () => {
  const c = open()
  road(c, 3)
  fireEvent.change(screen.getByRole('slider'), { target: { value: '0.5' } })
  expect(text('avg')).toBe('55.0 min')
  expect(text('verdict')).toContain('slower, was 40.0')
})

it('Sioux Falls: the ranking agrees with the saved search and nothing helps', async () => {
  const c = open()
  tab('Sioux Falls')
  await waitFor(() => screen.getByText('None helps.'))
  const best = Math.min(...pcts(results.siouxfalls.twoWay)).toFixed(1)
  const first = c.querySelector('.ranking li button')!
  expect(first.textContent).toContain(`+${best}%`)
  fireEvent.click(first)
  expect(text('verdict')).toContain(`${best}% slower`)
})

it('overlapping places are drawn apart', () => {
  const at = [[100, 100], [100, 100], [105, 112], [400, 300]]
  spread(at, 600)
  at.forEach((p, i) => at.slice(0, i).forEach(q => expect(Math.hypot(p[0] - q[0], p[1] - q[1])).toBeGreaterThan(50)))
  expect(at[3]).toEqual([400, 300])
})

it('the generated town has the helpful closure its introduction names', () => {
  const c = open()
  tab('Generated town')
  const best = Math.min(...pcts(results.town.twoWay))
  road(c, results.town.twoWay.find(r => r.pct === best)!.links[0])
  expect(screen.getByText(`Closed: ${bestTownClosure}`)).toBeTruthy()
  expect(c.querySelector('.intro')!.textContent).toContain(`Close ${bestTownClosure} first.`)
  expect(text('verdict')).toContain(`${Math.abs(best).toFixed(1)}% faster`)
})

it('one direction can be closed from the keyboard', () => {
  const c = open()
  tab('Sioux Falls')
  fireEvent.click(screen.getByLabelText('Close both directions'))
  fireEvent.keyDown(c.querySelector('[data-link="1"]')!, { key: 'Enter' })
  expect(screen.getByText('Closed: 1 → 2')).toBeTruthy()
})

it('cut-off trips are called out, not averaged away', () => {
  const c = open()
  road(c, 1); road(c, 2)
  expect(text('verdict')).toBe('4,000 trips have no route left')
  expect(screen.getByText(/No open route is left/)).toBeTruthy()
})

it('findings open the matching map', async () => {
  const c = open('findings')
  fireEvent.click(c.querySelector('.worst button')!)
  const worst = Math.max(...pcts(results.siouxfalls.twoWay)).toFixed(1)
  await waitFor(() => expect(text('verdict')).toContain(`${worst}% slower`))
})

it('the checks page re-solves every closure', async () => {
  open('checks')
  tab('Solve every closure')
  await waitFor(() => expect(text('live')).toContain('114 of 114'))
  const gap = Number(within(screen.getByTestId('live')).getByText(/percentage points/).textContent!.split(' ')[0])
  expect(gap).toBeLessThan(1e-5)
})

it('your own network: loads files and explains bad ones', async () => {
  open()
  tab('Your own')
  const put = (label: RegExp, name: string, body: string) =>
    fireEvent.change(screen.getByLabelText(label, { selector: 'input' }), { target: { files: [Object.assign(new File([body], name), { text: async () => body })] } })
  put(/^Trip table/, 't.tntp', 'Origin 1\n 3 : 100;\n')
  put(/^Network/, 'bad_net.tntp', '1 2 0 1 1 0.15 4 ;')
  tab('Load network')
  expect((await screen.findByRole('alert')).textContent).toContain('capacity must be above zero')
  put(/^Network/, 'mini_net.tntp', '1 2 100 1 5 0.15 4 ;\n2 3 100 1 5 0.15 4 ;\n1 3 100 1 12 0 1 ;')
  tab('Load network')
  await screen.findByText('Loaded: mini')
  expect(text('avg')).toBe('11.50 units')
})

it('NYC links a scheduled hour to the actual named closure and demand', async () => {
  const c = open('planner')
  const selects = screen.getAllByRole('combobox')
  fireEvent.change(selects[0], {target:{ value:'52' }})
  fireEvent.change(selects[1], {target:{ value:'Weekend' }})
  fireEvent.change(selects[2], {target:{ value:'Evening' }})
  fireEvent.change(selects[3], {target:{ value:'8' }})
  expect(text('window')).toBe('16:00–24:00')
  expect(c.querySelector('.recommend')!.textContent).toContain('West 91st Street')
  fireEvent.click(c.querySelector('.profile button')!)
  await waitFor(() => expect(c.querySelector('.closedlist')?.textContent).toContain('West 91st Street 35 → 21'))
  expect(c.querySelector('.sign')?.textContent).toContain('0.90× traffic')
  expect(text('proof')).toContain('Yes.')
})

it('NYC findings link to the verified worst connected segment', async () => {
  open('findings')
  expect(screen.getByText(/Which simulated layouts/)).toBeTruthy()
  tab('West 91st Street 35 → 21')
  await waitFor(() => expect(text('slower')).toBe('7,494'))
  expect(text('faster')).toBe('1,272')
  expect(text('verdict')).toContain('115.7% slower')
})

it('compares one direction with both on the Helsinki map', async () => {
  const c = open()
  tab('Try Fabianinkatu →')
  expect(text('verdict')).toContain('0.22% faster')
  expect(text('slower')).toBe('2,077')
  expect(text('proof')).toContain('Yes.')
  expect(c.querySelectorAll('.road.shut')).toHaveLength(1)
  await waitFor(()=>expect(text('range')).toContain('2.0×'))
  expect(text('range')).not.toContain('1.2×')
  tab('Both directions')
  expect(c.querySelectorAll('.road.shut')).toHaveLength(2)
  expect(text('verdict')).toContain('0.92% slower')
  tab('All open')
  expect(text('avg')).toBe('4.705 min')
})

it('takes the selected street to the planner, blocks cutoffs and shows observed counts', async () => {
  const c = open()
  tab('NYC')
  road(c,56)
  tab('Plan work on this whole segment →')
  const sel = await screen.findByLabelText('Street segment') as HTMLSelectElement
  expect(sel.selectedOptions[0].textContent).toContain('West 92nd Street')
  const cutoff = [...sel.options].find(o=>o.textContent!.includes('cuts off trips'))!
  fireEvent.change(sel, {target:{value:cutoff.value}})
  expect(screen.getByText('No feasible start')).toBeTruthy()
  tab('I-94 · Observed counts')
  expect(text('window')).toBe('10:00–13:00')
  expect(text('holdout')).toContain('186 of 188')
  fireEvent.change(screen.getByLabelText('Days'), {target:{value:'Weekend'}})
  expect(text('window')).toBe('07:00–10:00')
})
