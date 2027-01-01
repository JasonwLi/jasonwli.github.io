/**
 * The globe from the keyboard: one tab stop over the globe's box. The arrow keys step
 * through the places in the order they were first photographed; the globe turns to bring
 * each one into view, its name tag comes up, and Enter opens its photographs. Plus and
 * minus zoom about the place in hand (or the middle of the globe). Any of these takes the
 * globe in hand, as a press does (src/pages/focus.ts); 0 and Escape set it back at the
 * horizon. A pointer never lands here (it drags the globe itself), so the ring shows for
 * the keyboard only.
 *
 * The words that say so are on the page (index.html #globe-keys-hint), shown while this
 * stop has focus.
 */
import { useRef, useState, type KeyboardEvent } from 'react'
import { locations } from '../data/travel'
import { globeActions, holdHover, rayLocal, turnTo } from '../three/controls'
import { globeState } from '../three/globeState'
import { useSite } from '../state/store'
import { placeMeta } from './placeMeta'

/** where a stepped-to place comes to rest, as fractions of the globe's room: the first that is on the globe */
const REST: readonly (readonly [number, number])[] = [
  [0.5, 0.6],
  [0.5, 0.78],
  [0.62, 0.7],
  [0.72, 0.86],
  [0.5, 0.94],
]

/** one press of plus or minus */
const ZOOM_STEP = 1.6

function restPoint(): [number, number] {
  // the globe's room is the canvas below the frame's top (the canvas itself reaches the page's top)
  const { w, h, freeTopPx: top } = globeState.viewport
  const y = (f: number) => top + (h - top) * f
  for (const [fx, fy] of REST) if (rayLocal(w * fx, y(fy), 'target')) return [w * fx, y(fy)]
  return [w / 2, y(0.9)]
}

export function GlobeKeys() {
  /** the place in hand: an index into `locations`, −1 before the first step */
  const at = useRef(-1)
  const [said, setSaid] = useState('')

  const show = (i: number) => {
    at.current = i
    const loc = locations[i]
    const [x, y] = restPoint()
    turnTo(loc, x, y)
    holdHover(loc)
    setSaid(`${loc.name}, ${placeMeta(loc)}. ${i + 1} of ${locations.length}.`)
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    const n = locations.length
    const i = at.current
    let handled = true
    const { setFocused } = useSite.getState()
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') show(i < 0 ? 0 : (i + 1) % n)
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') show(i < 0 ? n - 1 : (i - 1 + n) % n)
    else if (e.key === 'Home') show(0)
    else if (e.key === 'End') show(n - 1)
    else if (e.key === 'Enter' || e.key === ' ') {
      const loc = i >= 0 ? locations[i] : null
      if (loc?.photos.length) useSite.getState().setLightbox({ location: loc, index: 0 })
      else if (loc) setSaid(`${loc.name} has no photographs yet.`)
      else show(0)
    } else if (e.key === '+' || e.key === '=') globeActions.zoomAbout(ZOOM_STEP, ...restPoint())
    else if (e.key === '-' || e.key === '_') globeActions.zoomAbout(1 / ZOOM_STEP, ...restPoint())
    else if (e.key === '0') globeActions.resetView()
    else if (e.key === 'Escape' && i >= 0) {
      at.current = -1
      holdHover(null)
      setSaid('')
    } else handled = false
    // a key that works the globe takes it in hand; 0 and Escape set it back (Escape with
    // nothing in hand is left to the page: src/pages/focus.ts)
    if (handled) setFocused(e.key !== '0' && e.key !== 'Escape')
    if (handled) e.preventDefault()
  }

  return (
    <div
      className="globe-keys"
      tabIndex={0}
      role="application"
      aria-label="Globe of the places photographed"
      aria-describedby="globe-keys-hint"
      onKeyDown={onKeyDown}
      onFocus={() => {
        if (at.current >= 0) holdHover(locations[at.current])
      }}
      onBlur={() => holdHover(null)}
    >
      <p className="sr-only" role="status">
        {said}
      </p>
    </div>
  )
}
export default GlobeKeys
