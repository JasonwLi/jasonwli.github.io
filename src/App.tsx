import { lazy, Suspense, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { LazyMotion, domAnimation } from 'motion/react'
import { GlobeScene } from './three/GlobeScene'
import { ErrorBoundary } from './ui/ErrorBoundary'
import { useSite } from './state/store'

// The photo viewer is needed only once a pin is pressed: its own chunk, fetched when the
// pointer first settles on a pin (so the press never waits) and mounted from then on.
const loadLightbox = () => import('./hud/Lightbox')
const Lightbox = lazy(() => loadLightbox().then((m) => ({ default: m.Lightbox })))

function LightboxMount() {
  const hovered = useSite((s) => s.hovered)
  const open = useSite((s) => s.lightbox) !== null
  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    if (hovered) void loadLightbox().catch(() => {})
  }, [hovered])
  if (open && !mounted) setMounted(true)
  return mounted ? (
    // the viewer's chunk failing must not take the globe with it
    <ErrorBoundary onError={() => useSite.getState().setLightbox(null)}>
      <Suspense fallback={null}>
        <Lightbox />
      </Suspense>
    </ErrorBoundary>
  ) : null
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const cb = () => setReduced(mq.matches)
    mq.addEventListener('change', cb)
    return () => mq.removeEventListener('change', cb)
  }, [])
  return reduced
}

/**
 * The live globe, mounted inside Home's globe box (src/main.tsx). `onLive` fires once the
 * globe is painted and can take over from the still; `onFailed` when it cannot go on (a
 * chunk gone after a deploy, a shader the GPU refuses, the WebGL context lost twice): the
 * globe unmounts and the page keeps its still.
 */
export default function App({ onLive, onFailed }: { onLive: () => void; onFailed: () => void }) {
  const reducedMotion = usePrefersReducedMotion()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (failed) onFailed()
  }, [failed, onFailed])

  // m.* components + the domAnimation feature set (opacity/transform, exit): the full
  // motion component's ~40 KB of features never ship
  return (
    <LazyMotion features={domAnimation} strict>
      {!failed && (
        <ErrorBoundary onError={() => setFailed(true)} fallback={null}>
          <GlobeScene reducedMotion={reducedMotion} onLive={onLive} onContextFailed={() => setFailed(true)} />
        </ErrorBoundary>
      )}
      {/* the viewer covers the window: outside the globe's box, which clips what is in it */}
      {createPortal(<LightboxMount />, document.body)}
    </LazyMotion>
  )
}
