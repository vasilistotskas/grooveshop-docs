import type { DefaultTheme, UserConfig } from 'vitepress'
import { mermaidPlugin } from './plugins/mermaid/index.ts'
import { syncedSourcesPlugin } from './plugins/synced-sources/index.ts'

/**
 * What the two sites have in common. The repository builds two VitePress
 * sites into one `dist/`:
 *
 *   .vitepress/config.mts           the public site (`src/`, without `src/dev/`), at `/`
 *   dev-site/.vitepress/config.mts  the developer site (`src/dev/`), at `/dev/`
 *
 * They are separate builds so that nothing of the developer site, not a page
 * chunk, not a search index entry, not a sidebar title in the site data, is
 * emitted outside `/dev/`, the one prefix the ingress puts behind
 * credentials.
 */
export const sharedConfig = {
  cleanUrls: true,
  // Deliberately off. VitePress reads per-page timestamps by shelling out to
  // `git log`, which makes the build depend on a git binary AND on full
  // history: the release image builds from a context with no `.git` (it fails
  // with `spawnSync git ENOENT`), and CI checks out shallow, which would stamp
  // every page with the same commit date. Off everywhere keeps local, CI and
  // image builds byte-identical.
  lastUpdated: false,
  // No `editLink` in either theme: each developer page names its source files,
  // and the admin guide's reader has no use for the repository.
  // No `sitemap` option: on this VitePress line it logs success and writes
  // nothing. scripts/postbuild.mjs emits sitemap.xml (public pages only, with
  // hreflang pairs) and robots.txt.
  // `head` is not prefixed with `base`, so both sites load the public site's
  // favicon from `/`.
  head: [
    ['link', { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' }],
  ],

  markdown: {
    config(md) {
      md.use(mermaidPlugin)
      md.use(syncedSourcesPlugin)
    },
    // Query languages Shiki has no grammar for. The fences keep their real
    // name (media-stream's observability reference labels them), and render
    // as plain text instead of logging a fallback warning on every build.
    languageAlias: {
      logsql: 'txt',
      promql: 'txt',
    },
  },

  vite: {
    build: {
      // Vite's chunk warning cannot tell a lazy chunk from one every page
      // loads, and the big chunks here are all lazy: the local search index
      // (fetched when search opens) and Mermaid's elk/cytoscape layouts
      // (fetched by the diagrams that use them). scripts/check-initial-load.mjs
      // enforces the budget that matters, on what a page loads up front.
      chunkSizeWarningLimit: Number.POSITIVE_INFINITY,
    },
  },
} satisfies UserConfig<DefaultTheme.Config>

export const sharedThemeConfig = {
  logo: '/favicon.svg',
  socialLinks: [
    { icon: 'github', link: 'https://github.com/vasilistotskas' },
  ],
  footer: {
    message: 'GrooveShop platform documentation.',
  },
} satisfies DefaultTheme.Config
