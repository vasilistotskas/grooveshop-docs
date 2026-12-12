/**
 * Fails the build on a link VitePress's own dead-link check cannot see.
 *
 * 1. A link that names a heading its target page does not have. VitePress
 *    fails the build for a link to a page that does not exist, but it does
 *    not look at the part after `#`. A heading that is renamed keeps every
 *    link to it building, and the reader lands at the top of the page
 *    instead of the section.
 * 2. A link from one site to the other. The public site and the developer
 *    site (`/dev/`) are separate builds (.vitepress/shared.ts), and each
 *    build checks only its own pages, so a link that crosses (the public
 *    home page's "Developer docs", a developer page pointing at the admin
 *    guide) is checked here against the other build's output.
 *
 * 3. A root-relative link in a page's Markdown twin (scripts/postbuild.mjs)
 *    whose target is not built. The twins and the llms corpora copy the page
 *    body, and a developer page's links are written from its own site's
 *    root, so a twin whose links missed the base would send an agent to a
 *    path that does not exist. The synced reference trees are exempt, as
 *    from VitePress's own check.
 *
 * This reads the built HTML, so it checks the paths and ids VitePress really
 * wrote (it strips accents from a heading's id and from a link's fragment
 * alike), for every page of both sites, the synced reference trees included.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { linkTarget, rootLinks } from './links.mjs'

function* filesEndingWith(dir, extension) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) yield* filesEndingWith(path, extension)
    else if (entry.name.endsWith(extension)) yield path
  }
}

/** A path with an extension other than .html is a file (`/dev/llms.txt`), not a page. */
const isPagePath = path => !/\.(?!html$)[a-z0-9]+$/i.test(path.replace(/\/$/, ''))

/**
 * The broken links in a built site, `dist` holding the public site and, under
 * `dev/`, the developer site. Each problem names the page and the link as
 * written in it.
 */
export function checkLinks(dist) {
  /** The developer site's output, the build at the base `/dev/`. */
  const devDist = join(dist, 'dev')
  const isDev = file => file === devDist || file.startsWith(devDist + sep)
  const shown = path => relative(dist, path).split(sep).join('/')

  const pages = new Map()
  for (const page of filesEndingWith(dist, '.html')) {
    const html = readFileSync(page, 'utf8')
    pages.set(page, {
      html,
      ids: new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1])),
    })
  }

  /** The built file a link's path part leads to, from the page that holds the link. */
  function targetOf(from, path) {
    if (path === '') return from
    const base = path.startsWith('/') ? join(dist, path) : resolve(dirname(from), path)
    if (base.endsWith('.html')) return base
    return existsSync(`${base}.html`) ? `${base}.html` : join(base, 'index.html')
  }

  const dead = []
  const missingHeading = []
  for (const [page, { html }] of pages) {
    // The page's own content and its outline; the site chrome above it links to no heading.
    const content = html.slice(Math.max(html.indexOf('<main'), 0))
    for (const match of content.matchAll(/<a\s[^>]*href="([^"]*)"/g)) {
      const href = match[1]
      if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('//')) continue
      const { path, fragment } = linkTarget(href)
      const file = targetOf(page, path)
      const target = pages.get(file)
      if (!target) {
        // Within one site, a page that is not built is VitePress's own dead-link
        // error (or a synced reference page's exempt link to a source file).
        if (isDev(page) !== isDev(file) && isPagePath(path)) dead.push(`${shown(page)} links to ${href}`)
        continue
      }
      if (fragment && !target.ids.has(decodeURIComponent(fragment))) missingHeading.push(`${shown(page)} links to ${href}`)
    }
  }

  /** Whether a root-relative link from a Markdown twin leads to a built page or file. */
  function isBuilt(link) {
    const path = decodeURIComponent(linkTarget(link).path)
    if (!isPagePath(path)) return existsSync(join(dist, path))
    return pages.has(targetOf(dist, path))
  }

  const deadInTwins = []
  for (const twin of filesEndingWith(dist, '.md')) {
    if (/[\\/]reference[\\/]/.test(relative(dist, twin))) continue
    for (const link of rootLinks(readFileSync(twin, 'utf8'))) {
      if (!isBuilt(link)) deadInTwins.push(`${shown(twin)} links to ${link}`)
    }
  }

  return { pages: pages.size, dead: [...new Set(dead)], missingHeading: [...new Set(missingHeading)], deadInTwins: [...new Set(deadInTwins)] }
}

if (import.meta.main) {
  const { pages, dead, missingHeading, deadInTwins } = checkLinks(resolve(import.meta.dirname, '..', 'dist'))
  for (const line of dead) console.error(`check-links: ${line}`)
  if (dead.length > 0) console.error('check-links: no such page on the other site. Links between the public and the developer site are checked only here.')
  for (const line of missingHeading) console.error(`check-links: ${line}`)
  if (missingHeading.length > 0) console.error('check-links: no such heading on the target page. A renamed heading needs its links updated.')
  for (const line of deadInTwins) console.error(`check-links: ${line}`)
  if (deadInTwins.length > 0) console.error('check-links: a Markdown twin links to a path that is not built. A developer page\'s links need the /dev base there (scripts/links.mjs).')
  if (dead.length > 0 || missingHeading.length > 0 || deadInTwins.length > 0) process.exit(1)
  console.log(`check-links: ${pages} page(s), every link between the two sites, every linked heading and every root link in a Markdown twin exists`)
}
