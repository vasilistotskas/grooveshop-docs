---
title: Environments & domains
description: Local, staging and production; the platform and tenant domain families; and where configuration and secrets live in each environment.
---

# Environments & domains

Three environments, one cluster for two of them. Staging is a namespace
twin of production on the same K3s cluster, refreshed from a production
clone and synced by hand. Production auto-syncs from git. Local runs the
backing services in Docker and the applications on your machine.

## Local

**Django.** `docker-compose.yml` includes two files: `infra.compose.yml`
(PostgreSQL, Redis, RabbitMQ, Meilisearch, pgAdmin, RedisInsight, Mailpit; a
second PostgreSQL, `test_db` on port 5433, serves the [test suites](/django/testing#the-database-server) only)
and `app.compose.yml` (`backend-init` for migrations, `backend`,
`celery_worker`, `celery_beat`, `celery_flower`). Run only the
infrastructure and the app on the host for a normal dev loop:

```bash
docker compose -f infra.compose.yml up -d
cp .env.example .env
uv sync --locked --all-extras --dev
uv run python manage.py migrate     # django-tenants' migrate: every schema
export PYTHONPATH=src   # the apps are imported from src/ by their bare names
uv run uvicorn asgi:application --reload
uv run celery --app core worker --queues celery,meilisearch --loglevel=info
uv run celery --app core beat --loglevel=info
```

The API is an ASGI application (`src/asgi/__init__.py`): uvicorn serves HTTP
and the `ws/notifications/` WebSocket on port 8000, as the `backend`
service in `app.compose.yml` does. `manage.py runserver` is not the dev
server: the project has no WSGI module, so it falls back to Django's
default WSGI handler and serves no WebSocket. The worker must consume the
`meilisearch` queue as well as `celery`, or search-index tasks never run.

Configuration is a single `.env` read by `src/settings/env.py`; `SYSTEM_ENV` is
`dev`, `staging`, `production` or `ci`. Every request needs a tenant: `localhost`
must exist as a `TenantDomain` row (`server/utils/tenant.ts` strips the
port before resolving), so create the platform row and a store, then
optionally seed sample data into it:

```bash
uv run python manage.py bootstrap_platform --domain platform.localhost
uv run python manage.py tenant_create --name "Local store" --slug local \
  --schema local --domain localhost --owner-email you@example.com
uv run python manage.py seed_all --schema local
```

**Storefront.** `cp .env.example .env`, then `pnpm install` and `pnpm dev`.
`NUXT_API_BASE_URL` points at the local Django API; `NUXT_CACHE_BASE` can
be `memory`.

**Media stream.** `pnpm install`, `pnpm run dev`; `BACKEND_URL` points at
the image origin and Redis must be running.

**Gateway.** Export the variables from `.env.example` (the eight required ones,
`ENV=development`) and `go run ./cmd/gateway`. The key that seals the stores'
signing keys is `SIGNING_KEY_ENCRYPTION_KEY`: `openssl rand -base64 32` makes one,
and a Redis that already holds sealed keys opens only with the key that sealed them. `ENV=development` is what lets
the example's short `INTERNAL_EVENTS_SECRET` boot: production and staging refuse
one under 32 characters. Every other value `config.Load` refuses at start is
listed in [Agent gateway](/gateway/#configuration).

Set Django's `AGENT_GATEWAY_INTERNAL_SECRET` to the **same value** as the
gateway's `INTERNAL_EVENTS_SECRET` (and `AGENT_GATEWAY_INTERNAL_URL` to the
gateway's address). Django's `.env.example` leaves the secret empty, and Django
then does not recognise the gateway on `tenant/resolve`
(`src/tenant/internal.py: is_internal_caller`): it leaves the store's AI
profile and ACP bearer out of the answer, and the gateway logs one error line
per cached answer (`Django did not recognise the gateway's internal token`,
`internal/tenant/resolver.go`). A gateway pod that still holds a store's
credentials from an earlier answer serves `/chat`, `/acp` and the page editor's
assistant (`/builder/assistant`) with them, marked
`Stale`, until twice `TENANT_CACHE_TTL` after it fetched them; every other store,
and every store after that, gets 503 there
([Tenant resolution is one path](/flows/agentic-commerce#tenant-resolution-is-one-path)).
The gateway's own routes on Django (the AI usage record, its internal order
read, the domains feed) answer it 404. The same secret authenticates the
order-event push the other way.

## Staging

| Property | Value |
|---|---|
| Namespace | `grooveshop-staging`, isolated Postgres, Redis, RabbitMQ and Meilisearch |
| Argo CD | `app-grooveshop-staging`, **manual sync only**; `appset-grooveshop-staging-tenants` generates one Application per `overlays/staging/tenants/*` |
| Access | Traefik basic auth (`middleware-basic-auth.yaml`, secret `staging-basic-auth`) on HTML and API hosts; the asset origins and the payment/carrier webhook paths are exempt (`ingress-webhooks.yaml`) |
| Platform hosts | `platform-staging.grooveshop.space`, `assets-staging.grooveshop.space`, `static-staging.grooveshop.space`, `docs-staging.grooveshop.space` |
| Email | The backend, Celery worker, beat and Flower patches set `EMAIL_HOST=mailpit` (`grooveshop-infrastructure/manifests/app-constructs/grooveshop/overlays/staging/patches/backend-deployment-patch.yaml`); the inbox is reached with `kubectl --context grooveshop -n grooveshop-staging port-forward svc/mailpit 8025:8025`, never through an ingress (mail would sit behind basic-auth alone) |
| Gateway | `ENV=staging`: production network rules, sandbox payment-handler label |

`grooveshop-infrastructure/scripts/staging-refresh.sh` in the infrastructure repo dumps
production's database into a scratch database, anonymises every customer
identity and clears every production credential, rewrites production hostnames to
their staging twins, and only then swaps it into place, so a refused run leaves
staging as it was. After the swap it loads production's media (without customers'
avatars), rebuilds the search indexes, re-seeds the demo tenant and
arms every feature on the clone (`grooveshop-infrastructure/scripts/staging-arm-features.py`). Two consequences to remember every
time:

- Production credentials are cleared before the swap, and step 10 writes
  staging's own sandbox credentials from the `staging-tenant-credentials` secret
  (`STAGING_TENANT_CREDENTIALS`), with no manual re-entry in the admin (see
  [Staging](/operations/staging#sandbox-credentials)).
- Deploying a new image tag to staging is a manual `argocd app sync` after
  the pins in `grooveshop-infrastructure/manifests/app-directory/app-grooveshop-staging.yaml` change.

The full runbook is `grooveshop-infrastructure/docs/staging.md`; the docs
page is [Staging](/operations/staging).

## Production

| Property | Value |
|---|---|
| Namespace | `grooveshop` |
| Argo CD | `app-grooveshop` with `automated` sync, `prune` and `selfHeal`: a push to the infrastructure repo deploys. `appset-grooveshop-tenants` generates a `tenant-<slug>` Application from every directory under `overlays/production/tenants/` |
| Edge | Cloudflare proxies the zones in front of Traefik; the real client IP arrives in `CF-Connecting-IP` and is forwarded to Django as `X-Real-IP` (`grooveshop-storefront-ui-node-nuxt/server/utils/auth.ts`) |
| TLS | cert-manager with the `letsencrypt-http01-cluster-issuer` ClusterIssuer, one Certificate per host, HTTP-01 through Traefik; a new host needs DNS pointing at the cluster before its certificate can issue |
| Ingress middlewares | `redirect-https`, `security-headers`, `compress-responses`, `rate-limit-api`, `rate-limit-agent`, `rate-limit-chat`, `limit-api-body` (every backend route), `limit-attachment-body` (`grooveshop-infrastructure/manifests/app-constructs/grooveshop/base/ingress-traefik.yaml`, `grooveshop-infrastructure/manifests/app-constructs/grooveshop/base/middleware-ratelimit.yaml`, `grooveshop-infrastructure/manifests/app-constructs/grooveshop/base/middleware-body-limit.yaml`), plus `platform-basic-auth` on the control plane and `docs-basic-auth` on this site's developer tree |
| Image pins | Six places in `grooveshop-infrastructure/manifests/app-directory/app-grooveshop.yaml`: five kustomize images (Django, storefront, media stream, gateway, docs) and the PreSync hook's Helm tag, which must equal the Django tag |

The PreSync hook Job runs four steps once per deploy before any pod rolls:
`migrate_schemas`, `collectstatic`, the Meilisearch index-settings apply and
the recommendation-slot backfill. Migrations must therefore be
backwards-compatible with the running image. See
[Deploying](/operations/deploying).

## Domain families

### Platform hosts

All under `grooveshop.space`, shared by every tenant and owned by none. A
tenant hostname must never appear as a platform default.

| Host | Serves | Manifest |
|---|---|---|
| `platform.grooveshop.space` | The control plane (Django public schema), behind basic auth | `grooveshop-infrastructure/manifests/app-constructs/grooveshop/overlays/production/ingress-platform.yaml` |
| `assets.grooveshop.space` | The media stream, the default image origin | `grooveshop-infrastructure/manifests/app-constructs/grooveshop/overlays/production/ingress-platform-assets.yaml` |
| `static.grooveshop.space` | Static nginx, the default static origin | same file |
| `payments.grooveshop.space` | UCP payment-handler documents served by the gateway | `grooveshop-infrastructure/manifests/app-constructs/grooveshop/overlays/production/ingress-payments-handler.yaml` |
| `maps.grooveshop.space` | The basemap's vector tiles for every storefront map, staging included (no `-staging` twin); see [Maps](/operations/maps) | `overlays/production/maps/` |
| `docs.grooveshop.space` | This site; `/dev` behind basic auth | `grooveshop-infrastructure/manifests/app-constructs/grooveshop/overlays/production/ingress-docs.yaml` |

Staging twins carry a `-staging` suffix on the first label.

### Tenant hosts

A tenant's hostnames are `TenantDomain` rows, not configuration. The
standard set is the primary domain, `www.` and `api.`; the infra template
(`grooveshop-infrastructure/manifests/app-constructs/grooveshop/overlays/production/tenants/TEMPLATE/ingress.yaml`) provisions ingresses
and certificates for exactly those three and path-routes the agent
surfaces on the primary host. A white-label tenant may add
`assets.<domain>` and `static.<domain>` rows and the matching ingress
hosts; only then does the resolve payload report `assetsDomain` and
`staticDomain`. Unmapped custom domains reach a low-priority HTTP-only
catch-all that redirects to HTTPS and forwards to the storefront
(`ingress-tenant-catchall.yaml`).

## Configuration conventions

| Kind | Where | Rule |
|---|---|---|
| Platform-wide settings | ConfigMaps `backend-config`, `frontend-config`, `media-stream-config`, `agent-gateway-config` in `base/`, patched per overlay under `overlays/<env>/patches/` | Infrastructure endpoints, timeouts, transport settings, feature defaults. Never a per-merchant value |
| Secrets | Sealed Secrets committed under `overlays/<env>/sealed-*.yaml`; plaintext stays in the gitignored `untracked/secrets/unsealed/` and is sealed with `seal.sh` | `base/` carries no secrets. Reloader restarts pods on change |
| Per-tenant values | The `Tenant` row, edited in the platform admin | Payment and carrier credentials, pixel ids, socials, chat and ACP tokens, branding, locales. An empty field means the integration is off for that store |
| Storefront public config | `NUXT_PUBLIC_*` (`runtimeConfig.public` in `nuxt.config.ts`) | Serialised into every tenant's HTML, so it may hold only platform-neutral values: the platform Django host name, media and static origins, the site defaults used when no tenant resolves |
| Storefront private config | `NUXT_*` without `PUBLIC` | `NUXT_API_BASE_URL` (in-cluster), `NUXT_APP_SECRET`, `NUXT_CACHE_PURGE_TOKEN`, OAuth client secrets, Redis |
| Environment switch | `SYSTEM_ENV` (Django), `ENV` (gateway), `NODE_ENV` (media stream) | Environment differences are config values, not conditionals; the gateway refuses to boot on an unknown `ENV` |

Build-time and runtime are kept apart in the storefront image: the CI
build writes a `.env` from non-sensitive GitHub *variables* and
placeholder secrets, and real secrets are supplied only at runtime through
the sealed `frontend-secrets`
(`grooveshop-storefront-ui-node-nuxt/.github/workflows/docker.yml`). See
[Secrets](/operations/secrets) for why.

## Invariants

- Production deploys are a git push; staging deploys are a git push plus a
  manual sync.
- The Django image tag moves in two places per Application file, together.
- Every public hostname is either a platform host under
  `grooveshop.space` or a `TenantDomain` row.
- Secrets are sealed per overlay and never baked into an image.

## Failure modes

- A tenant ingress references a host with no DNS record: the certificate
  never issues and the HTTP-01 challenge loops; verify with `dig` first.
- The PreSync hook tag is bumped without the kustomize pin, or the other
  way round: the first direction migrates tables out from under old pods,
  the second fails safe but deletes the failed Job's logs
  (`grooveshop-infrastructure/AGENTS.md`).
- A child Application reports "Synced" against old pins after a push: the
  root app has not refreshed yet; force a hard refresh and verify the
  running images, not the sync status (`grooveshop-infrastructure/docs/deploying.md`).
- Staging serves 401 on a `/_nuxt` chunk: basic auth was applied to a
  build-asset prefix; those prefixes are exempt by design.

## Source

| File | Role |
|---|---|
| `grooveshop-django-api/docker-compose.yml`, `infra.compose.yml`, `app.compose.yml` | Local stack |
| `grooveshop-django-api/.env.example`, `src/settings/env.py` | Django configuration keys, `SYSTEM_ENV` |
| `grooveshop-django-api/src/asgi/__init__.py` | The ASGI application uvicorn serves |
| `grooveshop-django-api/src/tenant/management/commands/bootstrap_platform.py`, `tenant_create.py` | Local and production provisioning |
| `grooveshop-django-api/src/devtools/management/commands/seed_all.py` | Local sample data |
| `grooveshop-storefront-ui-node-nuxt/.env.example`, `nuxt.config.ts` | Storefront configuration |
| `grooveshop-storefront-ui-node-nuxt/.github/workflows/docker.yml` | Build-time versus runtime secrets |
| `grooveshop-agent-gateway/.env.example`, `internal/config` | Gateway configuration, `ENV` handling |
| `grooveshop-media-stream/.env.example` | Media stream configuration |
| `grooveshop-infrastructure/manifests/app-directory/app-grooveshop.yaml`, `app-grooveshop-staging.yaml` | Sync policy and image pins |
| `grooveshop-infrastructure/manifests/app-constructs/grooveshop/base/` | ConfigMaps, middlewares, Deployments |
| `grooveshop-infrastructure/manifests/app-constructs/grooveshop/overlays/production/` | Platform ingresses, sealed secrets, tenant overlays |
| `grooveshop-infrastructure/manifests/app-constructs/grooveshop/overlays/staging/` | Basic auth, Mailpit, webhook exemptions |
| `grooveshop-infrastructure/manifests/app-constructs/cert-manager/setup/issuers/letsencrypt-http01.cluster-issuer.yaml` | HTTP-01 issuer |
| `grooveshop-infrastructure/docs/staging.md`, `grooveshop-infrastructure/docs/deploying.md`, `grooveshop-infrastructure/docs/tenant-onboarding.md` | Runbooks |
