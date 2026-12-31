/**
 * The globe's one piece of drawing over the paint: the name tag of the place in hand (the
 * pin under the pointer, or the one the keyboard has stepped to), tied to its pin by a
 * short leader. Its second line says what a press will open.
 *
 * Nothing rings the globe: no limb, no scale, no frame. One frame-bus subscription places
 * the tag in the same frame as the canvas; React renders its words only when the place
 * changes.
 */
import { useEffect, useLayoutEffect, useRef } from 'react'
import { useSite } from '../state/store'
import { globeState, subscribeFrame } from '../three/globeState'
import { instrumentLayout } from '../three/instrument/anchors'
import { placeMeta } from './placeMeta'

/** pin radius under the pointer (StarPins: hover r 5.5 x 1.2) plus a hair of paint */
const R_HOVER = 7.5
/** leader run on each axis */
const RUN = 9
const EDGE = 8

interface Spot {
  x: number
  y: number
  d: string
}
const spot: Spot = { x: 0, y: 0, d: '' }
const r1 = (v: number) => Math.round(v * 10) / 10

/** A tag hangs up-right of its pin; it flips left near the room's right edge and down near its top. */
function place(px: number, py: number, r: number, w: number, h: number, out: Spot): Spot {
  const F = instrumentLayout.free
  const k = r * Math.SQRT1_2
  let dx = 1
  let dy = -1
  if (px + k + RUN + w > F.x1 - EDGE && px - k - RUN - w >= F.x0 + EDGE) dx = -1
  if (py - k - RUN - h < F.y0 + EDGE) dy = 1
  const sx = px + dx * k
  const sy = py + dy * k
  const ex = sx + dx * RUN
  const ey = sy + dy * RUN
  out.x = dx > 0 ? ex : ex - w
  out.y = dy < 0 ? ey - h : ey
  out.d = `M${r1(sx)},${r1(sy)}L${r1(ex)},${r1(ey)}`
  return out
}

export function Hud() {
  const hovered = useSite((s) => s.hovered)
  const hover = useRef<HTMLDivElement>(null)
  const hoverLine = useRef<SVGGElement>(null)
  const size = useRef({ hw: 80, hh: 40 })

  useLayoutEffect(() => {
    const h = hover.current
    if (h) {
      size.current.hw = h.offsetWidth
      size.current.hh = h.offsetHeight
    }
  }, [hovered])

  useEffect(() => {
    const a = globeState.anchors
    let wHover = ''
    let wHoverD = ''
    let wHoverA = -1

    return subscribeFrame(() => {
      const h = hover.current
      const hl = hoverLine.current
      if (!h || !hl) return
      const s = size.current
      const hoverOn = a.hoverIndex >= 0 && a.hoverPx !== null
      const hoverA = hoverOn ? Math.min(1, a.hoverVisible * 1.5) : 0
      if (Math.abs(hoverA - wHoverA) > 0.01) {
        if (hoverA <= 0 !== wHoverA <= 0) {
          h.style.visibility = hoverA > 0 ? 'visible' : 'hidden'
          hl.style.display = hoverA > 0 ? '' : 'none'
        }
        wHoverA = hoverA
        h.style.opacity = hoverA.toFixed(2)
        hl.setAttribute('opacity', hoverA.toFixed(2))
      }
      if (hoverOn && hoverA > 0 && a.hoverPx) {
        const p = place(a.hoverPx[0], a.hoverPx[1], R_HOVER, s.hw, s.hh, spot)
        const t = `translate3d(${r1(p.x)}px, ${r1(p.y)}px, 0)`
        if (t !== wHover) {
          wHover = t
          h.style.transform = t
        }
        if (p.d !== wHoverD) {
          wHoverD = p.d
          for (const path of hl.children) path.setAttribute('d', p.d)
        }
      }
    })
  }, [])

  return (
    <div className="hud" aria-hidden="true">
      <svg className="hud-lines" width="100%" height="100%" focusable="false">
        <g ref={hoverLine} style={{ display: 'none' }}>
          <path className="hud-leader-under" />
          <path className="hud-leader" />
        </g>
      </svg>
      <div ref={hover} className="hud-hover" style={{ visibility: 'hidden' }}>
        <span className="hud-hover-name">{hovered?.name ?? ''}</span>
        <span className="hud-hover-meta">{hovered ? placeMeta(hovered) : ''}</span>
      </div>
    </div>
  )
}
export default Hud
