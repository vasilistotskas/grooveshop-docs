---
title: Testing
description: How the Django test suite is laid out and configured, the multi-tenant lane, xdist rules, the local-run rules that keep the machine alive, what to run before a commit, and what CI runs.
---

# Testing

The suite is pytest with pytest-django and pytest-xdist. It is large, it
runs in parallel by default, and it deliberately strips multi-tenancy for
speed, which is why a second, serial lane exists. The rules at the end of
this page are not style: each one closes a failure that happened.

## Layout

```
tests/
  conftest.py        # settings overrides + fixtures for the main suite
  unit/<app>/        # one directory per app (admin/, asgi/ and wsgi/ included),
                     # plus app/, authentication/, config/ and helpers/ for
                     # cross-cutting tests that belong to no single app
  integration/<app>/ # API-level tests through the DRF client
  utils/
tests_mt/
  conftest.py        # the multi-tenant lane, real router + middleware
```

`pyproject.toml` sets `testpaths = ["tests"]`, so a bare `uv run pytest`
never collects `tests_mt/`.

## The database server

Both lanes run on a PostgreSQL server of their own, never the development one:
`test_db` of `infra.compose.yml`, at `127.0.0.1:5433`. Start it with

```bash
docker compose -f infra.compose.yml up -d --wait test_db
```

It has no named volume and does not flush to disk, so nothing on it is worth
keeping. After a crash it may not start again; remove it with
`docker compose -f infra.compose.yml rm -sfv test_db` and start it again, at the
cost of one cold migration replay. `tests/settings.py` sets its address and user
before `src/settings/` reads `.env`, so a developer's `DB_HOST`, `DB_PORT`,
`DB_USER` and `DB_PASSWORD` never reach a test run; a variable set for the run
itself wins, which is how CI names its own server. `DB_NAME` still comes from
`.env`. When nothing answers, `tests/db_server.py` ends the run before the first
worker starts, with the command above.

## Configuration (`tests/conftest.py`)

Applied at import, before Django starts:

- `PASSWORD_HASHERS` is MD5 only, so every factory user is cheap.
- `DISABLE_CACHE = True` and `MEILISEARCH["OFFLINE"] = True`; index
  signals no-op and no engine is needed. Tests that must talk to a real
  engine carry `@requires_meilisearch`, which skips when none is reachable
  and provisions the indexes once per session when one is.
- `CELERY_TASK_ALWAYS_EAGER = True`: `.delay()` runs inline.
- `DATABASE_ROUTERS = []` and `TenantMainMiddleware` removed: every app's
  tables land in `public` and no `TenantDomain` is needed for
  `testserver`. This is the speed trade that makes schema-binding bugs
  invisible here.

Autouse fixtures reset state between tests: cache clear, DB query reset,
site cache clear, connection close (xdist workers share one Redis and one
Postgres), payment-events Redis client reset, and re-seeding of
`extra_settings` rows and the shipping providers. One autouse fixture
runs `transaction.on_commit` callbacks immediately so signal cascades
complete inside the test.

Fixtures you will reach for:

- `count_queries`: a context manager that fails when a block exceeds
  `max_queries`:

```python
def test_list_is_not_n_plus_one(api_client, count_queries):
    with count_queries(max_queries=6):
        api_client.get("/api/v1/product")
```

- `bind_tenant`, `acs_configured_tenant`, `boxnow_configured_tenant`: put a
  tenant on the connection and fill its carrier credentials, since the
  middleware that would do so is stripped.
- `debug_query_count`, and the `assert_english` marker that pins gettext to
  English for substring assertions on validator messages.

## Factories

Every factory extends `CustomDjangoModelFactory` (`src/devtools/factories.py`);
see [Base classes & patterns](/django/patterns). Parler models get a
translation per configured language automatically. `SortableModel.save()`
puts a new row last in its list, whatever `sort_order` the factory was given
(a model with a typed key, such as `Country`, keeps it). A test moves
rows with `put_in_order()`, as the code does. Only one that needs places that
call never makes, a gap or a tie, writes them with `update()`, and not on a
tree, whose numbers `update()` leaves behind.

## Parallelism and isolation

`addopts` in `pyproject.toml`:

```
--tb=short --maxfail=0 -n auto --dist loadfile --reuse-db
```

- `-n auto` runs one xdist worker per core.
- `--dist loadfile` pins every test in a file to one worker. `worksteal`
  interleaves files on a process and lets module-level singletons
  (translation version tick, extra-settings cache, factory random state)
  and eager signal cascades leak between unrelated tests. It costs about
  30% wall time and removes the random flakes.
- `--reuse-db` keeps each worker's database between runs, so the full
  migration replay only happens on a cold build. **After adding a
  migration, pass `--create-db`** or the reused database is missing your
  column.
- Per-test timeout is 600 seconds (`timeout = 600`).

## The multi-tenant lane (`tests_mt/`)

`tests_mt/` is a sibling of `tests/`, not a subdirectory, so the main
`conftest.py` never applies. It keeps the real `TenantSyncRouter` and
`TenantMainMiddleware`, provisions two tenant schemas per session (`mt_smoke`
and `mt_smoke_b`) beside the seeded `webside` one, and runs a
small set of smoke tests for the class of bug the main suite cannot see:
cross-schema foreign keys, cache-key leaks between tenants, seed migrations
that stop reaching new tenants. It uses its own test database name
(`test_mt_<db>`) because the two lanes build incompatible table layouts.
Run it explicitly and serially:

```bash
uv run pytest tests_mt -n 0
```

## Query budgets and tenant artifacts

A query count that is off by one from the expected number is usually a
django-tenants artifact, not an N+1: the ContentType cache is cleared on
every schema switch and `SET search_path` is issued lazily on the first
query. Warm the code path once before each measured block, then assert.

## Local rules

1. **Run only new or targeted tests locally.** The whole suite belongs to
   CI; a full local run has been OOM-killed. Target a file or a node id:
   `uv run pytest tests/unit/order/test_services.py::test_confirm`.
2. **Never run two pytest invocations at once.** Workers share the
   `test_<db>_gw<N>` databases; a second run truncates the first one's
   tables mid-test.
3. **`--create-db` after a new migration** (see above).
4. **Before every commit**: `uv run ruff check --fix && uv run ruff format`,
   then `uv run ty check`. `ty` is not in pre-commit; the `.claude`
   PostToolUse hook reports per-file findings but never blocks.
5. **`uv run python manage.py makemigrations --check --dry-run`** whenever
   a model changed; the `/migration-check` skill in the Django repo wraps
   this, and `/migration-safety-audit` reviews a new migration against the
   PreSync deploy model (schema lands before the new code rolls). The
   synced [Migration Safety Rules](/django/reference/migrations) page
   is the reference.

## Coverage

`[tool.coverage.report] fail_under = 70` in `pyproject.toml`. Locally,
coverage needs `-n0`:

```bash
uv run pytest --cov=src --cov-report=term --cov-config=pyproject.toml -n0
```

In CI the seven shards upload raw data and the gate job combines them, so
no single shard is expected to reach the threshold on its own.

## CI (`.github/workflows/ci.yml`)

| Job | What it runs |
|---|---|
| Changes | whether a pull request touches anything but the ignored paths; a docs-only one skips the jobs that test code |
| Already tested in its PR | on a push to `main`: `tested=true` when a green pull_request run tested the merge of the PR head into the previous tip of `main` and the pushed tree is that merge's (`.github/scripts/tested_in_pr.sh`) |
| Security Scan (Trivy) | filesystem scan; HIGH/CRITICAL fail |
| Code Quality | `ruff format --check`, `ruff check`, `ty check`, OpenAPI schema validation, committed `schema.yml` matches the code |
| Migration Check | migrates at the base commit (the release still serving), then the head's `makemigrations --check --dry-run`, `migration_preflight` and both django-tenants migration paths on top |
| Test durations | writes the times the shards split from (below) |
| Testing | seven pytest-split shards, one xdist worker per runner vCPU, `--dist loadfile`, with coverage data upload |
| Testing (multi-tenant lane) | `uv run pytest tests_mt -n 0` |
| Coverage Gate | combines the shards, enforces `fail_under` and merges the shards' test durations |
| CI Gate | always reports, and is the one check branch protection requires |
| Release | python-semantic-release on `main`; needs "Already tested in its PR" and Trivy to pass, and every other job to pass or, only when the push is already tested, to be skipped; the published release triggers `docker.yml` |

A `pull_request` run tests GitHub's test merge of the head into `main`, not the head. A push to `main` is
"already tested" when that merge was into the tip of `main` before the push, its tree is the pushed tree, and
every job that tests code succeeded in the newest run of the head. The run names its test merge in the first step
of its "Already tested in its PR" job; no artifact is read. Anything that cannot be proven runs in full: among
others, something landed on `main` after the test merge was built (a release's version commit included), the push
changes `.github/`, the run was re-run or comes from a fork. The whole rule is in `docs/ci.md` of the API
repository.

### How the shards are balanced

pytest-split cuts the suite into contiguous blocks of equal time, so it needs
each test's time on a CI runner. No file of times is committed and nothing is
refreshed by hand:

1. Each shard records the tests it ran. The Coverage Gate job merges them
   (`.github/scripts/merge_test_durations.py`) into the run's `test-durations`
   artifact, kept 90 days. It exists only when every shard passed.
2. The Test durations job of later runs takes the 9 newest of those artifacts,
   only from this repository's own branches, and writes each test's median
   (`.github/scripts/recent_test_durations.py`). Every shard of a run splits
   from that one file.

The cuts move a little from run to run, so a test must not need something
another file left behind on its shard (a Meilisearch index, for example). A test
with no recorded time gets the average weight: it costs balance, never
correctness. The measurements behind the median and the seven shards are in
[CI/CD](/django/reference/ci).

## Source

| File | Role |
|---|---|
| `grooveshop-django-api/pyproject.toml` | `[tool.pytest.ini_options]`, `[tool.coverage.report]` |
| `grooveshop-django-api/tests/conftest.py` | Settings overrides, autouse fixtures, `count_queries`, `bind_tenant` |
| `grooveshop-django-api/tests/settings.py`, `tests/db_server.py` | The database server the suites use, and the check that it answers |
| `grooveshop-django-api/infra.compose.yml` | The `test_db` service |
| `grooveshop-django-api/tests_mt/conftest.py` | Multi-tenant lane |
| `grooveshop-django-api/src/devtools/factories.py` | `CustomDjangoModelFactory` |
| `grooveshop-django-api/src/core/models.py` | `SortableModel.save()` and `put_in_order()` |
| `grooveshop-django-api/.github/workflows/ci.yml` | CI jobs |
| `grooveshop-django-api/.github/scripts/tested_in_pr.sh` | The "already tested in its PR" rule |
| `grooveshop-django-api/.github/scripts/merge_test_durations.py` | Merges the shards' recorded durations |
| `grooveshop-django-api/.github/scripts/recent_test_durations.py` | The median times the shards split from |
| `grooveshop-django-api/.claude/skills/migration-check/`, `migration-safety-audit/` | Migration skills |
