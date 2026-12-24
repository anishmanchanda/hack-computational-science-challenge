// Exercise the actual bundled demo, then freeze the DOM at each step for paged rendering.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { JSDOM } from 'jsdom'
const root = new URL('../../', import.meta.url)
const page = new JSDOM(readFileSync(new URL('demo/index.html', root), 'utf8'), {
  runScripts: 'dangerously', pretendToBeVisual: true, url: 'file:///demo/index.html',
  beforeParse(win) { win.scrollTo = () => {} },
})
const { window: win } = page, { document: doc } = win
const pause = ms => new Promise(resolve => setTimeout(resolve, ms))
const click = async selector => {
  doc.querySelector(selector).dispatchEvent(new win.MouseEvent('click', {bubbles: true}))
  await pause(400)
}
mkdirSync(new URL('.cache/frames/', root), { recursive: true })
async function capture(name, caption) {
  const copy = doc.querySelector('#root').cloneNode(true)
  copy.querySelectorAll('select').forEach((el,i) => {
    const field = doc.querySelectorAll('select')[i]
    const output = doc.createElement('span')
    output.className = 'selection'
    output.textContent = field.selectedOptions[0].textContent
    el.replaceWith(output)
  })
  copy.querySelectorAll('svg').forEach(el => el.setAttribute('xmlns','http://www.w3.org/2000/svg'))
  // The PDF renderer processes SVG as a separate document. Carry over its computed paint.
  const elements = doc.querySelectorAll('svg *')
  copy.querySelectorAll('svg *').forEach((el, i) => {
    const style = win.getComputedStyle(elements[i])
    for (const key of ['stroke', 'fill', 'stroke-width', 'stroke-linecap', 'stroke-dasharray', 'text-anchor', 'font-weight']) {
      const value = style.getPropertyValue(key)
      if (value && !el.hasAttribute(key)) el.setAttribute(key, value)
    }
    if (el.matches('.hit,.halo')) el.setAttribute('stroke','none')
    if (el.matches('.place text')) el.setAttribute('font-family','Overpass')
  })
  const body = '<!doctype html><meta charset="utf-8"><style>' + doc.querySelector('style').textContent + '</style>' +
    '<link rel="stylesheet" href="../../scripts/frames.css">' + copy.outerHTML + '<div class="caption">' + caption + '</div>'
  writeFileSync(new URL('.cache/frames/'+name+'.html', root), body)
  console.log(name, copy.querySelector('.sign,.recommend')?.textContent)
}
await pause(500)
await capture('open', 'Can closing one road make every trip faster? Start with the textbook network.')
await click('[data-link="3"]')
await capture('closed', 'Close the free shortcut. Traffic splits evenly and the average falls from 80 to 65 minutes.')
await click('.tabs button:nth-child(3)')
await capture('nyc', 'Now try the Upper West Side. The streets are from OpenStreetMap. Demand is simulated.')
await click('[data-link="53"]')
await capture('detour', 'Closing this stretch of West 91st Street slows 3,108 trips, even though 624 get faster.')
await click('a[href="#/planner"]')
await capture('planner', 'If a repair has to happen, compare every connected segment and permitted start time.')
const field = doc.querySelector('.filters select')
field.value = '52'
field.dispatchEvent(new win.Event('change', {bubbles: true}))
await pause(200)
await capture('specific', 'Fix the job on West 91st Street. The best time minimizes extra minutes across all trips.')
await click('.profile .actions button')
await capture('hour', 'Inspect a scheduled hour on the map. An independent checker looks for a quicker route.')
await click('a[href="#/findings"]')
await capture('findings', 'The result depends on demand and layout. This model cannot predict present-day street traffic.')
win.close()
