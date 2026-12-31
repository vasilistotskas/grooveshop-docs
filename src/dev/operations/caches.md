---
title: Caches and purging
description: Every cache layer between a merchant's edit and a shopper's screen, how each is keyed, and the exact command that purges it.
---

# Caches and purging

There are six places a stale value can hide: Django's Redis cache, the
Nuxt Nitro SWR cache (also Redis, but a different key layout), the
media-stream image cache, the agent gateway's feed cache, the Meilisearch
index, and Cloudflare in front of the storefront. A purge that targets the
wrong layer reports success and changes nothing, so start from the
symptom table at the end of this page.

## Diagram

```mermaid
flowchart LR
  A[Admin edit] -->|post_save| I[src/core/cache/invalidation.py]
  I -->|CacheService.purge| S[CacheSurface registry]
  S -->|django_patterns| R1[(Redis: Django CustomCache)]
  S -->|nuxt_patterns + host| N[/Nuxt /api/admin/cache/purge/]
  N --> R2[(Redis: Nitro cache:*)]
  S -->|feeds| G[/gateway /internal/feeds/invalidate/]
  S -->|page surfaces, ~30 s later| T[/Cloudflare purge by Cache-Tag/]
  A -->|IndexMixin signals| M[(Meilisearch)]
  R2 --> CF[Cloudflare edge] --> B[Browser]
```

## Layer 1: Django `CustomCache` (Redis)

`CACHES["default"]` is `core.cache_backend.CustomCache`, a `RedisCache` subclass,
with `KEY_FUNCTION = tenant.cache.make_tenant_key`. Every key is prefixed
with the active schema, `{schema}:{prefix}:{version}:{key}`, so one store's
cache is never visible to another. Keys that start with `global:` swap the
schema for the literal `global`, which is how `tenant_resolve` and
`tenant_domains` entries are shared by every schema that reads them.

`CustomCache.__init__` injects redis-py resilience options (retry,
health-check interval, keepalive) that redis-py ships off and Django never
sets. They live in the backend rather than in `CACHES["OPTIONS"]` because
the backend is also instantiated directly with empty params by tests and
by callers targeting a specific Redis database. `keys()` uses SCAN and
raises on a Redis outage rather than reporting an empty match;
`delete_raw_keys()` and `clear_by_prefixes()` UNLINK selectively, never
FLUSHDB. `failing_persistence_statuses()` reads `INFO persistence` so the
health monitor can see a full volume that a `set`/`get` round-trip cannot.

The `tenant_resolve` entry is keyed by the shape of
`TenantConfigSerializer` (`src/tenant/cache.py: tenant_resolve_key()`): a
release that adds a field reads a new key, so a cached pre-release payload
is never served against a Zod schema that requires the new field.

Both tenant families are invalidated by **generation, never by delete**.
`Tenant.cache_generation` is part of their keys (`tenant_resolve_key`,
`tenant_domains_key`), and every write that changes what they hold bumps it
in the database inside the write's own transaction: `Tenant.save` in the
same UPDATE, `TenantDomain` saves and deletes and the folded pay-way and
agent-setting writes through `bump_cache_generation` (`src/tenant/signals.py`).
After the commit every reader builds a new key; the old entry is never read
again and ages out on its TTL. The reason is the fail-open backend: during
a Redis outage a `delete` is a logged no-op, so a purge-by-delete left the
pre-write payload in Redis for up to an hour. Strict keys would have made
the reads raise instead, and resolve is on every storefront request. The
counter is only ever written as `F() + 1`, so a stale in-memory copy cannot
move it back. Resolve therefore reads the domain's tenant row on every call
(one indexed query) and caches only the serializer output. Downstream
copies still expire on their own: Nuxt's five-minute tenant config and the
gateway's tenant cache.

The ViewSet response cache (`cache_methods` in `src/core/utils/views.py`,
Django's `cache_page`) is scoped to the running release.
`response_cache_key_prefix()` leads every key prefix with
`settings.RELEASE_VERSION`, which `src/settings/cache.py` reads from the
`pyproject.toml` the image ships (semantic-release bumps it in the release
commit). A deploy therefore never serves a body an earlier release cached;
the old entries are never read again and expire on the timeout each
`cache_methods` decorator was given. Before this, a release that changed an endpoint's
shape kept serving the old cached body until it expired: on 2026-09-24 a
blog list cached before the SEO move still lacked its SEO fields. Only the
response cache is scoped this way. Throttle counters and locks
share `CACHES["default"]` and must survive a deploy, so the backend's own
`KEY_PREFIX`/`VERSION` stay fixed. Sessions are not in the cache: they are rows
of the database alone (`src/core/session_store.py`). The `*<Class>ViewSet_*` purge patterns
match inside the key and reach every release's entries.

## Layer 2: cache surfaces and `CacheService`

`src/core/cache/registry.py` holds `CacheSurface` objects, each with a `code`,
Django key patterns, Nuxt key patterns, an optional `invalidated_by` list
of model labels and `related` surfaces. `src/core/cache/surfaces.py` registers
only the core ones, `settings`, `store_pages` and `sitemap_seo`, and collects the
others: each app declares its own in `src/<app>/cache_surfaces.py` (a `SURFACES`
tuple; two modules declaring one code stop the boot):
`pay_way`, `recommendations`, `shipping`, `products` and `categories`, `blog` (and
`blog_posts`),
`regions_countries`, `loyalty`, `page_config`, `store_texts`, `builder` (and
`builder_documents`), `promotions` and `tags`. Parler's
translation cache is off (`PARLER_ENABLE_CACHING`), so there is no
translations surface: translated lists prefetch their translations. Apps
may add their own in `AppConfig.ready()`.

`CacheService.purge(codes, dry_run=, actor=, include_related=)`
(`src/core/cache/service.py`) expands related surfaces, runs each surface's
Django patterns against `CustomCache`, posts the Nuxt patterns to the
storefront's purge endpoint, calls the gateway's feed invalidation for
catalogue surfaces, filters out anything matching
`src/core/cache/protected.py: PROTECTED_FRAGMENTS` (throttles, allauth state,
Knox, a staff ticket's note of its session, bull queues, image cache, circuit breakers, dj-stripe,
carrier tokens, celery results) **after** SCAN so a misregistered surface
can never wipe security state, and writes a `CachePurgeLog` row
(`src/core/cache/models.py`) with actor, surfaces, counts and detail.

`src/core/cache/invalidation.py` connects `post_save` / `post_delete` for every
model named in a surface's `invalidated_by`: the merchant-edited models of
products, categories, blog, content pages, the page builder's releases,
promotions, tags, pay-ways, recommendations, shipping zones and rates, loyalty
tiers, store texts and the store settings (`extra_settings.Setting`), and the
platform's own countries and regions (public-schema reference data no store
edits). The sitemap and feeds surface declares the posts,
products and categories it lists. Reviews and blog comments are
declared, because approving or hiding one is a moderator's edit (a customer's
new one is pending and costs one batched purge). The `blog` and `products`
surfaces also declare `user.UserAccount`: authors, commenters and reviewers
show an account's public identity (`UserPublicSerializer`: name, username,
avatar and the avatar's size), so a change to it purges them. Favourites and
stock alerts stay out. A commit only
adds its stale surfaces to a per-schema Redis set and queues one
`invalidate_cache_surfaces_task` 10 seconds later, which every commit in
that window rides, so a catalogue import costs one purge and an edit shows
within about ten seconds (plus the edge purge that follows it). What a backend
could not purge and may purge later (no answer, a 408, 429 or 5xx) goes back
into that set for it alone (`products:gateway`), and
`fanout_queue_owed_cache_purges`, once a minute, queues the purge of every store
whose set holds something. An edit saved while Redis is away waits in the
message of `add_purge_names_task`. A backend that fails for two minutes is one
ERROR (Django's `docs/deferred-dispatch.md`). A save
whose `update_fields` fall inside the surface's `ignored_update_fields` is
skipped: every order's `save(update_fields=["stock", "updated_at"])` would
otherwise empty the store's product cache on each sale, and the account's
bookkeeping saves (`ACCOUNT_BOOKKEEPING_FIELDS` in `src/core/cache/surfaces.py`:
a sign-in's `last_login`, the locale sync's `language_code`, loyalty's
`total_xp` and `loyalty_tier`) would purge the blog and the products on every
sign-in. A full save of an account (a signup, a profile or password change, an
avatar import) purges both. A Nitro handler name in a surface must be
the handler's exact `name:`; a shorter pattern once purged zero keys and
reported success, which is why the surface file carries the exact names.

**A save of a blog post purges the pages that show it, not the blog.** A
store with hundreds of posts has thousands of cached blog pages, and each one
dropped is a render for the next reader or crawler. So the saves of a post, its
quiz and its comments go to the `blog_posts` surface (`src/blog/page_purge.py`):
the lists of posts, the post's own page, the pages of the posts it can be
related to (its category's, and those that share a tag) and those of its
series. The app says which pages those are by registering the save
(`register_exact_save` in `src/core/cache/invalidation.py`) and queues them by
address (`src/core/cache/queue.py: PurgeQueue`, which the page builder's
documents use too). Whatever it cannot name purges the whole blog through the
`blog` surface, as before: a post moved to another category or series, a comment
moved to another post, a tag taken off, a delete, a bulk write, a post that goes
live at its date, any change to a category, an author, a tag or a series, and a
save whose pages could not be worked out. Purged by hand, `blog_posts` clears the
lists alone; `blog` is the one that clears the posts' pages too.

Three things on the other posts' pages wait for the page's own lifetime (fresh
for 600 s, then served as they are while the page renders again): the number of
posts a menu gives a category, as on every page outside the blog; the number of
comments on the cards of a band of posts in the post template; and, for a post
of another category, which posts of its own category it relates first, since a
new title makes its words a little more or less rare in the whole store.
A store whose post template holds a band that lists posts gains nothing: such a
save names `template:blog-post`, which purges every post page.

A **store feature switch** purges `store_pages`: the storefront's
settings read (`settingsPublic`) and every page it has rendered for the
store, since the navigation, footer and product cards of every page show
what the store offers. `src/tenant/signals.py` registers
`src/tenant/switches.py: on_switch_change` over every setting and plan flag in
`src/tenant/features.py: STORE_FEATURES`, which queues
`src/core/tasks.py: purge_store_pages_task` in the store's schema on a real
change. A store setting purges at once. A plan flag waits
`STOREFRONT_TENANT_CACHE_SECONDS` (300 by default, `plan_countdown` in
`src/tenant/signals.py`), the lifetime of each storefront pod's in-memory copy
of the resolve payload (`server/utils/tenant.ts`).

`settings`, `store_pages`, `store_texts` and `builder` are the surfaces
registered with `invalidates_tenant_config=True` (`src/core/cache/registry.py: CacheSurface`).
`CacheService._purge_surface` passes it to
`src/core/cache/nuxt.py: request_purge(..., tenant_config=)`, which adds
`tenantConfig: true` to the purge body only for them. The storefront then
drops the store's tenant config on every pod and moves its cache epoch
before it deletes anything (see [The tenant-config epoch](#the-tenant-config-epoch)),
so a page re-rendered after the purge reads the store's new `features`.
Every other surface's purge leaves the tenant config and the epoch alone.

### Ways to invoke it

- **Admin**: the store sidebar's **Rarely used or off → Cache** entry
  (`src/admin/navigation.py: store_sidebar`, listed for `core.purge_cache`
  holders; `admin:clear-cache`,
  `src/admin/admin.py: MyAdminSite.clear_cache_view`) lists every surface
  with a live key count, purges the selection, and shows the result. On a
  tenant host the purge is scoped to that tenant's storefront host; on the
  platform host it is deliberately global. The **Cache purge logs** model
  (superuser-only, `src/admin/system.py: CachePurgeLogAdmin`) is the audit trail.
- **Management command**:

```bash
manage.py clear_cache <surface> [<surface> ...] [--dry-run] [--no-related]
manage.py clear_cache --all                      # every non-heavy surface
manage.py clear_cache --all --schema <tenant>    # one tenant
manage.py clear_cache --all --public-only        # control plane only
manage.py clear_cache --prefixes <raw prefix>    # raw Redis prefixes
```

  Run it with no arguments to list the surfaces.
- **Code**: `CacheService.purge(["promotions"])` after a write that bypasses
  signals (`QuerySet.update()`, `bulk_create`, seed scripts); purging
  promotions after a seed is manual.
- **Scheduled**: `core.tasks.clear_all_cache_task` on the first of the
  month.

## Layer 3: Nuxt Nitro SWR cache (Redis)

`nuxt.config.ts` derives three sets of route rules from
`shared/constants/prerender.ts`, all with
`cache: { varies: CACHED_PAGE_VARIES }`, which is
`['host', 'x-device-class', 'x-tenant-epoch']` (declared in the same
file): the brand pages at `swr: 3600`, the homepage at 300 seconds, and
the blog and catalogue families at 600 and 300.

A merchant's **custom pages** (`/<slug>`, rendered by
`app/pages/[slug].vue`; `/kelari` on ekfyseosfyteias.com) are cached too,
at 600 seconds, but not by a route rule: their slugs are tenant data, and
a `/*` rule would also cache `/search`, `/cart` and every other
one-segment page. A `cache: false` rule on those pages does not undo it in
Nitro 2, which wraps a handler in its cache once, from the rules of the
handler's own route, and gives a more specific rule a handler of its own
only under a cached `/**` rule. So `server/handlers/custom-page.ts`
answers `/*` and `/en/*` (registered through `nitro.handlers`, with Nuxt's
renderer through a virtual `#page-renderer` module): a path
`isCachedSsrRoute` accepts, which includes a single segment passing
`isCustomPageSlug`, goes through Nitro's page cache with the same group,
key shape and varies as the route rules; every other path goes to the
renderer itself. Not through the cache's `shouldBypassCache`: Nitro 2
still renders a bypassed request on the cache's copy of the request,
which carries only the `varies` headers, so a page would render without
the visitor's cookies. The entries are `nitro:routes:_:<slug>…` like every
other cached page, so the edge directive and the `store_pages` purge
reach them. Server handlers use `defineCachedEventHandler`,
the sitemap source and RSS feeds `defineCachedFunction`. `/sitemap.xml`
itself is a route-rule cache too (`swr` for a day,
`varies: ['host', 'x-tenant-epoch']`);
@nuxtjs/sitemap's own cache is off (`sitemap.cacheMaxAgeSeconds: false`)
because it kept the sitemap under a storage base nothing mounts, in each
pod's memory, keyed by a hash of the host, where no purge reached it. On
2026-10-15 a store's sitemap kept listing `/products` after the store
switched its catalogue off. All of it lives in the
`cache:` mount in shared Redis, namespaced by build as
`cache:<buildId>:nitro:...` (`server/plugins/storage.ts`). A storefront
deploy therefore starts from an empty cache — there is no post-deploy
purge step — and the previous build's namespace is unlinked a minute
after the new pods start.

The mount stores every value over 1 KiB brotli-compressed, as
`br:` + base64 (`withCompressedValues` in `server/plugins/storage.ts`),
because the cache is most of the shared Redis memory: a cached page or
`_payload.json` averages ~100 KB raw and ~25 KB stored. Callers never see
it; a value under 1 KiB (a rate-limit counter, a tenant epoch) is stored
plain. To read an entry by hand, strip the `br:`, base64-decode and
brotli-decompress it.

The `storefront-warm` Deployment fills the new namespace
(`scripts/warm-cache.mjs`, run from the storefront image): every page in
every store's sitemap, plus its twin in each other locale the store
serves (read from the home page's `hreflang` alternates, because the
sitemap lists a product or a post only in the languages it is written in
and its page in another one is served too), for every device class, the page and its `_payload.json`, shallowest pages first.
It is not an Argo CD hook: a hook holds the sync open until it finishes,
and the warm-up held production deploys for 7-16 minutes until a promote
timed out on it (2026-11-20). Its pod is replaced when the storefront tag
moves, waits for the `frontend-nuxt` and `backend` rollouts itself, then
renders on every ready storefront pod at once, one page at a time on each,
re-reading the pods so one the HPA adds gets its share. Through the
Service, its keep-alive connections had put every render on one pod in
most runs. It runs once per build: it records the build in the
`storefront-rollout-state` ConfigMap (key `warmedBuild`) after a complete
run, and a restarted pod of a warm build logs `build already warm` and
requests nothing. A second pass forces every stale page to revalidate at
once against a backend that may have just restarted (2026-10-20: 3-10 s
first loads on demo). A try that leaves the build unrecorded (a sitemap
that answered 503, a store with nothing rendered, pages no pod was left
for) is repeated with the sitemaps read again, up to `attempts` tries
`retrySeconds` apart (the chart's `values.yaml`). A run that cannot start,
or whose last try still left the build unrecorded, logs an `error` line,
which `GrooveShopLoggedErrors` reports, and runs again only when its pod
next starts. After a promote that moves the storefront, `promote.py`
prints its latest line with its time; it never waits for it.

The tenant host sits in a different place in each key family, and the
purge endpoint's host scoping (`server/utils/cacheKey.ts:
cacheKeyBelongsToHost`) has to recognise all three:

| Family | Key shape | Where the host is |
|---|---|---|
| `nitro:handlers:<name>:<entry>` | `tenantCacheKey` (`host__locale__key__e<epoch>`, then `_<hash>`) after Nitro's `escapeKey` (word characters only, so the epoch's `.` is dropped) | the entry starts with the host stripped of punctuation, then `__` |
| `nitro:routes:_:<path>.<hash>:host.<hash>:xdeviceclass.<hash>:xtenantepoch.<hash>` | route-rule cache; `/` is stored as `index`; Nitro sorts the vary headers by name, and `/sitemap.xml` carries `host.<hash>:xtenantepoch.<hash>` | `host.<hash>` — Nitro's vary-header hash of the host, never the host text |
| `nitro:functions:<name>:…:<host>:<locale>:…` | cached functions keyed on the raw host, then the locale | a whole `:`-delimited segment |

The locale follows the host in both keyed families because Django
answers in the `X-Language` it is sent: without it, an entry filled by
an English page would be served to a Greek one. It sits AFTER the host
so store-scoped purges still match every language. Route-rule pages are
keyed by path, which already carries the locale prefix.

Until 2026-09-18 only the first shape was recognised: a tenant purge of
`page_config` cleared the handler JSON and left every rendered page, and
a `sitemap_seo` purge matched nothing — each reporting success. The
endpoint also marked a key as handled before its regex ran, so of the
five route patterns the `page_config` surface declared then, only the first ever
matched. Both are pinned by `test/unit/server/api/admin/cache/purge.post.spec.ts`
against keys copied from the production keyspace.

Each phase of a purge (the patterns and record data, then the builder
pages after the epoch moves) lists the cache once and matches every
pattern in memory: a listing is a full `SCAN` of the keyspace, and one per
pattern took the purge past Django's 5 s timeout (storefront #574). The
Redis driver scans `CACHE_KEY_BATCH` (500) keys a step, matched keys are
removed that many at a time. What a dropped Redis connection refused is sent
again for up to 2.5 s; if a listing still fails, or a key or an epoch is left,
the answer is 503, never a 200 over a loss.

The purge endpoint is `POST /api/admin/cache/purge`
(`server/api/admin/cache/purge.post.ts`), authenticated by the
`X-Cache-Purge-Token` header compared in constant time against
`NUXT_CACHE_PURGE_TOKEN`. Body: `{ patterns: string[], builderDocuments?: string[], dryRun?: boolean,
host?: string, tenantConfig?: boolean }`; `builderDocuments` names page-builder
documents (`template:home`, `page:<slug>`, `group:header`, `theme`) whose pages
the storefront maps to its own keys (either blog post template,
`template:blog-post` or `template:blog-post-middle`, to every post page in
every language; `template:product` to every product page, and the product lists
under the same route with them; `template:products-category` to every category page
in every language, and neither `/products` nor the product pages;
`template:blog-category` and `template:blog-author` to every blog category or author page; `template:content-page` to `/info/<slug>` and
the four legal pages; `template:message` and `template:not-found` to nothing, since no
cache holds them), and sends from `builder_documents` at most
64 per call; a purge that names them must carry `host`. A `host` scopes the purge to one
tenant's keys; omit it for a platform-wide purge. `tenantConfig` (default
`false`) says the purge follows a change to the store's tenant config:
only then, and not on a dry run, does the endpoint call
`invalidateTenantConfigs(host)` before it deletes anything, which drops
the tenant config and moves the store's epoch, or the platform-wide epoch
when there is no `host`. Any other purge leaves both alone, because moving
the epoch orphans everything cached for the store, not just what the
patterns name. Only a trailing `*` is a prefix; a mid-pattern
`*` becomes a regex post-filter. Django's `src/core/cache/nuxt.py` calls it
through `NUXT_INTERNAL_BASE_URL` (the in-cluster Service) with the same
token, passing the current tenant's primary domain as `host`, and
`tenantConfig: true` only for a surface with `invalidates_tenant_config`.

From a pod, after a storefront deploy or when Django is not the writer:

```bash
kubectl --context grooveshop exec -i -n grooveshop deploy/frontend-nuxt -- node <<'JS'
const token = process.env.NUXT_CACHE_PURGE_TOKEN
fetch('http://127.0.0.1:3000/api/admin/cache/purge', {
  method: 'POST',
  headers: { 'X-Cache-Purge-Token': token, 'Content-Type': 'application/json' },
  body: JSON.stringify({ patterns: ['*routes*', '*builderPageDocument*'], dryRun: true }),
}).then(r => r.text()).then(console.log)
JS
```

Flip `dryRun` to `false` once the counts look right. `*` reports the
total; `nitro:routes:*` and `nitro:handlers:*` match nothing because the
stored keys carry the `cache:` mount and escaping. Entries refill on the
next request.

### Keys of cached list routes

A cached list route keys its entry by every parameter it forwards to Django, read
off the route's validated query schema (`server/utils/queryCacheKey.ts:
queryCacheKey`), so a read at `page=2` is never answered from the entry for page 1.
Nine routes use it; the list and the reasoning are in
[Storefront rendering contracts](/nuxt/rendering#cache-keys-of-list-routes).

### Stock flips and the page builder

A sale saves `stock` and `updated_at` alone (`src/order/inventory/stock.py`), and a surface's
`ignored_update_fields` and the page builder's `_IGNORED_UPDATE_FIELDS`
(`src/builder/data_purge.py`) skip such a save, or every sale would empty the
store's product cache. One such save changes what pages show: a product that
sells out or comes back, because the product list puts products in stock first
(`availability_priority`, `src/product/views/product.py`) and a page-builder list
can leave sold-out ones out (`stock: inStockOnly`). That is the one exception, and it
has one definition.

As released:

- `src/product/availability.py: availability_flipped(instance)` is true when the
  stored stock and the new stock are on different sides of zero. A stock that is
  not a plain number (a caller saved `F("stock") - n`) counts as a flip, because
  over-purging once is harmless and a predicate must never break the save. A
  `pre_save` (`_remember_stored`, connected in `ProductConfig.ready`, skipped when
  caching is disabled) keeps the stored category and stock on the instance in ONE
  query, so a sale costs no query for either consumer.
- `core.cache.invalidation.register_significant_save(label, predicate)` lets a
  model's app name saves that touch only ignored fields but still invalidate. The
  receiver of every surface that lists `product.Product` calls `_is_significant`
  before it skips an ignored-fields save, so a flip marks the `products` and
  `sitemap_seo` surfaces stale. `availability` registers `availability_flipped` for
  `product.Product`.
- The `recommendations` surface lists `product.Product` too and ignores the sale
  fields (`SALE_UPDATE_FIELDS`, `src/core/cache/surfaces.py`; the surface itself is
  `src/recommendation/cache_surfaces.py`): the engine reads
  stock live and drops sold-out products, so a sale does not purge its strips (a
  hydrated strip can show an old "only 2 left" until its TTL), while a product that
  sells out or comes back does, through the same predicate.
- `builder.data_purge`'s `saved_product` imports the same function and
  `stored_category_id`, so a flip queues the same documents a product edit does.
  The index records a list's facets, not its `stock` rule, so every list that may
  hold the product is reached; over-purging is the safe direction.
- In a purge of several surfaces, `CacheService.purge` runs the ones with
  `purges_builder_documents` last (`_documents_last`), so the data caches go before
  the pages that read them.

On the storefront, a `builderDocuments` purge for a page or template document
first drops the cached record data of the store (`builderRecordDataMatchers`,
`server/utils/builderDocumentPurge.ts`: the `nitro:functions:` entries of
`builderDataProduct`, `builderDataCategory`, `builderDataBlogPost`,
`builderDataBlogCategory`, `builderDataPromotion` and `builderDataSlug`), then
moves the store's builder epoch (`moveBuilderEpoch`), then drops the rendered pages
(`builderDocumentMatchers`), in that order and each finished before the next
(`server/api/admin/cache/purge.post.ts`). Purging only the page would let the next
render read the old list from its 60 second data cache (`DATA_CACHE_SECONDS`) and
store it again for the page's cache time. `builderDataMedia` and
`builderDataTargets` are left out (images change through the media library,
published pages through a release), and a purge of a section group or the theme
alone drops no record data.

A page render already in flight when the purge lands read the old records. The
page cache's renders read the store's builder epoch as they start
(`render:before`) and as they answer (`render:response`), and one that saw it move
answers `no-store`, which Nitro's cached handler does not store, so the purge's
deletion stands (`server/plugins/builder-render-epoch.ts`). Still open: Nitro shares
one in-flight call of a cached function between its callers, so a render that
starts after the purge can join a record read that began before it and store what
that read returns (see `.claude/rules/server-routes.md` in the storefront
repository).

### The tenant-config epoch

Every store feature the storefront shows is read from
`TenantConfig.features` (`shared/utils/storeFeature.ts: storeFeatureOn`),
which lives in each pod's in-memory copy of the resolve payload
(`server/utils/tenant.ts`, five minutes). A purge reaches one pod, so the
copies and anything rendered from them need a signal every pod of the
same build sees. The epoch lives in the build's own cache namespace, so a
purge reaches only the pods running the build that received it; during a
rolling deploy the other build's pods keep their copy until its five-minute
TTL:

1. `invalidateTenantConfigs(host?)` clears the receiving pod's copy and
   writes `Date.now()` to the `cache` storage, which is namespaced by
   build (`server/plugins/storage.ts`), under `tenant-config-epoch:<host>`, or `tenant-config-epoch:*` for a
   platform-wide purge.
2. Each pod holds an epoch per store, `<platform>.<store>` (`0.0` until a
   purge has written one). `getTenantConfig` re-reads both keys at most
   every `EPOCH_CHECK_MS` (5 seconds) per store, never once per request,
   and drops the store's copy when the value moved. If the storage cannot
   be read it keeps the copy and logs `tenant epoch unreadable`.
3. `tenantConfigEpoch(host)` is the last segment of every
   `tenantCacheKey`, and `server/middleware/1.tenant-epoch.ts` stamps it
   on the request as `x-tenant-epoch`, overwriting any client-supplied
   value, so every cached page rule and `/sitemap.xml` vary on it.

A pod that has not yet seen a new epoch renders from its old copy and
files the result under the OLD epoch, which no updated pod reads. Entries
of an old epoch are never read again and expire on their own TTL, so
moving the epoch in effect empties every handler entry and rendered page
of the store, whatever the purge patterns name. The cached functions
(`nitro:functions:`) key on the raw host, not the epoch, and are left to
the patterns. That is why only a purge with `tenantConfig: true` moves it.

### The feeds, the sitemap and publish dates

**The RSS feeds.** `/rss.xml` (posts and, with the `catalogue` feature,
products) and `/blog/rss.xml` (posts only), under `/<locale>` for every
other language the store serves (`shared/constants/feeds.ts:
RSS_FEED_PATHS`), are answered by `server/handlers/rss-feed.ts`, registered
as static routes in `nuxt.config.ts` (`nitro.handlers`), and built by
`server/utils/rssFeed.ts`. Every read is a cached function named
`rss:<what>`: `rss:feed` (the XML, keyed by host, locale, kind, currency,
catalogue and the tenant-config epoch), `rss:blog-posts`, `rss:products`,
`rss:blog-category`, `rss:product-category`. All are `swr: false` with
`RSS_CACHE_SECONDS` (five minutes): with `swr`, Nitro keeps an entry
without a TTL and serves it stale with no age limit while it refreshes, and
two nested SWR reads left the feed two builds behind Django, which on a
feed few readers ask for was hours. The TTL bounds a purge that did not
arrive only loosely: `rss:feed` can be rebuilt from an `rss:blog-posts`
entry close to its own expiry, so the feed can lag Django by up to two
TTLs, and Cloudflare's copy (`EDGE_CACHE_CONTROL`: fresh for a minute,
then `stale-while-revalidate`) can answer stale once more while it
refreshes.

Django's `sitemap_seo` surface (`src/core/cache/surfaces.py:
SITEMAP_SEO_SURFACE`, label "Sitemap & SEO") is what purges them: its Nuxt
patterns are `nuxt_functions("sitemap", "rss")` (so
`cache:nitro:functions:rss*`), the `/sitemap.xml` and `/news-sitemap.xml` routes and
the `nuxt-ai-ready` handlers, and its `invalidated_by` names the blog post,
blog category, product, product category and content page models and their
translations, with `ignored_update_fields` `stock` and `updated_at` so an
order's stock decrement does not purge it. It lists the blog models itself,
apart from the blog's own surfaces, so a post save marks it beside
`blog_posts`. A feed answer carries `edgeCacheHeaders(schema)` (`server/utils/edgeCache.ts`:
the edge directive and the store's `Cache-Tag`), and because the surface
has a route pattern (`/sitemap.xml`), `CacheService.purge` queues the
store's edge purge after it, which clears Cloudflare's copy of the feeds
too. A 404 (blog off, a language the store does not serve) and a 500 are
`private, no-store`.

**The sitemap.** `/sitemap.xml` is a route-rule cache (`swr` for a day,
varying on `host` and `x-tenant-epoch`), purged by the same surface. The
store's own URLs (posts, products, categories, content and custom pages) are
added in-process by the `sitemap:sources` hook
(`server/plugins/sitemap-store-urls.ts`, `server/utils/sitemapStoreUrls.ts`),
not fetched as an HTTP source. A sitemap built while one of its reads fails
(a cold cache during a Django outage) or while
`server/plugins/sitemap-tenant-gate.ts` cannot read the store's content or
layout is marked incomplete (`server/utils/sitemapIncomplete.ts:
markSitemapIncomplete`): it answers 503 with `Retry-After:
SITEMAP_RETRY_AFTER_SECONDS`, so the route rule keeps the last good sitemap
it holds (none past a day: storefront #981), the edge and the browser keep nothing, and a crawler retries
rather than reading the store's pages as gone. `test/e2e/sitemapOutage.ts`
holds it on a real server.

Of each record the sitemap's cached lists keep only what its entry says, not
the record (`server/utils/api.ts: createCachedFetcher`, `keep`), and so does
`rss:products`. The finished file is measured
(`server/plugins/sitemap-limits.ts`, `server/utils/sitemapLimits.ts`), because
one may hold 50,000 addresses and 50 MB, and a product in two languages is two
addresses. From 80% of either it is served and logged as the warning
`sitemap-near-limit`, which the alert `GrooveShopSitemapNearLimit` reports once
a day. Past either it is logged as the error `sitemap-too-large` and answered
as an incomplete one, with 503. What a larger store needs then is in
`grooveshop-infrastructure/docs/sitemap-size.md`.

**The news sitemap.** `/news-sitemap.xml`
(`grooveshop-storefront-ui-node-nuxt/server/routes/news-sitemap.xml.ts`, built by
`server/utils/newsSitemap.ts`) is answered only while the store's
`newsSitemap` preference is on (the `NEWS_SITEMAP_ENABLED` setting, always
false without the blog: `grooveshop-django-api/src/tenant/features.py`), else
404 without asking Django. It lists the posts published in the last two days,
one entry per language the store serves and the post has a title and a body in,
at most 1,000, with the store's name as the publication; none leaves an empty
`<urlset>`, which Google accepts. The route rule keeps the document five
minutes (`NEWS_SITEMAP_CACHE_SECONDS`, `swr: false`, in
`shared/constants/feeds.ts`), Cloudflare keeps no copy
(`server/utils/edgeCache.ts: isNewsSitemapResponse`), and `sitemap_seo` purges
it. A failed read answers 503 with `Retry-After` and is kept nowhere, as
`/sitemap.xml` does. `robots.txt` names it only while it is on
(`server/plugins/tenant-robots.ts`) and carries the store's `Cache-Tag`.

**Publish dates.** A post (any `core.models.PublishableModel`: blog posts,
content pages, reviews) saved with `is_published=True` and a future
`published_at` is served from that date with no write at that moment
(`PublishedQuerySet.published` needs both; `is_published` defaults to
false, so a draft stays hidden whatever its date), so no `post_save` purges anything.
`src/core/publication.py: release_due_publications` notices: the beat entry
`release-due-publications` (`src/settings/schedule.py`, `SCHEDULE_PRESETS["every_minute"]`)
fans out per store (`tenant.tasks.fanout_release_due_publications`, then
`src/core/tasks.py: release_due_publications_task`), and each run finds the
published rows whose date fell in `(cursor, now]` and were not saved on or
after it (`updated_at < published_at`). For each it sends `went_live`, which
reindexes the post's translations in Meilisearch (`src/blog/signals.py`; a
post's `meili_filter` keeps it out until then), queues the page for
IndexNow when the store has `INDEXNOW_ENABLED` on and the row is a blog
post or a product (`src/indexnow/signals.py: _queue_went_live`) and queues the page builder's pages that
list it (`src/builder/data_purge.py: post_went_live`). That last queue is
written after the commit by `record`, which logs "could not be queued for
a purge" and drops the documents on an error, so it never fails the run:
those pages keep their copy until their cache expires. It then purges every surface whose
`invalidated_by` names the model (`blog` and `sitemap_seo` for a post)
through `CacheService.purge` directly, not the batched queue, so a failed
purge fails the run. The window is a durable per-store cursor
(`src/core/sweeps.py`, sweep `publication-go-live`) that moves only after the
work ran, so a failed run repeats its window; a store's first run looks
back one day (`FIRST_WINDOW`). A scheduled post therefore reaches the
pages, search and the feeds within about a minute of its date, and, with
IndexNow on, the first half-hourly submission after the sweep queued it.

## Layer 4: media-stream image cache

The media service keeps processed images in memory and Redis under the
namespace `image:{tenantSchema}`, and keeps every rendition in a
Cloudflare R2 bucket (S3 API, EU jurisdiction) that every replica shares, so a
restart or a deploy loses nothing; Redis is full by design and evicts, so it
cannot be the durable copy. Every call to the bucket has a deadline and fails
to a miss or to serving the image uncached, so an outage of the bucket costs a
request an encode, never a broken image. What is stored is a finite set of
presets, and the renditions of an upload are made ahead of time (see
[Media stream reference: renditions](/media/reference/renditions)).

**Profile photos are the exception** (`uploads/users/`). They are never in the
bucket, and media-stream hands out a copy of one for five minutes at most,
counted from when it asked for the original (`PROFILE_PHOTO_LIFETIME_MS`,
`src/MediaStream/common/constants/profile-photo.constant.ts`), whichever tier
holds it. That is what makes a removed photo disappear without a flush: Django
deletes the file, waits ten minutes and purges its images from Cloudflare (see
[the Cloudflare edge copy](#the-cloudflare-edge-copy)). A longer lifetime is
raised in Django first. Cloudflare keeps a photo for an hour at most
(`PROFILE_PHOTO_CACHE_SECONDS` in the same file), other images for 360 days.

Django's
`PROTECTED_FRAGMENTS` includes `image:` so a surface purge never touches
it. The flush is per tenant: `POST /admin/cache/flush-tenant` with body
`{"tenantSchema": "<schema>"}` and the `x-internal-secret` header
(`src/MediaStream/Cache/controllers/admin-cache.controller.ts`, guarded by
`InternalSecretGuard`, secret `INTERNAL_ADMIN_SECRET`). It invalidates
every cache layer and deletes the tenant's objects from the rendition store
(the R2 bucket, prefix `{schema}/`), because the store is read directly and
would otherwise resurrect the entry.
Django calls it from `src/tenant/media_flush.py` through
`tenant.tasks.flush_tenant_media_task`, using `MEDIA_STREAM_INTERNAL_URL`
and `MEDIA_STREAM_INTERNAL_SECRET`; suspending a tenant
(`src/tenant/lifecycle.py: suspend_tenant`) and destroying one (`destroy_tenant`)
queue it, and so does reactivating one (`activate_tenant`). Django waits up to
five minutes for the answer: the sweep of a large store takes over a minute, and
Cloudflare is purged only after it. Do it by hand
([Running `manage.py`](/operations/deploying#running-manage-py)):

```bash
uv run -q scripts/manage-pod.py production shell -c \
  "from tenant.media_flush import flush_tenant_media; print(flush_tenant_media('<schema>'))"
```

The flush reaches **every replica**. The memory tier is private to a pod,
and the request lands on one pod through the Service, so the pod that
takes it flushes itself and publishes the tenant on the Redis channel
`mediastream:tenant-flush:{REDIS_DB}`; every other pod flushes itself the
same way (`Cache/services/tenant-flush.service.ts`). The response carries
`broadcastReceivers`, the number of pods that got the message: the replica
count when healthy. Pub/sub is fire-and-forget, so a pod that is down or
reconnecting at that moment misses it.

Each pod clears its tiers **bottom-up**: the store, then Redis, then memory. A
tier can only be refilled from the tiers below it (memory from Redis, both
from the store), so a request arriving mid-flush cannot copy a stale entry into
a tier that is already done. Before each tier the pod advances a
per-tenant epoch (`TenantCacheEpochs`); a request records the epoch when
it starts, and every write that could put an entry back (the processed
result, a store-hit backfill, the Redis-to-memory backfill)
is skipped when the epoch has moved and removed again when it moves during
the write. A request already running still answers with its own result,
and a request that starts after the flush never joins work that began
before it (the epoch is part of the deduplication key). The 5-minute
negative cache is not covered.

A tier that could not be cleared (Redis unreachable, a store listing or
delete that failed, or a tenant feed that could not be read) answers **503
`TENANT_FLUSH_INCOMPLETE`**, after the remaining tiers and the broadcast,
so the Celery task retries.

**media-stream refuses a suspended store.** Django's internal tenant feed
(`src/tenant/internal.py: build_domains_payload`) lists the suspended stores in
`suspendedSchemas`, by `SuspendedTenantMiddleware`'s rule (`is_active`).
media-stream refuses an image of one before reading any cache tier: **503**
`TENANT_SUSPENDED` with `Cache-Control: no-store`, logged at WARN,
`outcome=suspended` (`TenantSuspendedError`). Django queues the flush after
the suspension commits (`dispatch_on_commit`), and every replica re-reads
the feed when the flush reaches it, before clearing its tiers, so the
refusal applies at once. Between flushes the feed is polled every
`TENANT_DOMAINS_REFRESH_INTERVAL_MS` (5 minutes); refreshes run in order and
a failed one retries from 1 s, doubling up to the poll interval. It is a
deny list, so a feed media-stream cannot read refuses nothing.

**No original is served as uploaded.** They live in `MEDIA_ROOT/{schema}`,
and only media-stream reads them, in-cluster from `static-svc` with
`Host: static-svc`. A public request for one reaches the static nginx
through a static host (`static.grooveshop.space`, `static.webside.gr`, a
`static-staging.` twin or a store's own `static.<domain>`) and is answered
**301** to the media-stream URL of the same image on the matching assets
host, full size (`…/0/0/inside/center/transparent/0/90.{format}`), so an
old link (a pin, an image search result, rich text) keeps working and a
suspended store's images are refused there; anything under `/media` that
media-stream does not serve as an image is 404 in public
(grooveshop-infrastructure `grooveshop-infrastructure/manifests/app-constructs/grooveshop/base/static.yaml`). A suspension therefore
moves no file: refusing the store is media-stream's job, and the flush only
drops cached copies. Reactivating flushes and purges again, which makes
media-stream serve the store at once and drops what was cached while it
was away. Destroying a tenant erases its uploads (`purge_tenant_files`).

### The Cloudflare edge copy

Cloudflare keeps each processed image for a year (`s-maxage` 360 days, no
`Cache-Tag`; a profile photo for an hour), so flushing media-stream alone
leaves the edge copies of a suspended or destroyed tenant's images in place. The same Celery task purges
the edge **after** the flush, never before, because a purge that ran
first would let the edge refetch images media-stream still holds. It
purges by URL prefix (`src/core/cache/edge.py: tenant_media_purges`,
`purge_media`): the processed images at
`{assets-host}/media_stream-image/media/{schema}/`. A static host is not
purged: it serves no original in public, so the edge holds only redirects
there. The shared assets host (`MEDIA_STREAM_BASE_URL`) and any white-label
assets host on a platform hostname go to the platform zone; a tenant's own
assets host goes to its own zone. A prefix purge reaches images cached before the
purge existed. The plan is read while the tenant row exists, so
`destroy_tenant` builds it before the row is deleted; an own-zone entry
carries the zone's token encrypted under the database's key ring
(`token_ciphertext`, `FIELD_ENCRYPTION_KEYS`), never in clear. When the
purge runs it uses the tenant's current token while the row exists (so a
token rotated after planning still works) and the planned ciphertext only
once a destroy has removed the row. A token that no longer decrypts is
logged with the prefixes for a manual purge and skipped; any other failure
retries with the task. By hand
([Running `manage.py`](/operations/deploying#running-manage-py)), for a tenant that still
exists:

```bash
uv run -q scripts/manage-pod.py production shell -c \
  "from core.cache import edge; from tenant.models import Tenant; t = Tenant.objects.get(schema_name='<schema>'); edge.purge_media(t.schema_name, edge.tenant_media_purges(t))"
```

**A removed profile photo** (its account was deleted, or it was replaced) is
purged by the prefix of its own file
(`src/core/cache/edge.py: purge_media_files`), ten minutes after the file went:
the five a media-stream copy can live, and five of margin for the clocks of the
two services. `user.tasks.remove_profile_photos` deletes the file, right after
an erasure and daily in every store, and queues
`user.tasks.purge_profile_photo_images` for the purge, half a minute past the ten
(`PURGE_RUN_DELAY`). `user.PhotoRemoval` holds one row for each photo until
Cloudflare purged it. `purge_from` is empty while the file is still there, so a
row that stays for more than a day is a file that could not be deleted (empty) or
a purge that keeps failing (set); the task logs an error for each. A
worker of a release that does not know the purge task drops its message, and the
photo waits for the daily run. Rolling back: Django first, media-stream only
once that rollout has finished (`docs/gdpr-erasure.md` in grooveshop-django-api).

Cloudflare's Free plan allows five prefix purges a minute per account;
one suspend or destroy sends one request per zone.

## Layer 5: agent gateway feeds

The Go gateway caches the generated catalogue feeds per tenant.
`src/core/cache/gateway.py: invalidate_feeds()` posts to
`AGENT_GATEWAY_INTERNAL_URL` + `/internal/feeds/invalidate` with
`AGENT_GATEWAY_INTERNAL_SECRET`; `CacheService._purge_surface` calls it for
every surface flagged `invalidates_gateway_feeds`, so a product purge also
drops the feeds. There is no dry-run for this step. The gateway drops both
cached documents and the store's failure mark, and bumps a counter so a sweep
already running cannot write pre-change data back as fresh. After a failed
sweep the gateway waits a minute before the next, unless an invalidation
arrives first. See [Agentic commerce](/flows/agentic-commerce#catalog-feeds).

## Layer 6: Meilisearch

Not a cache in the TTL sense, but a copy that drifts. `IndexMixin` signals
update documents on save through `src/meili/tasks.py`; a bulk change, a
`MeiliMeta` edit or a restore needs a resync:

```bash
manage.py meilisearch_sync_all_indexes --all-tenants
manage.py meilisearch_sync_index product.ProductTranslation
manage.py meilisearch_apply_settings --all-tenants   # also run by the PreSync hook
```

The daily `sync-meilisearch-indexes` beat entry fans out over tenants.
Command reference:
[Meilisearch management commands](/django/reference/search/management-commands).

## Cloudflare

Cloudflare caches the storefront's pages as well as its hashed `/_nuxt`
assets, but only the pages Nitro served from its own page cache: the
storefront adds `Cloudflare-CDN-Cache-Control: max-age=60,
stale-while-revalidate=86400` and `Cache-Tag: storefront-html,
storefront-html-<schema>` to those (`server/plugins/edge-cache.ts`), and a
`storefront pages` Cache Rule per zone makes them eligible and follows the
header. Every other HTML page or `_payload.json` that is not a redirect,
an error included, gets `Cache-Control: private, no-store`
(`server/utils/edgeCache.ts: isPrivatePageResponse`), so the cart,
checkout, account pages and a 404 or 5xx are never stored, whatever a
Cache Rule's path list says. Cacheable pages get `Cache-Control: no-cache`
for browsers, which revalidate against the edge.

Two purges keep the edge honest (`src/core/cache/edge.py`):

- **After an edit.** When `CacheService` purges a surface with page
  renders, it queues one purge of the store's tag, about 30 seconds later,
  so a burst of saves costs one request — Cloudflare's Free plan allows
  five a minute per account. On the public schema it purges every store.
- **After a storefront deploy.** The `backend-edge-purge` PostSync hook
  runs `manage.py purge_edge_cache`, which purges the `storefront-html` tag
  from every zone: an edge copy from the previous build
  points at `/_nuxt` chunks the new pods no longer serve. It purges only
  when the storefront tag moved: it records the tag it purged for in the
  `storefront-rollout-state` ConfigMap (key `edgePurgedStorefront`) after
  a successful purge and does nothing while the tag is the same. A Django,
  gateway or docs release changes no page Nitro holds, so the edge would
  only refetch the same HTML while the backend restarts. A failed purge is
  retried by the next sync; a rollback purges too. A Django release that
  changes what pages show without a data write (a price rule, a
  serializer) is not purged by its deploy: purge it from the tenant
  admin's Cache tool, which purges Nitro and then the edge.

The platform zone (`*.grooveshop.space`) is purged with the platform's
token (`CLOUDFLARE_PLATFORM_*` settings); a store on its own domain in its
own Cloudflare account carries its zone ID and a Cache-Purge-only token on
its Tenant row. The rule's definition, and why it lists paths instead of
excluding them, are in the infrastructure repo's
`grooveshop-infrastructure/docs/cloudflare-zone-settings.md`.

**Speed Brain must stay off** on every zone. It answers
`Sec-Purpose: prefetch` requests for non-cacheable content with an
edge-generated 503, which showed up as dozens of `/_nuxt` 503s in
PageSpeed runs while Traefik's counters never moved.

## Symptom to layer to command

| Symptom | Layer | Purge |
|---|---|---|
| Admin edit not visible in an API response (`/api/v1/...`) | Django `CustomCache` | Admin Cache tool for the surface, or `manage.py clear_cache <surface>` |
| Seeded promotions or bulk-updated rows not visible | Django, signals bypassed | `CacheService.purge(["promotions"])` or `clear_cache promotions` |
| Whole storefront 404 "Store not found" after a Django deploy that touched `TenantConfigSerializer` | Django `global:tenant_resolve` | fixed by shape keying; if still on an older tag, `clear_cache --prefixes global:tenant_resolve` |
| Old HTML right after a green storefront deploy | Cloudflare, if the `backend-edge-purge` hook failed (Nitro has a namespace per build) | the hook's log; rerun `manage.py purge_edge_cache` ([Running `manage.py`](/operations/deploying#running-manage-py)) |
| Edit visible with `?cb=1` but not on the plain URL for over a minute | Cloudflare, the store's tag purge failed | Celery log for `purge_edge_cache_task`; the store's Cloudflare credentials |
| Content edit not visible on a rendered page after ~40 s | Nitro `nitro:routes:` (the edit bypassed signals, or its model is not in the surface's `invalidated_by`) | the surface's Cache tool purge from the tenant admin (`page_config` for a content page, `builder` for a page or a menu), or the purge endpoint with `*routes*` |
| A published page or menu not showing | Nitro `builderPageDocument` (a page) or `builderChrome` (the menus): the release's purge failed | `clear_cache builder` |
| A switched-off feature still on a page | Nitro `nitro:routes:` or the pod's tenant config; after a plan-flag change, until `STOREFRONT_TENANT_CACHE_SECONDS` has passed | `clear_cache store_pages` (sends `tenantConfig: true`, so it also moves the store's epoch) |
| One API route returns pre-edit data | Nitro `nitro:handlers:<name>` | purge endpoint with `*<handlerName>*` |
| Replaced product image still served | media-stream `image:{schema}` | `flush-tenant` with the internal secret |
| Google/Meta/TikTok feed stale | gateway feeds | `clear_cache products` (calls `invalidate_feeds`) |
| Product missing or stale in search | Meilisearch | `meilisearch_sync_index` for the model |
| `/_nuxt` 503s only in PageSpeed | Cloudflare Speed Brain | dashboard: Speed Brain off, `_nuxt` cache rule eligible |
| A post missing from or stale in `/rss.xml` or `/blog/rss.xml` | Nitro `nitro:functions:rss*`, or the edge copy of the feed | `clear_cache sitemap_seo` (purges the functions and queues the store's edge purge) |
| A scheduled post not live a few minutes after its date | not saved with `is_published` (a draft never goes live), or the go-live sweep failed | the post's **Is Published**; Celery log for `release_due_publications_task`, whose run repeats its window once it succeeds |
| A post live everywhere but missing from a page-builder list (a blog post grid or list) | the builder purge was not queued (`src/builder/data_purge.py: record` logged "could not be queued for a purge"); the sweep does not retry it | Django log for that message; `clear_cache builder` |
| `/sitemap.xml` answers 503 | a read the sitemap needs failed, and the last good sitemap is a day old or was purged | Django's health; the crawler retries after `Retry-After` |
| `/sitemap.xml` answers 503 at every build, with `sitemap-too-large` in the storefront's log | the file is past what one may hold | `grooveshop-infrastructure/docs/sitemap-size.md` |
| Purge reports 0 keys | wrong pattern | `dryRun: true` with `*` to see the real key shapes |

## Invariants

- Every Django key carries the schema prefix or the `global:` marker
  (`src/tenant/cache.py`).
- Protected fragments are filtered after SCAN, never before
  (`src/core/cache/service.py`, `src/core/cache/protected.py`).
- A tenant-host purge passes its primary domain as `host`; only the
  platform host purges globally (`src/core/cache/nuxt.py`). On the Nuxt side
  the host is matched per key family, never as a substring
  (`server/utils/cacheKey.ts: cacheKeyBelongsToHost`).
- The Nitro cache is namespaced by build id (`server/plugins/storage.ts`);
  a Nitro purge is merchant-time invalidation, never a deploy step. The
  Cloudflare edge is the opposite: a deploy purges it.
- Only a response carrying `Cloudflare-CDN-Cache-Control` is stored at the
  edge, and only a Nitro page-cache response carries it
  (`server/utils/edgeCache.ts`). Never `s-maxage` there: it disables the
  edge's stale-while-revalidate.
- The page builder caches a page's published document in the Nitro function
  `builderPageDocument` and the menus in the handler `builderChrome`. The
  `builder` surface purges both (`src/builder/cache_surfaces.py`), with
  `builderDataTargets` and `builderDataMedia`, what links and images resolve
  to. The page route itself is not cached.
- Purge tokens and internal secrets never leave the cluster; run purges
  from inside a pod.

## Source

| File | Role |
|---|---|
| `grooveshop-django-api/src/core/cache_backend.py` | `CustomCache`, resilience options, SCAN helpers |
| `grooveshop-django-api/src/core/session_store.py` | Sessions, in the database alone |
| `grooveshop-django-api/src/core/cache/backends.py`, `src/core/tasks.py` (`fanout_queue_owed_cache_purges`, `add_purge_names_task`) | What a failed purge means for the next one; the sweep, and the edit saved while Redis is away |
| `grooveshop-django-api/src/tenant/cache.py`, `src/tenant/signals.py`, `src/tenant/models/tenant.py` | `make_tenant_key`, `tenant_resolve_key`, `tenant_domains_key`, `bump_cache_generation`, `Tenant.cache_generation` |
| `grooveshop-django-api/src/core/cache/registry.py`, `surfaces.py`, `service.py`, `invalidation.py`, `protected.py`, `nuxt.py`, `gateway.py`, `models.py` | Surface registry, purge service, signal wiring, Nuxt and gateway clients, `CachePurgeLog` |
| `grooveshop-django-api/src/country/cache_surfaces.py`, `src/shipping/cache_surfaces.py`, `src/loyalty/cache_surfaces.py`, `src/texts/cache_surfaces.py` | The countries and regions, shipping, loyalty tiers and store texts surfaces, and the models that invalidate them |
| `grooveshop-django-api/src/blog/cache_surfaces.py`, `src/product/cache_surfaces.py`, `src/user/serializers/account.py` (`UserPublicSerializer`) | The surfaces that show an account's public identity, and what it is |
| `grooveshop-django-api/src/admin/admin.py`, `src/admin/system.py` | Cache tool and purge log admin |
| `grooveshop-django-api/src/core/management/commands/clear_cache.py` | Command |
| `grooveshop-django-api/src/core/cache/edge.py`, `src/core/tasks.py` (`purge_edge_cache_task`), `src/core/management/commands/purge_edge_cache.py` | Cloudflare purge by tag, per edit and per deploy; by prefix for a tenant's media (`tenant_media_purges`, `purge_media`) |
| `grooveshop-storefront-ui-node-nuxt/server/plugins/edge-cache.ts`, `server/utils/edgeCache.ts` | Edge directive and cache tags |
| `grooveshop-infrastructure/manifests/app-constructs/grooveshop/prepare-helm/templates/edge-purge-job.yaml` | Post-deploy purge hook, once per storefront tag |
| `grooveshop-infrastructure/manifests/app-constructs/grooveshop/storefront-warm-helm/templates/warm.yaml`, `grooveshop-storefront-ui-node-nuxt/scripts/warm-cache.mjs` | Post-deploy warm-up, once per storefront build, beside the sync |
| `grooveshop-infrastructure/scripts/promote.py` | Prints the warm-up's latest line, with its time, after a promote that moves the storefront; never waits for it |
| `grooveshop-storefront-ui-node-nuxt/server/handlers/custom-page.ts` | Nitro page cache for custom pages |
| `grooveshop-storefront-ui-node-nuxt/server/handlers/rss-feed.ts`, `server/utils/rssFeed.ts`, `shared/constants/feeds.ts` | The RSS feeds, their `rss:*` cached functions and edge headers |
| `grooveshop-storefront-ui-node-nuxt/server/plugins/sitemap-store-urls.ts`, `server/utils/sitemapStoreUrls.ts`, `server/utils/sitemapIncomplete.ts`, `server/plugins/sitemap-tenant-gate.ts`, `server/plugins/sitemap-limits.ts`, `server/utils/sitemapLimits.ts` | The sitemap's store URLs; an incomplete sitemap, or one too large for a file, answers 503 and is cached nowhere |
| `grooveshop-django-api/src/core/models.py` (`PublishableModel`, `PublishedQuerySet`) | What counts as published: `is_published` and a past `published_at` |
| `grooveshop-django-api/src/builder/cache_surfaces.py`, `grooveshop-storefront-ui-node-nuxt/server/utils/builderPageDocument.ts`, `server/api/builder/navigation.get.ts` | The `builder` surface, and the page document and menus it purges |
| `grooveshop-storefront-ui-node-nuxt/server/utils/queryCacheKey.ts` | `queryCacheKey`: a cached list's key from every parameter it forwards |
| `grooveshop-django-api/src/product/availability.py`, `src/builder/data_purge.py`, `src/core/cache/invalidation.py` (`register_significant_save`), `src/core/cache/service.py` (`_documents_last`) | The stock-flip rule shared by the surfaces and the builder purge |
| `grooveshop-storefront-ui-node-nuxt/server/utils/builderDocumentPurge.ts`, `server/api/admin/cache/purge.post.ts`, `server/plugins/builder-render-epoch.ts` | `builderRecordDataMatchers`, `moveBuilderEpoch` and `builderDocumentMatchers`, run in order; a render the epoch overtook answers `no-store` |
| `grooveshop-django-api/src/blog/page_purge.py`, `src/core/cache/queue.py`, `src/core/cache/invalidation.py` (`register_exact_save`) | Which blog pages show a post, and the queue that names them to the purge |
| `grooveshop-django-api/src/core/publication.py`, `src/core/sweeps.py`, `src/core/tasks.py` (`release_due_publications_task`), `src/blog/signals.py`, `src/indexnow/signals.py`, `src/builder/data_purge.py` | The go-live sweep and what `went_live` triggers |
| `grooveshop-django-api/src/tenant/media_flush.py`, `src/tenant/tasks.py` | Media flush |
| `grooveshop-django-api/src/tenant/lifecycle.py` (`suspend_tenant`, `activate_tenant`), `grooveshop-django-api/src/tenant/offboarding.py` (`purge_tenant_files`) | The flush and purge a suspension and a reactivation queue; erasing the uploads on destroy |
| `grooveshop-infrastructure/manifests/app-constructs/grooveshop/base/static.yaml` | Originals served only to media-stream; public requests redirected to it |
| `grooveshop-django-api/src/urls/__init__.py` | Dev/CI media route, which refuses dot-segment paths like the static nginx |
| `grooveshop-django-api/src/settings/schedule.py` | `CELERY_BEAT_SCHEDULE`, `SCHEDULE_PRESETS["every_minute"]` for `release-due-publications` |
| `grooveshop-django-api/src/settings/cache.py` | `CACHES`, `NUXT_INTERNAL_BASE_URL`, `NUXT_CACHE_PURGE_TOKEN`, `STOREFRONT_TENANT_CACHE_SECONDS`, `CLOUDFLARE_PLATFORM_*` |
| `grooveshop-django-api/src/tenant/switches.py`, `src/tenant/features.py`, `src/core/tasks.py` (`purge_store_pages_task`) | The purge a feature switch triggers |
| `grooveshop-storefront-ui-node-nuxt/server/utils/tenant.ts` | The storefront's in-memory copy of the resolve payload; `invalidateTenantConfigs`, `tenantConfigEpoch`, `EPOCH_CHECK_MS` |
| `grooveshop-storefront-ui-node-nuxt/server/utils/cacheKey.ts` | `tenantCacheKey` (ends with the epoch), `cacheKeyBelongsToHost` |
| `grooveshop-storefront-ui-node-nuxt/server/middleware/1.tenant-epoch.ts` | Stamps `x-tenant-epoch` for the page cache's `varies` |
| `grooveshop-storefront-ui-node-nuxt/server/api/admin/cache/purge.post.ts` | Nitro purge endpoint, `tenantConfig` |
| `grooveshop-storefront-ui-node-nuxt/nuxt.config.ts`, `shared/constants/prerender.ts` | SWR route rules, `CACHED_PAGE_VARIES` |
| `grooveshop-django-api/src/core/cache/registry.py`, `src/core/cache/nuxt.py`, `src/core/cache/service.py` | `CacheSurface.invalidates_tenant_config`, `request_purge(..., tenant_config=)` |
| `grooveshop-media-stream/src/MediaStream/Cache/controllers/admin-cache.controller.ts` | `flush-tenant` |
| `grooveshop-django-api/src/user/services/photo_removal.py` | A removed profile photo: its file and its edge purge |
| `grooveshop-media-stream/src/MediaStream/common/utils/profile-photo.util.ts` | What counts as a profile photo, and how long a copy of one may be handed out |
| `grooveshop-django-api/src/meili/management/commands/` | Meilisearch commands |
| `grooveshop-infrastructure/manifests/app-constructs/grooveshop/base/backend-config.yaml` | Internal service URLs |
