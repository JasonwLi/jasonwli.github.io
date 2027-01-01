/**
 * The Contact page's only script (Home and About have none). The mail address is kept
 * out of the markup: the link's href is assembled here after load and the copy button
 * decodes it on press. Everything else on the page is plain HTML (contact/index.html)
 * and works without this file.
 */
const MAIL = 'anp3bDk2QGdtYWlsLmNvbQ=='
/** the drawn icons' paths (src/ui/icons.tsx hand: copy, check) */
const COPY = 'M7 7V4h9v9h-3M4 7h9v9H4z'
const CHECK = 'M4 10.5l4 4 8-9'
const REST = 'Copy address'

const address = () => window.atob(MAIL)

const link = document.querySelector<HTMLAnchorElement>('a[data-mail]')
if (link) link.href = `mailto:${address()}`

const button = document.querySelector<HTMLButtonElement>('button[data-copy]')
const label = button?.querySelector<HTMLElement>('[data-copy-label]')
const icon = button?.querySelector('path')
/** announced to screen readers; the button's own words change for everyone else */
const says = document.querySelector<HTMLElement>('[data-copy-status]')
let timer = 0

button?.addEventListener('click', async () => {
  let ok = true
  try {
    await navigator.clipboard.writeText(address())
  } catch {
    ok = false
  }
  if (label) label.textContent = ok ? 'Copied' : 'Copy failed'
  if (says) says.textContent = ok ? 'Address copied' : 'Copy failed, use the Email link'
  icon?.setAttribute('d', ok ? CHECK : COPY)
  window.clearTimeout(timer)
  timer = window.setTimeout(() => {
    if (label) label.textContent = REST
    if (says) says.textContent = ''
    icon?.setAttribute('d', COPY)
  }, 2400)
})

export {}
