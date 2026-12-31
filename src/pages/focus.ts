/**
 * Home's two states.
 *
 * At rest the name stands in the sky and the globe is a horizon at the foot of the page. A
 * visitor who takes hold of the globe (a press on it, a turn, a zoom, the keyboard's keys:
 * three/controls.ts and hud/GlobeKeys.tsx set the store's `focused`) brings it up: the globe
 * rises and comes toward the middle of the page, the name steps up into the header, where it
 * stands on the other pages, and the line under it leaves. Escape, the name, or a press on
 * the sky sets it all back, and the view returns to the horizon.
 *
 * The move is the page's own (styles/globe.css, `.hz.is-focused`): the still under the canvas
 * is lifted with a transition, and the live globe is drawn wherever the still is (CameraRig
 * measures it every frame), so the two travel as one. This file measures how far to go:
 * --lift and --shift for the globe, --name-dx, --name-dy and --name-k for the name,
 * --hint-dy for the keyboard's line, --head-foot, where the header ends, and --sky, how far
 * the canvas reaches above the globe's box (to the top of the page).
 */
import { useSite } from '../state/store'
import { globeActions, overGlobe } from '../three/controls'
import { HORIZON, HORIZON_CREST_Y } from '../theme/choreography'

/** sky kept between the header and the globe's crest once the globe is up, px */
const CREST_GAP = 28
/** the keyboard's line stands this far under the header once the globe is up, px: inside the
 *  keyboard's ring, which then begins at the header's foot (styles/globe.css .globe-keys) */
const HINT_GAP = 20
/** how much of the way to the middle of the page the globe comes */
const CENTRE_SHARE = 0.6
/** the still keeps this much past the page's right edge, so the rim of air it casts has no end in sight */
const RIGHT_KEEP = 24

/** an element's `translate` as it is this instant (mid-transition too), px */
function translateOf(el: Element): [number, number] {
  const v = getComputedStyle(el).translate
  if (!v || v === 'none') return [0, 0]
  const [x, y] = v.split(/\s+/).map((n) => Number.parseFloat(n))
  return [Number.isFinite(x) ? x : 0, Number.isFinite(y) ? y : 0]
}

/** `page` is Home's `.hz`, `earth` the globe's box in it. Returns the undo. */
export function attachFocus(page: HTMLElement, earth: HTMLElement): () => void {
  const still = earth.querySelector('img')
  const name = page.querySelector<HTMLElement>('.hz-name')
  const hint = page.querySelector<HTMLElement>('.hz-hint')
  const mast = page.querySelector<HTMLElement>('.masthead')

  const measure = () => {
    const pr = page.getBoundingClientRect()
    const headFoot = mast ? mast.offsetTop + mast.offsetHeight : 0
    earth.style.setProperty('--sky', `${Math.max(0, earth.offsetTop)}px`)
    page.style.setProperty('--head-foot', `${headFoot}px`)

    if (still) {
      // the still where it rests: its box now, less any lift it is under
      const r = still.getBoundingClientRect()
      const [tx, ty] = translateOf(still)
      const left = r.left - tx - pr.left
      const top = r.top - ty - pr.top
      // the horizon frame in it (theme/choreography.ts horizonFrame)
      const k = Math.max(r.width / HORIZON.w, r.height / HORIZON.h)
      const crest = top + HORIZON_CREST_Y * k
      const centre = left + (r.width - HORIZON.w * k) * HORIZON.anchorX + HORIZON.cx * k
      // up: until the crest stands just under the header. Across: part of the way to the middle
      const lift = Math.max(0, crest - (headFoot + CREST_GAP))
      const shift = Math.max(0, Math.min(CENTRE_SHARE * (centre - pr.width / 2), left + r.width - pr.width - RIGHT_KEEP))
      page.style.setProperty('--lift', `${lift.toFixed(1)}px`)
      page.style.setProperty('--shift', `${shift.toFixed(1)}px`)
    }

    if (name && mast) {
      // the name's place in the header on the other pages (global.css .mast-name): the size
      // and the line it stands on there
      const probe = document.createElement('span')
      probe.style.cssText = 'position:absolute;visibility:hidden;font-size:var(--fs-name);line-height:1.75rem'
      mast.append(probe)
      const ps = getComputedStyle(probe)
      const size = Number.parseFloat(ps.fontSize)
      const line = Number.parseFloat(ps.lineHeight)
      probe.remove()
      const ms = getComputedStyle(mast)
      const main = name.offsetParent instanceof HTMLElement ? name.offsetParent : null
      const k = size / Number.parseFloat(getComputedStyle(name).fontSize)
      const dx = mast.offsetLeft + Number.parseFloat(ms.paddingLeft) - ((main?.offsetLeft ?? 0) + name.offsetLeft)
      const dy =
        mast.offsetTop + Number.parseFloat(ms.paddingTop) + (line - name.offsetHeight * k) / 2 - ((main?.offsetTop ?? 0) + name.offsetTop)
      if (Number.isFinite(k) && Number.isFinite(dx) && Number.isFinite(dy)) {
        page.style.setProperty('--name-k', k.toFixed(4))
        page.style.setProperty('--name-dx', `${dx.toFixed(1)}px`)
        page.style.setProperty('--name-dy', `${dy.toFixed(1)}px`)
      }
      // the keyboard's line follows the name up, to stand just under the header
      if (hint) {
        const up = mast.offsetTop + mast.offsetHeight + HINT_GAP - ((main?.offsetTop ?? 0) + hint.offsetTop)
        page.style.setProperty('--hint-dy', `${Math.min(0, up).toFixed(1)}px`)
      }
    }
  }

  let focused = false
  const apply = (v: boolean) => {
    if (v === focused) return
    focused = v
    if (v) measure() // the page as it is at the moment of the move
    page.classList.toggle('is-focused', v)
    // set back: the view goes home too (the globe keeps the way it is turned)
    if (!v) globeActions.resetView()
  }
  const back = () => useSite.getState().setFocused(false)

  // capture: asked before the photo viewer's own Escape has closed it, so one press does one thing
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && focused && !useSite.getState().lightbox) back()
  }
  // a press on the sky (the name included; not the globe, a link, or a second finger of a pinch)
  const onDown = (e: PointerEvent) => {
    if (!focused || !e.isPrimary || (e.button !== 0 && e.pointerType === 'mouse')) return
    const t = e.target instanceof Element ? e.target : null
    if (!t || t.closest('a, button')) return
    if (t instanceof HTMLCanvasElement && overGlobe(e.clientX, e.clientY)) return
    back()
  }

  measure()
  const unsub = useSite.subscribe((s) => apply(s.focused))
  window.addEventListener('keydown', onKey, true)
  page.addEventListener('pointerdown', onDown)
  const ro = new ResizeObserver(measure)
  ro.observe(page)
  // the name's own face changes its box when it arrives
  void document.fonts?.ready.then(measure)

  return () => {
    unsub()
    window.removeEventListener('keydown', onKey, true)
    page.removeEventListener('pointerdown', onDown)
    ro.disconnect()
    page.classList.remove('is-focused')
  }
}
