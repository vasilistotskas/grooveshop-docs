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
`REWRITES` table in `grooveshop-infrastructure/scripts/staging-rewrite-hosts.py` (run as step 7 of
the refresh) and the per-tenant Ingress overlays under `overlays/staging/tenants/` must
agree; a tenant present in one and not the other either fails DNS or 404s at
`tenant/resolve`. A platform default is never a tenant's hostname.

The script rewrites every production `TenantDomain` and `django_site` row,
and the hosts embedded in content (blog and product bodies, notification
links and messages, the store's logo and favicon URLs), to its staging twin,
then asserts none is left. A production host it does not know aborts the
step: add the new tenant's pair to `REWRITES`. It is idempotent, refuses to
run unless `SYSTEM_ENV` is `staging`, and can be run on its own through
`manage.py shell` when production content reaches staging again.

## Refreshing from production

```bash
./scripts/staging-refresh.sh        # prompts unless --yes
```

`grooveshop-infrastructure/scripts/staging-refresh.sh` passes `--context grooveshop` on every
`kubectl` call, so the shell's current context does not matter. It runs on
Linux (it needs `flock`) and takes these steps:

1. `pg_dump`s production's database in custom format, excluding the
   schemas and extensions the Zalando operator owns. It then gates on the
   dump size and on `pg_restore --list` before anything irreversible.
2. Drops the staging database and creates an empty scratch database,
   `groovedb_scrub`. A scratch database a killed run left behind is dropped
   here.
3. `pg_restore`s the dump into the scratch database.
4. Anonymises the scratch database with `manage.py staging_anonymise` (see
   [Customer data on staging](#customer-data-on-staging)). A failure drops
   the scratch database and stops the refresh.
5. Renames the scrubbed scratch database to `groovedb`, the name the staging
   services use.
6. Copies the production media across, leaving out customers' avatars.
   Longhorn does not cross namespaces without explicit CSI configuration, so
   this is a `tar` stream out of the production backend pod to a local
   archive, checked with `gzip -t`, then a one-shot busybox pod in the
   staging namespace that mounts **only** the staging media PVC, wipes it and
   extracts the archive.
7. Rewrites every production hostname to its staging twin with
   `grooveshop-infrastructure/scripts/staging-rewrite-hosts.py` and
   re-provisions the platform control-plane host
   (`manage.py bootstrap_platform`), without which the backend startup probe
   never passes.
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

After step 10 the script runs `clear_cache --all`, which walks every active
tenant schema itself, and rolls out `celery-beat` (so it drops the
production-only schedule rows the restore carried) and the frontend (so the
Nuxt pods drop any half-warm tenant-resolve state from before the database
was swapped underneath them).

Wall time is a few tens of minutes, growing with the data volume. It
**wipes staging**: anything created there since the last refresh is gone,
and a failed run leaves staging with no database until the next one
succeeds. It is for making a dry-run realistic, not a precondition for a
sync.

### Temporary files and a killed run

The raw dump and the media archive are written with mode 0600 inside a
private 0700 `staging-refresh.*` directory in `$TMPDIR` (default `/tmp`). The
exit trap removes it, and SIGHUP, SIGINT or SIGTERM end the run through that
trap, never as "done".

A hard kill (SIGKILL, an out-of-memory kill) skips the trap. The next
confirmed run in the same temporary root cleans up after it: it removes this
user's unlocked refresh directories, deletes the media pod (labelled
`app.kubernetes.io/name=staging-refresh-media`, with the run's directory name
in `staging-refresh-run`) of every run whose directory is gone or unlocked,
and drops the scratch database in step 2. A live run holds a lock on its
directory throughout, so its pod is never touched. Run one refresh at a time,
always with the same `$TMPDIR`: a run started with another one has its pod
judged by a directory this run cannot see.

### When a step fails

Steps 1 to 5 stop the run at the failing command, and the failing command's
own exit code (or 129, 130 or 143 on SIGHUP, SIGINT or SIGTERM) is the
script's, with no `INCOMPLETE` line. Once the swap is done, a media or
hostname failure (steps 6 and 7) stops the run as well, and a signal during
steps 6 or 7 records the interrupted step too; both end with exit 3 and
`INCOMPLETE (n): <step>` in place of the failing command's own exit code.
Steps 8 to 10, the cache purge and both rollouts record their failure and
carry on, ending with exit 3 and `INCOMPLETE (n): <step>` naming each failed
step. A signal during steps 8 to 10, the cache purge or the rollouts does not
record the interrupted step: if no earlier step (or cleanup) already failed,
the script prints no `INCOMPLETE` line (and no "done" line) and exits with
the signal's code (129, 130 or 143), not 3. The swap stays in effect, and any
failure in steps 6 or 7 — or any signal after step 5 — stops the script before
the remaining steps run, without listing those skipped steps in `INCOMPLETE`.
Before using staging to validate a release, run the failed or interrupted step
and every remaining step in order, or re-run the refresh.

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
  database, and the only way to `groovedb` is the rename in step 5, after the
  anonymiser has succeeded. The exit trap drops the scratch database and
  removes the temporary directory on any failure or signal; after a hard kill
  `groovedb_scrub` and that run's unlocked `staging-refresh.*` directory in
  `$TMPDIR` (default `/tmp`, holding the raw dump and, from step 6 on, the
  media archive) stay behind until the next confirmed run cleans them up, so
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
- **`tenant/resolve` 404 after a refresh**: hostname rewrite did not run
  or the tenant overlay is missing; compare `REWRITES` with
  `overlays/staging/tenants/`.
- **A staging checkout charged a real card**: a `*_live_mode` switch was
  on. The anonymiser forces every one off and the arming script refuses to run
  while one is on, which means the database did not go through a refresh.
- **Refresh failed in step 1 to 5**: the script exits with the failing
  command's own code. `pg_restore` exiting non-zero on operator-owned objects
  is the known cause for step 3; the exclude flags in step 1 exist for it. An
  anonymiser failure (step 4) leaves staging with no database: fix the cause
  and run the script again.
- **Refresh exited 3 with `INCOMPLETE (n): <step>` (or was signalled after step 5)**:
  the swap happened, so staging now holds the new database. Re-running only the
  named steps is enough only when the script ran to the end and only steps 8 to
  10, the cache purge or the rollouts failed (the script prints the re-run
  command for the demo seed and feature arming steps, while the Meilisearch
  step prints only that staging search is empty until re-run). A failure in step
  6 or 7 — or any signal after step 5 — stops the script immediately, so the
  later steps (hostname rewrite and platform bootstrap, Meilisearch indexing,
  demo seed, feature arming, cache purge and both rollouts) never ran and are
  not listed; finish the failed or interrupted step and every remaining step in
  order, or re-run the refresh, before trusting staging.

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
| `grooveshop-infrastructure/scripts/staging-rewrite-hosts.py` | Hostname rewrite and its `REWRITES` table, step 7 |
| `grooveshop-infrastructure/scripts/staging-arm-features.py` | Feature arming and sandbox credentials, step 10 |
| `grooveshop-django-api/src/devtools/anonymise/` | The anonymiser, step 4 |
| `grooveshop-django-api/docs/staging-anonymise.md` | What the anonymiser covers and how it fails closed |
| `grooveshop-django-api/src/devtools/demo_store/` | The demo seed, step 9, and its standard VAT row (`catalogue.py`) |
| `grooveshop-django-api/src/vat/migrations/0007_seed_default_vat_rates.py` | Seeds every store's VAT rows, the 24% one included |
| `grooveshop-infrastructure/docs/staging.md` | The runbook this page distils |
