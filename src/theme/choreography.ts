/**
 * Where the globe sits: the horizon.
 *
 * The site has one picture, the globe seen from far out with its limb crossing the page.
 * On About and Contact it is a still (public/horizon.avif, .webp); on Home the same view is
 * live. Both come from one camera pose in one frame, HORIZON below: the still was
 * photographed in that frame (scripts/make_horizon.py), and on Home CameraRig finds where
 * the page has laid the still out and renders the part of the same frame that its canvas
 * covers. So the live globe lands on the still to the pixel, at any window size, and the
 * still can stand in for it until it is ready (or for good, where there is no WebGL).
 *
 * The frame is 2000 x 1200 CSS px. In it the zoom-0 silhouette (the whole globe, seen from
 * the camera's resting distance) would be a circle of radius R at (cx, cy); the view then
 * leans in to `km` across the frame's height and tilts by `tilt`, which is what brings the
 * limb across the frame as one low curve cresting right of centre.
 */
export const HORIZON = {
  /** the frame, CSS px (the still is this at 1.5x: 3000 x 1800) */
  w: 2000,
  h: 1200,
  /** the zoom-0 silhouette in the frame */
  cx: 1280,
  cy: 578,
  R: 550,
  /** the view: km across the frame's height, tilt from nadir (rad), and the place under the camera */
  km: 3400,
  tilt: 0.6,
  /** zoomed in to this many km or fewer, the view has settled to the close tilt (horizonTilt) */
  closeKm: 1200,
  /** the tilt at the widest view: a little, so the dome's crest stands as far under the box's top as the horizon's does and its rim of air is never cut */
  farTilt: 0.1,
  lat: 31,
  lon: 28,
  /** how the page crops the still when its box is not the frame's shape (pages.css: object-position) */
  anchorX: 0.46,
} as const

/**
 * The tilt that goes with a view span when a visitor zooms. The horizon (HORIZON.km across,
 * HORIZON.tilt) is the middle of the range and where the page rests. Zooming out, the view
 * straightens until at its widest (maxViewKm) the camera looks all but square at the globe
 * (HORIZON.farTilt): a dome standing in the globe's box. Zooming in, it settles toward `closeTilt`, the lean the close
 * map was drawn for. Level at the horizon itself, so the first touch of the wheel does not kick.
 */
export function horizonTilt(viewKm: number, maxViewKm: number, closeTilt: number): number {
  const ease = (t: number) => {
    const c = Math.min(1, Math.max(0, t))
    return c * c * (3 - 2 * c)
  }
  const ln = Math.log(Math.max(viewKm, 1))
  const l0 = Math.log(HORIZON.km)
  if (ln >= l0) {
    const lm = Math.log(Math.max(maxViewKm, HORIZON.km * 1.001))
    return HORIZON.tilt + (HORIZON.farTilt - HORIZON.tilt) * ease((ln - l0) / (lm - l0))
  }
  return HORIZON.tilt + (closeTilt - HORIZON.tilt) * ease((l0 - ln) / (l0 - Math.log(HORIZON.closeKm)))
}

/** the limb's crest stands this far under the frame's top at the horizon pose, frame px (4.5% of the frame's width) */
export const HORIZON_CREST_Y = 90

/** phones and narrow windows: the on-globe drawing uses its compact sizes at or under this width */
export const MOBILE_MAX_W = 860
/** the silhouette keeps this much inside the room for the globe to count as fully in frame */
export const RIM_PX = 8

export interface HorizonFrame {
  /** the frame's size on the page, CSS px */
  w: number
  h: number
  /** where the view target lands, canvas-relative CSS px */
  tx: number
  ty: number
  /** the zoom-0 silhouette radius, CSS px */
  R: number
  /** the frame's top edge, canvas-relative CSS px: the top of the globe's room (the canvas reaches above it) */
  y0: number
}

/**
 * The frame as the page has laid it out, measured from the still (`img`: its box, with
 * object-fit cover anchored at anchorX, top) relative to the canvas. The measure follows the
 * still wherever the page moves it (Home lifts it when the globe is taken in hand:
 * src/pages/focus.ts), so the live globe travels with it. Without a still to measure, the
 * canvas is taken as the whole frame's width with the frame's top at the top of the globe's
 * box (`box`).
 */
export function horizonFrame(img: Element | null, canvas: Element, cw: number, out: HorizonFrame, box?: Element | null): HorizonFrame {
  let k = cw / HORIZON.w
  let x0 = 0
  let y0 = 0
  const r = img?.getBoundingClientRect()
  if (r && r.width > 1 && r.height > 1) {
    const c = canvas.getBoundingClientRect()
    k = Math.max(r.width / HORIZON.w, r.height / HORIZON.h)
    x0 = r.left + (r.width - HORIZON.w * k) * HORIZON.anchorX - c.left
    y0 = r.top - c.top
  } else if (box) {
    y0 = box.getBoundingClientRect().top - canvas.getBoundingClientRect().top
  }
  out.w = HORIZON.w * k
  out.h = HORIZON.h * k
  out.tx = x0 + HORIZON.cx * k
  out.ty = y0 + HORIZON.cy * k
  out.R = HORIZON.R * k
  out.y0 = y0
  return out
}
