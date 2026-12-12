import { defineConfig } from 'vitepress'
import { sharedConfig, sharedThemeConfig } from './shared.ts'
import { adminSidebarEn } from './sidebars/admin-en.ts'
import { adminSidebarEl } from './sidebars/admin-el.ts'
import { searchLocaleEl } from './locales/el.ts'

/**
 * The public site: the tenant-admin guide in English and Greek. The developer
 * tree is its own site (dev-site/.vitepress/config.mts, read
 * .vitepress/shared.ts), so it is excluded here and links to it leave this
 * site with `target: '_self'`, a full page load instead of the client router.
 */
export default defineConfig({
  ...sharedConfig,
  title: 'GrooveShop Docs',
  description: 'GrooveShop platform documentation: tenant admin guide and developer reference.',
  srcDir: 'src',
  srcExclude: ['dev/**'],
  outDir: 'dist',

  locales: {
    root: {
      label: 'English',
      lang: 'en-US',
      themeConfig: {
        nav: [
          { text: 'Admin guide', link: '/admin/', activeMatch: '^/admin/' },
          { text: 'Developer docs', link: '/dev/', target: '_self' },
        ],
        sidebar: {
          '/admin/': adminSidebarEn,
        },
        outline: { level: [2, 3] },
      },
    },
    el: {
      label: 'Ελληνικά',
      lang: 'el-GR',
      link: '/el/',
      title: 'Τεκμηρίωση GrooveShop',
      description: 'Οδηγός διαχείρισης καταστήματος GrooveShop.',
      themeConfig: {
        nav: [
          { text: 'Οδηγός διαχείρισης', link: '/el/admin/', activeMatch: '^/el/admin/' },
        ],
        sidebar: {
          '/el/admin/': adminSidebarEl,
        },
        outline: { level: [2, 3], label: 'Σε αυτή τη σελίδα' },
        docFooter: { prev: 'Προηγούμενο', next: 'Επόμενο' },
        darkModeSwitchLabel: 'Εμφάνιση',
        sidebarMenuLabel: 'Μενού',
        returnToTopLabel: 'Επιστροφή στην κορυφή',
        langMenuLabel: 'Γλώσσα',
        notFound: {
          title: 'Η σελίδα δεν βρέθηκε',
          quote: 'Η σελίδα που ζητήσατε δεν υπάρχει ή μετακινήθηκε.',
          linkLabel: 'Επιστροφή στην αρχική',
          linkText: 'Αρχική',
        },
      },
    },
  },

  themeConfig: {
    ...sharedThemeConfig,
    search: {
      provider: 'local',
      options: {
        locales: { el: searchLocaleEl },
      },
    },
  },
})
