import { defineConfig } from 'vitepress'
import { sharedConfig, sharedThemeConfig } from '../../.vitepress/shared.ts'
import { devSidebar } from '../../.vitepress/sidebars/dev.ts'

/**
 * The developer site: `src/dev/`, built on its own at the base `/dev/` into
 * `dist/dev/` (read .vitepress/shared.ts for why it is a separate build).
 * Every file it emits, pages, chunks, search index and hashmap, sits under
 * that one prefix, which the ingress puts behind credentials.
 *
 * Links between developer pages are written from this site's root
 * (`/flows/order-lifecycle`); VitePress prefixes the base. A link to the
 * public site is an HTML anchor with `target="_self"`, which VitePress
 * leaves as written; scripts/check-links.mjs checks that its page exists.
 *
 * The public site must be built first: each build empties its own `outDir`,
 * and this one lives inside the public one.
 */
export default defineConfig({
  ...sharedConfig,
  title: 'GrooveShop developer docs',
  description: 'Architecture, flows, per-service reference and operations for the GrooveShop platform.',
  lang: 'en-US',
  base: '/dev/',
  srcDir: '../src/dev',
  outDir: '../dist/dev',

  vite: {
    ...sharedConfig.vite,
    // Resolved from srcDir: the public site's static files (the logo).
    publicDir: '../public',
  },

  /**
   * Links inside the synced per-service reference docs point at source
   * files in their own repository (`../order/models.py`), which do not
   * exist on the site. Everything authored here stays strict: a dead link
   * anywhere else fails the build.
   */
  ignoreDeadLinks: [
    (_url, source) => source.includes('/reference/') || source.includes('\\reference\\'),
  ],

  themeConfig: {
    ...sharedThemeConfig,
    sidebar: devSidebar,
    outline: { level: [2, 3] },
    search: { provider: 'local' },
  },
})
