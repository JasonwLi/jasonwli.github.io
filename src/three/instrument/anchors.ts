/**
 * Globe anchors. Runs in the Instrument frame (priority −2) after
 * CameraRig (−3) has settled the pose, the camera and the disc (measureDisc →
 * globeState.centerPx/radiusPx, the TRUE silhouette R = f·Rw/√(d²−Rw²)), and after
 * updatePinsPx. Writes globeState.anchors for the DOM overlay (src/hud), which owns
 * every timeline; this file supplies raw signals only.
 *
 * Angle conventions: CSS screen space, radians, 0 = +x, clockwise positive
 * (so −π/2 is 12 o'clock). lambdaC/phiC are geographic degrees.
 *
 * Allocation-free per frame: the Vec2 fields (activePx, hoverPx, limbMarkPx) are
 * persistent arrays mutated in place, or null. Consumers must copy, not keep them.
 */
import * as THREE from 'three'
import { globeState, type InstrumentAnchors } from '../globeState'
import { useSite } from '../../state/store'
import { locations } from '../../data/travel'
import { pinFacing } from './pinsPx'
import { MOBILE_MAX_W, RIM_PX } from '../../theme/choreography'

function smoothstep(e0: number, e1: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}

export { MOBILE_MAX_W, RIM_PX }

/** Live layout, updated every frame with the anchors (read-only for consumers). */
export const instrumentLayout = {
  /** the globe's room: the labels, wisps and the deep-zoom frame keep inside it (CSS px) */
  free: { x0: 0, y0: 0, x1: 1, y1: 1 },
  mobile: false,
}

const HOLD_FRAC = 0.08
const SETTLE_SPEED = 20 // px/s
const SETTLE_MS = 120
const OCCULT_FACING = 0.05
const ARC_SAMPLES = 64
const ARC_TO_NEAT = 0.2
const ARC_BACK = 0.28
const DEG = Math.PI / 180

const _cam = new THREE.Vector3()
const _c = new THREE.Vector3()
const _q = new THREE.Quaternion()
const _local = new THREE.Vector3()
const _activePx: [number, number] = [0, 0]
const _hoverPx: [number, number] = [0, 0]
const lastPose = new Float64Array(23)
const lastActivePx: [number, number] = [0, 0]
let lastActiveIdx = -1
let haveLastActive = false
let slowSince = 0
let armed = true

function wrapPi(a: number) {
  return Math.atan2(Math.sin(a), Math.cos(a))
}

function poseSlot(i: number, v: number): boolean {
  const moved = Math.abs(v - lastPose[i]) > 1e-7
  lastPose[i] = v
  return moved
}

export function updateAnchors(
  dt: number,
  camera: THREE.Camera,
  outer: THREE.Object3D,
  inner: THREE.Object3D,
  viewport: { w: number; h: number; freeLeftPx: number; freeTopPx: number; freeBottomPx: number },
  reducedMotion: boolean,
): void {
  const g = globeState
  const a: InstrumentAnchors = g.anchors
  const cx = g.centerPx[0]
  const cy = g.centerPx[1]
  const R = g.radiusPx
  a.globeCenterPx[0] = cx
  a.globeCenterPx[1] = cy
  a.radiusPx = R
  a.silhouetteRpx = R

  // ——— layout: the globe's room (CameraRig measured it into the viewport) ———
  const L = instrumentLayout
  const mobile = viewport.w <= MOBILE_MAX_W || g.isPhone
  L.mobile = mobile
  L.free.x0 = viewport.freeLeftPx
  L.free.y0 = viewport.freeTopPx
  L.free.x1 = viewport.w
  L.free.y1 = viewport.freeBottomPx > viewport.freeTopPx ? viewport.freeBottomPx : viewport.h
  const rimR = R + RIM_PX

  // ——— camera / pose change detection (neatline sampling gate) ———
  const m = camera.matrixWorld.elements
  inner.getWorldQuaternion(_q)
  outer.getWorldPosition(_c)
  let changed = false
  for (let i = 0; i < 16; i++) changed = poseSlot(i, m[i]) || changed
  changed = poseSlot(16, _q.x) || changed
  changed = poseSlot(17, _q.y) || changed
  changed = poseSlot(18, _q.z) || changed
  changed = poseSlot(19, _q.w) || changed
  changed = poseSlot(20, outer.scale.x) || changed
  changed = poseSlot(21, viewport.w) || changed
  changed = poseSlot(22, viewport.h) || changed
  a.camChanged = changed

  // ——— sub-camera point: centre → camera direction in globe-local axes ———
  camera.getWorldPosition(_cam)
  _local.copy(_cam)
  inner.worldToLocal(_local).normalize()
  // lat = asin(y), lon = atan2(−z, x) (cube convention R6)
  a.phiC = Math.asin(Math.max(-1, Math.min(1, _local.y))) / DEG
  a.lambdaC = Math.atan2(-_local.z, _local.x) / DEG
  a.limbRotation = wrapPi(-a.lambdaC * DEG)

  // ——— active / hover from the per-frame pin projection ———
  const { active, hovered } = useSite.getState()
  const ai = active ? locations.indexOf(active) : -1
  const hi = hovered ? locations.indexOf(hovered) : -1
  const px = g.pinsPx
  a.activeIndex = ai
  a.hoverIndex = hi
  if (ai !== lastActiveIdx) {
    lastActiveIdx = ai
    haveLastActive = false
    slowSince = 0
    a.activeSettled = false
  }
  if (ai >= 0 && px.length >= (ai + 1) * 4) {
    const x = px[ai * 4]
    const y = px[ai * 4 + 1]
    _activePx[0] = x
    _activePx[1] = y
    a.activePx = _activePx
    a.activeVisible = px[ai * 4 + 2]
    a.activeFacing = pinFacing(ai)
    a.activeOcculted = a.activeFacing < OCCULT_FACING
    // bearing of the pin from the globe's centre, held near the centre
    const dx = x - cx
    const dy = y - cy
    if (Math.hypot(dx, dy) >= HOLD_FRAC * R) a.alidadeAngle = Math.atan2(dy, dx)
    a.limbMarkPx = null
    // settled: pin screen speed < 20 px/s for 120 ms
    const now = performance.now()
    const speed = haveLastActive && dt > 0 ? Math.hypot(x - lastActivePx[0], y - lastActivePx[1]) / dt : Infinity
    if (speed < SETTLE_SPEED) {
      if (!slowSince) slowSince = now
    } else slowSince = 0
    a.activeSettled = reducedMotion || (slowSince > 0 && now - slowSince >= SETTLE_MS)
    lastActivePx[0] = x
    lastActivePx[1] = y
    haveLastActive = true
  } else {
    a.activePx = null
    a.activeVisible = 0
    a.activeFacing = 0
    a.activeOcculted = false
    a.activeSettled = false
    a.limbMarkPx = null
    haveLastActive = false
    slowSince = 0
  }
  if (hi >= 0 && px.length >= (hi + 1) * 4) {
    _hoverPx[0] = px[hi * 4]
    _hoverPx[1] = px[hi * 4 + 1]
    a.hoverPx = _hoverPx
    a.hoverVisible = px[hi * 4 + 2]
  } else {
    a.hoverPx = null
    a.hoverVisible = 0
  }

  // ——— limb stage: how much of the rim circle lies in the free rect ———
  const F = L.free
  let inside = 0
  let sx = 0
  let sy = 0
  for (let i = 0; i < ARC_SAMPLES; i++) {
    const t = (i / ARC_SAMPLES) * Math.PI * 2
    const x = cx + Math.cos(t) * rimR
    const y = cy + Math.sin(t) * rimR
    if (x >= F.x0 && x <= F.x1 && y >= F.y0 && y <= F.y1) {
      inside++
      sx += Math.cos(t)
      sy += Math.sin(t)
    }
  }
  a.visibleArcFrac = inside / ARC_SAMPLES
  const fit = Math.min(F.x1 - F.x0, F.y1 - F.y0) / 2 - 8
  if (rimR <= fit) a.limbStage = 'full'
  // INT: the 'arc' band is widened (neatline below 20% of the rim visible, back above 28%)
  // so one Zoom-in press from the travel framing lands in it instead of skipping it
  else if (a.limbStage === 'neatline') a.limbStage = a.visibleArcFrac > ARC_BACK ? 'arc' : 'neatline'
  else a.limbStage = a.visibleArcFrac < ARC_TO_NEAT ? 'neatline' : 'arc'
  a.fiducialAngle = a.limbStage === 'full' || inside === 0 ? -Math.PI / 2 : Math.atan2(sy, sx)

  // ——— the posted place rests at the centre of the disc (controls.flyTo) ———
  a.sightBearing = -Math.PI / 2
  a.readoutSide = 'rim'

  // ——— page signals: one screen, the globe is always in hand ———
  const travel = g.travelIn
  a.limbOpacity = 0
  // deep zoom: the silhouette has left the room
  g.lod.limbFade = a.limbStage === 'neatline' ? 0 : 1
  // pins are drawn in screen px: on a small globe (a phone's band) they shrink with it
  a.pinScale = 0.64 + 0.36 * smoothstep(150, 290, R)
  // the course line: full on Terrain, receding under the climate paint
  a.routeOpacity = 1 - 0.4 * g.modeMix

  // ——— one-shot arm once the globe is on the page ———
  if (armed && travel > 0.5) {
    armed = false
    a.travelArmed = true
    a.travelArmSeq++
  } else if (!armed && travel < 0.2) {
    armed = true
    a.travelArmed = false
  }

  // ——— texture load progress, damped (λ 8); instant under reduced motion ———
  a.loadProgress = reducedMotion
    ? g.loadProgress
    : THREE.MathUtils.damp(a.loadProgress, g.loadProgress, 8, Math.min(dt, 0.05))
}
