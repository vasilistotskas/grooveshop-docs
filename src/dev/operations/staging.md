---
title: Staging
description: The staging namespace, its basic-auth gate and the asset paths exempted from it, the refresh script that clones production into it with customer identities replaced, where the sandbox credentials come from, Mailpit, and what staging cannot reproduce.
---

# Staging

Staging is an internal dry-run environment on the same K3s cluster as
production, in the `grooveshop-staging` namespace, with its own Postgres,
RabbitMQ, Redis and Meilisearch. It is defined by the `overlays/staging`
kustomize overlay plus the `app-grooveshop-staging` Argo Application, which
is **manual sync only**. After a refresh it mirrors production's tenant
topology: the same stores, each on a `-staging` hostname, plus the platform
control plane at `platform-staging.grooveshop.space`, the shared asset
origins `assets-staging.grooveshop.space` and
`static-staging.grooveshop.space`, and this documentation site at
`docs-staging.grooveshop.space`.

## Access

Every HTML, API and static route on staging sits behind a Traefik
BasicAuth middleware
(`grooveshop-infrastructure/manifests/app-constructs/grooveshop/overlays/staging/middleware-basic-auth.yaml`, secret `staging-basic-auth`,
key `users`, htpasswd format, `removeHeader: true` so Django never sees the
`Authorization` header as a token). The plaintext password lives only in
`untracked/secrets/unsealed/staging/`; the cluster holds the bcrypt line.

### Exempted paths, and why

`grooveshop-infrastructure/manifests/app-constructs/grooveshop/overlays/staging/ingress-staging.yaml` routes a few prefixes through
separate Ingress objects **without** the basic-auth middleware:

| Path or host | Reason |
|---|---|
| `/_nuxt`, `/_ipx` on the storefront host | The browser fetches the Nuxt module graph, image proxy and font files (`/_nuxt/fonts`) without credentials. A 401 on a `/_nuxt` chunk does not show an error page; hydration silently hangs and the page looks dead. |
| the media-stream host (`/media_stream-image`) | Images are loaded by `<img>` tags, same reasoning; the media origin has its own rate limiting. |
| `/mcp`, `/.well-known/ucp`, `/.well-known/ard.json`, `/.well-known/ai-catalog.json`, `/feeds`, `/acp`, `/chat` on the storefront host | Agent-gateway surfaces called by external agents; they have their own rate-limit middlewares. |
| `/stripe/webhook`, `/viva-wallet/webhook/`, `/boxnow/webhook/` on the API host | Provider webhooks cannot send basic-auth (`grooveshop-infrastructure/manifests/app-constructs/grooveshop/overlays/staging/ingress-webhooks.yaml`). |

Everything else keeps the gate: the API host, the platform host, the
static host, and the documentation host. Production splits the docs host
so only `/dev` needs credentials; staging does not bother, because the
whole host is already behind the staging gate
(`grooveshop-infrastructure/manifests/app-constructs/grooveshop/overlays/staging/ingress-docs.yaml`).

## Hostnames

Tenant storefront and API hosts are the production names with a
`-staging` suffix; the platform hosts are the three listed above. The
`REWRITES` table in `grooveshop-infrastructure/scripts/staging-rewrite-hosts.py` (run as step 5 of
the refresh) and the per-tenant Ingress overlays under `overlays/staging/tenants/` must
agree; a tenant present in one and not the other either fails DNS or 404s at
`tenant/resolve`. A platform default is never a tenant's hostname.

The script rewrites every production `TenantDomain` and `django_site` row,
and the hosts embedded in content (blog and product bodies, notification
links and messages, the store's logo and favicon URLs), to its staging twin,
and leaves no production host in either table: a `django_site` row that no store
names any more becomes `gone-<id>-staging.invalid`. A production host without a
twin, on any domain, stops it before it writes anything, naming the store, the
host and what to add to `REWRITES`, and so do two rows that would get the same
staging host. The refresh runs that check alone right after the restore
(`STAGING_HOSTS=check`), so a new store is found in the first minute. The script
is idempotent, refuses to run unless `SYSTEM_ENV` is `staging`, and can be run on
its own through `manage.py shell` when production content reaches staging again.

## Refreshing from production

```bash
./scripts/staging-refresh.sh --dry-run   # would it go through? staging keeps its database; never beside another run
./scripts/staging-refresh.sh             # prompts unless --yes
```

**Staging keeps its own database until the new one is ready.** Steps 1 to 5 of
`grooveshop-infrastructure/scripts/staging-refresh.sh` work on a copy beside it, and
step 6 swaps the copy in. A run that is refused, fails or is killed before the
swap leaves staging as it was. `--dry-run` stops after step 5 and drops the copy:
run it by day, so that a refusal is not found on the night of the refresh. Deploy
nothing to staging while a refresh runs, because the deploy's PreSync hook would
migrate the database the swap is about to replace.

The script passes `--context grooveshop` on every `kubectl` call, so the shell's
current context does not matter. It runs on Linux (it needs `flock`) and takes
these steps:

1. Checks that staging's database volume has room for a second copy (three times
   production's database plus `max_wal_size`) and refuses otherwise. Then it
   `pg_dump`s production's database in custom format, excluding the schemas and
   extensions the Zalando operator owns, and gates on the dump size and on
   `pg_restore --list`.
2. Creates an empty scratch database, `groovedb_scrub`.
3. `pg_restore`s the dump into the scratch database, checks that every production
   hostname has a staging twin of its own (see [Hostnames](#hostnames)), and runs
   `manage.py migrate_schemas` on it: the dump has production's schema, and
   staging's release is often ahead of it.
4. Anonymises the scratch database with `manage.py staging_anonymise` (see
   [Customer data on staging](#customer-data-on-staging)).
5. Rewrites every production hostname in the scratch database to its staging twin
   with `grooveshop-infrastructure/scripts/staging-rewrite-hosts.py`, provisions the
   platform control-plane host (`manage.py bootstrap_platform`), without which
   the backend startup probe never passes, and records staging's release as the
   one that serves (`manage.py record_serving_migrations`), which the next
   deploy's `migration_preflight` reads. Then it archives production's media,
   leaving out customers' avatars, and checks the archive with `gzip -t`.
6. **Swaps.** In one transaction `groovedb`, the name the staging services use,
   becomes `groovedb_old` and `groovedb_scrub` becomes `groovedb`. It accepts
   only the database this run anonymised. Then it drops the old one and restarts
   the backend.
7. Loads the media: a one-shot busybox pod in the staging namespace that mounts
   **only** the staging media PVC wipes it and extracts the archive, once more
   from the start if the upload breaks. Longhorn does not cross namespaces
   without explicit CSI configuration, hence the archive.
8. Runs `manage.py meilisearch_sync_all_indexes --all-tenants` to rebuild
   the search indexes from the restored rows.
9. Runs `manage.py seed_demo_store --schema demo` to refresh the demo
   tenant. Its products take the store's 24% VAT row
   (`Vat.objects.get(value=STANDARD_VAT_RATE)` in `src/devtools/demo_store/catalogue.py`),
   and the seed fails without that row rather than seeding unrated products;
   every store gets it from its `vat` migrations.
10. Pipes `grooveshop-infrastructure/scripts/staging-arm-features.py` into `manage.py shell` against
    the first store's clone: every plan flag and `extra_settings` row on,
    Meta CAPI off, one promotion of each kind, a B2B price list, and the
    sandbox credentials from staging's own secret (see
    [Sandbox credentials](#sandbox-credentials)). The script is idempotent
    and refuses to run against a non-staging primary domain or while any
    `*_live_mode` switch is on.

After step 10 the script fills the YouTube video tables, whose rows the dump
leaves out (`manage.py refresh_youtube_videos --all-tenants`), runs
`clear_cache --all`, which walks every active tenant schema itself, and rolls out
`celery-beat` (so it drops the production-only schedule rows the restore carried)
and the frontend (so the Nuxt pods drop any half-warm tenant-resolve state from
before the database was swapped underneath them).

Steps 3 to 5 run `manage.py` in the `celery-worker` pod with `DB_NAME` set to the
scratch database, not in the backend. On a staging whose database does not know
its hostname the backend's startup probe fails and the kubelet restarts that
container every 160 seconds, too soon for the anonymiser to finish. So a refresh
also works from a staging with an empty database, or with none.

A run takes about 17 minutes (25 December 2026, one repeated media upload
included), growing with the data volume; the anonymiser and the two media
transfers take most of it. A completed one **wipes staging**: anything created
there since the last refresh is gone. It is for making a dry-run realistic, not a
precondition for a sync.

### Temporary files and a killed run

The raw dump and the media archive are written with mode 0600 inside a
private 0700 `staging-refresh.*` directory in `$TMPDIR` (default `/tmp`). The
exit trap removes it, and SIGHUP, SIGINT or SIGTERM end the run through that
trap, never as "done".

A hard kill (SIGKILL, an out-of-memory kill) skips the trap. The next
run in the same temporary root, a dry one too, cleans up after it: it removes this
user's unlocked refresh directories, deletes the media pod (labelled
`app.kubernetes.io/name=staging-refresh-media`, with the run's directory name
in `staging-refresh-run`) of every run whose directory is gone or unlocked,
and drops the databases it left (`groovedb_scrub`, `groovedb_old`) before
anything else. A live run holds a lock on its directory throughout, so its pod is
never touched. Run one refresh or dry run at a time: a second one drops the first
one's scratch database, and the first then stops. Always use the same `$TMPDIR`:
a run started with another one has its pod judged by a directory this run cannot
see.

### When a run stops

Its last lines say what state staging is in, how to go on, and
`INCOMPLETE (n): <step>`. A signal does the same for the step it interrupted.

| Stopped | Exit status | Staging | Go on with |
|---|---|---|---|
| Before the swap (steps 1 to 6), or in a dry run | The failing command's, 128 + the signal, or 1 when only the cleanup failed; never 3 | As it was | Fix the cause, run it again |
| In the swap, and the database server does not answer afterwards | 3 | Serves its old database or the new one, never a mix | Run it again once the server answers |
| At the backend restart or loading the media (steps 6 and 7) | 3 | Serves the new database; the later steps did not run | Fix the cause, run it again |
| Steps 8 to 10, the video lookup, the cache purge or the two last restarts | 3, after running the others | Serves the new database without the parts named | The commands it prints, in their order, or run it again |

A run always starts clean, after a hard kill too: it never continues a previous
one. Resolve the listed failures before using staging to validate a release.

## Customer data on staging

Staging keeps production's orders, products, stock and amounts, but no
customer identity. Step 4 replaces names, e-mail addresses (all become
`...@staging.invalid`), phones, addresses, company and VAT data, IP addresses,
user agents, usernames and the text customers typed, in the public schema and
every tenant schema. It makes passwords unusable and deletes sessions, API
tokens, MFA and WebAuthn credentials, social accounts, search history,
notifications, GDPR export rows, Conversions API logs, Celery results, admin
log entries and the dj-stripe mirror rows. It also clears every production
credential on every `Tenant` row and swaps the codes and UUIDs that would
still work against production (gift-card codes, personal promotion codes,
guest order and cart UUIDs) for staging twins.

It deliberately keeps platform staff accounts (so the operator signs in to the
staging admin as before) and, on a store with `DEMO_ACCOUNT_ENABLED`, the
demo store's shared logins. Nobody can sign in to a customer account after a
refresh: register a new one, or use the demo store's sign-in strip.

It cannot be skipped or leave a copy behind:

- **The restore never touches the live name.** The dump goes into the scratch
  database, and the only way to `groovedb` is the rename in step 6, after the
  anonymiser has succeeded. The exit trap drops the scratch database and
  removes the temporary directory on any failure or signal; after a hard kill
  `groovedb_scrub` and that run's unlocked `staging-refresh.*` directory in
  `$TMPDIR` (default `/tmp`, holding the raw dump and, from the end of step 5 on,
  the media archive) stay behind until the next run cleans them up, so
  drop the scratch database (`DROP DATABASE groovedb_scrub WITH (FORCE)`) and
  remove that unlocked directory by hand if you abandon the run.
- **The command fails closed.** After the rewrite it reads the whole database
  back for any original e-mail, phone, IP or full name and aborts if one is
  left. Step 4 has no fallback: a refresh that cannot scrub does not publish
  the data.
- **It only runs on staging.** The command refuses unless `SYSTEM_ENV` is
  `staging`.

What it covers, how a new model is forced to be decided, and the test that
proves no original value survives are in
`grooveshop-django-api/docs/staging-anonymise.md` and
`grooveshop-django-api/src/devtools/anonymise/`.

## Sandbox credentials

The refresh clears every credential on the restored `Tenant` rows (every
encrypted field, the integrations' merchant ids and public keys, the analytics
ids, the live-mode switches) in step 4, so nothing production-live reaches
staging. Step 10 then writes staging's own sandbox credentials onto those rows
from the `staging-tenant-credentials` secret, which the backend reads through
`STAGING_TENANT_CREDENTIALS`
(`grooveshop-infrastructure/manifests/app-constructs/grooveshop/overlays/staging/patches/backend-deployment-patch.yaml`).
Nothing is re-entered in the admin after a refresh.

- The secret is one key, `credentials.json`: a JSON object
  `{tenant schema: {Tenant field: value}}`. The arming step checks every field
  name against the credential columns of `Tenant`, so a typo or a
  non-credential field fails it, and values are never printed.
- The variable is optional. Without the secret staging starts with every
  integration off.
- The one credential not from the secret is the demo tenant's ACP bearer token,
  which `seed_demo_store` (step 9) mints fresh on each refresh.
- Running step 10 on its own applies a changed secret without a refresh.

Some things stay off whatever the secret holds: ACS (no sandbox exists, so the
`acs` shipping provider is deactivated and a voucher could only be real),
`META_CAPI_ENABLED`, `MYDATA_ENABLED` and `ACS_DYNAMIC_PRICING_ENABLED`. No
arming run turns a live switch on. Which fields each integration needs and
how the secret is created and sealed are in
`grooveshop-infrastructure/docs/staging.md`.

## Mailpit

Staging never sends real mail. `grooveshop-infrastructure/manifests/app-constructs/grooveshop/overlays/staging/mailpit.yaml` deploys
Mailpit, and the backend, celery-worker, celery-beat and flower patches set
`EMAIL_HOST` to `mailpit`; the relay password they still pass is staging's own,
and Mailpit accepts any. It is not published on a hostname because
the mail staging sends would sit behind basic-auth alone; port-forward
to read it:

```bash
kubectl --context grooveshop -n grooveshop-staging port-forward svc/mailpit 8025:8025
```

The admin's site dropdown links to it, for platform superusers, when
`ADMIN_MAILPIT_URL` is set.

## What staging cannot reproduce

- **Production's Redis page cache.** The Nitro SWR cache is Redis and
  independent of the database, so a refreshed staging renders fresh and
  looks correct while production serves the pre-deploy page. See
  [Caches & purging](/operations/caches).
- **Real carrier and payment traffic.** ACS is off, Viva is demo, Stripe
  is test.
- **Production load.** The overlay patches pin both HPAs to a single
  replica rather than removing them: `backend-hpa-patch.yaml` and
  `frontend-hpa-patch.yaml` each set `minReplicas` and `maxReplicas` to 1,
  so the autoscaler still exists and can never scale. The backend,
  frontend, celery-worker, media-stream, static and docs Deployments are
  each patched to `replicas: 1` as well.

## Sync

```bash
argocd app sync app-grooveshop-staging
argocd app wait app-grooveshop-staging --health --timeout 1200
```

or the `kubectl patch` form in [Deploying](/operations/deploying). The
PreSync hook runs the same steps as production. Watch it with
`kubectl --context grooveshop -n grooveshop-staging logs -f -l app.kubernetes.io/component=backend-prepare`.

## Failure modes

- **Storefront loads a blank page**: a build-asset path is behind
  basic-auth again; check the assets Ingress.
- **`tenant/resolve` 404 after a refresh**: either the host has a route and no
  `TenantDomain` row (compare `REWRITES` with `overlays/staging/tenants/`), or its
  tenant came from production with `is_active=False`. The rewrite itself cannot
  have been skipped: it runs before the swap.
- **A staging checkout charged a real card**: a `*_live_mode` switch was
  on. The anonymiser forces every one off and the arming script refuses to run
  while one is on, which means the database did not go through a refresh.
- **The refresh stopped before the swap**: staging still serves the database it
  had, so nothing is urgent. The usual causes are too little room on the database
  volume (step 1; the message says how much is needed), `pg_restore` exiting
  non-zero on operator-owned objects (step 3; the exclude flags in step 1 exist
  for it), a production host without a staging twin (step 3) and a refusal of the
  anonymiser (step 4).
- **The refresh was killed while anonymising**: steps 3 to 5 share the
  `celery-worker` container's memory limit with the worker. If they outgrow it,
  raise it in
  `grooveshop-infrastructure/manifests/app-constructs/grooveshop/overlays/staging/patches/celery-worker-deployment-patch.yaml`.
- **Refresh exited 3**: staging serves the new database, or the script could not
  ask which one it serves. The last lines name what is unfinished and the
  commands to go on with (see [When a run stops](#when-a-run-stops)).

## Source

| File | Role |
|---|---|
| `grooveshop-infrastructure/manifests/app-directory/app-grooveshop-staging.yaml` | Manual-sync Application |
| `grooveshop-infrastructure/manifests/app-constructs/grooveshop/overlays/staging/middleware-basic-auth.yaml` | BasicAuth middleware |
| `grooveshop-infrastructure/manifests/app-constructs/grooveshop/overlays/staging/ingress-staging.yaml` | Ingresses and exemptions |
| `grooveshop-infrastructure/manifests/app-constructs/grooveshop/overlays/staging/ingress-webhooks.yaml` | Webhook exemptions |
| `grooveshop-infrastructure/manifests/app-constructs/grooveshop/overlays/staging/ingress-docs.yaml`, `ingress-platform-assets.yaml` | Documentation host and the neutral platform asset origins |
| `grooveshop-infrastructure/manifests/app-constructs/grooveshop/overlays/staging/patches/backend-hpa-patch.yaml`, `frontend-hpa-patch.yaml` | HPAs pinned to one replica |
| `grooveshop-infrastructure/manifests/app-constructs/grooveshop/overlays/staging/mailpit.yaml`, `grooveshop-infrastructure/manifests/app-constructs/grooveshop/overlays/staging/patches/backend-deployment-patch.yaml` | Mailpit |
| `grooveshop-infrastructure/manifests/app-constructs/grooveshop/overlays/staging/tenants/` | Per-tenant Ingress overlays |
| `grooveshop-infrastructure/scripts/staging-refresh.sh` | Refresh script |
| `grooveshop-infrastructure/scripts/staging-rewrite-hosts.py` | Hostname check and rewrite and their `REWRITES` table, steps 3 and 5 |
| `grooveshop-infrastructure/scripts/staging-arm-features.py` | Feature arming and sandbox credentials, step 10 |
| `grooveshop-django-api/src/devtools/anonymise/` | The anonymiser, step 4 |
| `grooveshop-django-api/docs/staging-anonymise.md` | What the anonymiser covers and how it fails closed |
| `grooveshop-django-api/src/devtools/demo_store/` | The demo seed, step 9, and its standard VAT row (`catalogue.py`) |
| `grooveshop-django-api/src/vat/migrations/0007_seed_default_vat_rates.py` | Seeds every store's VAT rows, the 24% one included |
| `grooveshop-infrastructure/docs/staging.md` | The runbook this page distils |
