/**
 * Links on the two sites: their target path, and the root-relative links in a
 * page's Markdown source, outside code.
 *
 * Developer pages link from the developer site's root (`/flows/order-lifecycle`)
 * and VitePress serves that site under its base, `/dev/`. The rendered HTML
 * gets the base from VitePress; the Markdown twins and the llms corpora that
 * scripts/postbuild.mjs writes copy the page body, so `withDevBase` gives
 * their Markdown links the same base. A raw HTML anchor keeps its `href` as
 * written on the site too (the developer pages' links to the admin guide), so
 * it is left alone. scripts/check-links.mjs reads the built twins with
 * `rootLinks` and fails on a link whose target is not built.
 */

/**
 * The path a link (an `href` as built, or a Markdown destination) leads to,
 * without its query and fragment, and its fragment. `&amp;` is decoded as the
 * built HTML writes it.
 */
export function linkTarget(href) {
  const link = href.replaceAll('&amp;', '&')
  const hash = link.indexOf('#')
  return {
    path: (hash === -1 ? link : link.slice(0, hash)).replace(/\?.*$/, ''),
    fragment: hash === -1 ? '' : link.slice(hash + 1),
  }
}

/** The developer site's base, without the trailing slash. */
export const DEV_BASE = '/dev'

/**
 * Applies `edit` to every stretch of `body` outside fenced code blocks and
 * inline code spans, and returns the result.
 */
function editOutsideCode(body, edit) {
  let fence = null
  return body.split('\n').map((line) => {
    const marker = line.match(/^ {0,3}(`{3,}|~{3,})/)?.[1]
    if (fence) {
      if (marker && marker[0] === fence[0] && marker.length >= fence.length) fence = null
      return line
    }
    if (marker) {
      fence = marker
      return line
    }
    let span = 0
    return line.split(/(`+)/).map((part) => {
      if (part.startsWith('`')) {
        if (span === 0) span = part.length
        else if (part.length === span) span = 0
        return part
      }
      return span === 0 ? edit(part) : part
    }).join('')
  }).join('\n')
}

/** A developer page's body with its Markdown links and images under the developer site's base. */
export function withDevBase(body) {
  return editOutsideCode(body, text => text.replace(/\]\(\/(?!\/)/g, `](${DEV_BASE}/`))
}

/** Every root-relative target of a Markdown link or image or of an HTML `href` in `body`, outside code. */
export function rootLinks(body) {
  const links = []
  editOutsideCode(body, (text) => {
    for (const match of text.matchAll(/\]\((\/(?!\/)[^)\s]*)|\shref="(\/(?!\/)[^"]*)"/g)) links.push(match[1] ?? match[2])
    return text
  })
  return links
}
