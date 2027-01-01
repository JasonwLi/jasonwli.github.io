#!/usr/bin/env node
// WCAG 2.x contrast of the site's palette (Horizon), read from src/styles/tokens.css.
//
//   node scripts/check-contrast.mjs
//
// Each pair is [foreground, background, minimum, why]. Exit 1 if any pair is
// under its minimum. Minimums: running text 7 (AAA), data and meta 4.5 (AA),
// non-text marks 3 (1.4.11).
import { readCssTokens, resolveColour } from './check-tokens.mjs'

const css = readCssTokens()
const lum = (lin) => 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]
function colour(name) {
  const c = resolveColour(css, name)
  if (!c) throw new Error(`check-contrast: ${name} is not a colour in tokens.css`)
  return c
}
function ratio(fg, bg) {
  const a = lum(colour(fg).linear)
  const b = lum(colour(bg).linear)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

const TEXT_BODY = 7
const TEXT = 4.5
const NON_TEXT = 3

/** [fg, bg, min, role] */
const PAIRS = [
  // every word a person reads
  ['--paper', '--ink', TEXT_BODY, 'names, titles and sentences on the sky; the name tag on the globe'],
  ['--paper', '--sky-low', TEXT_BODY, 'the same, at the foot of the sky (its lightest stretch)'],
  ['--paper-2', '--ink', TEXT, 'second-voice words: figures, handles, the hint, the name tag\'s second line'],
  ['--paper-2', '--sky-low', TEXT, 'second-voice words at the foot of the sky'],
  ['--paper-3', '--ink', TEXT, 'third-voice words: counts and marks at rest'],
  ['--paper-3', '--sky-low', TEXT, 'third-voice words at the foot of the sky'],
  ['--sand-hi', '--ink', TEXT, 'a header link while it is pressed'],
  ['--paper', '--ink-deep', TEXT_BODY, 'caption in the photo viewer'],
  ['--paper-3', '--ink-deep', TEXT, 'photo viewer counter'],
  // browser surfaces
  ['--selection-fg', '--selection-bg', TEXT_BODY, 'selected text'],
  ['--focus', '--ink', NON_TEXT, 'focus ring on the sky'],
  ['--focus', '--sky-low', NON_TEXT, 'focus ring at the foot of the sky'],
  ['--focus', '--ink-deep', NON_TEXT, 'focus ring in the photo viewer'],
  ['--scroll-thumb', '--scroll-track', NON_TEXT, 'scrollbar thumb'],
  // non-text marks
  ['--paper-2', '--ink-deep', NON_TEXT, 'photo viewer buttons at rest'],
  ['--paper', '--ink-raised', NON_TEXT, 'a photo viewer button under the pointer'],
  ['--rule-strong', '--ink', NON_TEXT, 'the rule under a link in a sentence; the viewer\'s rule'],
  ['--rule-strong', '--sky-low', NON_TEXT, 'the same, at the foot of the sky'],
  ['--sand', '--ink', NON_TEXT, 'the mark under the page in hand; the mark beside the hint'],
  ['--sand', '--sky-low', NON_TEXT, 'the same, at the foot of the sky'],
]

let fails = 0
console.log('fg               bg               ratio   min   role')
for (const [fg, bg, min, why] of PAIRS) {
  const r = ratio(fg, bg)
  const ok = r >= min
  if (!ok) fails++
  console.log(`${fg.padEnd(16)} ${bg.padEnd(16)} ${r.toFixed(2).padStart(6)}  ${String(min).padStart(4)}  ${ok ? 'ok  ' : 'FAIL'} ${why}`)
}
// informational: decorative tones that must never carry text
for (const [fg, bg] of [
  ['--rule', '--ink'],
  ['--rule', '--ink-raised'],
]) {
  console.log(`${fg.padEnd(16)} ${bg.padEnd(16)} ${ratio(fg, bg).toFixed(2).padStart(6)}     -  info (decorative only, never text)`)
}
if (fails) {
  console.error(`\ncheck-contrast: ${fails} pair(s) under minimum`)
  process.exit(1)
}
console.log(`\ncheck-contrast: OK (${PAIRS.length} pairs)`)
