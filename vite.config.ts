import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

const at = (p: string) => fileURLToPath(new URL(p, import.meta.url))
const MANIFEST = at('./public/textures/terrain/manifest.json')

// Three pages, three documents: Home (/), About (/about/) and Contact (/contact/). Each is
// static HTML with its stylesheet written in. About has no script and Contact one small one
// of its own; the globe at their foot is a still (public/horizon.avif, .webp;
// scripts/make_horizon.py). Home carries the same still and the app (src/main.tsx), which
// brings the globe to life inside the still's box. Nothing of the app may ride on About or
// Contact.
const HOME_HTML = at('./index.html')
const TEXT_PAGES = { About: at('./about/index.html'), Contact: at('./contact/index.html') }
const PAGES_SRC = at('./src/pages/')
const PAGE_HTML = new Map([[HOME_HTML, 'Home'], ...Object.entries(TEXT_PAGES).map(([label, file]) => [file, label] as [string, string])])
const isPageModule = (id: string) => {
  const file = id.split('?')[0]
  return PAGE_HTML.has(file) || file.startsWith(PAGES_SRC)
}
const STYLESHEET = /<link rel="stylesheet"( crossorigin)? href="([^"]+\.css)">/g
/** the site's pages, in the header's order */
const NAV = [
  ['Home', ''],
  ['About', 'about/'],
  ['Contact', 'contact/'],
] as const

/** the still of the globe at the foot of every page: 3000 x 1800, cut out of its ground */
const STILL = { width: 3000, height: 1800 }

/**
 * The pages' shared parts, written into their HTML on every dev request and build: the
 * site header at <!--site-header--> (the three pages, the page in hand marked aria-current;
 * and the name, a link home, on every page but Home, where the name is the page's own
 * title) and the globe at <!--site-earth--> (the still; on Home also the box the live globe
 * mounts in, src/main.tsx).
 */
function sitePages(): Plugin {
  let base = '/'
  return {
    name: 'site-pages',
    configResolved(c) {
      base = c.base
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        const here = PAGE_HTML.get(ctx.filename)
        if (!here) return html
        const name = here === 'Home' ? '' : `\n        <a class="mast-name" href="${base}">Jason Li</a>`
        const links = NAV.map(
          ([label, path]) =>
            `          <a href="${base}${path}"${label === here ? ' aria-current="page"' : ''}>${label}</a>`,
        ).join('\n')
        const header = `<header class="masthead">${name}\n        <nav class="site-nav" aria-label="Pages">\n${links}\n        </nav>\n      </header>`
        const still =
          `        <picture>\n` +
          `          <source srcset="${base}horizon.avif" type="image/avif" />\n` +
          `          <img src="${base}horizon.webp" alt="" width="${STILL.width}" height="${STILL.height}" decoding="async" fetchpriority="high" />\n` +
          `        </picture>`
        // a picture of the globe says nothing a reader needs: hidden from the reading order.
        // On Home the box is not hidden: the live globe mounts in it with a keyboard stop of its own
        const earth =
          here === 'Home'
            ? `<div class="earth">\n${still.replace('<picture>', '<picture aria-hidden="true">')}\n        <div id="globe"></div>\n      </div>`
            : `<div class="earth" aria-hidden="true">\n${still}\n      </div>`
        for (const mark of ['<!--site-header-->', '<!--site-earth-->']) {
          if (!html.includes(mark)) throw new Error(`site-pages: no ${mark} in ${ctx.filename}`)
        }
        return html.replace('<!--site-header-->', header).replace('<!--site-earth-->', earth)
      },
    },
  }
}

/**
 * Fills the <!-- terrain-preload --> block of index.html (Home) from the terrain manifest
 * (INT owns the block): the manifest plus the two stage-A preview equirects, with the
 * manifest's ?v= hashes, so the loader's first three fetches are already in flight
 * while the entry chunk parses. Generated on every dev request and build, so a re-encode
 * (scripts/terrain/encode.py rewrites the hashes) can never leave a stale preload behind.
 */
function terrainPreload(): Plugin {
  let base = '/'
  return {
    name: 'terrain-preload',
    configResolved(c) {
      base = c.base
    },
    transformIndexHtml(html) {
      const m = JSON.parse(readFileSync(MANIFEST, 'utf8')) as {
        preview: { albedo: { url: string }; data: { url: string } }
      }
      const root = `${base}textures/terrain/`
      const hrefs = [`${root}manifest.json`, root + m.preview.albedo.url, root + m.preview.data.url]
      // Asked for from a script, not from <link> tags, for two reasons: a visitor saving data
      // keeps the still and must not be sent the globe's textures, and these wait behind the
      // still itself (the page's first picture), which a plain fetch preload would race.
      const script =
        `    <script>\n` +
        `      if (!(navigator.connection && navigator.connection.saveData))\n` +
        `        for (const href of ${JSON.stringify(hrefs)}) {\n` +
        `          const l = document.createElement('link')\n` +
        `          l.rel = 'preload'\n` +
        `          l.as = 'fetch'\n` +
        `          l.crossOrigin = 'anonymous'\n` +
        `          l.fetchPriority = 'low'\n` +
        `          l.href = href\n` +
        `          document.head.appendChild(l)\n` +
        `        }\n` +
        `    </script>`
      return html.replace(
        /(<!-- terrain-preload:[^>]*-->)[\s\S]*?(\s*<!-- \/terrain-preload -->)/,
        (_all, open: string, close: string) => `${open}\n${script}${close}`,
      )
    },
  }
}

/**
 * Build only: no page waits on a stylesheet request for its first paint. Each page's sheet
 * is a few KB, so it is written into the document and dropped from the bundle: a page is one
 * request (plus the faces and the still). Home's app styles (src/styles/globe.css) ride in
 * the same way.
 *
 * About and Contact load none of the app: a shared chunk on either fails the build.
 */
function entryCss(): Plugin {
  // the pages share one sheet: it leaves the bundle once and is written into each
  const inlined = new Map<string, string>()
  /** sheets a script names (see below): kept as files, and marked as present in the page */
  const loaderNames = new Set<string>()
  return {
    name: 'entry-css',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const here = PAGE_HTML.get(ctx.filename)
        if (!here) return html
        if (here !== 'Home' && /rel="modulepreload"/.test(html)) {
          throw new Error(`entry-css: ${ctx.filename} imports a shared chunk; a text page loads only its own script`)
        }
        return html.replace(STYLESHEET, (tag, _co, href: string) => {
          const file = href.replace(/^\//, '')
          let css = inlined.get(file)
          if (css === undefined) {
            const sheet = ctx.bundle?.[file]
            if (!sheet || sheet.type !== 'asset') return tag
            css = String(sheet.source).trim()
            inlined.set(file, css)
            // A lazy chunk whose imports reach the chunk that owns a sheet lists that sheet among
            // what it waits for, and Vite's loader asks for the file when the chunk loads.
            // Deleting it would be a failed request on every visit (and a failed chunk: the
            // loader rejects), so such a sheet stays in the build. Read from the chunk graph:
            // the loader's lists are not written into the code yet when a page is.
            type Chunk = { type: 'chunk'; fileName: string; imports: string[]; isDynamicEntry: boolean }
            const chunks = Object.values(ctx.bundle!).filter((c) => c.type === 'chunk') as Chunk[]
            const byName = new Map(chunks.map((c) => [c.fileName, c]))
            const owns = (c: Chunk) =>
              (c as { viteMetadata?: { importedCss?: Set<string> } }).viteMetadata?.importedCss?.has(file) === true
            const reaches = (c: Chunk, seen: Set<string>): boolean => {
              if (seen.has(c.fileName)) return false
              seen.add(c.fileName)
              return owns(c) || c.imports.some((f) => byName.has(f) && reaches(byName.get(f)!, seen))
            }
            const named = chunks.some((c) => c.isDynamicEntry && reaches(c, new Set()))
            if (named) loaderNames.add(file)
            else delete ctx.bundle![file]
          }
          // ...and the page keeps a disabled link in the sheet's name: the loader takes it for
          // "already here" and asks for nothing, and a browser does not fetch a disabled sheet.
          const marker = loaderNames.has(file) ? `\n    <link rel="stylesheet" href="${href}" disabled />` : ''
          return `<style>${css}</style>${marker}`
        })
      },
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), sitePages(), terrainPreload(), entryCss()],
  build: {
    // No modulepreload polyfill: Vite adds it to every page's entry, which made it a module the
    // pages share and so tied About and Contact to the app's chunk. Browsers without
    // <link rel="modulepreload"> (Safari < 17, Firefox < 115) still load the chunks, just later.
    modulePreload: { polyfill: false },
    rolldownOptions: {
      input: { home: HOME_HTML, about: TEXT_PAGES.About, contact: TEXT_PAGES.Contact },
      output: {
        // Every module on the entry's static import chain lands in ONE chunk. Without
        // this, Rolldown splits each entry module that a lazy chunk also imports (store,
        // lod, tokens, three…) into its own small shared chunk: more requests, worse
        // gzip, and the T1c overlay had to receive createPortal/icons by injection to
        // stay under the entry budget. Lazy chunks import from this one chunk instead.
        // The pages' own modules (Contact's script) stay out of it: About and Contact load none of the app.
        codeSplitting: {
          groups: [{ name: 'app', tags: ['$initial'], test: (id: string) => !isPageModule(id) }],
        },
      },
    },
  },
})
