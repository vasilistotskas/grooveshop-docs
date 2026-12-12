/**
 * scripts/links.mjs: a link's target path, and a developer page's Markdown
 * links getting the developer site's base in its twin, only outside code.
 *
 * Run with `pnpm test`.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { linkTarget, rootLinks, withDevBase } from './links.mjs'

test('Markdown links and images from the developer site\'s root get its base', () => {
  assert.equal(
    withDevBase('See [Orders](/flows/order-lifecycle#states), [home](/) and ![Logo](/favicon.svg).'),
    'See [Orders](/dev/flows/order-lifecycle#states), [home](/dev/) and ![Logo](/dev/favicon.svg).',
  )
})

test('HTML anchors, relative, external and protocol-relative links stay as written', () => {
  const body = [
    '<a href="/admin/help/contact-support" target="_self">When to contact support</a>.',
    '[Sibling](./order-lifecycle), [up](../platform/), [site](https://example.com/x), [cdn](//cdn.example.com/x).',
  ].join('\n')
  assert.equal(withDevBase(body), body)
})

test('links inside inline code and fenced code stay as written', () => {
  const body = [
    'Write `[Orders](/flows/order-lifecycle)` or ``[x](/a) `b` ``, then [Real](/flows/shipping).',
    '```md',
    '[Orders](/flows/order-lifecycle)',
    '```',
    '~~~~',
    '[x](/y)',
    '```',
    '[still code](/z)',
    '~~~~',
    '[After](/operator/)',
  ].join('\n')
  assert.equal(withDevBase(body), [
    'Write `[Orders](/flows/order-lifecycle)` or ``[x](/a) `b` ``, then [Real](/dev/flows/shipping).',
    '```md',
    '[Orders](/flows/order-lifecycle)',
    '```',
    '~~~~',
    '[x](/y)',
    '```',
    '[still code](/z)',
    '~~~~',
    '[After](/dev/operator/)',
  ].join('\n'))
})

test('rootLinks lists Markdown and HTML root links outside code', () => {
  const body = [
    '[a](/dev/flows/x#s) <a href="/admin/faq" target="_self">b</a> [c](./d) [e](https://f.example/g) `[h](/i)`',
    '```',
    '[j](/k)',
    '```',
  ].join('\n')
  assert.deepEqual(rootLinks(body), ['/dev/flows/x#s', '/admin/faq'])
})

test('linkTarget drops the query and keeps the fragment apart', () => {
  assert.deepEqual(linkTarget('/admin/help/contact-support?from=dev'), { path: '/admin/help/contact-support', fragment: '' })
  assert.deepEqual(linkTarget('/admin/help/contact-support?from=dev#when'), { path: '/admin/help/contact-support', fragment: 'when' })
  assert.deepEqual(linkTarget('/dev/#for-ai-agents'), { path: '/dev/', fragment: 'for-ai-agents' })
  assert.deepEqual(linkTarget('./orders?a=1&amp;b=2'), { path: './orders', fragment: '' })
  assert.deepEqual(linkTarget(''), { path: '', fragment: '' })
})
