---
title: Architecture
description: The service map, the request path from browser to database, the OpenAPI contract, image URLs, the caching layers and the ports.
---

# Architecture

Five services, one database, one Redis. The storefront never talks to the
database and the browser never talks to Django directly for page data: the
Nuxt server proxies every `/api/...` call, validates it, and forwards it to
Django with the tenant's host attached. The agent gateway is a second
front door to the same Django API for machines instead of browsers.

## Service map

Requests:

```mermaid
flowchart TD
  Browser --> Nuxt["Nuxt SSR :3000"]
  Browser -- "images" --> Media["Media stream :3003"]
  Browser -- "map tiles" --> Maps["Tile server :8080"]
  Browser -- "ws/<br/>notifications" --> Django
  Agents["AI agents"] --> Gateway["Agent gateway :8080"]
  Nuxt -- "/api/v1 with<br/>X-Forwarded-Host" --> Django["Django API :8000"]
  Gateway -- "/api/v1 with<br/>X-Forwarded-Host" --> Django
  Media -- "upstream<br/>fetch" --> Static["Static nginx /<br/>Django media"]
  Django -- "order events,<br/>feed invalidation" --> Gateway
  Django -- "cache<br/>purge" --> Nuxt
```

Data stores and workers:

```mermaid
flowchart TD
  Django["Django API :8000"] --> PG[(PostgreSQL)]
  Django --> Redis[(Redis)]
  Django --> Meili[(Meilisearch)]
  Django --> MQ[(RabbitMQ)]
  MQ --> Celery["Celery workers and beat"]
  Celery --> PG
  Celery --> Redis
  Nuxt["Nuxt SSR"] --> Redis
  Media["Media stream"] --> Redis
  Gateway["Agent gateway"] --> GatewayRedis[("Gateway Redis, own instance")]
```

- The storefront and the gateway share the tenant's domain: Traefik
  path-routes `/mcp`, `/.well-known/ucp`, `/.well-known/ard.json`,
  `/.well-known/ai-catalog.json`, `/acp`, `/feeds` and `/chat` to
  the gateway and everything else to Nuxt
  (`grooveshop-infrastructure/.../overlays/production/tenants/TEMPLATE/ingress.yaml`).
  The page editor's assistant, `POST /builder/assistant`, is not routed: only
  the storefront's server calls it, inside the cluster
  ([The page editor's assistant](/flows/staff-mcp#the-page-editor-s-assistant)).
- The API host (`api.<tenant domain>`) goes straight to Django; the asset
  hosts go to the media stream and the static nginx; `maps.grooveshop.space`
  goes to the tile server (`pmtiles serve` over a Protomaps extract), which
  every storefront map reads ([Maps](/operations/maps)).
- Redis is one instance with separate logical databases: Django cache,
  the Nuxt Nitro cache (`NUXT_REDIS_DB` in `frontend-config.yaml`), the
  media stream. The agent gateway is not one of them: it has its own Redis
  (`redis-gateway.yaml`).

## Request paths

### Browser to Django through Nuxt

Client code calls `/api/...` on the Nuxt server. Every server route follows
the same four steps (`grooveshop-storefront-ui-node-nuxt/.claude/rules/server-routes.md`,
example `server/api/products/index.get.ts`):

1. Validate the input with the generated Zod schema
   (`getValidatedQuery(event, zListProductQuery.parse)`).
2. `$fetch` the Django URL built from `runtimeConfig.apiBaseUrl` with
   `createHeaders(sessionToken, accessToken)`.
3. `parseDataAs(response, zListProductResponse)` to validate the response.
4. `handleError(error)` in the catch, which always throws.

`createHeaders` (`server/utils/auth.ts`) adds what Django needs to behave
as if the browser had called it directly:

| Header | Why |
|---|---|
| `X-Forwarded-Proto: https` | `SECURE_PROXY_SSL_HEADER` in `src/settings/security.py`; without it `SECURE_SSL_REDIRECT` answers 301 to the public host and the fetch leaves the cluster |
| `X-Forwarded-Host: <request host>` | `USE_X_FORWARDED_HOST` is mandatory in production (`src/settings/env.py` raises otherwise); django-tenants resolves the schema from it and DRF builds pagination links from it |
| `X-Real-IP` | The visitor's IP, from Cloudflare's `CF-Connecting-IP`. Django believes it only together with a correct `X-Origin-Verify`, which is relayed alongside (`src/core/client_ip.py`: `edge_client_ip`); without it, limits key on the peer Traefik saw (`client_ip_or_peer`) |
| `X-Language` | The page's locale (`event.context.locale`); Django answers in it on `/api/` and `/_allauth/` (`src/core/middleware/locale.py`) — see Multi-tenancy → Request language |
| `Authorization: Bearer <knox token>` | The customer's API token from the Nuxt session |

Every Django call goes through `useBackendFetch(event)`
(`server/utils/backendFetch.ts`), a `$fetch` instance that resolves these
headers from the request. There is no global `$fetch` patch; it was removed so
the server ports to Nuxt 5's Nitro v3, which has no global `$fetch`. A cached
function has no request, so it uses
`backendFetchFor({ tenantHost, locale })` with the store host and locale it is
keyed by (`server/utils/api.ts: createCachedFetcher`).

Inside the cluster the Nuxt pod dials `http://backend-service` (the
Kubernetes Service), not the public API host (`frontend-config.yaml:
NUXT_API_BASE_URL`).

### Agent to Django through the gateway

The gateway resolves the tenant from the **real** `Host` header only, then
calls Django with `X-Forwarded-Host: <tenant domain>` and
`X-Forwarded-Proto: https` (`grooveshop-agent-gateway/internal/django`,
`internal/tenant/middleware.go`). Catalogue, cart and checkout calls are
anonymous; only `/api/v1/agent/*` forwards the agent's bearer.

### Browser to Django directly

Two things bypass Nuxt: the notifications WebSocket at `ws/notifications/`
(`grooveshop-django-api/src/asgi/__init__.py`) and the allauth social-login
redirect. Both dial the tenant's own API host (`TenantConfig.apiDomain`),
never the platform host.

### Background work

Celery workers consume the `celery` and `meilisearch` queues from RabbitMQ;
beat schedules the periodic tasks defined in `src/settings/schedule.py:
get_celery_beat_schedule`. Tasks are tenant-aware through `TenantTask`
(`grooveshop-django-api/src/tenant/celery.py`), which binds the schema the task
was dispatched from. Django pushes order events and feed invalidations to
the gateway's `/internal/*` routes with a shared secret, and purges the
Nuxt SSR cache through `/api/admin/cache/purge` with
`NUXT_CACHE_PURGE_TOKEN` (`grooveshop-django-api/src/core/cache/nuxt.py`).

## The OpenAPI contract

```mermaid
flowchart TD
  A["Django serializers and views"] -- "manage.py spectacular" --> B["schema.yml"]
  B -- "pnpm generate:schema" --> C["openapi/schema.json"]
  C -- "pnpm openapi-ts" --> D["shared/openapi/types.gen.ts and zod.gen.ts"]
  C -- "pnpm sync:schema" --> E["openapi/schema.yml and root schema.yml"]
```

- drf-spectacular generates the schema with the camel-case post-processing
  hook, so the contract is camelCase like the wire format
  (`src/settings/api.py: SPECTACULAR_SETTINGS`).
- `openapi-ts.config.ts` in the Nuxt repo emits TypeScript types and Zod
  schemas (requests, responses, definitions) into `shared/openapi/`. Nothing
  in that directory is hand-edited.
- `pnpm sync:schema` rewrites the two derived YAML copies; CI fails if they
  drift (`scripts/sync-schema-yml.mjs`).
- Always regenerate from a local Django, never from production: a field
  that production has not shipped yet would make the generated Zod schema
  reject every live response.

The full procedure is in [OpenAPI contract](/django/openapi-contract).

## Image URLs

Django stores uploads under `media/{schema}/uploads/...`, so the tenant is
in the path (`grooveshop-django-api` model helpers such as
`image_to_media_path`). Every new public upload is stored as
`<readable part>-<32 random hex digits><extension>`
(`grooveshop-django-api/src/core/utils/files.py: unique_upload_name`), so a name
freed by a deletion is never given to the next file called the same, whose
address would show the old picture from every cache that still holds it. Files
stored before that keep their names, and the demo store's images keep theirs
because the store finds them by name. The storefront's `mediaStream` image provider
(`app/providers/media-stream.ts`) appends the processing parameters:

```
/{src}/{width}/{height}/{fit}/{position}/{background}/{trimThreshold}/{quality}.{format}
```

The media stream matches that against its `UPLOADED_MEDIA` route
(`grooveshop-media-stream/src/MediaStream/API/config/image-sources.config.ts`),
validates every segment, fetches the original from `BACKEND_URL`, processes
it with Sharp and caches the result. The origin is the platform assets host
unless the tenant has a white-label `assets.<domain>` row, in which case
`TenantConfig.assetsDomain` wins (`app/composables/useMediaStreamImage.ts`).
There is no job queue: every request is processed synchronously, with
admission control and per-resource deduplication.

## Caching layers

| Layer | Store | Key shape | Notes |
|---|---|---|---|
| Django cache | Redis via `src/core/cache_backend.py: CustomCache` | `{schema}:{prefix}:{version}:{key}` from `src/tenant/cache.py: make_tenant_key` (registered as `KEY_FUNCTION`) | A `global:` key prefix opts out of schema scoping for families like `tenant_resolve`, which any schema reads |
| Tenant resolve | Django cache, 1 hour | `global:tenant_resolve:{shape}:{tenant pk}.{generation}:{domain}` | The shape fingerprint of `TenantConfigSerializer` is part of the key, so adding a field never serves a stale shape; `Tenant.cache_generation` is bumped by every write the payload depends on, so invalidation never relies on a Redis delete |
| Nuxt tenant config | Process memory, 5 minutes, dropped early when the store's epoch moves | host | `server/utils/tenant.ts`; negative results are never cached. Each pod re-reads the store's tenant-config epoch from the shared cache storage at most every 5 s (`EPOCH_CHECK_MS`); a purge sent with `tenantConfig: true` moves it (`invalidateTenantConfigs`) |
| Nuxt route cache | Nitro cache in Redis | `tenantCacheKey(event, ...)` from `server/utils/cacheKey.ts`: `host__locale__key__e<epoch>` | Every tenant-specific `defineCachedEventHandler` must use it; the locale keeps an English entry from being served to a Greek page, the epoch keeps an entry rendered from an old tenant config from being read after a purge, and the key carries a hash because Nitro strips punctuation |
| Nuxt SWR pages | Nitro cache | `varies: ['host', 'x-device-class', 'x-tenant-epoch']` (`CACHED_PAGE_VARIES`) | Homepage, brand pages, blog and catalogue families (`nuxt.config.ts: routeRules`, `shared/constants/prerender.ts`); cached HTML is rendered anonymously by contract |
| Gateway tenant config | Process memory 5 min, then the gateway's Redis `ag:tenant:<version>:{host}`, then Django | host | Singleflight, negative cache, stale-if-error; credentials stay in memory (`internal/tenant`) |
| Gateway feeds and sessions | The gateway's own Redis (`redis-gateway`, no eviction) | `ag:{schema}:...` | Feeds have fresh and stale TTLs; checkout sessions expire after half an hour when open or canceled without an order, a day after an order was placed; order links a year. It is state, not cache: [The gateway's own Redis](/flows/agentic-commerce#the-gateway-s-own-redis) |
| Media stream | Memory, then Redis, then the rendition store (an R2 bucket) | `image:{schema}:…` from `Cache/utils/cache-namespace.util.ts: imageNamespace` | Per-tenant flush via `POST /admin/cache/flush-tenant` with the internal secret. Profile photos: memory and Redis only, five minutes |

Purging procedures are in [Caches & purging](/operations/caches).

## Ports

| Service | Container port | In-cluster Service | Local dev |
|---|---|---|---|
| Django API | 8000 | `backend-service:80` | `PYTHONPATH=src uv run uvicorn asgi:application --reload` |
| Nuxt storefront | 3000 | `frontend-nuxt-service:80` | `pnpm dev` |
| Media stream | 3003 | `media-stream-service:80` | `pnpm run dev` |
| Agent gateway | 8080 | `agent-gateway-service:80` | `go run ./cmd/gateway` |
| Static nginx | 80 | `static-svc:80` | — |
| Tile server | 8080 | `maps-tiles-svc:80` | `pmtiles serve` on an extract |
| Meilisearch | 7700 | `app-grooveshop-meilisearch:7700` | compose |
| Flower | 5555 | `celery-flower-service:80` | compose |

## Invariants

- The browser never receives a Django URL for page data; it receives Nuxt
  URLs. The exceptions are the WebSocket and the social-login redirect, and
  both use the tenant's own API host.
- Every Nuxt to Django call carries `X-Forwarded-Host` and
  `X-Forwarded-Proto`; a call without them resolves the wrong schema or
  gets a 301 out of the cluster.
- Generated OpenAPI code is never edited by hand; a contract change is a
  Django change followed by a regeneration.
- Every cache key is tenant-scoped unless the entry is provably identical
  across tenants, and that decision is written down next to the key.

## Failure modes

- Tenant resolve fails (a Django 5xx, no answer, or an answer that fails the
  schema): Nuxt serves on with the last copy of the store's config it had, and
  answers an uncached 503 when it has none. Django returns 404: Nuxt answers
  "Store not found".
- A response fails Zod validation in a server route: the route throws a
  422 through `handleError`; the fix is regenerating the contract, never a
  local schema override.
- The gateway loses Django: `/readyz` stays green because it gates on Redis
  only, and agents get actionable errors instead of 502s
  (`internal/obs/health.go`).
- The media stream cannot fetch an original: it serves `public/default.png`
  in the requested format and negative-caches the miss for five minutes.

## Source

| File | Role |
|---|---|
| `grooveshop-storefront-ui-node-nuxt/server/utils/auth.ts` | `createHeaders` |
| `grooveshop-storefront-ui-node-nuxt/server/utils/backendFetch.ts` | `useBackendFetch`, `backendFetchFor` |
| `grooveshop-storefront-ui-node-nuxt/server/utils/tenant.ts` | `getTenantConfig`, in-memory tenant cache, tenant-config epochs (`tenantConfigEpoch`, `invalidateTenantConfigs`) |
| `grooveshop-storefront-ui-node-nuxt/server/utils/cacheKey.ts` | `tenantCacheKey`, `hashedCacheKey` |
| `grooveshop-storefront-ui-node-nuxt/nuxt.config.ts` | `routeRules` (`CACHED_PAGE_VARIES`), `runtimeConfig`, Nitro Redis storage |
| `grooveshop-storefront-ui-node-nuxt/server/middleware/1.tenant-epoch.ts` | The `x-tenant-epoch` request header the page cache varies on |
| `grooveshop-storefront-ui-node-nuxt/app/providers/media-stream.ts` | Image URL builder |
| `grooveshop-storefront-ui-node-nuxt/openapi-ts.config.ts` | Type and Zod generation |
| `grooveshop-django-api/src/settings/env.py`, `grooveshop-django-api/src/settings/security.py`, `grooveshop-django-api/src/settings/api.py`, `grooveshop-django-api/src/settings/cache.py` | `USE_X_FORWARDED_HOST` (env), `SECURE_PROXY_SSL_HEADER` (security), `SPECTACULAR_SETTINGS` (api), `CACHES` (cache) |
| `grooveshop-django-api/src/tenant/cache.py` | `make_tenant_key`, `tenant_resolve_key` |
| `grooveshop-django-api/src/core/cache_backend.py` | `CustomCache` |
| `grooveshop-django-api/src/core/cache/nuxt.py` | SSR cache purge client |
| `grooveshop-django-api/src/asgi/__init__.py` | HTTP and WebSocket routing |
| `grooveshop-agent-gateway/internal/server/routes.go` | Gateway route table |
| `grooveshop-agent-gateway/internal/obs/health.go` | `/healthz`, `/readyz` |
| `grooveshop-media-stream/src/MediaStream/API/config/image-sources.config.ts` | Route patterns |
| `grooveshop-infrastructure/manifests/app-constructs/grooveshop/base/*.yaml` | Deployments, Services, ConfigMaps |
