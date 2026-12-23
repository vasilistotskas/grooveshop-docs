/**
 * Guard: every citation in the docs must still point at something real.
 *
 * The documentation's whole claim to trustworthiness is that a developer page
 * names the file it describes and an admin page names the screen. Both rot
 * silently when the code moves. This checks the mechanical half of that, the
 * half a human reviewer is worst at:
 *
 *   paths    — every `repo/relative/path.ext` in backticks exists
 *   screens  — every `sidebar-path` span is a real route through the admin
 *              sidebar, section → entry → sub-entry, in English or Greek
 *   guides   — every What's New entry's `guide` is a page in both admin sidebars
 *
 * It cannot check whether a sentence is TRUE; only that the things it names
 * still exist. Semantic review is a separate, human or agent, job.
 *
 * Needs the sibling repositories checked out (the local layout, or
 * GROOVESHOP_WORKSPACE, or GROOVESHOP_<REPO>_DIR for one repository, see
 * scripts/workspace.mjs). Skips a check rather than half-applying it when a
 * source it needs is missing, so a partial checkout never fails the build on
 * prose that is correct.
 *
 * Exit 1 on any unresolved citation. Run: pnpm check:claims
 *
 * A code repository's pull request runs it for that repository's change alone
 * (.github/workflows/claims.yml):
 *
 *   check-claims.mjs --repo <name> --base <dir> --head <dir>
 *
 * It runs the whole check with the repository read from `--base` and again from
 * `--head`, and fails on what only the second finds: the citations that pointed
 * into that repository and no longer resolve. Every checkout it reads must be
 * there, since a citation it cannot judge would pass. The pages are those of
 * this repository, or of GROOVESHOP_DOCS_DIR: CI takes them from a docs pull
 * request while running its own copy of this script, so nothing of theirs is
 * ever run.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { REPO, WORKSPACE, overrideVariable, repoDir } from './workspace.mjs'

/** The documentation judged: this repository's, unless GROOVESHOP_DOCS_DIR names other pages. */
const DOCS = process.env[overrideVariable('grooveshop-docs')] ? repoDir('grooveshop-docs') : REPO
const SRC = join(DOCS, 'src')
const REPOS = [
  'grooveshop-django-api',
  'grooveshop-storefront-ui-node-nuxt',
  'grooveshop-media-stream',
  'grooveshop-agent-gateway',
  'grooveshop-infrastructure',
]
/**
 * Repositories whose files a citation must address by repository name
 * (`grooveshop-infrastructure/manifests/...`), never by a bare path.
 *
 * grooveshop-infrastructure is private, so CI cannot check it out and cannot
 * tell a broken bare path from one that lives there. Letting a bare path resolve
 * into it only on a machine that has it would give one page two verdicts, and
 * is what let CI skip every bare path it could not find. A citation into one of
 * these repositories therefore has to say so, and a bare path is judged against
 * the repositories every run can read.
 */
const SCOPED_ONLY = new Set(['grooveshop-infrastructure'])
const SKIP = new Set(['node_modules', '.git', '.venv', 'dist', '.output', '.nuxt', '__pycache__', 'staticfiles', 'coverage', '.vitepress'])
const CODE_EXT = /\.(py|ts|mts|cts|vue|js|mjs|cjs|go|yaml|yml|html|txt|json|toml|mod|lock|sh|md)$/

function* walk(dir, match) {
  // A folder that cannot be listed throws: indexing part of a tree would call
  // what it holds broken, or a broken citation in it unseen.
  for (const entry of readdirSync(dir)) {
    if (SKIP.has(entry)) continue
    const full = join(dir, entry)
    // A link to nothing has nothing to index.
    const st = statSync(full, { throwIfNoEntry: false })
    if (!st) continue
    if (st.isDirectory()) yield* walk(full, match)
    else if (match.test(full)) yield full
  }
}

function refuse(reason) {
  console.error(`check-claims: ${reason}`)
  process.exit(1)
}

/**
 * The whole check in a process of its own, with `repo` read from `dir`. Instead
 * of failing it reports `problems`, and `screens`, the sidebar citations it
 * found in the admin sidebar.
 */
function reportWith(repo, dir) {
  const run = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--report'], {
    env: { ...process.env, [overrideVariable(repo)]: dir },
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  })
  if (run.status !== 0) refuse(`the check could not run with ${repo} at ${dir}:\n${run.stderr}`)
  return JSON.parse(run.stdout)
}

/** Fails on what `repo` at `head` breaks that `repo` at `base` did not. */
function judgeChange({ repo, base, head }) {
  if (!REPOS.includes(repo)) refuse(`--repo must be one of ${REPOS.join(', ')}, not ${repo}`)
  if (!base || !head) refuse('--repo needs both --base <dir> and --head <dir>')
  const others = REPOS.filter(r => r !== repo && !SCOPED_ONLY.has(r))
  const checkouts = [
    ['the documentation pages', SRC],
    [`${repo} (--base)`, resolve(base)],
    [`${repo} (--head)`, resolve(head)],
    ...others.map(r => [r, repoDir(r)]),
  ]
  for (const [what, dir] of checkouts) {
    let entries
    try {
      entries = readdirSync(dir)
    }
    catch (error) {
      refuse(`the checkout of ${what} cannot be read: ${dir} (${error.code})`)
    }
    if (!entries.some(name => name !== '.git')) refuse(`the checkout of ${what} is empty: ${dir}`)
  }

  const before = reportWith(repo, resolve(base))
  const after = reportWith(repo, resolve(head))
  const known = new Set(before.problems.map(p => p.key))
  // What leaves this change unjudged fails it, even when the base had it too.
  const broken = after.problems.filter(p => p.unjudged === repo || p.unjudged === '*' || !known.has(p.key))
  const standing = after.problems.filter(p => !broken.includes(p))
  // A sidebar citation is recognised by its section, so renaming the section
  // leaves no problem at head: it is missed only against the base.
  const kept = new Set([...after.screens, ...after.problems.map(p => p.key)])
  for (const key of new Set(before.screens)) {
    if (!kept.has(key)) broken.push({ message: `${key} is no longer in the admin sidebar` })
  }
  if (standing.length) {
    console.log(`check-claims: ${standing.length} citation(s) already fail without this change to ${repo}:`)
    for (const p of standing) console.log(p.message)
  }
  if (broken.length) {
    for (const p of broken) console.error(p.message)
    console.error(`\ncheck-claims: this change to ${repo} breaks ${broken.length} citation(s) of the documentation (grooveshop-docs).`)
    process.exit(1)
  }
  console.log(`check-claims: this change to ${repo} breaks no citation.`)
  process.exit(0)
}

const { values: args } = parseArgs({
  options: {
    repo: { type: 'string' },
    base: { type: 'string' },
    head: { type: 'string' },
    report: { type: 'boolean' },
  },
})
if (args.repo !== undefined || args.base !== undefined || args.head !== undefined) judgeChange(args)

const present = REPOS.filter(r => existsSync(repoDir(r)))
if (!present.length) {
  console.warn(`check-claims: no source repositories under ${WORKSPACE} — nothing to check against, skipping`)
  process.exit(0)
}

/** Index the source tree once: file paths and basenames. */
const filesByPath = new Set()
const filesByName = new Map()
/** Files of the SCOPED_ONLY repositories, by repository name, to say where a bare citation points. */
const scopedFiles = new Map()

for (const repoName of [...present, null]) {
  // `null` is this repository: pages legitimately cite their own scripts.
  const root = repoName ? repoDir(repoName) : DOCS
  for (const file of walk(root, CODE_EXT)) {
    const rel = relative(root, file).replace(/\\/g, '/')
    // Addressable by repository name: pages cite this repo's own files
    // (`grooveshop-docs/.github/workflows/docker.yml`) as readily as a sibling's.
    filesByPath.add(`${repoName ?? 'grooveshop-docs'}/${rel}`)
    if (SCOPED_ONLY.has(repoName)) {
      if (!scopedFiles.has(repoName)) scopedFiles.set(repoName, [])
      scopedFiles.get(repoName).push(rel)
      continue
    }
    filesByPath.add(rel)
    const base = rel.split('/').pop()
    if (!filesByName.has(base)) filesByName.set(base, [])
    filesByName.get(base).push(rel)
  }
}

/*
 * Admin sidebar structure, so a `sidebar-path` span cannot name a dead screen
 * or send the reader to the wrong menu: every cited path must be a real
 * section → entry → sub-entry route, not merely a set of real labels.
 *
 * The store sidebar is built per request by `src/admin/navigation.py:
 * store_sidebar`, as nested calls — `_group(_("Sales"), [page(…, _("Orders")),
 * _menu(_("Wholesale"), "icon", [page(…), …]), …])`. The platform sidebar is
 * built by `platform_sidebar` in the same module: a list of dicts with
 * "title" and "items". Both are read as Python source: a scanner
 * that matches brackets and splits on top-level commas while skipping strings
 * and comments, which is all their shape needs. The module is not imported —
 * that needs Django, a database and a tenant.
 *
 * The reading is generic over the helpers: an entry is a call (or a dict)
 * whose title is its first positional `_("…")` argument (or "title") and
 * whose children are its first list argument (or "items"). Only `_group(`,
 * the section marker, is named. A call with no title argument takes the first
 * `_("…")` in the body of the module function it calls (`_store_profile`).
 *
 * The carriers' screens are not in navigation.py: each carrier app declares
 * them in its `carrier.py`, `admin_pages()` returning
 * `AdminPages(shipments=(AdminPage("app.Model", _("Title"), …), …), …)`, and
 * the sidebar places a slot with `carrier_pages("<slot>", …)`, spread into a
 * list (`*carrier_pages(…)`) or as a sub-menu's children. That call is the
 * other name the reading knows. Every carrier is listed, whether or not a
 * given store uses it.
 * If the structure cannot be found, the check FAILS rather than passing
 * quietly with nothing to compare against.
 */

const OPEN = { '(': ')', '[': ']', '{': '}' }

/** Index just past the string literal whose opening quote is at `i`. */
function skipString(src, i) {
  const q = src[i]
  const end = src.startsWith(q.repeat(3), i) ? q.repeat(3) : q
  let j = i + end.length
  while (j < src.length) {
    if (src[j] === '\\') j += 2
    else if (src.startsWith(end, j)) return j + end.length
    else j++
  }
  return j
}

/** `src` with every string literal's contents blanked, at the same offsets. */
function blankStrings(src) {
  let out = ''
  for (let i = 0; i < src.length; i++) {
    if (src[i] === '"' || src[i] === '\'') {
      const end = skipString(src, i)
      out += src[i] + ' '.repeat(end - i - 2) + src[end - 1]
      i = end - 1
    }
    else {
      out += src[i]
    }
  }
  return out
}

/** Python source with its `#` comments removed and its strings intact. */
function stripComments(src) {
  let out = ''
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (c === '"' || c === '\'') {
      const end = skipString(src, i)
      out += src.slice(i, end)
      i = end - 1
    }
    else if (c === '#') {
      const nl = src.indexOf('\n', i)
      i = (nl === -1 ? src.length : nl) - 1
    }
    else {
      out += c
    }
  }
  return out
}

/**
 * Walk `src` outside strings, calling `visit(i, depth)` for every character at
 * its bracket depth; `visit` returning true stops the walk at that index.
 */
function scan(src, visit, from = 0) {
  let depth = 0
  for (let i = from; i < src.length; i++) {
    const c = src[i]
    if (c === '"' || c === '\'') {
      i = skipString(src, i) - 1
      continue
    }
    if (OPEN[c]) depth++
    if (visit(i, depth)) return i
    if (c === ')' || c === ']' || c === '}') depth--
  }
  return -1
}

/** Index of the bracket that closes the one at `open`, or -1. */
function closing(src, open) {
  return scan(src, (i, depth) => depth === 1 && ')]}'.includes(src[i]) && i > open, open)
}

/** Top-level pieces of `src` split on `sep`. */
function splitTop(src, sep = ',') {
  const parts = []
  let start = 0
  scan(src, (i, depth) => {
    if (depth === 0 && src[i] === sep) {
      parts.push(src.slice(start, i))
      start = i + 1
    }
    return false
  })
  parts.push(src.slice(start))
  return parts.map(p => p.trim()).filter(Boolean)
}

/** Index of the first top-level ` if ` (a conditional expression), or -1. */
function topLevelIf(src) {
  return scan(src, (i, depth) => depth === 0 && /\sif\s/.test(src.slice(i, i + 4)))
}

const TITLE = /^_\(\s*(?:"([^"\\]*)"|'([^'\\]*)')\s*\)$/

/** The entry itself, without `if …` gating or wrapping parentheses. */
function unwrap(expr) {
  let e = expr.trim()
  for (;;) {
    const cond = topLevelIf(e)
    if (cond !== -1) e = e.slice(0, cond).trim()
    if (e.startsWith('(') && closing(e, 0) === e.length - 1) e = e.slice(1, -1).trim()
    else return e
  }
}

/** `{"key": value, …}` body as a Map of unquoted key to value source. */
function dictEntries(body) {
  const entries = new Map()
  for (const pair of splitTop(body)) {
    const colon = scan(pair, (i, depth) => depth === 0 && pair[i] === ':')
    if (colon === -1) continue
    entries.set(pair.slice(0, colon).trim().replace(/^["']|["']$/g, ''), pair.slice(colon + 1).trim())
  }
  return entries
}

/** `carrier_pages("<slot>", …)`, optionally spread with `*`: the slot name. */
const CARRIER_SLOT = /^\*?\s*carrier_pages\s*\(\s*(?:"(\w+)"|'(\w+)')/

/** The entries of a `[…]` list source; a spread carrier slot adds its pages. */
function listItems(src, ctx) {
  const e = unwrap(src)
  if (!e.startsWith('[')) return []
  return splitTop(e.slice(1, closing(e, 0))).flatMap((item) => {
    const slot = CARRIER_SLOT.exec(item.trim())
    return slot ? ctx.carriers.get(slot[1] ?? slot[2]) ?? [] : [entry(item, ctx)]
  }).filter(Boolean)
}

/** A sidebar entry `{ title, children }` from a call or dict source, or null. */
function entry(src, ctx) {
  const e = unwrap(src)
  if (e.startsWith('{')) {
    const fields = dictEntries(e.slice(1, closing(e, 0)))
    const t = TITLE.exec(fields.get('title') ?? '')
    return { title: t ? (t[1] ?? t[2]) : null, children: listItems(fields.get('items') ?? '', ctx) }
  }
  const call = /^([A-Za-z_][\w.]*)\s*\(/.exec(e)
  if (!call) return null
  const open = call[0].length - 1
  let title = null
  let children = []
  for (const arg of splitTop(e.slice(open + 1, closing(e, open)))) {
    if (/^\*\*|^[A-Za-z_]\w*\s*=[^=]/.test(arg)) continue // **extra, keyword=…
    const t = TITLE.exec(arg)
    if (t && title === null) title = t[1] ?? t[2]
    else if (arg.startsWith('[') && !children.length) children = listItems(arg, ctx)
    else if (!children.length && CARRIER_SLOT.test(arg)) children = listItems(`[${arg}]`, ctx)
  }
  return { title: title ?? ctx.titles.get(call[1]) ?? null, children }
}

/** First `_("…")` in the body of each module-level function. */
function functionTitles(src) {
  const defs = new Map()
  const starts = [...src.matchAll(/^def\s+([A-Za-z_]\w*)\s*\(/gm)]
  starts.forEach((m, k) => {
    const body = src.slice(m.index, k + 1 < starts.length ? starts[k + 1].index : src.length)
    const t = /\b_\(\s*(?:"([^"\\]*)"|'([^'\\]*)')\s*\)/.exec(body)
    if (t) defs.set(m[1], t[1] ?? t[2])
  })
  return defs
}

/**
 * Each carrier's screens per sidebar slot, from the `AdminPages(…)` its
 * `src/<app>/carrier.py` returns: slot name → entries.
 */
function carrierPages(djangoSrc) {
  const slots = new Map()
  const none = { titles: new Map(), carriers: new Map() }
  for (const app of readdirSync(djangoSrc).sort()) {
    const file = join(djangoSrc, app, 'carrier.py')
    if (!existsSync(file)) continue
    const src = stripComments(readFileSync(file, 'utf8'))
    // Matched outside strings, so a docstring that names the call is not one.
    for (const m of blankStrings(src).matchAll(/\bAdminPages\s*\(/g)) {
      const open = m.index + m[0].length - 1
      const close = closing(src, open)
      if (close === -1) continue
      for (const arg of splitTop(src.slice(open + 1, close))) {
        const kw = /^([A-Za-z_]\w*)\s*=(?!=)/.exec(arg)
        if (!kw) continue
        const pages = splitTop(unwrap(arg.slice(kw[0].length))).map(p => entry(p, none)).filter(p => p?.title)
        slots.set(kw[1], [...(slots.get(kw[1]) ?? []), ...pages])
      }
    }
  }
  return slots
}

/** The store sidebar's sections, from `store_sidebar` in navigation.py. */
function storeSections(src, carriers) {
  const start = src.search(/^def\s+store_sidebar\s*\(/m)
  if (start === -1) return []
  const next = src.slice(start + 1).search(/^(?:def|class)\s/m)
  const body = src.slice(start, next === -1 ? src.length : start + 1 + next)
  const ctx = { titles: functionTitles(src), carriers }
  const sections = []
  for (const m of body.matchAll(/\b_group\s*\(/g)) {
    const open = m.index + m[0].length - 1
    const close = closing(body, open)
    if (close !== -1) sections.push(entry(body.slice(m.index, close + 1), ctx))
  }
  return sections.filter(Boolean)
}

/**
 * The platform sidebar's sections, from `platform_sidebar` in navigation.py:
 * the list its own `return [` hands back, dicts with "title" and "items".
 */
function platformSections(src, carriers) {
  const start = src.search(/^def\s+platform_sidebar\s*\(/m)
  if (start === -1) return []
  const body = src.slice(start)
  const ret = /^ {4}return\s*\[/m.exec(body)
  if (!ret) return []
  const open = ret.index + ret[0].length - 1
  const close = closing(body, open)
  if (close === -1) return []
  return listItems(body.slice(open, close + 1), { titles: functionTitles(src), carriers })
}

/** Greek `msgstr` per English `msgid`, so the el pages are checked too. */
function greekLabels(poPath) {
  const labels = new Map()
  // The catalogue is CRLF. A \n-only pattern silently matches nothing.
  for (const m of readFileSync(poPath, 'utf8').matchAll(/msgid\s+"([^"]+)"\r?\nmsgstr\s+"([^"]+)"/g)) {
    if (!labels.has(m[1])) labels.set(m[1], m[2])
  }
  return labels
}

const PATH_SEP = '\u0000'

/**
 * `null` when the Django repository is absent; otherwise every route the two
 * sidebars can render (English and Greek), their section titles, every label,
 * and what could not be read.
 */
function adminSidebar() {
  const django = repoDir('grooveshop-django-api')
  if (!existsSync(django)) return null
  // The Django repository keeps its apps, settings and catalogues under src/.
  // With the repository present, a file that is not there is a failure, never
  // a skipped check: a gate that reads nothing passes on anything.
  const navigation = join(django, 'src', 'admin', 'navigation.py')
  const poPath = join(django, 'src', 'locale', 'el', 'LC_MESSAGES', 'django.po')
  const unreadable = []
  for (const file of [navigation, poPath]) {
    if (!existsSync(file)) unreadable.push(`${relative(django, file).replaceAll('\\', '/')} (not found in ${django})`)
  }
  if (unreadable.length) return { paths: new Set(), sections: new Set(), labels: new Set(), unreadable }
  const navigationSource = stripComments(readFileSync(navigation, 'utf8'))
  const carriers = carrierPages(join(django, 'src'))
  // Every slot the sidebar places must be declared by some carrier: a slot no
  // carrier.py fills means the declarations moved or changed shape.
  const slots = new Set([...navigationSource.matchAll(/\bcarrier_pages\s*\(\s*(?:"(\w+)"|'(\w+)')/g)].map(m => m[1] ?? m[2]))
  for (const slot of slots) {
    if (!carriers.get(slot)?.length) unreadable.push(`the carriers' "${slot}" admin pages (AdminPages in src/<app>/carrier.py)`)
  }
  const store = storeSections(navigationSource, carriers)
  if (!store.some(s => s.title && s.children.length)) unreadable.push('the store sidebar in src/admin/navigation.py (store_sidebar)')
  const platform = platformSections(navigationSource, carriers)
  if (!platform.some(s => s.title && s.children.length)) unreadable.push('the platform sidebar in src/admin/navigation.py (platform_sidebar)')

  const greek = greekLabels(poPath)
  if (!greek.size) unreadable.push('the Greek labels in src/locale/el/LC_MESSAGES/django.po (no msgid/msgstr pair matched)')
  const paths = new Set()
  const sections = new Set()
  const labels = new Set()
  for (const tr of [t => t, t => greek.get(t) ?? t]) {
    const walk = (prefix, nodes) => {
      for (const n of nodes) {
        if (!n.title) continue
        const path = [...prefix, tr(n.title)]
        labels.add(path.at(-1))
        paths.add(path.join(PATH_SEP))
        walk(path, n.children)
      }
    }
    for (const s of [...store, ...platform]) {
      if (!s.title) {
        walk([], s.children) // the untitled Dashboard section: labels only
        continue
      }
      const section = tr(s.title)
      sections.add(section)
      labels.add(section)
      walk([section], s.children)
      // A sub-menu left with one page the viewer may open renders as that
      // page, directly under the section.
      for (const item of s.children) {
        for (const child of item.children) {
          if (child.title) paths.add([section, tr(child.title)].join(PATH_SEP))
        }
      }
    }
  }
  return { paths, sections, labels, unreadable }
}
const SIDEBAR = adminSidebar()

/**
 * `{ message, key?, unjudged? }`: `key` is the message without what may differ
 * between two checkouts. `unjudged` is set when the gate could not check: the
 * repository whose change it therefore cannot judge, or `*` for any.
 */
const problems = []
for (const what of SIDEBAR?.unreadable ?? []) {
  problems.push({ message: `could not read ${what}: it moved or its shape changed, so update adminSidebar() in scripts/check-claims.mjs`, unjudged: 'grooveshop-django-api' })
}
/** The sidebar citations found in the admin sidebar. */
const screens = []
const stats = { paths: 0, screens: 0, guides: 0 }

/** A citation that looks like a path: has a slash or a known code extension. */
const PATH_RE = /`([A-Za-z0-9_.\-/]+\.(?:py|ts|mts|cts|vue|js|mjs|cjs|go|yaml|yml|json|html|txt|toml|lock|mod|sh|md))(?::[^`]*)?`/g
const SPAN_RE = /<span class="sidebar-path">([^<]+)<\/span>/g

const absent = REPOS.filter(r => !present.includes(r))
let skipped = 0

/**
 * `true` resolved, `false` broken, `null` not checkable in this checkout.
 *
 * Only a citation addressed to a repository that is not checked out here is
 * `null`: calling it broken would fail the build on prose that is correct, the
 * same half-applied-rule trap the admin-prose gate hit on a sparse checkout. A
 * bare path (no repository named) is never `null`. It resolves against the
 * repositories every run can read or it is broken, so a gate that sees fewer
 * repositories cannot pass what a complete checkout fails (see SCOPED_ONLY).
 */
function pathResolves(cite) {
  // A citation may be written relative to a repository root ("./openapi/…").
  const c = cite.replace(/\\/g, '/').replace(/^\.\//, '')
  if (c.includes('...')) return true // deliberately elided
  if (/^(?:django_celery_beat|celery|django|allauth|rest_framework|knox|parler)\//.test(c)) return true // library
  if (filesByPath.has(c)) return true
  // Explicitly addressed to a repository that is not checked out here.
  if (absent.some(r => c.startsWith(`${r}/`))) return null
  const tail = c.split('/').pop()
  const hits = filesByName.get(tail)
  if (hits && (!c.includes('/') || hits.some(h => h.endsWith(`/${c}`) || h === c))) return true
  return false
}

/** What to do about a bare citation that resolved nowhere. */
function brokenAdvice(cite) {
  const c = cite.replace(/\\/g, '/').replace(/^\.\//, '')
  for (const [repo, files] of scopedFiles) {
    const found = files.filter(f => f === c || f.endsWith(`/${c}`))
    if (found.length) {
      return `it is in ${repo}, which a citation must name: write ${found.map(f => `\`${repo}/${f}\``).join(' or ')}`
    }
  }
  const named = REPOS.some(r => c.startsWith(`${r}/`))
  const scoped = [...SCOPED_ONLY].filter(r => absent.includes(r))
  const hint = scoped.length && !named
    ? `; if it is a file of ${scoped.join(' or ')}, which is not checked out here, cite it as \`${scoped[0]}/<its full path from that repository's root>\``
    : ''
  return `no checked-out repository has it${hint}`
}

for (const file of walk(SRC, /\.md$/)) {
  const rel = relative(DOCS, file).replace(/\\/g, '/')
  if (rel.includes('/reference/')) continue // verbatim copies, owned elsewhere
  const lines = readFileSync(file, 'utf8').split(/\r?\n/)
  let inFence = false
  lines.forEach((line, i) => {
    if (/^\s*```/.test(line)) inFence = !inFence
    if (inFence) return
    const where = `${rel}:${i + 1}`

    for (const m of line.matchAll(PATH_RE)) {
      const cite = m[1]
      // Only judge citations shaped like a repo-relative path. A leading slash
      // is a URL (`/dev/llms.txt`), and a bare filename may be an external
      // artefact (`acp.json`, `fbevents.js`) with no file in these repos.
      if (cite.startsWith('/') || !cite.includes('/')) continue
      const verdict = pathResolves(cite)
      if (verdict === null) {
        skipped++
        continue
      }
      stats.paths++
      if (!verdict) {
        const key = `${where}  path does not exist: ${cite}`
        problems.push({ key, message: `${key} (${brokenAdvice(cite)})` })
      }
    }

    if (SIDEBAR?.paths.size) {
      for (const m of line.matchAll(SPAN_RE)) {
        const span = m[1].trim()
        // One key however the citation fails, or does not.
        const key = `${where}  sidebar path "${span}"`
        // Spans also carry directions ("Not in the sidebar. Open the command
        // palette…") and non-sidebar surfaces. Only the clean
        // `Section → Screen` form, with any sub-menu levels between, is
        // checkable.
        const parts = span.split('→').map(x => x.trim())
        const wellFormed = parts.length >= 2
          && parts.every(x => x && x.length <= 40 && !/[.`/]|Ctrl|⌘/.test(x))
        if (!wellFormed) continue
        if (!SIDEBAR.sections.has(parts[0])) {
          // A sidebar label that is not a section means the path skips the
          // levels above it; anything else is a non-sidebar surface.
          if (SIDEBAR.labels.has(parts[0])) {
            problems.push({ key, message: `${where}  sidebar path does not start at its section: "${span}"` })
          }
          continue
        }
        stats.screens++
        if (SIDEBAR.paths.has(parts.join(PATH_SEP))) {
          screens.push(key)
          continue
        }
        let depth = 1
        while (SIDEBAR.paths.has(parts.slice(0, depth + 1).join(PATH_SEP))) depth++
        problems.push({ key, message: `${where}  "${parts[depth]}" is not under "${parts.slice(0, depth).join(' → ')}" in the admin sidebar (from "${span}")` })
      }
    }
  })
}

const WHATS_NEW_NON_ENTRY_FILES = new Set(['README.md', 'entry.schema.json', 'glossary.yaml'])
const PUBLIC_SERVICE_REPOS = REPOS.filter(r => !SCOPED_ONLY.has(r))

/** A comment, or a string literal of TypeScript, with the `link:` it is the value of. */
const SIDEBAR_TOKEN = /\/\/[^\n]*|\/\*[\s\S]*?\*\/|(\blink\s*:\s*)?(?:'((?:\\.|[^'\\\n])*)'|"((?:\\.|[^"\\\n])*)"|`(?:\\.|[^`\\])*`)/g

/**
 * Every `link` of a VitePress admin sidebar. The file is read as data, never
 * imported: the pages judged may be a pull request's, and none of them is run.
 * Comments are matched so that a commented-out link is never counted. Null when
 * the file is missing or holds no link.
 */
function readSidebarLinks(filePath) {
  if (!existsSync(filePath)) return null
  const links = new Set()
  for (const [, isLink, single, double] of readFileSync(filePath, 'utf8').matchAll(SIDEBAR_TOKEN)) {
    const link = single ?? double
    if (isLink && link) links.add(link)
  }
  return links.size ? links : null
}

/** Read a top-level `guide` scalar from a What's New YAML entry, or null when unset. */
function readEntryGuide(yamlText) {
  for (const line of yamlText.split(/\r?\n/)) {
    const m = /^guide\s*:\s*(.*)$/.exec(line)
    if (!m) continue
    const raw = m[1].trim()
    if (!raw || raw === 'null' || raw === '~') return null
    if (raw.startsWith('\'')) {
      const quoted = /^'((?:''|[^'])*)'(?:\s+#.*)?$/.exec(raw)
      const val = quoted ? quoted[1].replaceAll('\'\'', '\'') : raw.slice(1)
      return val || null
    }
    if (raw.startsWith('"')) {
      const quoted = /^"((?:\\.|[^"\\])*)"(?:\s+#.*)?$/.exec(raw)
      if (quoted) {
        try {
          return JSON.parse(`"${quoted[1]}"`) || null
        }
        catch {
          return quoted[1] || null
        }
      }
      return raw.slice(1) || null
    }
    const val = raw.replace(/\s+#.*$/, '').trim()
    if (!val || val === 'null' || val === '~') return null
    return val
  }
  return null
}

/**
 * Every `whats-new/*.yaml` entry in the four public service repositories whose
 * `guide` is set must resolve to a page listed in BOTH admin sidebars (en as
 * given; el prefixed with `/el`).
 */
function checkWhatsNewGuides() {
  const entriesWithGuide = []
  for (const repoName of PUBLIC_SERVICE_REPOS) {
    if (!present.includes(repoName)) continue
    const dir = join(repoDir(repoName), 'whats-new')
    if (!existsSync(dir)) continue
    if (!statSync(dir).isDirectory()) {
      problems.push({ message: `${repoName}/whats-new  exists but is not a directory` })
      continue
    }
    for (const name of readdirSync(dir).sort()) {
      if (WHATS_NEW_NON_ENTRY_FILES.has(name)) continue
      if (!/\.ya?ml$/i.test(name)) continue
      const full = join(dir, name)
      if (!statSync(full).isFile()) continue
      const guide = readEntryGuide(readFileSync(full, 'utf8'))
      if (guide !== null) entriesWithGuide.push({ file: `${repoName}/whats-new/${name}`, guide })
    }
  }
  if (!entriesWithGuide.length) return

  const enLinks = readSidebarLinks(join(DOCS, '.vitepress', 'sidebars', 'admin-en.ts'))
  const elLinks = readSidebarLinks(join(DOCS, '.vitepress', 'sidebars', 'admin-el.ts'))
  if (!enLinks || !elLinks) {
    problems.push({ message: 'could not read the admin sidebars (.vitepress/sidebars/admin-en.ts and .vitepress/sidebars/admin-el.ts): update checkWhatsNewGuides() in scripts/check-claims.mjs', unjudged: '*' })
    return
  }

  for (const { file, guide } of entriesWithGuide) {
    stats.guides++
    const enLink = guide
    const elLink = `/el${guide}`
    const missing = []
    if (!enLinks.has(enLink)) missing.push(`admin-en.ts (${enLink})`)
    if (!elLinks.has(elLink)) missing.push(`admin-el.ts (${elLink})`)
    if (missing.length) {
      problems.push({ message: `${file}  guide "${guide}" is missing from ${missing.join(' and ')}` })
    }
  }
}

checkWhatsNewGuides()

if (args.report) {
  process.stdout.write(JSON.stringify({ problems: problems.map(p => ({ ...p, key: p.key ?? p.message })), screens }))
}
else {
  console.log(`check-claims: ${stats.paths} path(s), ${stats.screens} sidebar path(s) and ${stats.guides} What's New guide link(s) checked`)
  if (absent.length) {
    console.log(`check-claims: ${skipped} citation(s) skipped — these repositories are not checked out here: ${absent.join(', ')}`)
  }
  if (problems.length) {
    for (const p of problems) console.error(p.message)
    console.error(`\ncheck-claims: ${problems.length} unresolved citation(s).`)
    console.error('A citation that names something which no longer exists is the documentation rotting. Fix the page or the citation.')
    process.exit(1)
  }
  console.log('check-claims: clean — every cited path and screen still exists.')
}
