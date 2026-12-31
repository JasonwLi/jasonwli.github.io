#!/usr/bin/env node
// The link preview card (1200x630) from the live site itself: the Home page (/) as it
// renders, the name and "stablecoins @tempo" in the night sky with the globe rising under
// them. Every page shares the one card.
//
//   ~/dev/dw3-lock bash -c 'scripts/serve.sh start 5321 && node scripts/make-og.mjs --url http://localhost:5321; scripts/serve.sh stop 5321'
//   (or: ~/dev/dw3-lock scripts/terrain/.venv/bin/python scripts/make_og.py, which wraps all of it,
//    scales the capture to 1200x630 and keeps it under the size budget)
//
// The page is loaded at 1000x525 CSS px and captured at 2.4x (2400x1260): the same 1.905
// ratio as the card, with the type a fifth larger on the card than a 1200-wide window would
// give it, held to one screen. A card has nothing to operate: the page links and the line
// about the keyboard are hidden, and the
// globe is the page's still (the live globe is the same view, and is kept out of the card so
// the capture never waits on WebGL). A real render, not a redraw.
//
// Flags: --url (default http://localhost:5321) --out <png>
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
const OUT = String(args.out ?? 'scripts/.cache/og/og-home-raw.png')
const [W, H, DPR] = [1000, 525, 2.4]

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
  await page.goto(`${BASE}/`, { waitUntil: 'load', timeout: 60000 })
  await page.evaluate(() => document.fonts.ready)
  await page.addStyleTag({
    content:
      '.site-nav, .hz-hint { visibility: hidden !important; } #globe { display: none !important; } ' +
      '.hz { min-height: 100svh !important; } .hz-main { padding-top: 2.75rem !important; } ' +
      '.earth img { filter: drop-shadow(0 -3px 26px color-mix(in oklab, var(--air) 34%, transparent)) !important; }',
  })
  await page.evaluate(() => document.querySelector('.earth img')?.decode())
  await sleep(500)
  const says = await page.evaluate(() => document.querySelector('.hz-line')?.textContent.trim())
  if (!says) throw new Error('no line in the Home page')
  mkdirSync(dirname(OUT), { recursive: true })
  await page.screenshot({ path: OUT, clip: { x: 0, y: 0, width: W, height: H } })
  console.log(`make-og: ${OUT} (${W}x${H} @${DPR}); "${says}"`)
} catch (e) {
  failed = true
  console.error('make-og: failed:', e?.message ?? e)
} finally {
  await browser.close()
}
process.exit(failed ? 1 : 0)
