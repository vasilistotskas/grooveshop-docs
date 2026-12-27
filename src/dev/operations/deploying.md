---
title: Deploying
description: "How a release becomes a running pod: semantic-release and image publish per repository, the image pins Argo CD reads, why a green Argo status can lie, how to verify a rollout, and why no cache purge follows a frontend deploy."
---

# Deploying

A deploy is three separate things that are easy to conflate: a release
(CI cuts a tag and publishes an image), a pin change (a commit to the
infrastructure repository), and a rollout (Argo CD applies the pin and
Kubernetes rolls the pods). Each has its own place to verify, and the last
one has a cache in front of it.

## Diagram

```mermaid
flowchart LR
  M[merge to main] -->|semantic-release| R[GitHub release vX.Y.Z]
  R -->|docker.yml| I[gro0ve/* + ghcr.io image]
  I -.->|human bumps pin| P[app-grooveshop.yaml]
  P -->|app-root syncs child spec| A[app-grooveshop Application]
  A -->|PreSync Job| H[migration_preflight, migrate_schemas, check_store_settings, collectstatic, meili settings, slot backfill, offered prices, mark_migrations_may_serve]
  H --> D[Deployments roll]
  D -->|all Healthy: PostSync Job| S[record_serving_migrations, rebuild_page_text]
  D -->|new build id| C[fresh Nitro cache namespace in Redis]
```

## Release flow per repository

| Repository | Version cut by | Image published by | Registries |
|---|---|---|---|
| `grooveshop-django-api` | python-semantic-release in `ci.yml` on `main` | `docker.yml` on `release: published`, plus `workflow_dispatch` with a pre-release tag for branch builds | `gro0ve/grooveshop-django-api`, `ghcr.io/<repo>` |
| `grooveshop-storefront-ui-node-nuxt` | semantic-release (`package.json`) on `main` | `docker.yml` on `release: published`, plus `workflow_dispatch` with a pre-release tag for branch builds | `gro0ve/grooveshop-storefront-ui-node-nuxt`, `ghcr.io/<repo>` |
| `grooveshop-media-stream` | semantic-release on `main` | `docker.yml` as above | `gro0ve/grooveshop-media-stream`, `ghcr.io/<repo>` |
| `grooveshop-docs` | semantic-release on `main` | `docker.yml` as above | `gro0ve/grooveshop-docs`, `ghcr.io/<repo>` |
| `grooveshop-agent-gateway` | **manual tag**: `release.yml` runs on `push: tags: ['v*.*.*']` and creates the GitHub release itself | the same workflow | `gro0ve/grooveshop-agent-gateway`, `ghcr.io/<repo>` |

A dispatched branch build pushes the `image_tag` it is given, so the first step
of each `docker.yml` refuses anything but a pre-release tag (`vX.Y.Z-<suffix>`,
such as `v1.2.3-mt.1`) before any login or push: a plain `vX.Y.Z` belongs to a
release, and a dispatch must never overwrite the image production pins.

In `grooveshop-django-api` and `grooveshop-storefront-ui-node-nuxt` a
merge skips the tests on `main` when the pull request's run tested the merge of
its head into the tip of `main` it landed on
(`.github/scripts/tested_in_pr.sh`), the merged tree is the tested one, the merge
changes nothing under `.github/` and the pull request's newest run passed every
job that tests code at its first attempt, from a branch of the repository itself.
The release then starts within a minute of the merge; otherwise `main` runs the
full workflow first ([CI](/django/testing)).

Commit type decides the bump (`feat` minor, `fix`/`perf` patch). The image
workflow triggers on the published release and lags the tag by several
minutes, so a green CI run does not mean the image exists yet. Check
before pinning:

```bash
curl -s "https://hub.docker.com/v2/repositories/gro0ve/grooveshop-django-api/tags/vX.Y.Z" | head -c 120
```

A pin to a tag that is not there parks the rollout in `ImagePullBackOff`.

## Where the pins live

`grooveshop-infrastructure/manifests/app-directory/app-grooveshop.yaml`
(production, automated sync) and `app-grooveshop-staging.yaml` (staging,
manual sync). Each file carries six pin sites:

- `spec.sources[0].kustomize.images`: five entries, one per image
  (`grooveshop-django-api`, `grooveshop-storefront-ui-node-nuxt`,
  `grooveshop-media-stream`, `grooveshop-agent-gateway`,
  `grooveshop-docs`).
- `spec.sources[1].helm.valuesObject.image.tag`: the PreSync
  `backend-prepare` hook's tag. It lives in its own Helm chart
  (`prepare-helm`) because kustomize rejects the bare `generateName` Argo
  needs for hook resources.

A third source pulls the Meilisearch chart from its upstream repository;
its `targetRevision` is a chart version, not an image pin, and moving it
moves the search engine too.

**The Django tag appears twice per file and must move together.** Hook
bumped but pods not: migrations relocate tables and the old pods query
`public` and find nothing, a total outage. Pods bumped but hook not: the
hook runs the old image, which has none of the new release's migrations.
`grooveshop-infrastructure/scripts/check-pin-lockstep.sh` refuses such a
commit. The `/update-deploy-version` skill in the
infrastructure repository edits every pin and confirms both Django sites
moved; it does not commit or push.

## A push alone changes nothing

Both files are Argo `Application` manifests managed by the app-of-apps
root (`grooveshop-infrastructure/manifests/app-root.yaml`, path `manifests/app-directory`). A commit
changes the manifest in git; the child's spec in the cluster changes only
when `app-root` syncs it. Until then the child reports **Synced against the
old pins**. Force the root, then confirm the child's spec:

```bash
kubectl --context grooveshop -n argocd patch app app-root --type merge \
  -p '{"metadata":{"annotations":{"argocd.argoproj.io/refresh":"hard"}}}'
kubectl --context grooveshop get app app-grooveshop -n argocd \
  -o jsonpath='{.spec.sources[0].kustomize.images}{"\n"}{.spec.sources[1].helm.valuesObject.image.tag}{"\n"}'
```

That proves the spec changed. The child compares it against the cluster on
its own reconciliation tick (three minutes by default), and its status still
reads `Synced` / `Succeeded` from the previous operation until then.
Hard-refresh the child too, then judge the deploy by the Deployment and its
rollout, never by Argo's status alone:

```bash
kubectl --context grooveshop -n argocd patch app app-grooveshop --type merge \
  -p '{"metadata":{"annotations":{"argocd.argoproj.io/refresh":"hard"}}}'
kubectl --context grooveshop -n grooveshop get deploy -o jsonpath='{range .items[*]}{.metadata.name}{"\t"}{.spec.template.spec.containers[0].image}{"\n"}{end}'
kubectl --context grooveshop -n grooveshop rollout status deploy/backend --timeout=600s
```

## The PreSync job

`grooveshop-infrastructure/manifests/app-constructs/grooveshop/prepare-helm/templates/job.yaml` runs one command
per deploy, before any pod rolls: `manage.py prepare_release`
(`grooveshop-django-api/src/core/management/commands/prepare_release.py`). It
starts Django once and runs these steps in order, each as `manage.py` would run
it alone, and names each in the log as `[prepare] step N/7`:

| Step | Command | On failure |
|---|---|---|
| 0 | `migration_preflight` | the sync aborts |
| 1 | `migrate_schemas` | the sync aborts |
| 2 | `check_store_settings` | the sync aborts |
| 3 | `collectstatic` | the sync aborts |
| 4 | `meilisearch_apply_settings --all-tenants` | reported, the run goes on |
| 5 | `backfill_recommendation_slots` | reported, the run goes on |
| 6 | `backfill_offered_prices --all-tenants` | the sync aborts |
| 7 | `mark_migrations_may_serve` | the sync aborts |

A gate stops the run with its command's own error and exit status. Steps 4 and 5
are convergence, not gates: no active tenants yet is normal on a fresh
bring-up, any other failure of step 4 means real index drift, and step 5 seeds
the recommendation slot rows for tenants that predate the engine. Step 7 marks,
in every schema, the release whose pods may now serve (see step 0). The job
needs the Redis and RabbitMQ secrets to start Django, has
`activeDeadlineSeconds: 1800` and `backoffLimit: 2`. Do not create a tenant
while a sync is in flight: the tenant-creation migrate races the hook.

### Step 0: the migration preflight

The schema lands before the new code, and the previous release keeps
querying it until its last pod exits. `manage.py migration_preflight`
(`grooveshop-django-api/src/core/db/migration_safety.py`) checks `public` and
every tenant schema. For each one it judges the pending migrations from
every release that may serve it, whose migrations' state is that release's
models:

- the release the schema's record names: the migrations applied there, less
  those the deploy has files for that the record lacks, with Django's
  squash rules run on the rest. The PostSync
  `backend-record-serving` Job writes the record
  ([below](#the-postsync-job)) once every resource of the sync is Healthy,
  so the image that runs it is the one that serves;
- each release whose PreSync hook passed since, marked by its step 7
  (`manage.py mark_migrations_may_serve`): its pods may serve beside the
  old ones, or alone, until a PostSync hook records a release, which clears
  the markers. An attempt that stopped part way marks nothing, so its retry
  is judged from the record alone, not from what it committed.

A schema without a record (before its first PostSync hook, or a store created
since the last) is judged against what it has applied, and so is a retry
there: it can refuse a migration that builds on what the failed attempt
committed. Django's `docs/migrations.md` gives the way on. The preflight reads
the record and the markers under the advisory lock their writers hold, so a
record written meanwhile is seen whole or not at all. It blocks
any pending operation whose database effect removes, renames or tightens a
table or column one of those releases still uses:

- a dropped or renamed column or table;
- a NOT NULL column added without `db_default`;
- a column made NOT NULL without `db_default`;
- a new CHECK, UNIQUE or foreign key constraint on a table already in use that
  names no `contract_of`, a field change that adds one included: the serving
  release may still write rows it refuses;
- a `RunSQL` drop that does not declare `contract_of`, or whose expand
  migration is pending in the same deploy.

The preflight writes nothing. A failure stops the sync before any DDL runs,
and the old pods keep serving. Argo CD does not retry a failed sync of the same commit
by itself. When the release is at fault, the way on is a new commit. When the
check only could not run (the database was unreachable), sync the same commit
again with
`grooveshop-infrastructure/scripts/argocd-sync.sh`. The same command runs in the Django CI
`Migration Check` job after migrating a database at the base commit.

Because it reads the database, not the git history, it also catches a pin
that skips a Django release. The expand migration and its contract then
arrive together, and the fix is to pin the intermediate release first. The
rule and the two-release recipe are the synced
[Migration Safety Rules](/django/reference/migrations). The runbook
for a failed preflight is in `grooveshop-infrastructure/docs/deploying.md`.

### The PostSync job

`grooveshop-infrastructure/manifests/app-constructs/grooveshop/prepare-helm/templates/record-serving-job.yaml`
runs `manage.py after_release`
(`grooveshop-django-api/src/core/management/commands/after_release.py`) once the
new release serves, by the same runner as the PreSync command
(`grooveshop-django-api/src/core/management/release_steps.py`):

| Step | Command | On failure |
|---|---|---|
| 0 | `record_serving_migrations` | the sync fails, with the new pods serving |
| 1 | `rebuild_page_text --all-tenants --stale` | reported, the sync succeeds |

Step 1 reads the text of a store's built pages again when the new image pins
another block list than the release was read with, so a page with a new kind of
block is found by the store search without a publish.

When step 0 fails, or a sync fails because another resource never
became Healthy, the record still names the release before and the new
release's marker stays pending, so every later deploy is judged from both.
Record again from a pod of the release that serves before any further deploy
(the runbook is in `grooveshop-infrastructure/docs/deploying.md`). A
rollback to a Django release older than the one that added both commands
writes neither: deploy the current release again before any contract.

Read the hook's log while it is alive:

```bash
kubectl --context grooveshop -n grooveshop logs -l app.kubernetes.io/component=backend-prepare -f
```

## The documentation site

This site is the sixth repository and deploys the same way as the rest.
`grooveshop-docs` cuts a version with semantic-release in its own
`ci.yml`, `docker.yml` publishes the image on the published release, and
its tag is one of the five kustomize pins in both Argo files.

The Django and media-stream reference pages under `/dev/*/reference` are
copied from those repositories' `docs/`, as the docs repository's source list declares, at the
commit `sources.lock.json` pins. `.github/workflows/sources.yml` keeps the
pin current: hourly or by hand, it reads each source's `main`
(`scripts/source-lock.mjs resolve`), and when a `docs/` tree changed it builds
the site with the new pins through the same gates as any push (`build.yml`) and commits them as a
`docs(sources):` commit. That commit cuts a patch release, so a source
docs change reaches a new image tag without a docs-repo edit; moving the
image pin in the infra repository stays the deploy step, as for every
release.

A page that cites a file or an admin screen of another repository breaks the
next docs release when that repository moves it, so each code repository's pull
requests call `grooveshop-docs/.github/workflows/claims.yml`: the docs site's
citation gate, run on that pull request's change. A failure names the page, the
line and the citation; the fix is a docs pull request from a branch of the same
name, whose pages are judged while it is open. The branch must be in
`grooveshop-docs` itself, not a fork, whose pages would decide the verdict. The
verdict holds for that pull request's pages as they were when the job ran:
merge the code pull request first, then re-run the docs one's CI before merging
it.

The image holds two VitePress builds in one tree: the public site at `/`
and this developer site, built on its own at the base `/dev/` (the `build`
script in `grooveshop-docs/package.json` runs both). Every file the
developer site emits, its pages, JS chunks, search index and hashmap,
therefore lies under `/dev/`, the one prefix the ingress gates, and the
public build holds none of it. The image's nginx
(`grooveshop-docs/docker/nginx.conf`) serves everything under `/dev/` with
`Cache-Control: private`, so Cloudflare in front of the host never stores
a copy of a gated response.

The workload is `grooveshop-infrastructure/manifests/app-constructs/grooveshop/base/docs.yaml` in the shared construct: Deployment
`docs-deployment` running nginx on port 80 behind Service `docs-svc`, with
the same `preStop` sleep as every other Traefik-facing pod. Its Ingress is
**not** in `base/` — each overlay publishes its own host:

- **Production** (`grooveshop-infrastructure/manifests/app-constructs/grooveshop/overlays/production/ingress-docs.yaml`) serves
  `docs.grooveshop.space` as two Ingress objects on one host, because the
  middleware chains differ. Everything is public except `/dev`, which goes
  through the `docs-basic-auth` middleware; Traefik matches the longer
  `PathPrefix` first, so the developer tree takes the gated router. The
  `llms.txt` corpora follow the same split. Only the first Ingress carries
  the `cert-manager` annotation; a second owner on the same host would
  make ingress-shim fight over the `Certificate`.
- **Staging** (`grooveshop-infrastructure/manifests/app-constructs/grooveshop/overlays/staging/ingress-docs.yaml`) serves
  `docs-staging.grooveshop.space` as a single Ingress with the whole host
  behind the staging basic-auth, so the production path split is moot
  there.

One step is specific to this repository: both `ci.yml` and `docker.yml`
check out `grooveshop-django-api` next to the docs checkout and run
`scripts/sync-sources.mjs` before building, which is what copies the
synced reference pages in. The image is built from the result, so the
reference tree in a published image is as fresh as the Django `main` at
build time.

## Staging is its own file and manual

`app-grooveshop-staging.yaml` has no `automated` block. Bump it in its own
commit and sync by hand:

```bash
argocd app sync app-grooveshop-staging
# or, without the CLI
kubectl --context grooveshop -n argocd patch app app-grooveshop-staging --type merge \
  -p '{"operation":{"sync":{"syncStrategy":{"hook":{}}}}}'
```

See [Staging](/operations/staging).

## Rollouts of the autoscaled Deployments

`backend` and `frontend-nuxt` run two to four pods and spread their new
ReplicaSet across the nodes with a hard rule (`DoNotSchedule` per
ReplicaSet), so on a full node the next new pod waits for an old one to go.
Their `maxUnavailable` is `67%`, rounded down: one pod of two, two of
three, two of four. At three pods a rollout guarantees one serving until
the new pods are Ready. With a fixed `1` the rollout stalled at three pods
on 22 December 2026. Their staging patches set `1`: with one pod, `67%`
rounds down to none and the rollout would need room for a second pod.
`grooveshop-infrastructure/scripts/check-rollout-strategy.py`, run by
`validate-manifests.sh` over every rendered root, refuses a Deployment with
that spread whose rollout could stall or stop every pod at any pod count it
can run.

## `base/` edits reach production immediately

`manifests/app-constructs/grooveshop/base/` is shared by both overlays and
production auto-syncs. Every Deployment there carries
`reloader.stakater.com/auto: "true"`, so a ConfigMap or Secret change rolls
the production pods the moment it merges, on whatever image production is
pinned to. Keep `base/` changes out of a staging-pin PR; put them in the
production-pin PR or their own.

## Storefront deploys start from an empty page cache

The SSR renders of the routes in `shared/constants/prerender.ts` live in
shared Redis for up to an hour (`nuxt.config.ts` gives them
`cache: { varies: ['host', 'x-device-class', 'x-tenant-epoch'] }` with `swr: 3600` for the
brand pages, 300 seconds for the homepage, 600 and 300 for the blog and
catalogue families). Until 2026-09-07 a deploy inherited the previous
build's entries — old text, and asset URLs the new image no longer served
— for as long as each entry lived, while Argo read Healthy (2026-08-27:
prod served the old jurisdiction clause on `/terms-of-use` after a fully
green v3.160.3 rollout). `server/plugins/storage.ts` now mounts the cache
under `cache:<buildId>:`, a uuid Nuxt mints per build, so new pods read and
write a namespace nothing has written to yet, and the superseded build's
keys are unlinked a minute after start-up (`sweepSupersededBuildCaches`).
There is no purge step after a storefront deploy. A purge probe run right
after one reports low counts because the cache is cold, not because a
pattern is wrong.

The purge endpoint is for merchant-time invalidation — a Django edit that
must show before a route's TTL — and every layer and command is in
[Caches & purging](/operations/caches). Diagnose a suspected stale
page without purging by appending `?cb=<timestamp>`: a fresh cache key
renders fresh, so old text on the bare URL and new text with `?cb=` is an
entry inside the current build's TTL, not a failed deploy.

## Traefik-facing pods need `preStop`

Every Deployment that Traefik routes to (`backend`, `frontend-nuxt`,
`media-stream`, `agent-gateway`, `static-deployment`, `docs-deployment`)
carries a native
`lifecycle.preStop.sleep` of 10 seconds so in-flight keep-alive connections
drain before the endpoint is removed. Without it a rolling update produces
a burst of 503s on `/_nuxt` chunks. Add it to any new Ingress-backed
Deployment.

## Running `manage.py`

A `manage.py` command on staging or production runs in a pod of its own, from a
`grooveshop-infrastructure` checkout:

```bash
uv run -q scripts/manage-pod.py staging check
uv run -q scripts/manage-pod.py staging shell < script.py
uv run -q scripts/manage-pod.py production clear_cache --all
```

It is not run with `kubectl exec` in the backend: that starts a second Django
inside the serving container, against the same memory limit, and can get the
backend OOM-killed. What reads the serving process itself (a file in the
container) stays an `exec`.

`grooveshop-infrastructure/scripts/manage-pod.py` builds the pod from the backend
Deployment's pod template as the cluster has it: its image (the copy the node
holds, so a run does not need Docker Hub), environment, service account, mounts,
resources and node selection, with a memory limit of its own, no probes, and labels
that no Service, autoscaler or PodDisruptionBudget selects. The pod never preempts
another; `--dry-run` asks the cluster whether it admits the pod and creates nothing,
which `grooveshop-infrastructure/scripts/promote.py` does before anything moves.
Arguments and standard input reach the command, and its exit code is the script's.
125 means the script could not run it, or its pod ended under it (out of memory,
past the deadline, evicted), and it says which; 128 + the signal, that a signal
stopped the script. A connection to the cluster that drops for a moment gives
kubectl's own 1. A command run at a terminal gets one, for one that asks
(`changepassword`). The pod is removed on every way out; one that a
killed run left is removed by the next run in that environment. `--env NAME=VALUE`,
before the environment, sets a variable for that command (never a secret), and
`--deadline SECONDS` changes how long the pod may live.

## Verify what is served, not what is deployed

1. Pods actually run the new tag:
   `kubectl --context grooveshop get pods -n grooveshop -o jsonpath='{range .items[*]}{.metadata.name}{"\t"}{.spec.containers[0].image}{"\n"}{end}'`
2. The PreSync migration applied: the hook log shows `Applying ...` lines
   and no error.
3. The rendered text changed: `curl -s https://<storefront host>/<route> | grep -c "<new string>"`.
4. For a tenant-aware change, check more than one tenant host; anything
   from one tenant showing on another's host is a cross-tenant leak.

## Failure modes

- **`ImagePullBackOff`**: the tag does not exist yet; wait for
  `docker.yml` or fix the pin.
- **Argo Synced, pods on the old image**: `app-root` has not synced the
  child spec, or the child has not reconciled; hard-refresh both.
- **PreSync Job gone, sync loops**: the hook failed and
  `HookFailed` deleted it; re-run with matching Django tags and watch the
  log live.
- **PreSync fails at step 0 with `BLOCK ...` lines**: the preflight
  refused a migration that would break the serving release. Nothing was
  migrated. `contract_of ... is pending in this same deploy` means the
  pin skips a release, so pin the intermediate one first. Anything else
  needs a Django fix: revert the pin and split the change.
- **Green rollout, old page**: not the Nitro cache — each build has its
  own namespace. Confirm the pods run the new image, then Cloudflare. A
  page that differs with `?cb=` is a within-build TTL entry; purge its
  surface from the tenant's Cache tool.
- **Green rollout, one API response stale**: Django's own `CustomCache`,
  which is not per build; `clear_cache <surface>`.

## Source

| File | Role |
|---|---|
| `grooveshop-infrastructure/manifests/app-directory/app-grooveshop.yaml` | Production pins, automated sync |
| `grooveshop-infrastructure/manifests/app-directory/app-grooveshop-staging.yaml` | Staging pins, manual sync |
| `grooveshop-infrastructure/manifests/app-root.yaml` | App-of-apps root |
| `grooveshop-infrastructure/manifests/app-constructs/grooveshop/prepare-helm/templates/job.yaml` | PreSync hook |
| `grooveshop-infrastructure/manifests/app-constructs/grooveshop/prepare-helm/templates/record-serving-job.yaml` | PostSync hook: the record of the release that serves, then the page texts |
| `grooveshop-infrastructure/manifests/app-constructs/grooveshop/base/*.yaml` | Deployments, Reloader annotations, `preStop` |
| `grooveshop-infrastructure/manifests/app-constructs/grooveshop/base/backend.yaml`, `grooveshop-infrastructure/manifests/app-constructs/grooveshop/base/frontend.yaml` | The autoscaled Deployments' rollout strategy |
| `grooveshop-infrastructure/scripts/check-rollout-strategy.py` | Refuses a rollout strategy that cannot finish |
| `grooveshop-infrastructure/scripts/manage-pod.py` | A `manage.py` command in a pod of its own |
| `grooveshop-infrastructure/manifests/app-constructs/grooveshop/base/docs.yaml` | Documentation Deployment and Service |
| `grooveshop-infrastructure/manifests/app-constructs/grooveshop/overlays/production/ingress-docs.yaml`, `grooveshop-infrastructure/manifests/app-constructs/grooveshop/overlays/staging/ingress-docs.yaml` | Documentation hosts and the `/dev` basic-auth split |
| `grooveshop-infrastructure/docs/deploying.md` | The runbook this page distils |
| `grooveshop-infrastructure/.claude/skills/update-deploy-version/SKILL.md` | Pin-bump skill |
| `grooveshop-django-api/.github/workflows/ci.yml`, `docker.yml` | Release and image publish; the `Migration Check` deploy replay |
| `grooveshop-django-api/.github/scripts/tested_in_pr.sh`, `grooveshop-storefront-ui-node-nuxt/.github/scripts/tested_in_pr.sh` | Skip the tests on `main` when the PR run already passed the tree |
| `grooveshop-django-api/src/core/management/commands/prepare_release.py` | The PreSync command and its steps |
| `grooveshop-django-api/src/core/management/commands/after_release.py`, `src/core/management/release_steps.py` | The PostSync command and its steps; the runner of both |
| `grooveshop-django-api/src/core/management/commands/migration_preflight.py`, `src/core/db/migration_safety.py` | PreSync step 0 and its classifier |
| `grooveshop-django-api/src/core/db/serving_migrations.py`, `src/core/management/commands/record_serving_migrations.py`, `src/core/management/commands/mark_migrations_may_serve.py` | The serving record, the markers and their two writers |
| `grooveshop-storefront-ui-node-nuxt/.github/workflows/docker.yml`, `grooveshop-media-stream/.github/workflows/docker.yml`, `grooveshop-docs/.github/workflows/docker.yml` | Image publish on release |
| `grooveshop-docs/.github/workflows/sources.yml`, `scripts/source-lock.mjs`, `sources.lock.json` | The pinned reference-docs commits and the job that moves them |
| `grooveshop-docs/.github/workflows/claims.yml`, `scripts/check-claims.mjs` | The citation gate on the code repositories' pull requests |
| `grooveshop-docs/package.json`, `grooveshop-docs/docker/nginx.conf` | The developer site's own build at `/dev/`, the public site without it, and the `private` caching of everything under `/dev/` |
| `grooveshop-agent-gateway/.github/workflows/release.yml` | Tag-triggered release and image |
| `grooveshop-storefront-ui-node-nuxt/nuxt.config.ts`, `shared/constants/prerender.ts` | SWR route rules |
| `grooveshop-storefront-ui-node-nuxt/server/api/admin/cache/purge.post.ts` | Purge endpoint |
