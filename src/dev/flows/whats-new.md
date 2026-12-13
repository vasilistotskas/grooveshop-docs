---
title: "What's new"
description: "End-to-end release notes pipeline: bilingual YAML entries, PR declaration and reusable CI workflow, cluster-driven publishing from live tags, atomic Django sync, visibility and read watermark, admin page and Page Builder summary."
---

# What's new

Store staff and platform operators read plain-words release notes inside the
admin (and reach them from the Page Builder) without anyone maintaining a
separate changelog. Entries live as bilingual YAML files committed alongside
the code in the four public service repositories, are validated in CI, and are
published to Django by the cluster's `deployment-recorder` CronJob only once
every service rollout is complete and every `requires` pull request is
contained in its service's live tag.

The Django models, schema builder and view internals are documented in the
synced [What's New reference](/django/reference/whats-new); the merchant-facing
guide is <a href="/admin/getting-started/whats-new" target="_self">What's new</a>.
This page is the end-to-end flow across all repositories.

## Diagram

```mermaid
flowchart TD
  subgraph Author["Service repo PR (django, storefront, gateway, media-stream)"]
    YAML["whats-new/slug.yaml + PR body What's new: line"] --> WF["whats-new-check.yml"]
    WF --> Check["whats_new_check.py (schema, glossary, placeholders, requires)"]
    WF --> Decl["whats_new_declaration.py (feat/fix/perf PRs)"]
    YAML --> DocsGate["grooveshop-docs/scripts/check-claims.mjs (guide in both sidebars)"]
  end

  subgraph Publish["Cluster deployment-recorder CronJob (every 5 min)"]
    K8s["Live Deployment tags (complete rollouts only)"] --> Pub["publish_releases.py"]
    Pub -- "GraphQL at live tag" --> GH["GitHub: tag:whats-new + release notes"]
    Pub -- "PR mergeCommit + compare" --> Req["requires filter (ahead / identical)"]
    Req -- "PUT + X-Internal-Token" --> MW["InternalRoutesMiddleware"]
  end

  subgraph Django["Django public schema (releases app)"]
    MW --> Sync["sync_releases_payload (validate all, upsert, withdraw absent)"]
    Sync --> DB["Release + WhatsNewEntry (parler)"]
    DB --> Vis["visible_entries / unread_count"]
  end

  subgraph Surfaces["Reader surfaces"]
    Vis --> Admin["Admin header badge + /admin/whats-new/ (WhatsNewView)"]
    Vis --> Summary["GET /api/v1/whats-new/summary"]
    Summary --> NuxtProxy["server/api/builder/whats-new.get.ts"]
    NuxtProxy --> BuilderBtn["Builder/WhatsNew.vue (Page outline footer)"]
  end
```

## How it works

### 1. Entry files and schema rules

A feature or fix that affects store staff or platform operators adds one YAML
file under `whats-new/<slug>.yaml` in the service repository that completes
the change. Filenames must be lowercase kebab-case
(`^[a-z0-9]+(-[a-z0-9]+)*\.yaml$`), unique by slug within the repository;
non-entry files (`README.md`, `entry.schema.json`, `glossary.yaml`) are
skipped.

- **Single schema source.** `grooveshop-django-api/src/releases/schema.py`
  (`build_entry_schema`, `render_entry_schema`) builds the Draft 2020-12 JSON
  Schema from `releases.enum`, `settings.LANGUAGES` and
  `tenant.features.STORE_FEATURES`. `manage.py whats_new_schema`
  (`grooveshop-django-api/src/releases/management/commands/whats_new_schema.py`)
  writes the committed `grooveshop-django-api/whats-new/entry.schema.json`,
  and `grooveshop-django-api/tests/unit/releases/test_schema.py` fails if the
  committed schema drifts.
- **Required fields:** `kind` (`new`, `improved`, `fixed`, `removed`),
  `area` (the store admin sidebar sections plus `platform`), `audience`
  (`staff`, `admin`, `owner`, `platform`), `feature` (a key in
  `STORE_FEATURES` or `null`), and one `{title, body}` object for every code
  in `settings.LANGUAGES` (`el`, `en`; `title` at most 80 characters, `body`
  at most 280 characters, non-blank plain text).
- **Optional fields:** `guide` (English admin-guide path matching
  `^$|^/admin/[a-z0-9/_-]+$`, max 255 chars, or `null`) and `requires` (unique
  list of `<repo>#<number>` pull requests that must also be live before the
  entry publishes). Extra keys are rejected (`additionalProperties: false`).
- **Terminology glossary.** `grooveshop-django-api/whats-new/glossary.yaml`
  pins the canonical `en` → `el` wording (terms such as `Page Builder`,
  `Blog`, `Loyalty`, `Newsletter`, `Badge`, `Alert`, `Slider` and `Call to
  action` stay English in Greek copy; others keep their agreed Greek form).

### 2. PR declaration and reusable CI workflow

`grooveshop-django-api/.github/workflows/whats-new-check.yml` is a reusable
`workflow_call` workflow that checks out both the caller repository and its
own `scripts/` and `whats-new/` tooling:

1. **Entry validation** (`grooveshop-django-api/scripts/whats_new_check.py`):
   checks every `whats-new/*.yaml` file against `entry.schema.json`, slug
   naming and uniqueness, `glossary.yaml` (any English term present in
   `en.title`/`en.body` requires its `el` term in `el.title`/`el.body`),
   banned placeholders (`TODO`, `TBD`, `XXX`, `lorem ipsum`), and `requires`
   (only the four public service repositories in `ALLOWED_REPOS`; with
   `--check-prs`, verifies each PR exists through the GitHub REST API and
   fails closed on HTTP or transport errors).
2. **PR declaration** (`grooveshop-django-api/scripts/whats_new_declaration.py`):
   runs on `pull_request` events. Any PR titled `feat`, `fix` or `perf` (with
   optional scope and `!`) must contain exactly one `What's new:` line in its
   body — `What's new: whats-new/<slug>.yaml`, `What's new: in <repo>#<number>`,
   or `What's new: none` (typographic apostrophes are normalised). When a file
   path is declared, that file must appear in the PR's changed files.

In Django, `grooveshop-django-api/.github/workflows/whats-new.yml` calls the
reusable workflow on `pull_request` (`opened`, `edited`, `synchronize`,
`reopened` — so editing the PR body re-runs the declaration check without
restarting the main test suite) and on `push` to `main`. Other service
repositories pin it by commit SHA.

Separately, `grooveshop-docs/scripts/check-claims.mjs` checks every
`whats-new/*.yaml` entry across the four public service repositories and
fails if a set `guide` path is not listed in both admin sidebars
(`admin-en.ts` as given, `admin-el.ts` prefixed with `/el`).

### 3. Deployment recorder and publishing

The `deployment-recorder` CronJob
(`grooveshop-infrastructure/manifests/app-constructs/grooveshop/recorder/recorder.yaml`)
runs every five minutes (`*/5 * * * *`) using the `grooveshop-django-api`
image: first `record_deployments.py`, then
`grooveshop-infrastructure/manifests/app-constructs/grooveshop/recorder/files/publish_releases.py`.
See also `grooveshop-infrastructure/docs/deploying.md` ("What is live").

- **Published services and live tags.** `publish_releases.py` reads
  `grooveshop-infrastructure/manifests/app-constructs/grooveshop/recorder/files/services.txt`
  and takes every row whose fourth column names a Django `Service` (`backend`,
  `frontend-nuxt`, `agent-gateway`, `media-stream`; `docs-deployment` has `-`
  and is skipped). It reads each Deployment's rollout directly from the
  cluster.
- **Complete rollouts only.** If any published service is rolling or stalled,
  the script logs why and exits 0 without sending a `PUT`, so a half-rolled
  state can never withdraw entries.
- **GitHub fetch.** Using a short-lived GitHub App installation token from
  the `github-deployments-app` secret, the script sends one GraphQL query
  (`SERVICE_QUERY`) per service at `<live_tag>:whats-new` plus
  `release(tagName: $tag)` for the release notes, skipping non-`.yaml` files
  and `glossary.yaml`. Each entry receives `id = "<service>/<stem>"` and
  `release = "<service>"`.
- **`requires` gating.** `filter_entries` resolves each `<repo>#<pr>` via
  `PR_QUERY` (`mergeCommit.oid`) and `GET /repos/<owner>/<repo>/compare/<oid>...<live_tag>`.
  Only a status of `ahead` or `identical` satisfies the requirement. Unmerged
  PRs, commits not yet in the live tag, or repositories not in `live_by_repo`
  hold the entry back (omitted from the payload and logged).
- **Auth, dry run and rollback.** `PUBLISH_DRY_RUN=true` prints the planned
  services, entries and held-back items and sends nothing. Otherwise the
  script sends `PUT $DJANGO_SYNC_URL`
  (`http://backend-service:80/api/v1/internal/releases/sync`, from
  `deployment-recorder-config`) with `X-Internal-Token` from the per-overlay
  sealed `releases-sync` Secret (`RELEASES_SYNC_SECRET`). Any non-204 reply
  exits 1 so `GrooveShopDeploymentRecordsStale` catches it. Rolling a service
  back to an older tag drops any `whats-new/*.yaml` added after that tag (and
  any entry whose `requires` commit is no longer in the live tag), so the next
  sync withdraws them until a roll-forward restores them.

### 4. Sync endpoint and entry lifecycle

Cluster-internal calls to `PUT /api/v1/internal/releases/sync` dial
`backend-service` with no resolvable tenant `Host`, so
`grooveshop-django-api/src/tenant/internal.py: InternalRoutesMiddleware`
intercepts the path before `TenantMainMiddleware`, checks `X-Internal-Token`
in constant time on bytes against `RELEASES_SYNC_SECRET` (answering 404 on a
missing/wrong token or empty secret so the route does not advertise itself),
and runs `handle_sync_request` in the `public` schema. The host-routed DRF
counterpart is `grooveshop-django-api/src/releases/views.py:
internal_releases_sync` (excluded from `schema.yml`).

`grooveshop-django-api/src/releases/sync.py: sync_releases_payload` applies
the full desired state in one transaction:

1. **Validate all before writing.** Checks `environment` against
   `grooveshop-django-api/src/releases/environment.py: expected_sync_environment`
   (`production` and `staging` accept only their own environment; `dev` and
   `ci` accept either), validates `services`, and validates every entry
   against `build_entry_schema()`. The first error aborts with `422`
   `{detail, code: "invalid_entry", entry}` and writes nothing.
2. **Upsert and withdraw.**
   - New `entry_id`: created with `published_at = now` and `release` pointing
     to that service's current `Release`.
   - Existing `entry_id`: updates only changed metadata and translations,
     clears `withdrawn_at` if it was previously withdrawn, and preserves
     `published_at` and `release`.
   - Absent `entry_id`: sets `withdrawn_at = now` once (later syncs do not
     overwrite an existing `withdrawn_at`).
   - Returns `204`.

### 5. Visibility and the read marker

`grooveshop-django-api/src/releases/visibility.py` (`visible_entries`,
`unread_count`) is the single predicate shared by the admin header badge, the
What's New page and the editor summary endpoint:

- `withdrawn_at` is null and `environment == active_environment()`.
- `audience` is at or below the caller's role in the current store
  (`STAFF < ADMIN < OWNER` via `tenant.membership.get_membership`). Platform
  superusers see all store audiences on a store host and all audiences
  including `platform` in the control plane (public schema); `platform`
  entries never appear on a store host.
- On a store host, `feature` is empty or
  `grooveshop-django-api/src/admin/features.py` (`store_features(request).shows(request, name, kind=Kind.SETUP, has_data=_no_data)`)
  admits it — meaning the feature is `LIVE`, or `SETTING_OFF` for a user who
  holds `CONFIGURE_PERMISSION`.

Each user's read position is `UserAccount.whats_new_seen_at`
(`grooveshop-django-api/src/user/models/account.py`, `default=timezone.now,
db_default=Now()`), so new accounts start with zero unread entries.
`unread_count(request)` counts `visible_entries(request)` with
`published_at > whats_new_seen_at`.

### 6. Admin page and Page Builder summary

- **Admin header and page.** `grooveshop-django-api/src/admin/whats_new.py`
  (`AdminWhatsNewMixin`, `WhatsNewView`) is mixed into both `MyAdminSite`
  (`src/admin/admin.py`) and `PlatformAdminSite` (`src/admin/platform_site.py`).
  `each_context` computes `whats_new_url` and `whats_new_unread` in one query
  (skipped on `_popup` and for callers without admin access) for the header
  button in `grooveshop-django-api/src/core/templates/admin/base_site.html`.
  Opening `/admin/whats-new/` (`src/core/templates/admin/whats_new.html`,
  `whats_new_entry.html`) reads the visible and unread entries first, then
  updates only the caller's own `whats_new_seen_at` in the public schema to
  `max(published_at)` of the unread entries read (so an entry synced
  concurrently is never skipped). Two tabs render: **What's new** (unread,
  grouped by `Area` in sidebar order) and **Changelog** (all visible, newest
  first, grouped by localised month and year). Entry copy and guide links
  (`grooveshop-django-api/src/admin/docs.py: admin_guide_url`) follow the
  reader's active admin language (`active_language_code()`), not the store's
  `available_locales`.
- **Page Builder summary.** `GET /api/v1/whats-new/summary`
  (`grooveshop-django-api/src/releases/views.py: WhatsNewSummaryView`,
  operation `getWhatsNewSummary`) returns `{unread, url}` where `url` is the
  absolute URL of the store admin's What's New page on the store's API host.
  It uses `STAFF_AUTHENTICATION` and
  `[AgentBuilderAccess, StoreStaffModelPermissions]` over `BuilderDocument`,
  and `grooveshop-django-api/src/tenant/api_tokens.py`
  (`BUILDER_SESSION_EXTRA_ROUTES`) admits `StaffTokenScope.BUILDER` tokens.
  On the storefront,
  `grooveshop-storefront-ui-node-nuxt/server/api/builder/whats-new.get.ts`
  authenticates via `requireBuilderStaff`, proxies to Django with
  `Cache-Control: private, no-store` and validates with
  `zGetWhatsNewSummaryResponse`.
  `grooveshop-storefront-ui-node-nuxt/app/components/Builder/WhatsNew.vue`
  (mounted in the Page outline footer of `app/components/Builder/Editor.vue`)
  fetches in `onMounted` so the editor never waits for it, hides the button on
  failure, shows a `<UChip>` badge while `unread > 0`, and opens `summary.url`
  in a new tab.

## Invariants

- **Entries publish only from live, completed rollouts.** `publish_releases.py`
  skips the sync while any published service is rolling or stalled, and holds
  back any entry whose `requires` commit is not contained in its service's live
  tag.
- **Full-state atomic sync.** Django validates every entry against the same
  generated schema (`build_entry_schema`) before writing; one invalid entry
  returns 422 and changes nothing.
- **One visibility predicate.** Admin header, admin page and builder summary
  all call `visible_entries` / `unread_count` so counts and lists never
  disagree.
- **Watermark never skips concurrent publishes.** `WhatsNewView` advances
  `whats_new_seen_at` only to the newest `published_at` actually read by that
  request, never to `timezone.now()`.
- **Reader language, not store locales.** Copy and guide links follow the
  signed-in reader's active admin language.
- **Unauthenticated internal sync hides itself.** A missing or wrong
  `X-Internal-Token` (or empty `RELEASES_SYNC_SECRET`) returns 404.

## Failure modes

- **A service rollout is in progress or stalled:** `publish_releases.py` logs
  the service state and exits 0 without a PUT; existing entries remain live
  and no alert fires for a normal rollout.
- **Sync returns 422 `invalid_entry` or 404:** `publish_releases.py` logs the
  offending entry and exits 1; the CronJob fails and
  `GrooveShopDeploymentRecordsStale` alerts after 30 minutes without a
  successful run (check `RELEASES_SYNC_SECRET` or schema drift).
- **A `requires` PR is not merged or its service is behind:** the entry is
  held back and logged as `hold <id>: <reason>` without failing the sync; it
  publishes automatically on the first run after the required release rolls
  out.
- **A service rolls back:** entries added after the rolled-back tag (and
  entries depending on it) disappear from the next sync payload; Django sets
  `withdrawn_at` and hides them until the roll-forward sync clears
  `withdrawn_at` (preserving `published_at`).
- **Builder summary fetch fails:** `app/components/Builder/WhatsNew.vue` logs
  a warning and hides the button; the Page Builder keeps working normally.

## Source

| File | Role |
|---|---|
| `grooveshop-django-api/src/releases/models.py`, `src/releases/enum.py`, `src/releases/managers.py` | `Release`, `WhatsNewEntry`, choices and querysets in the public schema |
| `grooveshop-django-api/src/releases/schema.py`, `src/releases/management/commands/whats_new_schema.py`, `tests/unit/releases/test_schema.py` | Draft 2020-12 entry schema builder, generator command and freshness test |
| `grooveshop-django-api/whats-new/entry.schema.json`, `whats-new/glossary.yaml` | Committed entry schema and canonical `en` → `el` glossary |
| `grooveshop-django-api/scripts/whats_new_check.py`, `scripts/whats_new_declaration.py` | CI entry validator and PR `What's new:` declaration check |
| `grooveshop-django-api/.github/workflows/whats-new-check.yml`, `.github/workflows/whats-new.yml` | Reusable CI workflow and Django caller |
| `grooveshop-django-api/src/releases/environment.py`, `src/releases/sync.py` | Environment check and transactional `sync_releases_payload` / `handle_sync_request` |
| `grooveshop-django-api/src/tenant/internal.py` | `InternalRoutesMiddleware` pre-tenant route table and constant-time token check |
| `grooveshop-django-api/src/releases/views.py`, `src/releases/urls.py`, `src/tenant/api_tokens.py` | Host-routed sync view, `WhatsNewSummaryView` and `BUILDER_SESSION_EXTRA_ROUTES` |
| `grooveshop-django-api/src/releases/visibility.py`, `src/user/models/account.py` | `visible_entries`, `unread_count` and `UserAccount.whats_new_seen_at` |
| `grooveshop-django-api/src/admin/whats_new.py`, `src/admin/docs.py`, `src/admin/admin.py`, `src/admin/platform_site.py`, `src/admin/features.py` | `AdminWhatsNewMixin`, `WhatsNewView`, `admin_guide_url` and feature gating |
| `grooveshop-django-api/src/core/templates/admin/base_site.html`, `src/core/templates/admin/whats_new.html`, `src/core/templates/admin/whats_new_entry.html` | Admin header button/badge and What's New / Changelog page templates |
| `grooveshop-infrastructure/manifests/app-constructs/grooveshop/recorder/files/publish_releases.py`, `grooveshop-infrastructure/manifests/app-constructs/grooveshop/recorder/files/services.txt`, `grooveshop-infrastructure/manifests/app-constructs/grooveshop/recorder/recorder.yaml`, `grooveshop-infrastructure/docs/deploying.md` | Cluster publisher script, service table, CronJob manifest and deploy docs |
| `grooveshop-storefront-ui-node-nuxt/server/api/builder/whats-new.get.ts`, `app/components/Builder/WhatsNew.vue`, `app/components/Builder/Editor.vue` | Page Builder summary proxy route and Page outline footer button |
| `grooveshop-docs/scripts/check-claims.mjs` | Entry `guide` link verification against both admin sidebars (`admin-en.ts`, `admin-el.ts`) |
