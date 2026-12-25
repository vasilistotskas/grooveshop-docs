---
title: Infrastructure
description: What the infrastructure repository contains, how Argo CD applies it, and the commands operators use.
---

# Infrastructure

`grooveshop-infrastructure` holds the Kubernetes manifests for the whole
platform: a K3s cluster with Traefik ingress, managed by Argo CD in an
app-of-apps layout. A push to this repository is a deploy.

## Layout

| Path | Role |
|---|---|
| `grooveshop-infrastructure/manifests/app-root.yaml` | The root Application pointing at `app-directory/` |
| `manifests/app-directory/` | One Argo CD Application per component: the platform app, its staging twin, the two tenant ApplicationSets, Argo CD itself, and the operators (cert-manager, Longhorn, Postgres, Redis, RabbitMQ, Reloader, Sealed Secrets, VictoriaLogs) |
| `manifests/app-constructs/grooveshop/base/` | Deployments, Services, ConfigMaps, HPAs, PDBs, shared Traefik middlewares, and the `Redis`, `RabbitmqCluster` and `postgresql` custom resources. The docs site is here too (`docs.yaml`) |
| `manifests/app-constructs/grooveshop/overlays/production/`, `overlays/staging/` | Ingresses, sealed secrets, patches, and one directory per tenant under `tenants/` (copy `TEMPLATE`) |
| `manifests/app-constructs/grooveshop/prepare-helm/` | The PreSync hook chart that runs `migrate_schemas`, `collectstatic`, the Meilisearch index settings and the recommendation-slot backfill before pods roll |
| `docs/` | Runbooks: deploying, staging, tenant onboarding, missing secrets, sealed-secrets keys |
| `untracked/` | Gitignored: plaintext secrets, `seal.sh`, local scripts |

Image tags are pinned in `grooveshop-infrastructure/manifests/app-directory/app-grooveshop.yaml`
in **six** places: five kustomize images (Django, storefront, media stream,
agent gateway, docs) and the PreSync hook's Helm tag, which must equal the
Django tag. Chart and image versions are read from the manifests, never
copied into prose.

## Commands

```bash
kubectl --context grooveshop apply -f manifests/app-root.yaml -n argocd          # first-time bootstrap
kubectl --context grooveshop port-forward svc/argocd-server -n argocd 8080:443   # Argo CD for the CLI (ClusterIP only)
argocd app sync app-grooveshop-staging                      # staging is manual-sync
./scripts/staging-refresh.sh --dry-run                      # would the refresh go through? staging keeps its database; never beside another run
./scripts/staging-refresh.sh                                # clone prod into staging
cd untracked/secrets && ./seal.sh [staging]                 # seal plaintext secrets into the overlay
kubectl --context grooveshop get deploy -n grooveshop -o jsonpath='{range .items[*]}{.metadata.name}{"\t"}{.spec.template.spec.containers[0].image}{"\n"}{end}'   # what is RUNNING
```

There is no build step. Verify what is running rather than trusting the
Argo CD sync status; a child Application can report "Synced" against old
pins until the root app refreshes.

## Status of this section

The infrastructure section of these docs is not written yet. The
repository's `AGENTS.md` and the runbooks under `docs/` are the guide
until then; the operator-facing procedures already have pages under
[Deploying](/operations/deploying), [Staging](/operations/staging),
[Secrets](/operations/secrets) and [Backups](/operations/backups),
and the environment map is under
[Environments & domains](/platform/environments).
