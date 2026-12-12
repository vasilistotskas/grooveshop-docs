/**
 * scripts/check-links.mjs over a small built site: a public page and a
 * developer page, each linking to the other.
 *
 * Run with `pnpm test`.
 */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, test } from 'node:test'
import { checkLinks } from './check-links.mjs'

const dist = mkdtempSync(join(tmpdir(), 'check-links-'))
after(() => rmSync(dist, { recursive: true, force: true }))

function page(path, main) {
  const file = join(dist, path)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, `<html><body><nav><a href="/nowhere#x">chrome</a></nav><main>${main}</main></body></html>`)
}

function build(publicLinks, devLinks, twin = '') {
  rmSync(dist, { recursive: true, force: true })
  page('admin/help/contact-support.html', '<h2 id="when">When</h2>')
  page('index.html', publicLinks)
  page('dev/index.html', `<h2 id="for-ai-agents">For AI agents</h2>${devLinks}`)
  writeFileSync(join(dist, 'dev', 'index.md'), twin)
  return checkLinks(dist)
}

test('links across the sites resolve by their path, a query included', () => {
  const result = build(
    '<a href="/dev/?from=home#for-ai-agents" target="_self">Developer docs</a>',
    '<a href="/admin/help/contact-support?from=dev#when" target="_self">Support</a>',
    '[Home](/dev/) and <a href="/admin/help/contact-support?from=dev" target="_self">Support</a>',
  )
  assert.deepEqual(result, { pages: 3, dead: [], missingHeading: [], deadInTwins: [] })
})

test('a missing page on the other site is reported with the link as written', () => {
  const { dead } = build('', '<a href="/admin/help/nope?from=dev" target="_self">Support</a>')
  assert.deepEqual(dead, ['dev/index.html links to /admin/help/nope?from=dev'])
})

test('a missing heading is reported with the link as written, its query included', () => {
  const { missingHeading } = build('<a href="/dev/?from=home#no-such-heading" target="_self">Developer docs</a>', '')
  assert.deepEqual(missingHeading, ['index.html links to /dev/?from=home#no-such-heading'])
})

test('a root link in a Markdown twin without the developer site\'s base is reported', () => {
  const { deadInTwins } = build('', '', '[Orders](/flows/order-lifecycle) and [Home](/dev/)')
  assert.deepEqual(deadInTwins, ['dev/index.md links to /flows/order-lifecycle'])
})
