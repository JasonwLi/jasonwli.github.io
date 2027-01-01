#!/usr/bin/env node
// Gzip every JS/CSS file in <dist>/assets, find the app's entry chunks from Home
// (index.html: the live globe), and compare against scripts/bundle-budget.json. Home's
// document has a budget of its own (it must paint from the HTML alone); About and Contact
// are each checked as a whole: the document plus any script it loads, and nothing of the
// app. The one picture every page shows, the still of the globe at its foot
// (public/horizon.avif, .webp), has a budget too. Exit 1 on any breach.
//   node scripts/check-bundle.mjs [distDir]   (default: dist)
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join, basename } from 'node:path'
import { gzipSync } from 'node:zlib'

const root = new URL('..', import.meta.url).pathname
const dist = process.argv[2] ?? 'dist'
const budget = JSON.parse(readFileSync(join(root, 'scripts/bundle-budget.json'), 'utf8'))
const assets = join(dist, 'assets')
if (!existsSync(assets)) {
  console.error(`check-bundle: ${assets} not found (build first)`)
  process.exit(1)
}
const homeBuf = readFileSync(join(dist, 'index.html'))
const html = homeBuf.toString('utf8')
const TEXT_PAGES = { About: 'about/index.html', Contact: 'contact/index.html' }
const textPages = Object.entries(TEXT_PAGES).map(([label, file]) => {
  const buf = readFileSync(join(dist, file))
  return { label, file, buf, html: buf.toString('utf8') }
})
const scriptsOf = (h) => [...h.matchAll(/<script[^>]+src="[^"]*\/assets\/([^"]+\.js)"/g)].map((m) => m[1])
const preloadsOf = (h) =>
  [...h.matchAll(/<link[^>]+rel="modulepreload"[^>]+href="[^"]*\/assets\/([^"]+\.js)"/g)].map((m) => m[1])
// the entry = the module <script> plus every chunk it statically imports (Vite emits
// those as <link rel="modulepreload">); everything else is a lazy chunk
const entryNames = new Set([...scriptsOf(html), ...preloadsOf(html)])
// the text pages' own script(s): not part of the app, neither entry nor lazy
const pageNames = new Set(textPages.flatMap((t) => scriptsOf(t.html)))
const kb = (n) => n / 1024
const rows = readdirSync(assets)
  .filter((f) => /\.(js|css)$/.test(f))
  .map((f) => {
    const buf = readFileSync(join(assets, f))
    return { f, raw: buf.length, gz: gzipSync(buf, { level: 9 }).length, entry: entryNames.has(f), page: pageNames.has(f) }
  })
  .sort((a, b) => b.gz - a.gz)

const js = rows.filter((r) => r.f.endsWith('.js') && !r.page)
const gzOf = (f) => rows.find((r) => r.f === f)?.gz ?? 0
const pageGz = (t) => kb(gzipSync(t.buf, { level: 9 }).length + scriptsOf(t.html).reduce((s, f) => s + gzOf(f), 0))
const entry = js.filter((r) => r.entry)
const lazy = js.filter((r) => !r.entry)
const entryGz = kb(entry.reduce((s, r) => s + r.gz, 0))
const totalGz = kb(js.reduce((s, r) => s + r.gz, 0))
const maxLazy = lazy.reduce((m, r) => (r.gz > m.gz ? r : m), { f: '-', gz: 0 })

console.log('file'.padEnd(52), 'raw KB'.padStart(9), 'gz KB'.padStart(8), ' kind')
for (const r of rows) {
  const kind = r.f.endsWith('.css') ? 'css' : r.page ? 'page' : r.entry ? 'ENTRY' : 'lazy'
  console.log(basename(r.f).padEnd(52), kb(r.raw).toFixed(1).padStart(9), kb(r.gz).toFixed(1).padStart(8), ' ' + kind)
}
const checks = [
  ['entry JS gz', entryGz, budget.entryGzKB],
  [`largest lazy chunk gz (${maxLazy.f})`, kb(maxLazy.gz), budget.maxLazyChunkGzKB],
  ['total JS gz', totalGz, budget.totalJsGzKB],
  ['Home document gz (paints before any script)', kb(gzipSync(homeBuf, { level: 9 }).length), budget.homeDocGzKB],
  ...textPages.map((t) => [`${t.label} page gz (document + its script)`, pageGz(t), budget.textPageGzKB]),
  ...['horizon.avif', 'horizon.webp'].map((f) => [
    `${f} (the still of the globe)`,
    existsSync(join(dist, f)) ? kb(readFileSync(join(dist, f)).length) : Infinity,
    budget.horizonImageKB,
  ]),
]
let bad = 0
console.log('')
for (const [name, v, cap] of checks) {
  const ok = v <= cap
  if (!ok) bad++
  console.log(`${ok ? 'ok  ' : 'OVER'} ${name}: ${v.toFixed(1)} KB (budget ${cap} KB)`)
}
if (!entry.length) {
  console.error('check-bundle: no entry <script> found in index.html')
  process.exit(1)
}
// a disabled link is the mark vite.config.ts entryCss leaves so the chunk loader asks for nothing
const liveSheet = (h) => (h.match(/<link[^>]+rel="stylesheet"[^>]*>/g) ?? []).some((tag) => !/\sdisabled\b/.test(tag))
if (liveSheet(html)) {
  console.error('check-bundle: Home still links a stylesheet; it should be written into the document')
  process.exit(1)
}
// Every file a script names must be in the build. A preview server answers a missing file
// with the page itself, so only this catches it; a static host answers 404, and the chunk
// that waits on the file fails.
const namedByScripts = new Set()
for (const f of readdirSync(join(dist, 'assets')).filter((f) => f.endsWith('.js'))) {
  for (const m of readFileSync(join(dist, 'assets', f), 'utf8').matchAll(/["'`](assets\/[\w.~-]+\.(?:js|css|wasm|woff2?))["'`]/g)) {
    namedByScripts.add(m[1])
  }
}
const missing = [...namedByScripts].filter((f) => !existsSync(join(dist, f)))
if (missing.length) {
  console.error(`check-bundle: scripts name files the build does not have: ${missing.join(', ')}`)
  process.exit(1)
}
console.log(`ok   every file a script names is in the build (${namedByScripts.size} names)`)
for (const t of textPages) {
  const preloads = preloadsOf(t.html)
  const shared = [...scriptsOf(t.html), ...preloads].filter((f) => entryNames.has(f) || preloads.includes(f))
  if (shared.length) {
    console.error(`check-bundle: the ${t.label} page loads app chunks: ${shared.join(', ')}`)
    process.exit(1)
  }
  if (liveSheet(t.html)) {
    console.error(`check-bundle: the ${t.label} page still links a stylesheet; it should be written into the document`)
    process.exit(1)
  }
}
process.exit(bad ? 1 : 0)
