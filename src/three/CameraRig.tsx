/**
 * Camera rig: outer/inner globe groups, the horizon framing, camera (computeCamera), the
 * LOD bus (computeLod) and the controls (attachControls). Its useFrame runs at priority −3
 * (NEVER positive: a positive priority turns off r3f's automatic render). Children render
 * INSIDE the inner (globe-local, R = 1) group.
 *
 * The model (camera.ts):
 *  - the globe stays on the optical axis at a fixed world scale; the view leans in (log
 *    viewKm, controls.view depth) and tilts about the view target; a lens shift puts the
 *    target where the framing wants it
 *  - the framing is the horizon (theme/choreography.ts): one pose in one frame, the same
 *    one the still on the text pages was photographed in. Every frame the rig measures
 *    where the page has laid the still out and renders the window of that frame its canvas
 *    covers, so the live globe sits on the still to the pixel at any window size. The canvas
 *    reaches above the still's box to the top of the page: when a visitor takes the globe
 *    in hand the page lifts the still (src/pages/focus.ts) and the globe, drawn where the
 *    still is, rises with it. The rig tells the page where the top of the globe's room is
 *    (--frame-top), and the page cuts the canvas there
 *  - the page rests at that pose; a visitor turns the globe and zooms it (controls.ts), out
 *    to a dome and in to the close map. Away from rest the still under the canvas no
 *    longer matches the globe's outline, so the rig tells the page (`is-away` on the
 *    globe's box, and how far the limb has risen past the box's top as --haze)
 *  - the disc (centre, true silhouette radius) is re-measured every frame
 */
import { useEffect, useRef, type ReactNode } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { globeState } from './globeState'
import { damp, facingAngles, nearestAngle } from './globeMath'
import { sceneRefs } from './sceneRefs'
import { attachControls, debugSetView, depthSpan, rig, tickControls, tickInertia, tiltFor, view } from './controls'
import { CAM_Z, FOV, altFromViewKm, camDistance, computeCamera, focalPx, measureDisc, scaleFromR, viewKmFromAlt } from './camera'
import { computeLod, zoom01 } from './lod'
import { HORIZON, horizonFrame, type HorizonFrame } from '../theme/choreography'
import { MIN_VIEW_KM } from './geo/radii'
import { registerDebug } from './debugHooks'
import { useSite } from '../state/store'
import type { TravelLocation } from '../data/travel'

registerDebug('setView', debugSetView)

/** a pin pressed: its photographs open (a place with none has only its name to show) */
function openPhotographs(loc: TravelLocation) {
  if (loc.photos.length) useSite.getState().setLightbox({ location: loc, index: 0 })
}

export function CameraRig({ reducedMotion, children }: { reducedMotion: boolean; children?: ReactNode }) {
  const outer = useRef<THREE.Group>(null)
  const inner = useRef<THREE.Group>(null)
  const { gl, size, scene, camera } = useThree()
  const still = useRef<Element | null>(null)
  const frame = useRef<HorizonFrame>({ w: 1, h: 1, tx: 0, ty: 0, R: 1, y0: 0 })
  const box = useRef<HTMLElement | null>(null)
  const started = useRef(false)
  const lastTargetLn = useRef(Number.NaN)
  const lastLnMax = useRef(0)

  useEffect(() => {
    sceneRefs.outer = outer.current
    sceneRefs.inner = inner.current
    sceneRefs.camera = camera as THREE.PerspectiveCamera
    return () => {
      sceneRefs.outer = null
      sceneRefs.inner = null
      sceneRefs.camera = null
    }
  }, [camera])

  useEffect(() => {
    if (import.meta.env.DEV) {
      ;(window as unknown as Record<string, unknown>).__three = { scene, camera, gl }
    }
  }, [scene, camera, gl])

  // drag to turn, wheel or pinch to zoom; a pin pressed opens its photographs (controls.ts)
  useEffect(
    () => attachControls(gl.domElement, { reducedMotion, onPress: openPhotographs }),
    [gl, reducedMotion],
  )
  // what the page was last told about the view (see the end of the frame)
  const told = useRef({ away: false, haze: 0, top: -1 })
  useEffect(() => {
    const el = gl.domElement.closest<HTMLElement>('.earth')
    box.current = el
    return () => {
      el?.classList.remove('is-away')
      el?.style.removeProperty('--haze')
      el?.style.removeProperty('--frame-top')
      box.current = null
    }
  }, [gl])

  useFrame((_, rawDt) => {
    const g = globeState
    // clamp: a backgrounded tab returning after minutes must not snap-rotate
    const dt = Math.min(rawDt, 0.05)
    const now = performance.now()

    // ——— the horizon frame, as the page has laid the still out → screen target + scale ———
    if (!still.current || !still.current.isConnected) {
      still.current = gl.domElement.closest('.earth')?.querySelector('img') ?? null
    }
    const W = size.width
    const H = size.height
    const fr = horizonFrame(still.current, gl.domElement, W, frame.current, box.current)
    // the top of the globe's room in the canvas: the still's top edge (the canvas reaches above it)
    const top = Math.min(Math.max(fr.y0, 0), Math.max(H - 1, 0))
    // one screen: every globe layer runs at its full "in hand" state
    g.travelIn = 1
    g.workIn = 0
    g.footIn = 0
    g.dim = 0
    g.modeMix = damp(g.modeMix, g.targetModeMix, 9, dt)
    const s = scaleFromR(fr.R, fr.h)
    g.scale = s
    // the globe stays on the optical axis; the lens shift places it
    g.posX = 0
    g.posY = 0

    // ——— the view (log viewKm as a depth below the zoom-0 framing) ———
    const maxViewKm = viewKmFromAlt(Math.max(CAM_Z - s, 1e-4), s)
    const lnMax = Math.log(maxViewKm)
    g.maxViewKm = maxViewKm
    g.minViewKm = Math.min(MIN_VIEW_KM[g.tier], maxViewKm)
    // first frame: the horizon pose, exactly as the still shows it (nothing eases in: the
    // live globe must land on the still)
    if (!started.current) {
      started.current = true
      const f = facingAngles(HORIZON.lat, HORIZON.lon)
      g.yaw = g.targetYaw = nearestAngle(f.yaw, g.yaw)
      g.pitch = g.targetPitch = f.pitch
      g.autoRotate = false
      view.tiltOverride = null
      g.tilt = g.targetTilt = HORIZON.tilt
      view.depth = view.targetDepth = Math.max(0, lnMax - Math.log(HORIZON.km))
    } else if (Math.abs(g.targetLogViewKm - lastTargetLn.current) > 1e-9) {
      // an external write to targetLogViewKm (the debug hook) is honoured
      view.targetDepth = lastLnMax.current - g.targetLogViewKm
    }
    rig.C.set(0, 0, 0)
    rig.s = s
    rig.screenTargetPx[0] = fr.tx
    rig.screenTargetPx[1] = fr.ty
    rig.w = W
    rig.h = H
    rig.fw = fr.w
    rig.fh = fr.h
    rig.lnMax = lnMax
    rig.lnMin = Math.log(g.minViewKm)
    view.restDepth = Math.max(0, lnMax - Math.log(HORIZON.km))
    const span = depthSpan()
    view.targetDepth = THREE.MathUtils.clamp(view.targetDepth, 0, span)
    view.depth = THREE.MathUtils.clamp(damp(view.depth, view.targetDepth, 6, dt), 0, span)
    if (Math.abs(view.depth - view.targetDepth) < 1e-5) view.depth = view.targetDepth
    const viewKm = Math.exp(lnMax - view.depth)
    g.logViewKm = Math.log(viewKm)
    g.targetLogViewKm = lnMax - view.targetDepth
    lastTargetLn.current = g.targetLogViewKm
    lastLnMax.current = lnMax
    g.targetTilt = tiltFor(viewKm)
    g.tilt = damp(g.tilt, g.targetTilt, 5, dt)
    const z01 = zoom01(viewKm, maxViewKm, g.minViewKm)

    // ——— rotation: inertia after a drag, damping toward the target ———
    if (!g.dragging) tickInertia(dt)
    g.yaw = damp(g.yaw, g.targetYaw, 6, dt)
    g.pitch = damp(g.pitch, g.targetPitch, 6, dt)
    if (inner.current) inner.current.rotation.set(g.pitch, g.yaw, 0)
    if (outer.current) {
      outer.current.position.set(0, 0, 0)
      outer.current.scale.setScalar(s)
    }

    // ——— camera ———
    const cam = camera as THREE.PerspectiveCamera
    computeCamera(
      { C: rig.C, Rw: s, viewKm, tilt: g.tilt, screenTargetPx: rig.screenTargetPx, viewport: { w: W, h: H }, frame: fr, fov: FOV },
      cam,
    )
    cam.updateMatrixWorld()

    // ——— disc, viewport, LOD (every frame) ———
    if (outer.current) {
      outer.current.updateMatrixWorld()
      const disc = measureDisc(cam, outer.current, W, H, fr.h)
      g.centerPx = [disc.cx, disc.cy]
      g.radiusPx = disc.r
    }
    // the globe's room is the canvas below the frame's top
    g.viewport.w = W
    g.viewport.h = H
    g.viewport.freeLeftPx = 0
    g.viewport.freeTopPx = top
    g.viewport.freeBottomPx = H
    const alt = Math.min(Math.max(CAM_Z - s, 1e-4), altFromViewKm(viewKm, s))
    computeLod(viewKm, g.tilt, alt / s, g.tier, g.radiusPx, g.viewport, g.lod)
    g.lod.zoom01 = z01

    // ——— tell the page when the view has left the horizon ———
    // The still under the canvas casts the globe's rim of air from its own outline, which is
    // the live globe's only at rest. Away from rest the page hides it and casts the rim from
    // the canvas instead (globe.css). Zoomed in, the limb climbs out of the globe's room:
    // --haze says how far (0 inside, 1 well past), and the page fades the room's top edge into
    // the sky. --frame-top is where that edge is in the canvas.
    const away =
      Math.abs(view.depth - view.restDepth) > 2e-4 ||
      Math.abs(view.targetDepth - view.restDepth) > 2e-4 ||
      Math.abs(g.tilt - HORIZON.tilt) > 2e-4
    const d = camDistance(s, alt, g.tilt)
    const limb = Math.asin(Math.min(1, s / d)) - Math.asin(Math.min(1, (s * Math.sin(g.tilt)) / d))
    const crestY = fr.ty - focalPx(fr.h) * Math.tan(limb) - top
    const haze = away ? Math.round(THREE.MathUtils.smoothstep(-crestY, 0, 0.16 * (H - top)) * 50) / 50 : 0
    const topPx = Math.round(top * 2) / 2
    const el = box.current
    if (el && (away !== told.current.away || haze !== told.current.haze || topPx !== told.current.top)) {
      if (away !== told.current.away) el.classList.toggle('is-away', away)
      if (haze !== told.current.haze) el.style.setProperty('--haze', String(haze))
      if (topPx !== told.current.top) el.style.setProperty('--frame-top', `${topPx}px`)
      told.current.away = away
      told.current.haze = haze
      told.current.top = topPx
    }

    tickControls(now)
  }, -3)

  return (
    <group ref={outer}>
      <group ref={inner}>{children}</group>
    </group>
  )
}

export default CameraRig
