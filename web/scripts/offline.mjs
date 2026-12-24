// Bundle the built app for file:// use, retaining a restrictive script policy.
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
const file = name => new URL('../dist/' + name, import.meta.url)
const read = name => readFileSync(file(name), 'utf8')
const data = (name, type) => 'data:' + type + ';base64,' + readFileSync(file(name)).toString('base64')
const html = read('index.html')
const js = read(html.match(/<script [^>]*src="([^"]+)"/)[1]).replace(/<\/script/gi, '<\\/script')
const css = read(html.match(/<link rel="stylesheet" [^>]*href="([^"]+)"/)[1])
  .replace(/url\(([^)]+\.woff2)\)/g, (_, path) => 'url(' + data('assets/' + path, 'font/woff2') + ')')
const digest = createHash('sha256').update(js).digest('base64')
const out = html.replace(/<script [^>]*><\/script>/, '')
  .replace(/<link rel="stylesheet" [^>]*>/, () => '<style>' + css + '</style>')
  .replace('./icon.svg', data('icon.svg', 'image/svg+xml'))
  .replace("script-src 'self'", "font-src data:; script-src 'sha256-" + digest + "'")
  .replace("connect-src 'self' ws:", "connect-src 'none'")
  .replace('</body>', () => '<script>' + js + '</script></body>')
writeFileSync(new URL('../../demo/index.html', import.meta.url), out)
