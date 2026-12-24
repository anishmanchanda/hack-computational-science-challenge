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
const scenes = []
async function capture(name, caption) {
  scenes.push({name,caption})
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
await capture('open', 'Four thousand drivers take the free shortcut. What if we close it for everyone?')
await click('[data-link="3"]')
await capture('closed', 'Traffic splits evenly. Each driver now spends 20 minutes on a busy road and 45 on a fixed one.')
await capture('proof', 'That saves 15 minutes per trip. The checker confirms that switching routes cannot save more.')
await click('.discovery button')
await capture('helsinki', 'Now try Helsinki. We modeled a busy hour on a street map with simulated trips.')
await capture('direction', 'Closing one direction of Fabianinkatu saves about 90 minutes across all trips in that hour.')
await capture('burden', 'Look at the split. The average improves by less than a second, yet 2,077 trips get slower.')
await click('.contrast button:nth-child(2)')
await capture('both', 'Close both directions on that same block and the benefit reverses. The average rises by 0.92%.')
await click('.tabs button:nth-child(3)')
await capture('nyc', 'In Manhattan, we tuned simulated demand until trips took about 35% longer than on empty streets.')
await click('[data-link="53"]')
await capture('detour', 'A West 91st Street closure doubles the average here. Our small map excludes longer detours outside it.')
await click('.mapcard .actions button')
await capture('planner', 'Suppose this block needs repairs. We keep the job fixed and compare every three-hour start in the shift.')
await click('.profile .actions button')
await capture('hour', 'Pick an hour to inspect the detour. We solve each hour separately, without carrying queues forward.')
await click('a[href="#/planner"]')
await click('.jobs button:last-child')
await capture('observed', 'For an inspection on I-94, we have real vehicle counts. The inspection itself is hypothetical.')
await capture('comparison', 'Using 2017 weekdays, we chose a 10 a.m. start. The busiest three-hour option began at 3 p.m.')
await capture('holdout', 'On 186 of 188 later weekdays, fewer vehicles passed during the selected window. Delay is unknown.')
await click('a[href="#/findings"]')
await capture('findings', 'Use the model to ask which detours deserve study. Check local conditions before acting.')
writeFileSync(new URL('.cache/frames/scenes.txt',root),scenes.map(s=>"file '"+s.name+".png'\nduration 8\n").join('')+"file 'findings.png'\n")
writeFileSync(new URL('demo/narration.md',root),'# Walkthrough narration\n\n'+scenes.map(({caption},i)=>'**'+String(Math.floor(i*8/60)).padStart(2,'0')+':'+String(i*8%60).padStart(2,'0')+'** '+caption).join('\n\n')+'\n')
win.close()
