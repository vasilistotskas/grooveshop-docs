import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { after, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { OVERRIDE_VARIABLE } from './workspace.mjs'

const SCRIPTS = dirname(fileURLToPath(import.meta.url))
const roots = []

after(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true })
})

/**
 * Runs the real gate over a throwaway site and workspace: the script reads its
 * pages from the repository it sits in, so it is copied beside a `src/` of one
 * page. `repos` maps a repository name to the files it holds (a list of empty
 * files, or an object of file to content); a repository that
 * is not listed is not checked out, which is what CI looks like for the private
 * grooveshop-infrastructure.
 */
function runGate({ page, repos, sidebars = null, change = null, args = [], prepare = null, pages = null }) {
  const root = mkdtempSync(join(tmpdir(), 'check-claims-'))
  roots.push(root)
  const docs = join(root, 'grooveshop-docs')
  mkdirSync(join(docs, 'scripts'), { recursive: true })
  for (const name of ['check-claims.mjs', 'workspace.mjs']) copyFileSync(join(SCRIPTS, name), join(docs, 'scripts', name))
  // `pages` is a directory of its own for the documentation judged, named by
  // GROOVESHOP_DOCS_DIR, so the script's own repository holds no page.
  const judged = pages ? join(root, pages) : docs
  if (page !== null) {
    mkdirSync(join(judged, 'src', 'dev'), { recursive: true })
    writeFileSync(join(judged, 'src', 'dev', 'page.md'), page)
  }
  if (sidebars) {
    mkdirSync(join(judged, '.vitepress', 'sidebars'), { recursive: true })
    if (sidebars.en !== undefined) writeFileSync(join(judged, '.vitepress', 'sidebars', 'admin-en.ts'), sidebars.en)
    if (sidebars.el !== undefined) writeFileSync(join(judged, '.vitepress', 'sidebars', 'admin-el.ts'), sidebars.el)
  }
  // A list names empty files; an object maps each file to its content.
  const checkout = (dir, files) => {
    mkdirSync(dir, { recursive: true })
    const contents = Array.isArray(files) ? Object.fromEntries(files.map(f => [f, ''])) : files
    for (const [file, content] of Object.entries(contents)) {
      const full = join(dir, file)
      mkdirSync(dirname(full), { recursive: true })
      writeFileSync(full, content)
    }
  }
  for (const [repo, files] of Object.entries(repos)) checkout(join(root, repo), files)
  // `change` is one repository's pull request: its base and head checkouts,
  // judged as .github/workflows/claims.yml runs the gate.
  if (change) {
    for (const side of ['base', 'head']) {
      if (change[side]) checkout(join(root, side), change[side])
    }
    args = ['--repo', change.repo, '--base', join(root, 'base'), '--head', join(root, 'head'), ...args]
  }
  prepare?.(root)
  // The run's own environment, minus any GROOVESHOP_<REPO>_DIR the caller has
  // set to check a branch: those would point the fixture at a real checkout.
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !OVERRIDE_VARIABLE.test(name)))
  env.GROOVESHOP_WORKSPACE = resolve(root)
  if (pages) env.GROOVESHOP_DOCS_DIR = judged
  const run = spawnSync(process.execPath, [join(docs, 'scripts', 'check-claims.mjs'), ...args], { env, encoding: 'utf8' })
  return { status: run.status, output: `${run.stdout}${run.stderr}`, root }
}

const CODE = { 'grooveshop-media-stream': ['src/app.module.ts'] }

test('a bare path found in a checked-out repository resolves', () => {
  const { status } = runGate({ page: 'See `src/app.module.ts`.\n', repos: CODE })
  assert.equal(status, 0)
})

test('a bare path found nowhere fails although a repository is not checked out', () => {
  const { status, output } = runGate({ page: 'See `tests/integration/admin/test_action_permissions.py`.\n', repos: CODE })
  assert.equal(status, 1)
  assert.match(output, /page\.md:1 {2}path does not exist: tests\/integration\/admin\/test_action_permissions\.py/)
})

test('a path cited with a symbol or a line after a colon is checked too', () => {
  const ok = runGate({ page: 'See `src/app.module.ts: AppModule` and `src/app.module.ts:12`.\n', repos: CODE })
  assert.equal(ok.status, 0)
  const { status, output } = runGate({ page: 'See `src/order/admin.py: OrderHistoryInline`.\n', repos: CODE })
  assert.equal(status, 1)
  assert.match(output, /page\.md:1 {2}path does not exist: src\/order\/admin\.py/)
})

test('the failure says to name the repository when the path may belong to the one not checked out', () => {
  const { output } = runGate({ page: 'See `manifests/app-root.yaml`.\n', repos: CODE })
  assert.match(output, /cite it as `grooveshop-infrastructure\/<its full path from that repository's root>`/)
  assert.doesNotMatch(output, /grooveshop-infrastructure\/manifests\/app-root\.yaml/)
})

test('a path addressed to a repository that is not checked out is skipped, not failed', () => {
  const { status, output } = runGate({ page: 'See `grooveshop-infrastructure/manifests/app-root.yaml`.\n', repos: CODE })
  assert.equal(status, 0)
  assert.match(output, /1 citation\(s\) skipped/)
})

test('a path addressed to a checked-out repository must exist there', () => {
  const infra = { ...CODE, 'grooveshop-infrastructure': ['manifests/app-root.yaml'] }
  assert.equal(runGate({ page: 'See `grooveshop-infrastructure/manifests/app-root.yaml`.\n', repos: infra }).status, 0)
  const missing = runGate({ page: 'See `grooveshop-infrastructure/manifests/gone.yaml`.\n', repos: infra })
  assert.equal(missing.status, 1)
  assert.match(missing.output, /path does not exist: grooveshop-infrastructure\/manifests\/gone\.yaml/)
})

test('a bare path that exists only in grooveshop-infrastructure fails with the full path, wherever the gate runs', () => {
  // The verdict must not depend on whether the private repository is present.
  const infra = { ...CODE, 'grooveshop-infrastructure': ['manifests/app-constructs/grooveshop/base/backend.yaml'] }
  const { status, output } = runGate({ page: 'See `base/backend.yaml`.\n', repos: infra })
  assert.equal(status, 1)
  assert.match(output, /write `grooveshop-infrastructure\/manifests\/app-constructs\/grooveshop\/base\/backend\.yaml`/)
})

test('a path qualified with a checked-out repository never resolves through another repository', () => {
  // `src/app.module.ts` exists in the media repository only.
  const infra = { ...CODE, 'grooveshop-infrastructure': ['manifests/app-root.yaml'] }
  const { status, output } = runGate({ page: 'See `grooveshop-infrastructure/src/app.module.ts`.\n', repos: infra })
  assert.equal(status, 1)
  assert.match(output, /path does not exist: grooveshop-infrastructure\/src\/app\.module\.ts/)
})

test('a path qualified with a repository that is not checked out is skipped even if another has the file', () => {
  const { status, output } = runGate({ page: 'See `grooveshop-infrastructure/src/app.module.ts`.\n', repos: CODE })
  assert.equal(status, 0)
  assert.match(output, /1 citation\(s\) skipped/)
})

test('a shell script citation is checked like any other path', () => {
  const repos = { 'grooveshop-media-stream': ['src/app.module.ts', 'scripts/smoke.sh'] }
  assert.equal(runGate({ page: 'See `grooveshop-media-stream/scripts/smoke.sh`.\n', repos }).status, 0)
  const missing = runGate({ page: 'See `grooveshop-media-stream/scripts/missing.sh`.\n', repos })
  assert.equal(missing.status, 1)
  assert.match(missing.output, /path does not exist: grooveshop-media-stream\/scripts\/missing\.sh/)
  assert.equal(runGate({ page: 'See `scripts/missing.sh`.\n', repos }).status, 1)
})

/**
 * A Django checkout whose Shipping section lists the carriers' screens the way
 * navigation.py does: spread into the section, and as a sub-menu's children.
 */
const CARRIER_SIDEBAR = {
  'grooveshop-django-api': {
    'src/admin/navigation.py': [
      'def store_sidebar(request):',
      '    def carrier_pages(section, *, in_use_only=False):',
      '        return []',
      '',
      '    shipping = _group(',
      '        _("Shipping"),',
      '        [',
      '            *carrier_pages("shipments", in_use_only=True),',
      '            _menu(',
      '                _("Pickup Points"),',
      '                "location_on",',
      '                carrier_pages("pickup_points", in_use_only=True),',
      '            ),',
      '        ],',
      '    )',
      '    system = _group(',
      '        _("System"),',
      '        [_menu(_("Logs"), "history", [*carrier_pages("audit")])],',
      '    )',
      '    return [shipping, system]',
      '',
      'def platform_sidebar(request):',
      '    return [{"title": _("Tenants"), "items": [page("tenant.Tenant", _("Stores"))]}]',
      '',
    ].join('\n'),
    'src/shipping_acs/carrier.py': [
      'class AcsCarrier:',
      '    def admin_pages(self):',
      '        """Returns AdminPages(shipments=(...)) for the sidebar."""',
      '        return AdminPages(',
      '            shipments=(AdminPage("shipping_acs.AcsShipment", _("ACS Shipments"), "local_shipping"),),',
      '            pickup_points=(AdminPage("shipping_acs.AcsStation", _("ACS Stations"), rank=1),),',
      '            audit=(AdminPage("shipping_acs.AcsApiCall", _("ACS API Calls")),),',
      '        )',
      '',
    ].join('\n'),
    'src/locale/el/LC_MESSAGES/django.po': 'msgid "Shipping"\r\nmsgstr "Μεταφορικά"\r\n',
  },
}

test('a carrier screen placed by carrier_pages is a real sidebar path', () => {
  const page = '<span class="sidebar-path">Shipping → ACS Shipments</span> and '
    + '<span class="sidebar-path">Shipping → Pickup Points → ACS Stations</span> and '
    + '<span class="sidebar-path">System → Logs → ACS API Calls</span>\n'
  const { status, output } = runGate({ page, repos: CARRIER_SIDEBAR })
  assert.equal(status, 0, output)
})

test('a carrier screen no carrier declares fails', () => {
  const page = '<span class="sidebar-path">Shipping → Pickup Points → BoxNow Lockers</span>\n'
  const { status, output } = runGate({ page, repos: CARRIER_SIDEBAR })
  assert.equal(status, 1)
  assert.match(output, /"BoxNow Lockers" is not under "Shipping → Pickup Points"/)
})

test('a carrier screen is only under the slot its carrier declares it in', () => {
  const page = '<span class="sidebar-path">Shipping → Pickup Points → ACS Shipments</span>\n'
  const { status, output } = runGate({ page, repos: CARRIER_SIDEBAR })
  assert.equal(status, 1)
  assert.match(output, /"ACS Shipments" is not under "Shipping → Pickup Points"/)
})

test('a slot the sidebar places that no carrier declares fails as unreadable', () => {
  const { 'src/shipping_acs/carrier.py': _carrier, ...django } = CARRIER_SIDEBAR['grooveshop-django-api']
  const page = '<span class="sidebar-path">Shipping → ACS Shipments</span>\n'
  const { status, output } = runGate({ page, repos: { 'grooveshop-django-api': django } })
  assert.equal(status, 1)
  assert.match(output, /could not read the carriers' "shipments" admin pages/)
})

const ADMIN_SIDEBARS = {
  en: `export const adminSidebarEn = [
    { text: 'Getting started', items: [
      { text: "What's new", link: '/admin/getting-started/whats-new' },
      { text: 'English only', link: '/admin/getting-started/en-only' },
    ] },
  ]\n`,
  el: `export const adminSidebarEl = [
    { text: 'Ξεκινώντας', items: [
      { text: 'Τι νέο υπάρχει', link: '/el/admin/getting-started/whats-new' },
      { text: 'Greek only', link: '/el/admin/getting-started/el-only' },
    ] },
  ]\n`,
}

test('a whats-new entry whose guide is in both admin sidebars passes (and non-entry files are skipped)', () => {
  const repos = {
    'grooveshop-media-stream': {
      'src/app.module.ts': '',
      'whats-new/README.md': 'guide: /admin/not-a-page\n',
      'whats-new/entry.schema.json': '{"guide": "/admin/not-a-page"}\n',
      'whats-new/glossary.yaml': '- en: Alert\n  el: Alert\n',
      'whats-new/no-guide.yaml': 'kind: fixed\nguide: null\n',
      'whats-new/live-entry.yaml': 'kind: new\nguide: /admin/getting-started/whats-new\n',
    },
  }
  const { status, output } = runGate({ page: 'See `src/app.module.ts`.\n', repos, sidebars: ADMIN_SIDEBARS })
  assert.equal(status, 0, output)
  assert.match(output, /1 What's New guide link\(s\) checked/)
})

test('a whats-new entry whose guide is missing from both admin sidebars fails', () => {
  const repos = {
    'grooveshop-media-stream': {
      'src/app.module.ts': '',
      'whats-new/broken.yaml': 'kind: new\nguide: /admin/getting-started/missing\n',
    },
  }
  const { status, output } = runGate({ page: 'See `src/app.module.ts`.\n', repos, sidebars: ADMIN_SIDEBARS })
  assert.equal(status, 1)
  assert.match(output, /grooveshop-media-stream\/whats-new\/broken\.yaml {2}guide "\/admin\/getting-started\/missing" is missing from admin-en\.ts \(\/admin\/getting-started\/missing\) and admin-el\.ts \(\/el\/admin\/getting-started\/missing\)/)
})

test('a whats-new entry whose guide is only in one admin sidebar fails', () => {
  const enOnly = runGate({
    page: 'See `src/app.module.ts`.\n',
    repos: {
      'grooveshop-media-stream': {
        'src/app.module.ts': '',
        'whats-new/en-only.yaml': "kind: new\nguide: '/admin/getting-started/en-only'\n",
      },
    },
    sidebars: ADMIN_SIDEBARS,
  })
  assert.equal(enOnly.status, 1)
  assert.match(enOnly.output, /grooveshop-media-stream\/whats-new\/en-only\.yaml {2}guide "\/admin\/getting-started\/en-only" is missing from admin-el\.ts \(\/el\/admin\/getting-started\/en-only\)/)

  const elOnly = runGate({
    page: 'See `src/app.module.ts`.\n',
    repos: {
      'grooveshop-media-stream': {
        'src/app.module.ts': '',
        'whats-new/el-only.yaml': 'kind: new\nguide: "/admin/getting-started/el-only"\n',
      },
    },
    sidebars: ADMIN_SIDEBARS,
  })
  assert.equal(elOnly.status, 1)
  assert.match(elOnly.output, /grooveshop-media-stream\/whats-new\/el-only\.yaml {2}guide "\/admin\/getting-started\/el-only" is missing from admin-en\.ts \(\/admin\/getting-started\/el-only\)/)
})

test('a guide linked only inside a comment of an admin sidebar fails', () => {
  const sidebars = {
    en: ADMIN_SIDEBARS.en,
    el: `export const adminSidebarEl = [
    { text: 'Ξεκινώντας', items: [ // link: '/el/admin/getting-started/whats-new'
      /* { text: 'Τι νέο υπάρχει', link: '/el/admin/getting-started/whats-new' }, */
      { text: 'Greek only', link: '/el/admin/getting-started/el-only' },
    ] },
  ]\n`,
  }
  const repos = {
    'grooveshop-media-stream': {
      'src/app.module.ts': '',
      'whats-new/live-entry.yaml': 'kind: new\nguide: /admin/getting-started/whats-new\n',
    },
  }
  const { status, output } = runGate({ page: 'See `src/app.module.ts`.\n', repos, sidebars })
  assert.equal(status, 1)
  assert.match(output, /guide "\/admin\/getting-started\/whats-new" is missing from admin-el\.ts \(\/el\/admin\/getting-started\/whats-new\)/)
})

test('a whats-new entry with a guide fails closed when the admin sidebars cannot be read', () => {
  const repos = {
    'grooveshop-media-stream': {
      'src/app.module.ts': '',
      'whats-new/live-entry.yaml': 'kind: new\nguide: /admin/getting-started/whats-new\n',
    },
  }
  const { status, output } = runGate({ page: 'See `src/app.module.ts`.\n', repos })
  assert.equal(status, 1)
  assert.match(output, /could not read the admin sidebars/)
})

/** Every public repository a change is judged beside, each a checkout with something in it. */
const PUBLIC = {
  'grooveshop-django-api': CARRIER_SIDEBAR['grooveshop-django-api'],
  'grooveshop-storefront-ui-node-nuxt': ['nuxt.config.ts'],
  'grooveshop-media-stream': ['src/app.module.ts'],
  'grooveshop-agent-gateway': ['go.mod'],
}

/** The repositories beside a change of `repo`: every public one but itself. */
function beside(repo, extra = {}) {
  const { [repo]: _changed, ...others } = { ...PUBLIC, ...extra }
  return others
}

const MEDIA = 'grooveshop-media-stream'

test('renaming a cited file fails the change, naming the page, the line and the citation', () => {
  const { status, output } = runGate({
    page: 'Intro.\nSee `src/processing/resize.ts: resize`.\n',
    repos: beside(MEDIA),
    change: { repo: MEDIA, base: ['src/processing/resize.ts'], head: ['src/processing/scale.ts'] },
  })
  assert.equal(status, 1, output)
  assert.match(output, /^src\/dev\/page\.md:2 {2}path does not exist: src\/processing\/resize\.ts /m)
  assert.match(output, /this change to grooveshop-media-stream breaks 1 citation\(s\)/)
})

test('removing a file cited by repository name fails the change', () => {
  const INFRA = 'grooveshop-infrastructure'
  const { status, output } = runGate({
    page: 'See `grooveshop-infrastructure/scripts/gone.py`.\n',
    repos: beside(INFRA),
    change: { repo: INFRA, base: ['scripts/gone.py', 'scripts/kept.py'], head: ['scripts/kept.py'] },
  })
  assert.equal(status, 1, output)
  assert.match(output, /page\.md:1 {2}path does not exist: grooveshop-infrastructure\/scripts\/gone\.py/)
})

test('a citation that already fails without the change is listed and does not fail it', () => {
  const { status, output } = runGate({
    page: 'See `src/app/gone.ts` and `src/kept.ts`.\n',
    repos: beside(MEDIA),
    change: { repo: MEDIA, base: ['src/kept.ts'], head: ['src/kept.ts', 'src/added.ts'] },
  })
  assert.equal(status, 0, output)
  assert.match(output, /1 citation\(s\) already fail without this change[\s\S]*page\.md:1 {2}path does not exist: src\/app\/gone\.ts/)
  assert.match(output, /this change to grooveshop-media-stream breaks no citation/)
})

test('a citation another repository still holds does not fail the change', () => {
  const { status, output } = runGate({
    page: 'See `src/app.module.ts`.\n',
    repos: beside('grooveshop-agent-gateway'),
    change: { repo: 'grooveshop-agent-gateway', base: ['src/app.module.ts'], head: ['go.mod'] },
  })
  assert.equal(status, 0, output)
})

test('renaming an admin screen fails the change to Django', () => {
  const DJANGO = 'grooveshop-django-api'
  const head = { ...CARRIER_SIDEBAR[DJANGO] }
  head['src/admin/navigation.py'] = head['src/admin/navigation.py'].replace('_("Pickup Points")', '_("Lockers")')
  const { status, output } = runGate({
    page: '<span class="sidebar-path">Shipping → Pickup Points → ACS Stations</span>\n',
    repos: beside(DJANGO),
    change: { repo: DJANGO, base: CARRIER_SIDEBAR[DJANGO], head },
  })
  assert.equal(status, 1, output)
  assert.match(output, /page\.md:1 {2}"Pickup Points" is not under "Shipping"/)
})

test('a sidebar the gate cannot read fails the change even when the base could not be read either', () => {
  const DJANGO = 'grooveshop-django-api'
  // The same words on both sides: a navigation.py whose shape the gate no longer knows.
  const moved = { ...CARRIER_SIDEBAR[DJANGO], 'src/admin/navigation.py': '# moved\n' }
  const { status, output } = runGate({
    page: 'No citation.\n',
    repos: beside(DJANGO),
    change: { repo: DJANGO, base: moved, head: moved },
  })
  assert.equal(status, 1, output)
  assert.match(output, /could not read the store sidebar in src\/admin\/navigation\.py/)
})

test('a citation whose failure only changes its advice is not this change\'s', () => {
  const INFRA = 'grooveshop-infrastructure'
  // A bare path into the private repository already fails; removing the file
  // changes where the gate says it is, not whether it resolves.
  const { status, output } = runGate({
    page: 'See `base/backend.yaml`.\n',
    repos: beside(INFRA),
    change: { repo: INFRA, base: ['base/backend.yaml'], head: ['base/other.yaml'] },
  })
  assert.equal(status, 0, output)
  assert.match(output, /1 citation\(s\) already fail without this change/)
})

test('a sidebar the gate cannot read does not fail a change to another repository', () => {
  const { status, output } = runGate({
    page: 'No citation.\n',
    repos: beside(MEDIA, { 'grooveshop-django-api': ['manage.py'] }),
    change: { repo: MEDIA, base: ['src/app.module.ts'], head: ['src/app.module.ts'] },
  })
  assert.equal(status, 0, output)
  assert.match(output, /already fail without this change[\s\S]*could not read src\/admin\/navigation\.py/)
})

test('sidebars the guides cannot be checked against fail a change to any repository', () => {
  const files = { 'src/app.module.ts': '', 'whats-new/entry.yaml': 'kind: new\nguide: /admin/getting-started/whats-new\n' }
  const { status, output } = runGate({
    page: 'No citation.\n',
    repos: beside(MEDIA),
    change: { repo: MEDIA, base: files, head: files },
  })
  assert.equal(status, 1, output)
  assert.match(output, /could not read the admin sidebars/)
})

test('a change that adds a whats-new guide the sidebars do not list fails', () => {
  const { status, output } = runGate({
    page: 'No citation.\n',
    repos: beside(MEDIA),
    sidebars: ADMIN_SIDEBARS,
    change: {
      repo: MEDIA,
      base: ['src/app.module.ts'],
      head: { 'src/app.module.ts': '', 'whats-new/entry.yaml': 'kind: new\nguide: /admin/getting-started/missing\n' },
    },
  })
  assert.equal(status, 1, output)
  assert.match(output, /whats-new\/entry\.yaml {2}guide "\/admin\/getting-started\/missing" is missing from/)
})

test('a checkout that is missing or empty is an error, never a pass', () => {
  const page = 'See `src/processing/resize.ts`.\n'
  const change = { repo: MEDIA, base: ['src/processing/resize.ts'], head: ['src/processing/resize.ts'] }
  // An absent base would call every citation broken on both sides, and so pass.
  const noBase = runGate({ page, repos: beside(MEDIA), change: { ...change, base: null } })
  assert.equal(noBase.status, 1)
  assert.match(noBase.output, /the checkout of grooveshop-media-stream \(--base\) cannot be read: .*base \(ENOENT\)/)

  const emptyBase = runGate({ page, repos: beside(MEDIA), change: { ...change, base: {} } })
  assert.equal(emptyBase.status, 1)
  assert.match(emptyBase.output, /the checkout of grooveshop-media-stream \(--base\) is empty/)

  const noHead = runGate({ page, repos: beside(MEDIA), change: { ...change, head: null } })
  assert.equal(noHead.status, 1)
  assert.match(noHead.output, /the checkout of grooveshop-media-stream \(--head\) cannot be read/)

  const { 'grooveshop-agent-gateway': _gateway, ...withoutGateway } = beside(MEDIA)
  const noSibling = runGate({ page, repos: withoutGateway, change })
  assert.equal(noSibling.status, 1)
  assert.match(noSibling.output, /the checkout of grooveshop-agent-gateway cannot be read/)
})

test('a folder the gate cannot list is an error, never a pass', { skip: process.getuid?.() === 0 }, () => {
  let locked
  const { status, output } = runGate({
    page: 'See `src/processing/resize.ts`.\n',
    repos: beside(MEDIA),
    change: { repo: MEDIA, base: ['src/processing/resize.ts'], head: ['src/processing/scale.ts'] },
    prepare: (root) => {
      locked = join(root, 'base', 'src', 'processing')
      chmodSync(locked, 0o000)
    },
  })
  chmodSync(locked, 0o700)
  assert.equal(status, 1, output)
  assert.match(output, /the check could not run with grooveshop-media-stream at .*base:[\s\S]*EACCES/)
})

test('a change is judged only with a known repository and both its checkouts', () => {
  const run = args => runGate({ page: 'No citation.\n', repos: PUBLIC, args })
  const unknown = run(['--repo', 'grooveshop-docs', '--base', '.', '--head', '.'])
  assert.equal(unknown.status, 1)
  assert.match(unknown.output, /--repo must be one of .*, not grooveshop-docs/)
  const noHead = run(['--repo', MEDIA, '--base', '.'])
  assert.equal(noHead.status, 1)
  assert.match(noHead.output, /--repo needs both --base <dir> and --head <dir>/)
  // A lone --base must not fall through to the whole check, which would pass.
  assert.equal(run(['--base', '.']).status, 1)
  assert.equal(run(['--repos', MEDIA]).status, 1)
})

const DJANGO = 'grooveshop-django-api'

/** CARRIER_SIDEBAR's Django checkout with one title of navigation.py renamed. */
function renamed(from, to) {
  const files = { ...CARRIER_SIDEBAR[DJANGO] }
  files['src/admin/navigation.py'] = files['src/admin/navigation.py'].replace(`_("${from}")`, `_("${to}")`)
  return files
}

test('renaming an admin section fails the change, although the head no longer knows the citation', () => {
  const span = path => `<span class="sidebar-path">${path}</span>`
  const { status, output } = runGate({
    // The last span is no sidebar path in either checkout.
    page: `${span('Shipping → ACS Shipments')}\n${span('Μεταφορικά → ACS Shipments')}\n${span('Site dropdown → Cache')}\n`,
    repos: beside(DJANGO),
    change: { repo: DJANGO, base: CARRIER_SIDEBAR[DJANGO], head: renamed('Shipping', 'Delivery') },
  })
  assert.equal(status, 1, output)
  assert.match(output, /^src\/dev\/page\.md:1 {2}sidebar path "Shipping → ACS Shipments" is no longer in the admin sidebar$/m)
  assert.match(output, /^src\/dev\/page\.md:2 {2}sidebar path "Μεταφορικά → ACS Shipments" is no longer in the admin sidebar$/m)
  assert.match(output, /breaks 2 citation\(s\)/)
})

test('a sidebar citation already broken stays one citation when a rename changes how it fails', () => {
  const { status, output } = runGate({
    page: '<span class="sidebar-path">Shipping → Pickup Points → Missing</span>\n',
    repos: beside(DJANGO),
    change: { repo: DJANGO, base: CARRIER_SIDEBAR[DJANGO], head: renamed('Pickup Points', 'Lockers') },
  })
  assert.equal(status, 0, output)
  assert.match(output, /1 citation\(s\) already fail without this change[\s\S]*"Pickup Points" is not under "Shipping"/)
})

test('a cited Markdown file is checked like any other path', () => {
  const { status, output } = runGate({
    page: 'See `docs/emails.md`.\n',
    repos: beside(MEDIA),
    change: { repo: MEDIA, base: ['docs/emails.md'], head: ['docs/emails/index.md'] },
  })
  assert.equal(status, 1, output)
  assert.match(output, /page\.md:1 {2}path does not exist: docs\/emails\.md/)
})

test('the pages judged can be another checkout than the script runs from', () => {
  const change = { repo: MEDIA, base: ['src/processing/resize.ts'], head: ['src/processing/scale.ts'] }
  const page = 'See `src/processing/resize.ts`.\n'
  const { status, output } = runGate({ page, repos: beside(MEDIA), change, pages: 'proposed' })
  assert.equal(status, 1, output)
  assert.match(output, /^src\/dev\/page\.md:1 {2}path does not exist/m)

  const missing = runGate({ page: null, repos: beside(MEDIA), change, pages: 'proposed' })
  assert.equal(missing.status, 1)
  assert.match(missing.output, /the checkout of the documentation pages cannot be read/)
})

test('a sidebar of the pages judged is read, never run', () => {
  const marker = 'sidebar-ran'
  const run = code => ({
    en: `import { writeFileSync } from 'node:fs'\nwriteFileSync(new URL('./${marker}', import.meta.url), '')\n${code}`,
    el: ADMIN_SIDEBARS.el,
  })
  const files = { 'src/app.module.ts': '', 'whats-new/entry.yaml': 'kind: new\nguide: /admin/getting-started/whats-new\n' }
  const { status, output, root } = runGate({
    page: 'No citation.\n',
    repos: beside(MEDIA),
    sidebars: run(ADMIN_SIDEBARS.en),
    change: { repo: MEDIA, base: files, head: files },
    pages: 'proposed',
  })
  assert.equal(status, 0, output)
  assert.match(output, /breaks no citation/)
  assert.equal(existsSync(join(root, 'proposed', '.vitepress', 'sidebars', marker)), false)
})
