# grooveshop-docs

[![CI](https://github.com/vasilistotskas/grooveshop-docs/actions/workflows/ci.yml/badge.svg)](https://github.com/vasilistotskas/grooveshop-docs/actions/workflows/ci.yml)

The GrooveShop documentation site, published at
[docs.grooveshop.space](https://docs.grooveshop.space).

GrooveShop is a multi-tenant e-commerce platform: a Django API, a Nuxt
storefront, an image service, a gateway for AI agents and the Kubernetes
infrastructure, each in its own repository. This site documents it for two
readers: shop owners who run a store from the admin panel, and the engineers
and AI agents who work on the code. It is a VitePress 2 site, served as a
static nginx image from the platform's own cluster.

## What it publishes

| Section | Path | Language | Access |
|---|---|---|---|
| Admin guide: getting started, catalog, sales, customers, shipping, marketing, content, settings | [`/admin/`](https://docs.grooveshop.space/admin/), [`/el/admin/`](https://docs.grooveshop.space/el/admin/) | English and Greek, page for page | public |
| Developer reference: platform architecture, multi-tenancy, end-to-end flows, operations, per-service reference | [`/dev/`](https://docs.grooveshop.space/dev/) | English | behind basic auth |

The two are separate VitePress builds into one `dist/`: the public site at `/`,
and the developer site at the base `/dev/` (`dist/dev/`, its own JS chunks and
search index included), so the gate on `/dev/` covers everything the developer
pages produce. The build also writes `llms.txt` and `llms-full.txt` for the
public pages and a separate pair under `/dev/`, a `sitemap.xml` of public pages with hreflang
pairs, and a `robots.txt` that disallows `/dev/`.

The source of `/dev/` is public in this repository; the basic-auth gate only
keeps the rendered pages out of search engines and casual browsing.

## Getting started

Prerequisites: Node (see `engines` in `package.json`) and pnpm (pinned in
`packageManager`), and the other GrooveShop repositories checked out as
siblings of this one.

```bash
pnpm install --frozen-lockfile
pnpm dev             # public site
pnpm dev:developer   # developer site, at /dev/
```

`pnpm dev` first runs `pnpm sync:sources`, which copies the per-service
reference docs (today `grooveshop-django-api/docs` and
`grooveshop-media-stream/docs`, declared in `.vitepress/sources.ts`) into
`src/dev/<service>/reference/`. Those copies are gitignored: edit the originals
in their own repository. Set `GROOVESHOP_WORKSPACE` if the siblings live
somewhere else.

## Common commands

```bash
pnpm build:full      # sync sources, build both sites to dist/, write the llms/sitemap/robots files (what CI does)
pnpm preview         # serve dist/, both sites (the /dev redirect, the developer 404 page and caching come from the image's nginx)
pnpm typecheck       # vue-tsc over both sites' .vitepress/
pnpm test            # synced reference pages build whatever HTML-looking text they hold
pnpm check:admin     # fails if the admin guide names anything from the codebase
pnpm check:claims    # fails if a page cites a file that no longer exists (needs the sibling repos)
```

## Writing docs

`AGENTS.md` holds the rules and `AUTHORING.md` the page templates. In short:

- Every developer page names the source files it describes; the code wins over the page.
- The admin guide names nothing from the codebase. It uses the sidebar paths
  and labels a shop owner sees.
- Greek is written natively. Every admin page exists at the same path in both
  languages, and `.vitepress/sidebars/admin-en.ts` and `admin-el.ts` list the
  same paths.
- Diagrams are Mermaid blocks. Dead links fail the build.

## Project layout

```
src/admin/          English admin guide
src/el/admin/       Greek admin guide
src/dev/            developer reference (synced reference/ trees are gitignored)
.vitepress/         public site config, shared config, sidebars, sources.ts, theme and local plugins
dev-site/.vitepress/ developer site config (base /dev/, srcDir src/dev)
scripts/            source sync and lock, postbuild, the check:* gates
docker/             Dockerfile and nginx.conf for the release image
sources.lock.json   the source-repository commits a release publishes
```

## Deployment and release

- CI (`.github/workflows/ci.yml`) builds every pull request and every push to
  `main` through the reusable `.github/workflows/build.yml` (typecheck, tests,
  the `check:admin` and `check:claims` gates, then the site build), and runs
  semantic-release on `main`. Unlike the other GrooveShop repositories, a
  `docs:` commit cuts a patch release here.
- Every code repository's pull requests call `.github/workflows/claims.yml`, which runs
  `check:claims` on that pull request's change and fails one that moves or renames a file or admin screen a
  page cites. The fix is a docs pull request from a branch of the same name, in this repository (a
  fork's is not read: its pages would decide the verdict): while it is open, its pages are the ones
  judged.
- A published release triggers `docker.yml`, which pushes the image to Docker
  Hub (`gro0ve/grooveshop-docs`) and GHCR, tagged `vX.Y.Z` and `latest`.
- The synced reference docs are pinned in `sources.lock.json`.
  `sources.yml` moves the pins when a source repository's `docs/` changes (hourly,
  or by hand), builds with the new pins through
  the same `build.yml`, and commits them as a `docs:` commit, which releases. Never hand-edit the lock.
- The image is deployed through grooveshop-infrastructure (private, Argo CD),
  like every other service.

## Related repositories

- [grooveshop-django-api](https://github.com/vasilistotskas/grooveshop-django-api): Django REST API, admin, and background jobs; the platform's source of truth
- [grooveshop-storefront-ui-node-nuxt](https://github.com/vasilistotskas/grooveshop-storefront-ui-node-nuxt): Nuxt server-rendered storefront for every store
- [grooveshop-media-stream](https://github.com/vasilistotskas/grooveshop-media-stream): NestJS image processing and caching service
- [grooveshop-agent-gateway](https://github.com/vasilistotskas/grooveshop-agent-gateway): Go gateway for AI agents (MCP, UCP, ACP), catalogue feeds and the storefront chat
- grooveshop-infrastructure (private): Kubernetes manifests deployed by Argo CD

## Licence

Source-available under the [PolyForm Strict License 1.0.0](LICENSE.md): you may use it for noncommercial purposes; you may not distribute it or make changes or new works based on it. Commercial use needs a separate licence from the author.
