import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { DefaultTheme } from 'vitepress'

/**
 * Written by scripts/sync-sources.mjs: one sidebar group per synced
 * service, listing the copied reference pages. Absent until the first
 * sync, in which case the reference groups are simply omitted.
 */
const manifestPath = fileURLToPath(new URL('../generated/reference-manifest.json', import.meta.url))

interface ManifestGroup {
  id: string
  title: string
  base: string
  items: SidebarEntry[]
}

interface SidebarEntry {
  text: string
  link?: string
  collapsed?: boolean
  items?: SidebarEntry[]
}

function referenceGroups(): DefaultTheme.SidebarItem[] {
  if (!existsSync(manifestPath)) return []
  const groups = JSON.parse(readFileSync(manifestPath, 'utf8')) as ManifestGroup[]
  return groups.map(g => ({
    text: g.title,
    collapsed: true,
    items: g.items,
  }))
}

export const devSidebar: DefaultTheme.SidebarItem[] = [
  {
    text: 'Start here',
    items: [
      { text: 'How to use these docs', link: '/' },
    ],
  },
  {
    text: 'Platform',
    items: [
      { text: 'Overview', link: '/platform/overview' },
      { text: 'Architecture', link: '/platform/architecture' },
      { text: 'Multi-tenancy', link: '/platform/multi-tenancy' },
      { text: 'Environments & domains', link: '/platform/environments' },
      { text: 'Security model', link: '/platform/security' },
    ],
  },
  {
    text: 'Flows',
    items: [
      { text: 'Checkout & payment', link: '/flows/checkout-and-payment' },
      { text: 'Order lifecycle', link: '/flows/order-lifecycle' },
      { text: 'Shipping', link: '/flows/shipping' },
      { text: 'Notifications & email', link: '/flows/notifications-and-email' },
      { text: 'Search', link: '/flows/search' },
      { text: 'Recommendations', link: '/flows/recommendations' },
      { text: 'Promotions & gift cards', link: '/flows/promotions-and-gift-cards' },
      { text: 'B2B', link: '/flows/b2b' },
      { text: 'Loyalty', link: '/flows/loyalty' },
      { text: 'Agentic commerce', link: '/flows/agentic-commerce' },
      { text: 'Store-admin tools over MCP', link: '/flows/staff-mcp' },
      { text: 'Analytics & consent', link: '/flows/analytics-and-consent' },
      { text: 'Store-editable texts', link: '/flows/store-texts' },
      { text: 'Page builder foundation', link: '/flows/page-builder' },
      { text: 'Page builder elements', link: '/flows/page-builder-elements' },
      { text: 'Page builder: documents and releases', link: '/flows/page-builder-data' },
      { text: 'Page builder editor', link: '/flows/page-builder-editor' },
      { text: "What's new", link: '/flows/whats-new' },
    ],
  },
  {
    text: 'Django API',
    items: [
      { text: 'App map', link: '/django/reference/app-map' },
      { text: 'Layout and guardrails', link: '/django/layout' },
      { text: 'Base classes & patterns', link: '/django/patterns' },
      { text: 'API conventions', link: '/django/api-conventions' },
      { text: 'Admin (Unfold)', link: '/django/admin' },
      { text: 'Celery & background jobs', link: '/django/celery' },
      { text: 'Testing', link: '/django/testing' },
      { text: 'OpenAPI contract', link: '/django/openapi-contract' },
    ],
  },
  ...referenceGroups(),
  {
    text: 'Platform operator',
    items: [
      { text: 'The control plane', link: '/operator/' },
      { text: 'Onboarding a store', link: '/operator/onboarding' },
      { text: 'The tenant record', link: '/operator/tenants' },
      { text: 'Domains & certificates', link: '/operator/domains' },
      { text: 'Plans, billing & dunning', link: '/operator/billing' },
      { text: 'Suspend, export & destroy', link: '/operator/lifecycle' },
      { text: 'Platform staff & access', link: '/operator/team' },
      { text: 'Scheduled work & platform data', link: '/operator/background-jobs' },
      { text: 'Audit & logs', link: '/operator/audit-and-logs' },
      { text: 'Reconciliation', link: '/operator/reconciliation' },
    ],
  },
  {
    text: 'Operations',
    items: [
      { text: 'Deploying', link: '/operations/deploying' },
      { text: 'Staging', link: '/operations/staging' },
      { text: 'Caches & purging', link: '/operations/caches' },
      { text: 'Maps', link: '/operations/maps' },
      { text: 'Secrets', link: '/operations/secrets' },
      { text: 'Backups', link: '/operations/backups' },
      { text: 'Resend setup', link: '/operations/resend' },
      { text: 'Data retention', link: '/operations/data-retention' },
      { text: 'Monitoring & alerting', link: '/operations/monitoring' },
    ],
  },
  {
    text: 'API',
    items: [
      { text: 'REST API reference', link: '/api/' },
    ],
  },
  {
    text: 'Other services',
    collapsed: true,
    items: [
      { text: 'Storefront (Nuxt)', link: '/nuxt/' },
      { text: 'Storefront rendering contracts', link: '/nuxt/rendering' },
      { text: 'Agent gateway (Go)', link: '/gateway/' },
      { text: 'Media stream (NestJS)', link: '/media/' },
      { text: 'Infrastructure', link: '/infra/' },
    ],
  },
]
