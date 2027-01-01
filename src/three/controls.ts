/**
 * Pointer / wheel / pinch / double-click controls, the anchor solver and the
 * programmatic view API (C1).
 *
 * A drag that starts on the globe turns it, with the grabbed point kept under the pointer.
 * The wheel, a pinch (two fingers, or the trackpad's) and a double-click zoom about the
 * point under them; the keyboard's plus and minus do the same from the globe's stop
 * (hud/GlobeKeys). On a page that scrolls, the plain wheel is left to the page.
 *
 * The page rests at the horizon (theme/choreography.ts): the middle of the zoom range.
 * Zooming out straightens the view to a dome, zooming in settles it to the close map's
 * lean (horizonTilt).
 *
 * Zoom lives in log space as a DEPTH below the choreographed framing:
 *   depth = ln maxViewKm − ln viewKm   (0 = widest, ln(max/min) = the tier floor)
 * so the choreography can change maxViewKm (section scroll, resize) without
 * un-zooming or re-zooming the view. CameraRig damps depth → targetDepth and
 * mirrors both into globeState.logViewKm / targetLogViewKm every frame.
 *
 * Every gesture that must keep a surface point under the cursor (drag, wheel and
 * pinch zoom, trackpad pan, double-click) goes through solveAnchor: Newton on
 * (yaw, pitch) so that the globe-local direction projects to the target pixel at
 * the TARGET pose (target viewKm and tilt), with a numeric Jacobian.
 *
 * F0 bug fixes kept: #1 per-frame disc hit-test and wheel owner, #3 hover clears on drag
 * and re-picks at 10 Hz, #4 pinch anchored at the midpoint.
 */
import * as THREE from 'three'
import { globeState, type Vec2 } from './globeState'
import { facingAngles, nearestAngle } from './globeMath'
import { sceneRefs } from './sceneRefs'
import { pickPin } from './instrument/pinsPx'
import { locations, type TravelLocation } from '../data/travel'
import { useSite } from '../state/store'
import { FOV, computeCamera } from './camera'
import { TILT_MAX } from './geo/radii'
import { horizonTilt } from '../theme/choreography'

/** re-pick period for hover under a still pointer, ms */
const REPICK_MS = 100
/** DOM regions that own the pointer even when they overlap the disc */
const UI_SELECTOR = '.lightbox, .hud-ui'
const PITCH_MAX = 1.25
/** wheel: ln(viewKm) per deltaY px (mouse / trackpad scroll) and per ctrl-pinch px */
const WHEEL_K = 0.0016
const PINCH_K = 0.01
const INERTIA_WINDOW_MS = 80
const INERTIA_DECAY = 4
const ANCHOR_TOL_PX = 2

// ———————————————————— shared view state ————————————————————

/**
 * Zoom depth below the framing (see header). restDepth: the horizon, where the page rests
 * (CameraRig writes it every frame). tiltOverride: debug setView only.
 */
export const view = {
  depth: 0,
  targetDepth: 0,
  restDepth: 0,
  tiltOverride: null as number | null,
}

/** The choreographed rig, written by CameraRig every frame before controls run. */
export const rig = {
  C: new THREE.Vector3(),
  s: 1,
  screenTargetPx: [0, 0] as Vec2,
  w: 1,
  h: 1,
  /** the frame the lens is defined on, CSS px (camera.ts): the canvas shows a window of it */
  fw: 1,
  fh: 1,
  lnMax: Math.log(20000),
  lnMin: Math.log(500),
}

export function depthSpan(): number {
  return Math.max(0, rig.lnMax - rig.lnMin)
}
function clampDepth(d: number): number {
  return THREE.MathUtils.clamp(d, 0, depthSpan())
}
/** viewKm for a zoom depth at the current framing */
export function viewKmAtDepth(depth: number): number {
  return Math.exp(rig.lnMax - depth)
}
/** Tilt for a view span: debug override, else the horizon's curve (dome, horizon, close map). */
export function tiltFor(viewKm: number): number {
  return view.tiltOverride ?? horizonTilt(viewKm, Math.exp(rig.lnMax), TILT_MAX[globeState.tier])
}

// ———————————————————— projection helpers ————————————————————

const scratchCam = new THREE.PerspectiveCamera(FOV, 1, 0.01, 100)
const _e = new THREE.Euler()
const _v = new THREE.Vector3()
const _w = new THREE.Vector3()
const _toCam = new THREE.Vector3()
const _ray = new THREE.Raycaster()
const _ndc = new THREE.Vector2()
const _sphere = new THREE.Sphere()
const _hit = new THREE.Vector3()
const _q = new THREE.Quaternion()

/** Pose the scratch camera at the rig with the given view span and tilt. */
function poseScratch(viewKm: number, tilt: number): THREE.PerspectiveCamera {
  computeCamera(
    { C: rig.C, Rw: rig.s, viewKm, tilt, screenTargetPx: rig.screenTargetPx, viewport: { w: rig.w, h: rig.h }, frame: { w: rig.fw, h: rig.fh }, fov: FOV },
    scratchCam,
  )
  scratchCam.updateMatrixWorld()
  return scratchCam
}

/** Project a globe-local unit direction at (yaw, pitch) through cam → canvas px; returns facing cosine. */
function projectLocal(
  dir: THREE.Vector3,
  yaw: number,
  pitch: number,
  cam: THREE.Camera,
  out: Vec2,
  radius = 1,
): number {
  _w.copy(dir).applyEuler(_e.set(pitch, yaw, 0, 'XYZ'))
  _v.copy(_w).multiplyScalar(rig.s * radius).add(rig.C)
  _toCam.copy(cam.position).sub(_v).normalize()
  const facing = _w.dot(_toCam)
  _v.project(cam)
  out[0] = ((_v.x + 1) / 2) * rig.w
  out[1] = ((1 - _v.y) / 2) * rig.h
  return facing
}

export interface AnchorSolve {
  yaw: number
  pitch: number
  /** residual, px */
  err: number
  /** the direction faces the camera at the solution */
  front: boolean
}

/**
 * Newton solve for (yaw, pitch) so that localDir projects to targetPx (canvas px)
 * at the target pose (opts.viewKm / opts.tilt default to the current targets).
 * Numeric Jacobian (eps 1e-4 rad), pitch clamped to ±1.25, step clamped to 0.5 rad.
 */
export function solveAnchor(
  localDir: THREE.Vector3,
  targetPx: Vec2,
  opts: { viewKm?: number; tilt?: number; yaw0?: number; pitch0?: number; iters?: number; radius?: number } = {},
): AnchorSolve {
  const g = globeState
  const viewKm = opts.viewKm ?? viewKmAtDepth(view.targetDepth)
  const cam = poseScratch(viewKm, opts.tilt ?? tiltFor(viewKm))
  let yaw = opts.yaw0 ?? g.targetYaw
  let pitch = opts.pitch0 ?? g.targetPitch
  const iters = opts.iters ?? 4
  const rad = opts.radius ?? 1
  const p0: Vec2 = [0, 0]
  const py: Vec2 = [0, 0]
  const pp: Vec2 = [0, 0]
  const EPS = 1e-4
  for (let i = 0; i < iters; i++) {
    projectLocal(localDir, yaw, pitch, cam, p0, rad)
    const fx = p0[0] - targetPx[0]
    const fy = p0[1] - targetPx[1]
    if (Math.hypot(fx, fy) < 0.01) break
    projectLocal(localDir, yaw + EPS, pitch, cam, py, rad)
    projectLocal(localDir, yaw, pitch + EPS, cam, pp, rad)
    const a = (py[0] - p0[0]) / EPS
    const c = (py[1] - p0[1]) / EPS
    const b = (pp[0] - p0[0]) / EPS
    const d = (pp[1] - p0[1]) / EPS
    const det = a * d - b * c
    if (!Number.isFinite(det) || Math.abs(det) < 1e-9) break
    let dYaw = (d * fx - b * fy) / det
    let dPitch = (-c * fx + a * fy) / det
    const m = Math.hypot(dYaw, dPitch)
    if (m > 0.5) {
      dYaw *= 0.5 / m
      dPitch *= 0.5 / m
    }
    yaw -= dYaw
    pitch = THREE.MathUtils.clamp(pitch - dPitch, -PITCH_MAX, PITCH_MAX)
  }
  const front = projectLocal(localDir, yaw, pitch, cam, p0, rad) > 0
  return { yaw, pitch, err: Math.hypot(p0[0] - targetPx[0], p0[1] - targetPx[1]), front }
}

/**
 * Globe-local unit direction under canvas pixel (x, y), or null (sky / off the disc).
 * 'current' = the rendered camera and globe; 'target' = the pose the view is heading to.
 */
export function rayLocal(x: number, y: number, which: 'current' | 'target'): THREE.Vector3 | null {
  const g = globeState
  let cam: THREE.Camera | null
  if (which === 'current') {
    cam = sceneRefs.camera
    if (!cam || !sceneRefs.inner) return null
  } else {
    const vk = viewKmAtDepth(view.targetDepth)
    cam = poseScratch(vk, tiltFor(vk))
  }
  _ndc.set((x / rig.w) * 2 - 1, -(y / rig.h) * 2 + 1)
  _ray.setFromCamera(_ndc, cam)
  if (!_ray.ray.intersectSphere(_sphere.set(rig.C, rig.s), _hit)) return null
  const dir = _hit.clone().sub(rig.C).normalize()
  if (which === 'current' && sceneRefs.inner) {
    sceneRefs.inner.getWorldQuaternion(_q)
    return dir.applyQuaternion(_q.invert())
  }
  // undo the inner rotation at the target angles (Euler XYZ: v_world = Rx·Ry·v_local)
  _q.setFromEuler(_e.set(g.targetPitch, g.targetYaw, 0, 'XYZ'))
  return dir.applyQuaternion(_q.invert())
}

function applySolve(sol: AnchorSolve): boolean {
  if (sol.err > ANCHOR_TOL_PX || !sol.front) return false
  globeState.targetYaw = sol.yaw
  globeState.targetPitch = sol.pitch
  return true
}

/** Angular-rate fallback (sky at tilt, off-disc drags): k = (viewKm/6371)/h rad per px. */
function rateRotate(dxPx: number, dyPx: number) {
  const g = globeState
  const k = viewKmAtDepth(view.targetDepth) / 6371 / Math.max(1, rig.fh)
  g.targetYaw += dxPx * k
  g.targetPitch = THREE.MathUtils.clamp(g.targetPitch + dyPx * k, -PITCH_MAX, PITCH_MAX)
}

/**
 * The anchor of a wheel burst at a still cursor is held (not re-raycast per event),
 * so per-step solver residuals cannot accumulate into drift.
 */
const held = { dir: null as THREE.Vector3 | null, x: 0, y: 0, t: 0 }

/**
 * Zoom by dLn (ln units, + = in), keeping the surface under canvas px `about` (if on
 * the globe). `anchor` pins a specific globe-local direction to `about` instead
 * (pinch: the point grabbed at pinch start follows the midpoint, so it also pans).
 */
function zoomAt(dLn: number, about: Vec2 | null, anchor?: THREE.Vector3 | null) {
  const g = globeState
  const now = performance.now()
  let dir = anchor ?? null
  if (anchor === undefined && about) {
    const keep = held.dir && Math.hypot(about[0] - held.x, about[1] - held.y) < 2 && now - held.t < 400
    dir = keep ? held.dir : rayLocal(about[0], about[1], 'target')
    held.dir = dir
    held.x = about[0]
    held.y = about[1]
    held.t = now
  }
  const before = view.targetDepth
  view.targetDepth = clampDepth(before + dLn)
  view.tiltOverride = null
  g.lastInteraction = now
  stopInertia()
  if (!dir || !about || (anchor === undefined && view.targetDepth === before)) return
  applySolve(solveAnchor(dir, about))
}

// ———————————————————— programmatic API ————————————————————

let canvasEl: HTMLCanvasElement | null = null

function toCanvas(clientX: number, clientY: number): Vec2 {
  const r = canvasEl?.getBoundingClientRect()
  return [clientX - (r?.left ?? 0), clientY - (r?.top ?? 0)]
}

/**
 * Programmatic view controls (the keyboard's plus, minus and 0; the debug hooks).
 * zoomBy(factor, aboutPx?): factor > 1 zooms in; aboutPx is a client-px anchor, default the
 * view target. zoomAbout is the same with a canvas-px anchor. resetView(): back to the
 * horizon, where the page rests (the globe keeps the way it is turned).
 */
export const globeActions = {
  zoomBy(factor: number, aboutPx?: [number, number]): void {
    if (!(factor > 0)) return
    zoomAt(Math.log(factor), aboutPx ? toCanvas(aboutPx[0], aboutPx[1]) : null)
  },
  zoomAbout(factor: number, x: number, y: number): void {
    if (!(factor > 0)) return
    zoomAt(Math.log(factor), [x, y])
  },
  resetView(): void {
    view.targetDepth = view.restDepth
    view.tiltOverride = null
    held.dir = null
    stopInertia()
    globeState.lastInteraction = performance.now()
  },
}

/**
 * Debug setView (window.__globe.setView): faces lat/lon at the view target, sets
 * viewKm and tilt, and snaps the current values so screenshots are deterministic.
 * Turns auto-rotate off (sticky) so the view stays put.
 */
export function debugSetView(v: { lat?: number; lon?: number; km?: number; tilt?: number }): void {
  const g = globeState
  stopInertia()
  g.autoRotate = false
  g.lastInteraction = performance.now()
  if (v.km !== undefined && v.km > 0) {
    view.targetDepth = clampDepth(rig.lnMax - Math.log(v.km))
    view.depth = view.targetDepth
  }
  if (v.tilt !== undefined) {
    view.tiltOverride = THREE.MathUtils.clamp(v.tilt, 0, 0.6)
    g.targetTilt = view.tiltOverride
    g.tilt = view.tiltOverride
  }
  if (v.lat !== undefined && v.lon !== undefined) {
    const f = facingAngles(v.lat, v.lon)
    g.targetYaw = nearestAngle(f.yaw, g.yaw)
    g.targetPitch = THREE.MathUtils.clamp(f.pitch, -PITCH_MAX, PITCH_MAX)
    g.yaw = g.targetYaw
    g.pitch = g.targetPitch
  }
}

// ———————————————————— inertia ————————————————————

const samples: { t: number; yaw: number; pitch: number }[] = []
const inertia = { vy: 0, vp: 0 }

function stopInertia() {
  inertia.vy = 0
  inertia.vp = 0
  samples.length = 0
}

/** Release inertia, decay λ 4 (called every frame by CameraRig). */
export function tickInertia(dt: number): void {
  if (inertia.vy === 0 && inertia.vp === 0) return
  const g = globeState
  g.targetYaw += inertia.vy * dt
  g.targetPitch = THREE.MathUtils.clamp(g.targetPitch + inertia.vp * dt, -PITCH_MAX, PITCH_MAX)
  const k = Math.exp(-INERTIA_DECAY * dt)
  inertia.vy *= k
  inertia.vp *= k
  if (Math.hypot(inertia.vy, inertia.vp) < 1e-3) stopInertia()
  else g.lastInteraction = performance.now()
}

// ———————————————————— ownership + per-frame upkeep ————————————————————

let lastPick = 0
let hoverHeld = false
/** the surface point a drag holds (globe-local) and where the pointer holding it is (client px) */
const grab = { dir: null as THREE.Vector3 | null, x: 0, y: 0 }
/** where the rig put the view target last frame: a change means the page moved the globe's frame */
const lastTarget: Vec2 = [Number.NaN, Number.NaN]
/**
 * Something other than the pointer points at a place (the keyboard stepping through the
 * places): its pin takes the hover state and the canvas's own re-pick stands down until
 * released (null), or until the pointer moves over the canvas again.
 */
export function holdHover(loc: TravelLocation | null): void {
  hoverHeld = loc !== null
  const { hovered, setHovered } = useSite.getState()
  if (hovered !== loc) setHovered(loc)
}

/** true when canvas point (x, y) lies on the projected globe disc (per-frame disc) */
function onDiscCanvas(x: number, y: number): boolean {
  // a ray, not the measured disc: at the horizon the globe is far off the lens axis and its
  // silhouette on screen is not a circle
  return rayLocal(x, y, 'current') !== null
}
function onDisc(clientX: number, clientY: number): boolean {
  if (!canvasEl) return false
  const [x, y] = toCanvas(clientX, clientY)
  return onDiscCanvas(x, y)
}
/** true when a point of the window (client px) is on the globe itself, not the sky around it */
export function overGlobe(clientX: number, clientY: number): boolean {
  return onDisc(clientX, clientY)
}
/** a visitor has taken the globe in hand (a press, a turn, a zoom): Home brings it up (src/pages/focus.ts) */
function engage() {
  const { focused, setFocused } = useSite.getState()
  if (!focused) setFocused(true)
}

/** the wheel is the globe's while the pointer is on the globe itself; the sky around it is the page's */
function wheelOwnerNow(): 'page' | 'globe' {
  const g = globeState
  return g.travelIn > 0.55 && g.pointer.inCanvas && !g.pointer.overUi && g.pointerInGlobe ? 'globe' : 'page'
}
/** a page taller than its window keeps the plain wheel for scrolling */
function pageScrolls(): boolean {
  return document.documentElement.scrollHeight > window.innerHeight + 1
}

function refreshPointerTarget(x: number, y: number) {
  if (!canvasEl) return
  const hit = document.elementFromPoint(x, y)
  globeState.pointer.inCanvas = hit === canvasEl
  globeState.pointer.overUi = !!(hit as HTMLElement | null)?.closest?.(UI_SELECTOR)
}

/**
 * Per-frame control upkeep, called by CameraRig after the disc is re-measured:
 * pointerInGlobe + wheelOwner from the cached pointer (bug #1) and the ~10 Hz
 * hover re-pick (bug #3).
 */
export function tickControls(now: number): void {
  const g = globeState
  const p = g.pointer
  // the page is moving the globe's frame under a held press (Home lifting the globe as it is
  // taken in hand, a window resized): the globe keeps the way it is turned and travels with
  // its frame, as the still under it does, and the press takes hold of whatever has come
  // under the pointer. Only the pointer's own movement turns the globe
  const [tx, ty] = rig.screenTargetPx
  if (g.dragging && grab.dir && (tx !== lastTarget[0] || ty !== lastTarget[1])) {
    const [x, y] = toCanvas(grab.x, grab.y)
    grab.dir = rayLocal(x, y, 'target') ?? grab.dir
  }
  lastTarget[0] = tx
  lastTarget[1] = ty
  if (p.x < 0) {
    g.pointerInGlobe = false
    g.wheelOwner = 'page'
    return
  }
  const repick = now - lastPick > REPICK_MS
  if (repick) {
    lastPick = now
    // the page may have scrolled a DOM element under the still pointer
    refreshPointerTarget(p.x, p.y)
  }
  g.pointerInGlobe = onDisc(p.x, p.y)
  g.wheelOwner = wheelOwnerNow()

  if (repick && !g.dragging && canvasEl && !hoverHeld) {
    const { hovered, setHovered } = useSite.getState()
    const idx = p.inCanvas ? pickPin(p.x, p.y, canvasEl) : -1
    const hit = idx >= 0 ? locations[idx] : null
    if (hit !== hovered) setHovered(hit)
    const cur = restCursor(!!hit)
    if (canvasEl.style.cursor !== cur) canvasEl.style.cursor = cur
  }
}

/** the canvas's cursor when nothing is held: a pin is pressed, the globe is grabbed, the sky is nothing */
function restCursor(onPin: boolean): string {
  return onPin ? 'pointer' : globeState.pointerInGlobe ? 'grab' : ''
}

/** Turn by a screen distance (the keyboard's arrow keys): the same rate as an off-disc drag. */
export function turnBy(dxPx: number, dyPx: number): void {
  stopInertia()
  rateRotate(dxPx, dyPx)
  globeState.lastInteraction = performance.now()
}

const _turn = new THREE.Vector3()
/**
 * Turn the globe so a place rests at canvas px (x, y); if no pose puts it there (too near a
 * pole for the pitch limit), face it as nearly as the limits allow.
 */
export function turnTo(loc: TravelLocation, x: number, y: number): void {
  const g = globeState
  stopInertia()
  // globe-local direction of the place (latLonToVec3 convention, unit)
  const phi = ((90 - loc.lat) * Math.PI) / 180
  const theta = ((loc.lon + 180) * Math.PI) / 180
  _turn.set(-Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta))
  const f0 = facingAngles(loc.lat, loc.lon)
  const yaw0 = nearestAngle(f0.yaw, g.targetYaw)
  const pitch0 = THREE.MathUtils.clamp(f0.pitch, -PITCH_MAX, PITCH_MAX)
  if (!applySolve(solveAnchor(_turn, [x, y], { yaw0, pitch0, iters: 8 }))) {
    g.targetYaw = yaw0
    g.targetPitch = pitch0
  }
  g.lastInteraction = performance.now()
}

// ———————————————————— DOM listeners ————————————————————

export interface ControlOptions {
  reducedMotion: boolean
  /** a pin pressed without dragging; default: make it the active place */
  onPress?: (loc: TravelLocation) => void
}

export function attachControls(el: HTMLCanvasElement, ctx: ControlOptions): () => void {
  canvasEl = el
  // a finger on the globe turns it both ways, and two pinch it, while the page fits its
  // window; on a page that scrolls (a short, wide phone) an up-down drag stays the page's
  const touch = () => {
    el.style.touchAction = pageScrolls() ? 'pan-y' : 'none'
  }
  touch()
  window.addEventListener('resize', touch)
  let lastX = 0
  let lastY = 0
  let dragDist = 0
  // active touches, for pinch-to-zoom
  const pointers = new Map<number, [number, number]>()
  let pinchDist = 0
  let pinchDir: THREE.Vector3 | null = null
  /** the pin a press landed on: a press that does not become a drag opens it, wherever the
   *  globe has gone under the pointer by the time it lifts (Home lifts it as it is pressed) */
  let pressed: TravelLocation | null = null

  const pingAt = (clientX: number, clientY: number) => {
    const i = pickPin(clientX, clientY, el)
    return i >= 0 ? locations[i] : null
  }

  const track = (e: PointerEvent | WheelEvent) => {
    const g = globeState
    g.pointer.x = e.clientX
    g.pointer.y = e.clientY
    g.pointer.inCanvas = e.target === el
    g.pointer.overUi = !!(e.target as HTMLElement | null)?.closest?.(UI_SELECTOR)
    g.pointerInGlobe = onDisc(e.clientX, e.clientY)
    g.wheelOwner = wheelOwnerNow()
  }

  const sample = () => {
    const now = performance.now()
    samples.push({ t: now, yaw: globeState.targetYaw, pitch: globeState.targetPitch })
    while (samples.length > 2 && now - samples[0].t > INERTIA_WINDOW_MS * 2) samples.shift()
  }

  /** move the grabbed surface point to the cursor (canvas px), else the rate fallback */
  const dragTo = (x: number, y: number, dx: number, dy: number) => {
    if (!(grab.dir && applySolve(solveAnchor(grab.dir, [x, y])))) {
      rateRotate(dx, dy)
      // re-grab whatever is under the cursor now (e.g. coming back onto the disc)
      grab.dir = rayLocal(x, y, 'target')
    }
    globeState.lastInteraction = performance.now()
    sample()
  }

  const down = (e: PointerEvent) => {
    track(e)
    if (e.button !== 0 && e.pointerType === 'mouse') return
    // a drag takes hold of the globe itself; the sky around it is not a handle (a second
    // finger may land anywhere on the canvas: it is the other end of a pinch)
    if (pointers.size === 0 && !onDisc(e.clientX, e.clientY)) return
    pointers.set(e.pointerId, [e.clientX, e.clientY])
    engage()
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()]
      pinchDist = Math.hypot(a[0] - b[0], a[1] - b[1])
      globeState.dragging = false
      const m = toCanvas((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
      pinchDir = rayLocal(m[0], m[1], 'target')
      return
    }
    const g = globeState
    el.style.cursor = 'grabbing'
    hoverHeld = false
    stopInertia()
    held.dir = null
    // catch the globe: grabbing stops whatever it was settling toward
    g.targetYaw = g.yaw
    g.targetPitch = g.pitch
    g.dragging = true
    g.lastInteraction = performance.now()
    lastX = e.clientX
    lastY = e.clientY
    dragDist = 0
    const [x, y] = toCanvas(e.clientX, e.clientY)
    grab.dir = rayLocal(x, y, 'current')
    grab.x = e.clientX
    grab.y = e.clientY
    pressed = e.target === el ? pingAt(e.clientX, e.clientY) : null
    sample()
  }

  const move = (e: PointerEvent) => {
    track(e)
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, [e.clientX, e.clientY])
    if (pointers.size === 2 && globeState.travelIn > 0.55) {
      const [a, b] = [...pointers.values()]
      const d = Math.hypot(a[0] - b[0], a[1] - b[1])
      // bug #4: anchor about the pinch midpoint, like the wheel
      if (pinchDist > 0 && d > 0) zoomAt(Math.log(d / pinchDist), toCanvas((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), pinchDir)
      pinchDist = d
      return
    }
    if (globeState.dragging) {
      const dx = e.clientX - lastX
      const dy = e.clientY - lastY
      lastX = e.clientX
      lastY = e.clientY
      grab.x = e.clientX
      grab.y = e.clientY
      const wasStill = dragDist < 3
      dragDist += Math.abs(dx) + Math.abs(dy)
      // bug #3: a real drag started — the tooltip must not stick to a moving pin
      if (wasStill && dragDist >= 3) {
        const { hovered, setHovered } = useSite.getState()
        if (hovered) setHovered(null)
        el.style.cursor = 'grabbing'
      }
      const [x, y] = toCanvas(e.clientX, e.clientY)
      dragTo(x, y, dx, dy)
    } else if (e.target === el) {
      // the pointer is back on the canvas: it takes the hover over from the keyboard
      hoverHeld = false
      const hit = pingAt(e.clientX, e.clientY)
      const { hovered, setHovered } = useSite.getState()
      if (hit !== hovered) setHovered(hit)
      el.style.cursor = restCursor(!!hit)
      lastPick = performance.now()
    }
  }

  // Wheel (capture phase on window): the mouse wheel, a two-finger scroll and the trackpad's
  // pinch (ctrlKey) zoom toward the point under the pointer. On a page that scrolls, only
  // the pinch does: the plain wheel stays the page's.
  const wheel = (e: WheelEvent) => {
    const g = globeState
    track(e)
    if (g.wheelOwner !== 'globe') return
    if (!e.ctrlKey && pageScrolls()) return
    e.preventDefault()
    engage()
    const [x, y] = toCanvas(e.clientX, e.clientY)
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY
    zoomAt(-dy * (e.ctrlKey ? PINCH_K : WHEEL_K), [x, y])
  }

  const up = (e: PointerEvent) => {
    pointers.delete(e.pointerId)
    pinchDist = 0
    const wasDragging = globeState.dragging
    globeState.dragging = false
    globeState.lastInteraction = performance.now()
    grab.dir = null
    // release inertia from the last 80 ms of the drag (none under reduced motion)
    if (wasDragging && !ctx.reducedMotion && dragDist >= 8 && samples.length >= 2) {
      const now = performance.now()
      const last = samples[samples.length - 1]
      let first = last
      for (let i = samples.length - 1; i >= 0 && now - samples[i].t <= INERTIA_WINDOW_MS; i--) first = samples[i]
      const span = (last.t - first.t) / 1000
      if (now - last.t < INERTIA_WINDOW_MS && span > 0.008) {
        inertia.vy = (last.yaw - first.yaw) / span
        inertia.vp = (last.pitch - first.pitch) / span
      }
      samples.length = 0
    } else stopInertia()
    if (wasDragging) el.style.cursor = restCursor(false)
    if (wasDragging && dragDist < 8 && e.target === el) {
      const hit = pressed ?? pingAt(e.clientX, e.clientY)
      if (hit) (ctx.onPress ?? useSite.getState().setActive)(hit)
    }
    pressed = null
    lifted(e)
  }
  // a finger or a pen that has lifted points at nothing: no place is named for where it last
  // was (the globe may yet move under that spot: its own momentum, Home setting it back)
  const lifted = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' || pointers.size > 0) return
    const g = globeState
    g.pointer.x = -1
    g.pointer.y = -1
    g.pointer.inCanvas = false
    g.pointerInGlobe = false
    if (hoverHeld) return
    const { hovered, setHovered } = useSite.getState()
    if (hovered) setHovered(null)
  }
  const leave = () => {
    globeState.pointer.inCanvas = false
    const { hovered, setHovered } = useSite.getState()
    if (hovered) setHovered(null)
    el.style.cursor = ''
  }
  // double-click: zoom ×2.2 toward the point under the cursor; off the globe, back to the horizon
  const dbl = (e: MouseEvent) => {
    if (e.target !== el || globeState.travelIn <= 0.55) return
    const [x, y] = toCanvas(e.clientX, e.clientY)
    if (!rayLocal(x, y, 'target')) {
      globeActions.resetView()
      return
    }
    zoomAt(Math.log(2.2), [x, y])
  }
  // touch scrolling fires pointercancel, not pointerup — without this the
  // globe keeps rotating with every scroll gesture
  const cancel = (e: PointerEvent) => {
    pointers.delete(e.pointerId)
    pinchDist = 0
    grab.dir = null
    globeState.dragging = false
    globeState.lastInteraction = performance.now()
    stopInertia()
    lifted(e)
  }
  el.addEventListener('pointerdown', down)
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
  window.addEventListener('pointercancel', cancel)
  el.addEventListener('pointerleave', leave)
  el.addEventListener('dblclick', dbl)
  window.addEventListener('wheel', wheel, { passive: false, capture: true })
  return () => {
    window.removeEventListener('resize', touch)
    el.removeEventListener('pointerdown', down)
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    window.removeEventListener('pointercancel', cancel)
    el.removeEventListener('pointerleave', leave)
    el.removeEventListener('dblclick', dbl)
    window.removeEventListener('wheel', wheel, { capture: true })
    if (canvasEl === el) canvasEl = null
  }
}
