/**
 * Home's script: brings the globe at the foot of the page to life.
 *
 * The page is whole without it: index.html carries the words and a still of the globe. This
 * mounts the real globe inside the still's box (.earth > #globe), rendering the same view,
 * and marks the box `is-live` once the globe is painted, which is when the canvas shows.
 * A visitor who takes hold of the globe brings it up into the page (src/pages/focus.ts).
 * No WebGL2, a visitor saving data, or a globe that fails later: the still stays, and nothing
 * on the page says otherwise.
 */
import './dev-errors'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/globe.css'
import App from './App'
import { attachFocus } from './pages/focus'
import { useSite } from './state/store'

// A tab left open across a deploy asks for lazy chunks that no longer exist. Vite reports
// each failed preload; reload once to pick up the new build (the session flag stops a loop
// when the chunk is missing for another reason).
window.addEventListener('vite:preloadError', (e) => {
  try {
    if (window.sessionStorage.getItem('reloaded-for-chunk')) return
    window.sessionStorage.setItem('reloaded-for-chunk', '1')
  } catch {
    return
  }
  e.preventDefault()
  window.location.reload()
})

function webglAvailable() {
  try {
    const c = document.createElement('canvas')
    // three r185's WebGLRenderer needs WebGL2
    const gl = c.getContext('webgl2')
    // hand the probe context straight back so the real canvas never competes with it
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return !!gl
  } catch {
    return false
  }
}
const savingData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true

const mount = document.getElementById('globe')
const earth = mount?.closest('.earth')
if (mount && earth && !savingData && webglAvailable()) {
  // A press that begins on the bare sky is a visitor reaching for the globe: it must not smear
  // a text selection across the name on its way. The words stay selectable from a press on them.
  // (The browser anchors such a selection at the nearest text, so what counts is where the
  // press began, not where the selection does.)
  const page = earth.closest<HTMLElement>('.hz')
  // on the letters themselves: a line of text is a box as wide as the page, most of it empty
  const onWords = (target: EventTarget | null, x: number, y: number) => {
    const words = target instanceof Element ? target.closest('h1, p, a, button') : null
    if (!words) return false
    const range = document.createRange()
    range.selectNodeContents(words)
    return Array.from(range.getClientRects()).some((b) => x >= b.left - 6 && x <= b.right + 6 && y >= b.top - 6 && y <= b.bottom + 6)
  }
  let pressOnBareSky = false
  page?.addEventListener(
    'pointerdown',
    (e) => {
      pressOnBareSky = !onWords(e.target, e.clientX, e.clientY)
    },
    true,
  )
  const pressOver = () => {
    pressOnBareSky = false
  }
  window.addEventListener('pointerup', pressOver)
  window.addEventListener('pointercancel', pressOver)
  page?.addEventListener('selectstart', (e) => {
    if (pressOnBareSky) e.preventDefault()
  })
  // the page's two states, and how far the canvas reaches above the globe's box: set before
  // the canvas mounts, so it is made at its full size
  if (page && earth instanceof HTMLElement) attachFocus(page, earth)
  createRoot(mount).render(
    <StrictMode>
      <App
        onLive={() => earth.classList.add('is-live')}
        onFailed={() => {
          earth.classList.remove('is-live')
          useSite.getState().setFocused(false)
        }}
      />
    </StrictMode>,
  )
}
