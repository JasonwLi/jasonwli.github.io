#!/usr/bin/env node
// The still of the globe at the foot of every page: photographs Home's live globe alone
// (the page's words and its old still hidden) on a black page ground and again on a white
// one, so scripts/make_horizon.py can work out a true alpha from the pair and cut the globe
// out of its ground. A real render of the live globe, not a redraw.
//
// Home's globe renders a window of the horizon frame (src/theme/choreography.ts HORIZON,
// 2000 x 1200), placed by where the page has laid the still out. Here the still's box is
// forced to the whole frame in a 2000 x 1200 window, so the canvas renders all of it: the
// picture and the live globe are the same view by construction.
//
//   ~/dev/dw3-lock scripts/terrain/.venv/bin/python scripts/make_horizon.py
//   (wraps the dev server, this capture, the cut-out, the encodes and the provenance stamp)
//
// The view is the page's own (HORIZON: over the eastern Mediterranean, pulled back and
// tilted as far as the camera goes, so the limb crosses the frame as one low curve cresting
// right of centre). Reduced motion, so nothing drifts between the two captures; the season
// is pinned, so the same command gives the same picture on any day.
//
// Flags: --url (default http://localhost:5321) --out <prefix> (default scripts/.cache/horizon/raw)
//        --season YYYY-MM-DD --wait-max <ms>
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

const require = createRequire(import.meta.url)
const puppeteer = require('/opt/homebrew/lib/node_modules/chrome-local-mcp/node_modules/puppeteer/')

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .map((a, i, all) => (a.startsWith('--') ? [a.slice(2), all[i + 1]?.startsWith('--') ? true : (all[i + 1] ?? true)] : null))
    .filter(Boolean),
)
const BASE = String(args.url ?? 'http://localhost:5321').replace(/\/$/, '')
const OUT = String(args.out ?? 'scripts/.cache/horizon/raw')
const SEASON = String(args.season ?? '2026-01-01')
const WAIT_MAX = Number(args['wait-max'] ?? 60000)
// the horizon frame, 2000 x 1200 CSS px, at 1.5x: a 3000 x 1800 picture
const [W, H, DPR] = [2000, 1200, 1.5]
// the globe's box and the still in it take the whole window; the globe alone shows
const FRAME_CSS = `
  .hz { min-height: 0 !important; height: ${H}px !important; }
  .earth { inset: 0 !important; height: auto !important; }
  .earth img { left: 0 !important; top: 0 !important; width: ${W}px !important; height: ${H}px !important;
    min-height: 0 !important; transform: none !important; object-fit: fill !important; filter: none !important; }
  /* a child can turn its own visibility back on (the hint does, once the globe is live): hide every one */
  .earth picture, .masthead, .masthead *, .hz-main, .hz-main *, .hud, .hud *, .globe-keys, .globe-keys * { visibility: hidden !important; }
  .globe-canvas { opacity: 1 !important; transition: none !important; }
`

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await puppeteer.launch({
  headless: 'new',
  args: ['--use-angle=metal', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'],
})
let failed = false
try {
  const page = await browser.newPage()
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  await page.setViewport({ width: W, height: H, deviceScaleFactor: DPR })
  await page.goto(`${BASE}/?rafshim=1&debug=1&tier=high&season=${SEASON}`, { waitUntil: 'load', timeout: 60000 })
  await page.addStyleTag({ content: FRAME_CSS })
  const t0 = Date.now()
  for (;;) {
    const ok = await page.evaluate(() => {
      const s = window.__globe?.state
      return !!s && (s.stage === 'C' || s.stage === 'D') && s.surfaceReady
    })
    if (ok) break
    if (Date.now() - t0 > WAIT_MAX) throw new Error('globe never reached stage C')
    await sleep(500)
  }
  // the canvas must be the whole frame, or the picture would be a crop of it
  const box = await page.evaluate(() => {
    const r = document.querySelector('.globe-canvas canvas')?.getBoundingClientRect()
    return r ? [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] : null
  })
  if (!box || box[0] !== 0 || box[1] !== 0 || box[2] !== W || box[3] !== H) {
    throw new Error(`the canvas is not the ${W}x${H} frame: ${JSON.stringify(box)}`)
  }
  mkdirSync(dirname(OUT), { recursive: true })
  for (const [name, bg] of [['k', '#000'], ['w', '#fff']]) {
    await page.evaluate((bg) => {
      for (const el of [document.documentElement, document.body, document.querySelector('.hz')]) {
        if (el) el.style.background = bg
      }
    }, bg)
    // the first wait covers the camera settling and the close-zoom tiles; the second only the repaint
    await sleep(name === 'k' ? 10000 : 2500)
    await page.screenshot({ path: `${OUT}-${name}.png` })
    console.log(`make-horizon: ${OUT}-${name}.png (${W}x${H} @${DPR})`)
  }
} catch (e) {
  failed = true
  console.error('make-horizon: failed:', e?.message ?? e)
} finally {
  await browser.close()
}
process.exit(failed ? 1 : 0)
