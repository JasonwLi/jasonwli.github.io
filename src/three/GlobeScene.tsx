/**
 * Canvas + mounts, inside the globe's box on Home (index.html .earth). The still of the
 * globe is already there; this canvas renders the same view over it (CameraRig) and stays
 * unseen until it is fully painted and its monuments, towns and ships are standing (the still
 * shows them, so they must not blink out), then tells the page it is live (Handover → onLive).
 * The name tag (hud/Hud) and the keyboard's stop (hud/GlobeKeys) are mounted over the
 * canvas. The surface's Suspense fallback is the EngravedSphere plate: never seen now, but
 * mounting it is what marks the surface ready for the pins and the route.
 *
 * Frame order: CameraRig useFrame −3 (pose, camera, disc, LOD, controls) →
 * Instrument −2 (pinsPx, anchors, emitFrame) → layers at 0. Never positive.
 */
import { Suspense, lazy, useMemo, useRef } from 'react'
import { globeState } from './globeState'
import { Canvas, useFrame } from '@react-three/fiber'
import { CameraRig } from './CameraRig'
import { Instrument } from './instrument/Instrument'
import { EngravedSphere } from './instrument/EngravedSphere'
import { sceneRefs } from './sceneRefs'
import { TIER_DPR, probeTier, tierOverride } from './tier'
import { CAM_Z, FOV } from './camera'
import './debugHooks'
import { useSite } from '../state/store'
import { Hud } from '../hud/Hud'
import { GlobeKeys } from '../hud/GlobeKeys'
import { ErrorBoundary } from '../ui/ErrorBoundary'

const TerrainGlobe = lazy(() => import('./terrain/TerrainGlobe'))
const RiverRibbons = lazy(() => import('./rivers/RiverRibbons'))
const Trees = lazy(() => import('./trees/Trees'))
const Monuments = lazy(() => import('./monuments/Monuments'))
const LandmarkGlyphs = lazy(() => import('./monuments/LandmarkGlyphs'))
const Ships = lazy(() => import('./ships/Ships'))
const Towns = lazy(() => import('./towns/Towns'))
const Life = lazy(() => import('./life/Life'))
const Portolan = lazy(() => import('./portolan/Portolan'))
const MapLabels = lazy(() => import('./labels/MapLabels'))
const PlaceLabels = lazy(() => import('./labels/PlaceLabels'))

/** the paint is up (terrain stage C) for this long before the canvas shows: the lazy layers land first */
const SETTLE_MS = 500
/** a globe whose detail stage never arrives still goes live on its base paint after this long */
const BASE_ONLY_MS = 5000
/** the models are up for this long before the canvas shows: each one's rise from the ground (250 ms) is over */
const MODELS_SETTLE_MS = 350
/** a globe whose models never arrive (their chunk failed) goes live without them this long after its paint */
const MODELS_MAX_MS = 6000

/** Tells the page the globe can take over from its still: once, when the paint is complete. */
function Handover({ onLive }: { onLive?: () => void }) {
  const t = useRef({ base: 0, full: 0, models: 0, done: false })
  useFrame(() => {
    const m = t.current
    if (m.done) return
    const stage = globeState.stage
    const now = performance.now()
    if (stage === 'B' || stage === 'C' || stage === 'D') m.base ||= now
    if (stage === 'C' || stage === 'D') m.full ||= now
    const up = globeState.modelsUp
    if (up.monuments && up.towns && up.ships) m.models ||= now
    const painted = m.full > 0 && now - m.full > SETTLE_MS
    const modelsIn = (m.models > 0 && now - m.models > MODELS_SETTLE_MS) || (m.full > 0 && now - m.full > MODELS_MAX_MS)
    if ((painted && modelsIn) || (!m.full && m.base && now - m.base > BASE_ONLY_MS)) {
      m.done = true
      onLive?.()
    }
  })
  return null
}

/** Context losses tolerated before the page goes back to its still (theme: 2nd loss). */
const MAX_CONTEXT_LOSSES = 2

export function GlobeScene({
  reducedMotion,
  onLive,
  onContextFailed,
}: {
  reducedMotion: boolean
  onLive?: () => void
  onContextFailed?: () => void
}) {
  const setTier = useSite((s) => s.setTier)
  const storeTier = useSite((s) => s.tier)
  // before the GL context exists only ?tier= is known; antialias is fixed at creation
  const initialTier = useMemo(() => tierOverride() ?? 'mid', [])
  const tier = storeTier ?? initialTier

  return (
    <div className="globe-canvas">
      <Canvas
        aria-hidden="true"
        flat
        dpr={TIER_DPR[tier]}
        camera={{ fov: FOV, near: 0.01, far: 100, position: [0, 0, CAM_Z] }}
        gl={{ antialias: initialTier !== 'low', alpha: true, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => {
          sceneRefs.gl = gl
          setTier(probeTier(gl))
          // three restores after a loss; the second loss gives the page back to its still
          let losses = 0
          gl.domElement.addEventListener('webglcontextlost', () => {
            losses++
            if (losses >= MAX_CONTEXT_LOSSES) onContextFailed?.()
          })
        }}
      >
        <Handover onLive={onLive} />
        <CameraRig reducedMotion={reducedMotion}>
          <Suspense fallback={<EngravedSphere />}>
            <TerrainGlobe reducedMotion={reducedMotion} tier={tier} />
          </Suspense>
          {/* each optional layer group has its own boundary: a chunk that fails to load (a stale tab after a deploy) drops that layer, never the page */}
          <ErrorBoundary>
            <Suspense fallback={null}>
              <RiverRibbons />
              <Trees tier={tier} reducedMotion={reducedMotion} />
              <Monuments tier={tier} />
              <LandmarkGlyphs />
              <MapLabels tier={tier} />
              <PlaceLabels />
            </Suspense>
          </ErrorBoundary>
          {/* the towns read the monuments' footprints of the same frame: mounted after them */}
          <ErrorBoundary>
            <Suspense fallback={null}>
              <Towns tier={tier} reducedMotion={reducedMotion} />
            </Suspense>
          </ErrorBoundary>
          {/* its own boundary: the ships' chunk never holds back the labels and monuments */}
          <ErrorBoundary>
            <Suspense fallback={null}>
              <Ships tier={tier} reducedMotion={reducedMotion} />
            </Suspense>
          </ErrorBoundary>
          {/* smoke, mist and cloud wisps: read the glyphs', monuments', towns' and names' boxes of the same frame */}
          <ErrorBoundary>
            <Suspense fallback={null}>
              <Life tier={tier} reducedMotion={reducedMotion} />
            </Suspense>
          </ErrorBoundary>
          {/* portolan wind roses and rhumbs on the open sea: read the names', pins', ships' and route's screen boxes of the same frame */}
          <ErrorBoundary>
            <Suspense fallback={null}>
              <Portolan tier={tier} />
            </Suspense>
          </ErrorBoundary>
          <Instrument reducedMotion={reducedMotion} />
        </CameraRig>
      </Canvas>
      <Hud />
      <GlobeKeys />
    </div>
  )
}
