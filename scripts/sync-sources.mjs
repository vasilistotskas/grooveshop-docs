/**
 * Copy per-service reference docs from their sibling repositories into
 * src/dev/ (the developer site's source directory), and write the sidebar
 * manifest that .vitepress/sidebars/dev.ts reads.
 *
 * Sources are declared in .vitepress/sources.ts. The workspace root (the
 * directory holding every grooveshop-* repo) defaults to the parent of this
 * repo and can be overridden with GROOVESHOP_WORKSPACE, which is what CI
 * does after checking the sibling repos out next to this one.
 *
 * A missing source is an error, not a warning: a build that silently
 * drops a reference tree would ship dead sidebar links.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { REPO, repoDir } from './workspace.mjs'

// Where the synced sources are read from. CI points it at checkouts of the
// commits pinned in sources.lock.json, kept apart from the workspace's
// up-to-date checkouts that the citation and admin-prose gates read.
const SOURCES = process.env.GROOVESHOP_SOURCES ? resolve(process.env.GROOVESHOP_SOURCES) : null
const DEV_SRC = join(REPO, 'src', 'dev')
const MANIFEST = join(REPO, '.vitepress', 'generated', 'reference-manifest.json')

// .vitepress/sources.ts is TypeScript; Node strips the types on import on
// the Node line we require, so there is a single declaration.
const { DOC_SOURCES } = await import('../.vitepress/sources.ts')

function* walk(dir) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) yield* walk(full)
    else yield full
  }
}

function titleOf(text, fallback) {
  const h1 = text.match(/^#\s+(.+?)\s*$/m)
  return h1 ? h1[1].replace(/`/g, '') : fallback
}

/**
 * Reference pages are plain Markdown written for GitHub, so they may hold
 * `{{ … }}` in prose that Vue would read as an interpolation. Wrapping the
 * body in a four-colon `v-pre` container keeps it as Markdown (headings,
 * tables and code still render) while turning off interpolation and
 * directives. It does not stop Vue's HTML parser, so a bare `<tag>` is
 * handled where the page is parsed: .vitepress/plugins/synced-sources
 * renders these pages with raw HTML off. Four colons so that any `:::`
 * container inside the source nests correctly.
 */
function wrapVPre(text) {
  const fm = text.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/)
  const head = fm ? fm[0] : ''
  const body = text.slice(head.length)
  return `${head}:::: v-pre\n${body.trim()}\n::::\n`
}

/**
 * A subfolder that has its own `index.md` is one reference in several
 * files (docs/order/ in the Django repository): the sidebar shows it as a
 * collapsed group, its index first and the rest in the order the index
 * links them. A subfolder without an index stays flat in the group.
 */
function sidebarItems(copied, items) {
  const byDir = new Map()
  const flat = []
  copied.forEach((file, i) => {
    const slash = file.rel.indexOf('/')
    if (slash === -1) return flat.push({ at: file.rel, item: items[i] })
    const dir = file.rel.slice(0, slash)
    if (!byDir.has(dir)) byDir.set(dir, [])
    byDir.get(dir).push({ ...file, item: items[i] })
  })
  const out = flat.map(({ at, item }) => ({ at, item }))
  for (const [dir, files] of byDir) {
    const index = files.find(f => f.rel === `${dir}/index.md`)
    if (!index) {
      for (const f of files) out.push({ at: f.rel, item: f.item })
      continue
    }
    const linked = [...index.text.matchAll(/\]\(([\w-]+)\.md\)/g)].map(m => `${dir}/${m[1]}.md`)
    const rank = f => (f.rel === index.rel ? -1 : linked.includes(f.rel) ? linked.indexOf(f.rel) : linked.length)
    const sorted = [...files].sort((a, b) => rank(a) - rank(b) || a.rel.localeCompare(b.rel))
    out.push({ at: `${dir}/`, item: { text: index.title, collapsed: true, items: sorted.map(f => f.item) } })
  }
  return out.sort((a, b) => a.at.localeCompare(b.at)).map(o => o.item)
}

const manifest = []

for (const source of DOC_SOURCES) {
  // `from` is `<repository>/<directory>`; without GROOVESHOP_SOURCES the
  // repository is found as every other script finds it (scripts/workspace.mjs).
  const [repository, ...inside] = source.from.split('/')
  const from = SOURCES ? join(SOURCES, source.from) : join(repoDir(repository), ...inside)
  const to = join(DEV_SRC, source.to)
  if (!existsSync(from)) {
    console.error(`sync-sources: missing ${from} — check out the repository next to this one or set GROOVESHOP_WORKSPACE (or GROOVESHOP_SOURCES)`)
    process.exit(1)
  }

  rmSync(to, { recursive: true, force: true })
  mkdirSync(to, { recursive: true })

  const copied = []
  for (const file of walk(from)) {
    if (!file.endsWith('.md')) continue
    const rel = relative(from, file).replace(/\\/g, '/')
    const text = readFileSync(file, 'utf8')
    const dest = join(to, rel)
    mkdirSync(dirname(dest), { recursive: true })
    writeFileSync(dest, wrapVPre(text))
    copied.push({ rel, text, title: titleOf(text, rel.replace(/\.md$/, '')) })
  }
  copied.sort((a, b) => a.rel.localeCompare(b.rel))

  const base = `/${source.to.replace(/\\/g, '/')}/`
  const items = copied.map(({ rel, title }) => {
    const slug = rel.replace(/\.md$/, '')
    const link = slug.endsWith('/index') ? `${base}${slug.slice(0, -'index'.length)}` : `${base}${slug}`
    return { text: title, link }
  })

  // Landing page for the group so /dev/<svc>/reference/ itself resolves.
  // `base` is a link on the developer site, which prefixes its own /dev/.
  const index = [
    '---',
    `title: ${source.title}`,
    `description: Reference docs copied verbatim from ${source.from} at build time.`,
    '---',
    '',
    `# ${source.title}`,
    '',
    `Copied verbatim from \`${source.from}\` in its own repository at build time. Edit the source file there, not here.`,
    '',
    ...items.map(i => `- [${i.text}](${i.link})`),
    '',
  ].join('\n')
  writeFileSync(join(to, 'index.md'), index)

  manifest.push({ id: source.id, title: source.title, base, items: [{ text: 'Index', link: base }, ...sidebarItems(copied, items)] })
  console.log(`sync-sources: ${source.id} — ${copied.length} file(s) → ${relative(REPO, to)}`)
}

mkdirSync(dirname(MANIFEST), { recursive: true })
writeFileSync(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`)
