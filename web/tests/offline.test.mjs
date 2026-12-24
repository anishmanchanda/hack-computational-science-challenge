import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { expect, it, vi } from 'vitest'

it('ships a working single-file demo with the matching script policy', async () => {
  const html = readFileSync(new URL('../../demo/index.html', import.meta.url), 'utf8')
  const { window } = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true })
  const doc = window.document
  try {
    const script = doc.querySelector('script').textContent
    const digest = createHash('sha256').update(script).digest('base64')
    expect(doc.querySelector('meta[http-equiv]').content).toContain(`'sha256-${digest}'`)
    expect(doc.querySelector('script[src], link[rel="stylesheet"]')).toBeNull()
    window.scrollTo = () => {}
    window.eval(script)
    await vi.waitFor(() => expect(doc.querySelector('[data-testid=avg]')?.textContent).toBe('80.0 min'), { timeout: 30_000 })
    doc.querySelector('a[href="#/planner"]').click()
    await vi.waitFor(() => expect(doc.querySelector('.recommend')?.textContent).toContain('22,516.8 extra trip-minutes'), { timeout: 30_000 })
    doc.querySelector('.profile button').click()
    await vi.waitFor(() => expect(doc.querySelector('.closedlist')?.textContent).toContain('West 91st Street'), { timeout: 30_000 })
  } finally {
    window.close()
  }
}, 90_000)
