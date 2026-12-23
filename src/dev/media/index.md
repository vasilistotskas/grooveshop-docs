---
title: Media stream (NestJS)
description: What the media stream service is, how it processes and caches images per tenant, its entry points, and how to run it.
---

# Media stream (NestJS)

`grooveshop-media-stream` is a NestJS service that fetches original images
from the backend, resizes and converts them with Sharp, caches the result
across memory, Redis and an R2 bucket, and streams it to the browser. The
storefront builds its URLs directly against this service; nothing goes
through Nuxt.

## Responsibilities

- Serve `GET /media_stream-image/media/:tenantSchema/uploads/…/:width/:height/:fit/:position/:background/:trimThreshold/:quality.:format`
  and the equivalent `static/images/…` route; every segment is mandatory
  and validated, and the tenant is in the path
  (`src/MediaStream/API/config/image-sources.config.ts`).
- Serve a YouTube video's poster at `youtube/:videoId/…`, fetched here so that a
  visitor's browser contacts nobody but the store until they press play. Its host
  is allowed in code (`src/MediaStream/common/utils/third-party-image-host.util.ts`)
  and stays out of the backend's circuit breaker, so a YouTube outage never takes
  the store's own images with it.
- Fetch originals only from an allowlist of hosts: the static list in
  `VALIDATION_ALLOWED_DOMAINS`, which in the cluster holds the in-cluster
  Service names, plus the tenant domains polled from Django's
  `GET /api/v1/tenant/internal/domains`
  (`Validation/services/tenant-domains.service.ts`).
- Refuse a suspended store's images, 503 before any cache tier is read,
  by the `suspendedSchemas` list in the same feed
  (`API/controllers/media-stream-image.controller.ts`; see
  [caches](../operations/caches.md#layer-4-media-stream-image-cache)).
- Process synchronously with admission control, per-resource
  deduplication and a per-pipeline timeout; overload answers 503 with
  `Retry-After` rather than the default image (`Processing/`).
- Answer every request with a bounded rendition preset (the storefront's own
  sizes exactly, any other size snapped up to a ladder; no URL is refused for
  its size),
  keep the renditions in an R2 bucket every replica shares (bounded calls
  that fail to a miss), and render an
  upload's renditions before anyone asks, as background work that yields to
  requests (`Renditions/`, `common/utils/rendition.util.ts`; see
  [renditions](/media/reference/renditions)).
- Cache under the `image:{schema}:…` namespace in memory and Redis, with
  every rendition in an R2 bucket (the rendition store) except profile photos,
  whose copies live five minutes and never reach the bucket, and flush one
  tenant on every replica on request (`POST /admin/cache/flush-tenant` with
  `x-internal-secret`; the pod that takes it broadcasts over Redis pub/sub)
  (`Cache/`).
  Originals are read only here: the static host redirects every public
  request for one to the media-stream URL of the same image. Cloudflare's
  copies of a suspended tenant's images are purged by Django; see
  [caches](../operations/caches.md#layer-4-media-stream-image-cache).
- Report health, Prometheus metrics and a Redis-persisted circuit breaker
  (`Health/`, `Metrics/`, `HTTP/`).

## Entry points

All source lives under `src/MediaStream/`, one NestJS module per domain:
`API`, `Cache`, `Config`, `Correlation`, `Health`, `HTTP`, `Metrics`,
`Processing`, `RateLimit`, `Renditions`, `Validation`, plus `common/` helpers.
`common/utils/config-schema.util.ts` is the single source of truth for
every configuration key and its environment variable.

## Commands

```bash
pnpm install
pnpm run dev            # watch mode on :3003, needs Redis
pnpm run build && pnpm run prod
pnpm run lint:ci
pnpm run type-check
pnpm run test           # unit + integration (vitest)
pnpm run test:e2e
pnpm run cache:clear    # the whole Redis database + the scratch files
```

`cache:clear` (`scripts/clear-cache.cjs`) runs `FLUSHDB` on the Redis database
it connects to (`REDIS_DB`, 0 by default), so it removes every key there, not
only images: the rate-limit counters, the circuit-breaker state and the
rendition records such as `renditions:catalogue`, whose loss holds up
pre-generation until traffic rebuilds it.

## Reference

The repository's own `docs/` folder is copied in at build time under
[Media stream reference](/media/reference/): the per-request log line,
the metrics and the LogsQL / PromQL queries that use them
(`docs/observability.md` in `grooveshop-media-stream`), and how renditions are
bounded, stored and pre-generated (`docs/renditions.md`). The repository's
`AGENTS.md` covers the rest until more of it is written; the URL contract
with the storefront is described under
[Architecture](/platform/architecture).
