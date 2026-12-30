---
title: Security model
description: Every authentication surface, how authorisation is derived from tenant membership, CSRF and CORS per tenant, the storefront CSP, ingress limits and how secrets are handled.
---

# Security model

The platform has several distinct identities and refuses to let them
blur: a customer is a row in a tenant schema, a store operator is a public
identity with a membership, an AI agent holds an OAuth bearer minted in a
tenant schema, and internal services prove themselves with shared secrets.
Authorisation is derived from those facts, never from a flag on a user
row.

## Authentication surfaces

```mermaid
flowchart LR
  C["Customer browser"] -- "allauth headless via Nuxt" --> Knox["Knox Bearer token"]
  C -- "single-use ticket" --> WS["WebSocket"]
  S["Store operator"] -- "PlatformStaffBackend" --> Admin["Django admin session"]
  S -- "StaffBearer token" --> API["Store-scoped API"]
  A["AI agent"] -- "OAuth 2.1 code + PKCE" --> IDP["allauth.idp"]
  IDP --> Agent["/api/v1/agent/*"]
  G["Gateway, media stream"] -- "X-Internal-Token" --> Internal["Internal endpoints"]
```

| Surface | Mechanism | Where |
|---|---|---|
| Customer API | Knox token in `Authorization: Bearer …`. Seven-day TTL, auto-refreshed after a day of age, capped at thirty days from creation regardless of the expiry field; ten tokens per user. A token works only while the session it was given to signs its customer in: every request checks it, so a sign-out or an ended session refuses it at once | `src/settings/auth.py: REST_KNOX`, `src/core/api/tokens.py: BoundedTokenAuthentication` |
| Customer login, signup, MFA | django-allauth headless (`/_allauth/app/v1/…`), proxied by Nuxt. Social sign-in is Google and Facebook: the storefront runs the provider's OAuth itself (`server/routes/auth/google.get.ts`, `facebook.get.ts`) and hands allauth the token (`provider/token`), so it offers only the providers whose allauth flows include `provider_token` (`usableSocialProviders`, `shared/utils/socialProviders.ts`) and that the store's `SOCIAL_LOGIN_PROVIDERS` setting lists; the storefront's `/auth/<provider>` answers 404 for any other before starting a flow. TOTP, recovery codes, WebAuthn and passkeys; the session token strategy mints the Knox token | `src/settings/auth.py: HEADLESS_*`, `MFA_*`, `SOCIALACCOUNT_PROVIDERS`; `src/tenant/allauth_adapter.py`; `src/core/api/tokens.py: SessionTokenStrategy`; Nuxt `server/api/_allauth/**`, `server/utils/socialProvider.ts`, `shared/utils/socialProviders.ts` |
| Customer session in the storefront | `nuxt-auth-utils` sealed cookie holding the allauth session token and the Knox access token. Every write goes through one file: a sign-in, a sign-out or new tokens end the session's generation, and a late answer of an ended one writes nothing | `nuxt.config.ts: runtimeConfig.session`, `shared/auth.d.ts`, `server/utils/userSession.ts` |
| WebSocket | A single-use ticket minted by `POST /api/v1/websocket/ticket` (valid sixty seconds, passed as `?ticket=`) and consumed atomically from Redis with GETDEL in the connecting tenant's schema; Knox tokens and cookies are not accepted on the socket, and a user with no live Knox token is refused at both minting and connect | `src/notification/views/websocket.py`, `src/core/middleware/channels.py` |
| Admin session | Django session auth. The admin login form calls `PlatformStaffBackend.authenticate_staff`, which resolves against the **public** schema only and requires `is_staff`; the backend's ordinary `authenticate()` returns `None` so the storefront login can never produce a platform identity. Everyone (a store's Owner, Admin and Staff, and platform superusers) then needs a second factor in the same form: an authenticator (TOTP) or recovery code checked with allauth's own helpers, or, with no authenticator yet, enrolment in place (secret, a first code, ten recovery codes shown once). Five wrong codes refuse further tries for fifteen minutes. A signed-in person connects another app or makes new recovery codes on "Two-step verification" in the account menu; `manage.py reset_staff_mfa <email>` removes an authenticator lost with its codes. Another app, or its removal, ends the account's other sessions on every host, its staff tokens, its page builder tickets and the AI apps it connected (`UserAccount.security_stamp`, a part of the session hash; the list is in [Staff identity](/django/reference/api-staff-identity)), and every such change is mailed to the person. A forgotten staff password is reset from the login page with Django's `PasswordResetView` / `PasswordResetConfirmView` pinned to the public schema: one task per request finds the eligible accounts (no enumeration), budgets per client address (429) and per target address (silently dropped), the email in the store's `default_locale`, a one-use token valid `PASSWORD_RESET_TIMEOUT` (3600 s); the reset signs nobody in, leaves authenticators alone and ends the account's staff tokens, builder tickets and AI apps, as every way to set a staff password does (`src/admin/staff_access.py`) | `src/tenant/auth_backends.py`, `src/admin/forms.py`, `src/admin/staff_mfa.py`, `src/admin/staff_mfa_page.py`, `src/admin/password_reset.py`, `src/tenant/management/commands/reset_staff_mfa.py`, `src/settings/auth.py: STAFF_PASSWORD_RESET` |
| Store-scoped API for operators | `StaffBearer` tokens (`PlatformStaffToken`, a Knox subclass in the shared-only `tenant` app) minted on the platform host at `/api/v1/platform/auth/login`; the authenticator engages only on its own keyword so it composes with the customer authenticator. The login asks the same second factor as the admin in a `code` field, checked by the same helper with the same five-try lockout (`401 mfa_code_required` / `mfa_wrong_code`, `429 mfa_locked`); it never enrols, so an account with no authenticator gets `403 mfa_enrolment_required` until it has signed in to the admin once | `src/tenant/staff_api.py`, `src/tenant/api_tokens.py`, `src/admin/staff_mfa.py`, `docs/api-staff-identity.md` |
| AI agents | Django is an OAuth 2.1 authorisation server (`allauth.idp`): authorisation code with PKCE at `/identity/o/authorize`, discovery at `/.well-known/openid-configuration` and `/.well-known/oauth-authorization-server`, open dynamic client registration. Resources under `/api/v1/agent/*` accept **only** these bearers (`AgentTokenAuthentication`), never Knox or sessions, and answer 401 with a `Bearer` challenge. The gateway verifies a presented bearer against `/api/v1/agent/me`, answers invalid tokens with the RFC 9728 `WWW-Authenticate` challenge, and lets anonymous requests through | `src/settings/auth.py: IDP_OIDC_*`, `src/agent/views.py`, `grooveshop-agent-gateway/internal/identity`, Nuxt `server/routes/.well-known/oauth-protected-resource.get.ts` |
| Internal services | A shared secret compared in constant time. `X-Internal-Token` on tenant resolve (unlocks the ACP token and the AI profile), and as the only credential (the `internalToken` scheme, 404 to anyone else) on the AI usage routes, the agent's internal order read and the domains feed; the gateway's `/internal/*` routes for order events and feed invalidation; `x-internal-secret` on the media stream's admin endpoints, and a separate read-only bearer token (`METRICS_BEARER_TOKEN`) on its `/metrics`; `NUXT_CACHE_PURGE_TOKEN` on the Nuxt purge route | `src/tenant/internal.py` (`is_internal_caller`, `InternalTokenAuthentication`), `internal/server/internalapi.go`, media `InternalSecretGuard` and `MetricsTokenGuard` |

Rate limiting on the auth endpoints is Django-side as well:
`src/core/middleware/allauth_ratelimit.py` keys on
`src/core/client_ip.py: client_ip_or_peer` (the edge-proven visitor, else the
peer Traefik saw), never on a bare `X-Real-IP`, and allauth's own limits apply
to dynamic client registration.

### Codes mailed to a customer

Beside allauth's attempts per code, an address has a daily limit on wrong codes and
one on the mails of sign-ups (`src/user/code_attempts.py`; the numbers are in
`src/settings/auth.py`). The answer past one is a 429 that is the same for an address
with an account and one without, and no code is mailed. A password, a passkey, a
provider and a password reset go on working. The storefront says so with
`app/components/Auth/DailyLimit.vue`.

To lift the limits of one address before the day ends, for a customer who asks, run
this, for the store they shop at ([Running `manage.py`](/operations/deploying#running-manage-py)):

```bash
uv run -q scripts/manage-pod.py production clear_address_limits customer@example.com --tenant <schema>
```

It clears every count of the address
(`src/user/management/commands/clear_address_limits.py`) and names those that had one.
A sign-up has no account yet, so this is a command and not an action on the customer's
page. The reference is `docs/allauth-schema.md` in the Django repository.

A sign-up's account is made only when its code is entered: until then it is an entry in
Redis (`src/user/kept_signup.py`), so the address of a sign-up is always a proven one.

### Staff sign-in attempts

allauth's limiter covers `/_allauth/` only, so the admin login and the staff
token login count wrong passwords themselves. Both reach the password through
`PlatformStaffBackend.authenticate_staff`, which calls
`src/tenant/staff_login_limits.py`, so the two share one count. Each attempt is
counted **before** the password is checked (an atomic `add` then `incr`, using
the value it returns), and an attempt over any budget is refused without
looking at the password; counting afterwards would let every request in
flight read a count below the limit while Argon2 runs. Three counters, each
over a `WINDOW_SECONDS` window (default 900 s) in `settings.STAFF_LOGIN_LIMITS`:

| Counter | Default budget | Scope of the lock |
|---|---|---|
| Account and proven address (`MAX_FAILURES_PER_ACCOUNT_ADDRESS`) | 5 | That address only, so someone who knows a staff email cannot lock the owner out of the owner's own address |
| Account-wide ceiling (`MAX_FAILURES_PER_ACCOUNT`) | 50 | The account, for everyone: bounds a run spread over many addresses |
| Proven address (`MAX_FAILURES_PER_IP`) | 20 | That address, across accounts; a success does not clear it |

A proven address is `edge_client_ip`: the request carried the edge's
`X-Origin-Verify`. IPv6 counts on its /64, IPv4 on the full address. Without
that proof the only address known is a shared Cloudflare edge node or SNAT
gateway, so no address counter applies and the account ceiling alone bounds
the attacker. The identifier is the submitted one, lower-cased and hashed,
whether or not it names an account. A lock lasts until the window that began
with the first attempt ends; refused attempts do not extend it. The admin
answers "Too many failed sign-in attempts. Try again later.", the token
endpoint `429 login_locked`. A right password clears the account's counters
for that address; a password reset from the login page or
`manage.py reset_staff_mfa <email>` clears every count of the account. The
keys are `global:` (one budget across every store host) and `strict:`.

**If the cache is down**, staff sign-in is refused on purpose
(`StaffLoginUnavailable`), with the password never checked; otherwise
overloading Redis would lift the limits. The admin form shows "Sign-in is
temporarily unavailable, try again shortly." with one ERROR line per attempt.
The token endpoint normally answers `429 throttled` before its view runs:
`StaffLoginThrottle` (`src/core/api/throttling.py`, rate `staff_login` in
`src/settings/api.py: REST_FRAMEWORK`, off under `DEBUG`) is `fail_closed`, so its
strict-key cache error denies the request. Only where that rate is off does
the view itself answer `503 staff_login_unavailable`. Nothing signs a staff
member in while Redis is down: `manage.py changepassword <email>` (run at a
terminal, which its prompts need: [Running `manage.py`](/operations/deploying#running-manage-py))
sets a password without the cache and ends the account's sessions, staff tokens and
AI apps, but the next sign-in is still refused, and
`reset_staff_mfa` needs the cache to clear the counters. Restore Redis first. The
full design is in [Staff identity](/django/reference/api-staff-identity).

## Authorisation

### Customers

`DEFAULT_PERMISSION_CLASSES` is `IsAuthenticatedOrReadOnly`: anonymous
reads on the catalogue, authenticated writes everywhere, and any endpoint
that needs anonymous writes (guest checkout, contact form) sets `AllowAny`
explicitly. Tenant scoping is not a permission: a customer authenticated
on a host is by construction a customer of that store, because their user
row and their Knox token exist only in that schema (`src/settings/api.py` comment
on the default permissions).

Object ownership uses `src/core/api/permissions.py: IsOwnerOrAdmin` and
`IsOwnerOrAdminOrGuest`, which check the `user`, `owner` or `created_by`
field. The guest variant additionally accepts a guest order when the
`uuid` query parameter equals the object's UUID, which is how an anonymous
buyer reads their own order.

### Store staff

Roles live on `UserTenantMembership.role` (`src/tenant/enum.py:
TenantMembershipRole`): `staff` sees the operational admin, `admin` also
manages settings and the team, `owner` is an admin who cannot be demoted or
removed by other admins, and a tenant always keeps at least one owner.
`member` is retired and no longer issued.

Two pieces of code turn a role into rights:

- `src/tenant/auth_backends.py: TenantRolePermissionBackend` computes Django
  model permissions from the role in the **current** tenant. It grants
  nothing unless the user object carries `PLATFORM_IDENTITY_ATTR`, the
  provenance stamp set only by `PlatformStaffBackend` and
  `PlatformStaffTokenAuthentication`. Platform-scope apps are never
  granted at any role (`src/tenant/role_scopes.py`).
- `src/tenant/membership.py: is_store_staff` is the API twin: true for a
  platform superuser, or for a stamped identity holding an active
  staff-capable membership in the current tenant. `src/core/api/permissions.py`
  builds `IsStoreStaff`, `StoreStaffModelPermissions` and the staff bypass
  in the owner permissions on it.

**`request.user.is_staff` is never an authorisation signal on an API
request.** `UserAccount` is mirrored per schema, and the multi-tenant
cutover copied users id-preserving, so a tenant-schema customer row can
carry `is_staff` or `is_superuser` as residue and can even share a primary
key or an email with a platform operator. Only provenance is safe, which is
why `IsPlatformSuperuser` honours `is_superuser` solely on stamped
identities or on the public schema itself.

**A team login counts only on staff surfaces.** On a store's API a platform identity (the admin session or a `StaffBearer` token) is taken up only by a view one of whose permission classes is `staff_only`, or by an action the view names in `staff_actions` (`grooveshop-django-api/src/tenant/membership.py`, `src/core/api/permissions.py`). Every other route takes the store's own customers: to it the team login is a visitor. A `StaffBearer` token is refused outright before that when it has no staff role in the store, or is a builder session outside the builder's routes (`src/tenant/api_tokens.py`). The Django admin is not ruled by this: it has its own check, a platform staff session with a staff role in the store (`src/admin/admin.py: MyAdminSite.has_permission`).

### Platform operators

The control-plane API (`TenantAdminViewSet`) requires
`IsPlatformOperator` and the public schema; lifecycle moves go through the
dedicated `suspend` and `activate` actions rather than a writable
`is_active`. `is_protected` tenants refuse all of them.

### Feature gates

Plan and runtime feature gates answer 404, not 403, so a disabled feature
does not reveal that it exists. They are described in
[Multi-tenancy](/platform/multi-tenancy).

## CSRF and CORS per tenant

One rule serves both (`src/tenant/middleware.py: origin_belongs_to_tenant`): an
origin is trusted when its scheme is `https` (plus `http` under `DEBUG`)
and its host is one of the tenant's `TenantDomain` rows. `TenantCsrfMiddleware`
extends Django's origin check with it; `src/tenant/signals.py:
allow_tenant_origin` feeds it to django-cors-headers, whose static
`CORS_ALLOWED_ORIGINS` holds only the platform origins.
`CORS_ALLOW_ALL_ORIGINS` is never set because credentials are on.
`TenantCookieDomainMiddleware` scopes the session and CSRF cookies to the
request host's registrable domain (`api.example.test` becomes
`.example.test`) so each store's cookies stay inside its own scope; the
static `SESSION_COOKIE_DOMAIN` and `CSRF_COOKIE_DOMAIN` are `None` on
purpose.

## Content Security Policy in the storefront

`shared/utils/csp.ts` is the single builder of the policy, a pure function
whose only consumer is `server/middleware/3.csp.ts`, which sets it on every
HTML response. In
production every uncached SSR response carries a per-request nonce with
`'strict-dynamic'`, stamped onto the markup by `server/plugins/csp-nonce.ts`.
Cached SWR pages and prerender passes are nonce-free, keeping
`'unsafe-inline'` effective, because a nonce reused for a cache lifetime is
no nonce. A nonce also disables `'unsafe-inline'` for event-handler
attributes, so the nonce policy adds `script-src-attr 'unsafe-hashes'` with
the sha256 of the one inline handler `@nuxt/image` renders on the server
(`onerror` on every `<NuxtImg>` / `<NuxtPicture>`, which records an image
that failed before hydration); a spec recomputes the hash from the installed
module. The nonce-free policy has no such directive, because a hash there
would switch `'unsafe-inline'` off. Per-tenant inputs come from `event.context.tenant`:
`apiDomain` replaces the platform host in `connect-src`, `assetsDomain` and
`staticDomain` are added to `img-src` and `connect-src`, pixel origins are
emitted only when the tenant provisioned an id, and
`allowedCspSources` from the `Tenant` row extends `script-src`, `img-src`,
`connect-src` and `frame-src`. Payment iframes need every CDN hop in the
policy. The maps need two entries: the origin of
`NUXT_PUBLIC_MAPS_TILE_JSON_URL` (the platform maps host) in `connect-src`,
where MapLibre's worker fetches the TileJSON and the tiles, and
`worker-src 'self'` for that worker, a same-origin `/_nuxt/` file. No tile
provider appears anywhere; see [Maps](/operations/maps).

### Framing

No storefront page may be framed: `frame-ancestors 'none'` in the policy and
`X-Frame-Options: DENY` (set by `server/middleware/3.csp.ts` on every
response it sees, the API's included). One function decides the exceptions
(`builderFraming`, `server/utils/builderSession.ts`), and it is called on the
request itself:

- **The page editor's preview** (the editor itself is in [Page builder foundation](/flows/page-builder))
  shows the store's real pages in an iframe of the editor. A request gets
  `frame-ancestors 'self'` and `X-Frame-Options: SAMEORIGIN` only when both
  hold: it asks for the page as the preview (the `builder-canvas` query
  parameter, `BUILDER_CANVAS_QUERY`), and it carries a live staff session
  (the `__Host-` builder cookie, SameSite=Strict).
- **A share-preview link** (`/_builder/preview/<token>`, with or without a
  language prefix, `isBuilderSharePath`) gets `frame-ancestors https:` and
  no `X-Frame-Options` at all, which cannot say "any HTTPS site". The
  merchant's AI app shows a draft by framing its share link (agent gateway
  #218). The page is read-only and gated by its token, and whoever frames it
  already holds the token. It has no controls to click, so a framer gains
  nothing the link does not give.

Why the editor's preview is not a clickjacking opening:

- **Only the store frames it.** `'self'` admits the store's own pages, the
  editor among them. No other site can frame a store page, the preview
  included, since its own origin is never `'self'`.
- **Another site cannot make one.** The staff cookie is SameSite=Strict,
  so a page on another site that frames or links the preview sends none,
  and the answer is `'none'`.
- **No framed copy is kept.** The decision is made on the request itself,
  outside Nitro's page cache: a cached render is handed only the `varies`
  headers, never the cookie, so no cache entry holds anyone's framing.
  Every preview request, signed in or not and whatever its status, answers
  `Cache-Control: private, no-store` with no edge directive
  (`isBuilderCanvasResponse`, `server/utils/edgeCache.ts`). The
  Cloudflare rule follows the origin, so nothing from it is stored at the
  edge either.

The storefront's routers use the ingress middleware
`security-headers-storefront`, which has no `frameDeny`: Traefik writes its
headers with `Header.Set`, so a `frameDeny` there would replace the
storefront's own answer. The Django admin's routers (`*-ingress-api`,
`*-ingress-platform`) use `security-headers-backend`, also without
`frameDeny`, because Django sets `X-Frame-Options` itself. Every other host,
the docs and the asset hosts among them, keeps `frameDeny`
(`grooveshop-infrastructure/manifests/app-constructs/grooveshop/base/ingress-traefik.yaml`).

## Ingress

Traefik middlewares in `grooveshop-infrastructure/.../base/`:

| Middleware | Applied to |
|---|---|
| `redirect-https`, `security-headers` (HSTS, nosniff, frame deny, referrer and permissions policies; `geolocation=(self)` so the locker map can find the shopper, camera and microphone off) | Every host; the storefront's routers take `security-headers-storefront` and the Django admin's `security-headers-backend`, the same headers without frame deny, since the app owns framing there |
| `rate-limit-api` | API hosts, asset hosts, the control plane, the docs |
| `rate-limit-agent`, `rate-limit-chat` | The gateway paths on storefront hosts; chat is the strictest because it pays per token |
| `limit-api-body` | Every route to the backend: a 64 MiB ceiling on the request body, because Django on ASGI spools the whole body to disk before any application code runs (`grooveshop-infrastructure/manifests/app-constructs/grooveshop/base/middleware-body-limit.yaml`). A rendered route to `backend-service` without a ceiling fails the manifest gate (`grooveshop-infrastructure/scripts/check-traefik-references.py`) |
| `limit-attachment-body` | The contact-attachment upload paths, with a much tighter ceiling in place of the platform one |
| `platform-basic-auth`, `docs-basic-auth` | The control plane, in front of Django auth, so schema-dropping actions never sit on a tenant's cookie or CSP surface; and `/dev` on the docs host |
| `basic-auth` (`grooveshop-infrastructure/manifests/app-constructs/grooveshop/overlays/staging/middleware-basic-auth.yaml`, secret `staging-basic-auth`) | Every staging HTML and API host, with the build-asset prefixes and webhook receivers exempt |

The gateway adds its own per-IP limiter and a stricter one on `/chat`
(`internal/httpmw`). The per-IP one skips the routes only callers in the
cluster reach, `/internal/*` and the page editor's assistant
(`exceptInCluster`, `grooveshop-agent-gateway/internal/server/routes.go`),
whose storefront pods stand for every editor; the assistant is bounded by its
own turn quota per store and per staff member instead; the media stream has an adaptive per-tenant-and-IP
limiter that tightens under heap pressure (`RateLimit` module). Django's
DRF throttles are generous daily caps plus per-scope limits on specific
views (`src/settings/api.py: DEFAULT_THROTTLE_RATES`).

## Secrets

- **Never in an image.** The storefront build once baked production
  values into the published image. The image build now writes no `.env` at
  all, and `.dockerignore` excludes root-level `.env` and `.env.*` files from
  its context (`.github/workflows/docker.yml`, `.dockerignore`); only CI's own
  build job (`.github/workflows/ci.yml`, never published) writes one, of
  non-sensitive GitHub variables and placeholder secrets. Every real value arrives at
  runtime from a sealed secret. The affected keys were rotated.
- **Sealed Secrets in git, plaintext outside it.** Plaintext lives in the
  gitignored `untracked/secrets/unsealed/`, `seal.sh` writes
  `overlays/<env>/sealed-*.yaml`, and `base/` carries none. Keep the
  unsealed copies: they are the only plaintext.
- **Per-merchant secrets are Tenant-row fields**, edited in the platform
  admin, excluded from the audit history, and served to the gateway only
  on the internal-token path. No env var carries a merchant's key. They are
  encrypted at rest (`src/core/db/encrypted_fields.py: EncryptedCharField`,
  Fernet with the keys in `FIELD_ENCRYPTION_KEYS`); key handling and
  rotation are in
  [Encryption of secrets at rest](/django/reference/secret-encryption).
- **Comparisons are constant-time** (`secrets.compare_digest` in Django,
  the media stream's `InternalSecretGuard`), and internal endpoints fail
  closed when the secret is empty.
- Logs record field names, never values; upstream error bodies are logged
  because they are what makes a failure debuggable.

## Invariants

- Knox, OIDC and session tables are per schema; cross-tenant token replay
  is structurally impossible, not a check.
- A platform identity is only ever loaded by `PlatformStaffBackend` or
  `PlatformStaffTokenAuthentication`, and only they set the provenance
  stamp.
- Two `Bearer` authenticators cannot coexist in DRF; the staff scheme
  uses the `StaffBearer` keyword for that reason.
- The agent surface never accepts Knox or session auth.
- The control plane never serves storefront URLs and always sits behind
  basic auth in addition to Django auth.
- No storefront page may be framed, except the editor's preview by the
  store's own pages, for a live staff session; that answer is never cached.

## Failure modes

- Redis is unreachable: staff sign-in is refused until it is back (the admin
  says "temporarily unavailable", the token endpoint answers `429 throttled`
  from its fail-closed throttle), rather than lifting the attempt limits.
- An operator's `is_staff` is unticked: `PlatformStaffBackend.get_user`
  refuses the session on the next request and the token validator refuses
  the token; the admin UI and the API close together.
- A staff member's phone is stolen: connecting another app (or the platform
  team's reset) ends the app on it, every other admin session, every staff
  token and page builder ticket, and the person's AI apps at once. A password
  change ends the same sign-ins and leaves the authenticator app.
- A ticket is intercepted: it is deleted on first read, so a replay finds
  nothing; a ticket minted on one tenant finds nothing on another.
- A store owner opens the cache page on the platform host: impossible,
  because the storefront admin is not mounted there
  (`src/urls/__init__.py` comment on `_storefront_admin_i18n_patterns`).
- A tenant field is left empty for a payment provider: the provider is
  simply unavailable in checkout; nothing falls back to a platform key.

## Source

| File | Role |
|---|---|
| `grooveshop-django-api/src/settings/auth.py`, `grooveshop-django-api/src/settings/api.py`, `grooveshop-django-api/src/settings/security.py` | `REST_KNOX`, `AUTHENTICATION_BACKENDS`, `HEADLESS_*`, `MFA_*`, `IDP_OIDC_*` (auth); `REST_FRAMEWORK` (api); CORS and CSRF settings (security) |
| `grooveshop-django-api/src/core/api/tokens.py` | `BoundedTokenAuthentication`, `SessionTokenStrategy` |
| `grooveshop-django-api/src/core/api/permissions.py` | `IsPlatformSuperuser`, `IsStoreStaff`, `IsOwnerOrAdmin`, `IsOwnerOrAdminOrGuest` |
| `grooveshop-django-api/src/core/middleware/channels.py` | WebSocket ticket consumption |
| `grooveshop-django-api/src/notification/views/websocket.py` | Ticket minting |
| `grooveshop-django-api/src/tenant/auth_backends.py` | `PlatformStaffBackend`, `TenantRolePermissionBackend`, `PLATFORM_IDENTITY_ATTR` |
| `grooveshop-django-api/src/tenant/membership.py` | `is_store_staff`, `is_platform_superuser`, `get_membership` |
| `grooveshop-django-api/src/tenant/api_tokens.py`, `src/tenant/staff_api.py` | Staff tokens |
| `grooveshop-django-api/src/core/api/throttling.py` | `StaffLoginThrottle`, `ResilientThrottleMixin`: the token endpoint's fail-closed throttle |
| `grooveshop-django-api/src/tenant/staff_login_limits.py` | Staff sign-in attempt counters, `StaffLoginLocked`, `StaffLoginUnavailable` |
| `grooveshop-django-api/src/admin/staff_mfa.py` | The enrolment (the admin login, and the person's own page), the second-factor check with its lockout, which the admin, the page and the token login share, and what ends when an app changes |
| `grooveshop-django-api/src/admin/staff_mfa_page.py` | "Two-step verification" in the account menu: another app, new recovery codes |
| `grooveshop-django-api/src/tenant/management/commands/reset_staff_mfa.py` | Removes a lost authenticator, ends the account's sessions, staff tokens and AI apps, and clears its attempt counts |
| `grooveshop-django-api/src/tenant/middleware.py`, `src/tenant/signals.py` | CSRF and CORS origin rule, cookie domains |
| `grooveshop-django-api/src/tenant/views.py`, `src/tenant/internal.py` | Internal-token checks |
| `grooveshop-django-api/src/agent/views.py`, `src/agent/oidc.py` | Agent resources and OIDC adapter |
| `grooveshop-django-api/docs/api-staff-identity.md` | Design record for staff identity |
| `grooveshop-storefront-ui-node-nuxt/shared/utils/csp.ts` | CSP builder |
| `grooveshop-storefront-ui-node-nuxt/server/utils/builderSession.ts` | `builderFraming`: who may frame a response (the editor's preview, a share-preview link) |
| `grooveshop-storefront-ui-node-nuxt/server/utils/edgeCache.ts`, `server/plugins/edge-cache.ts` | `isBuilderCanvasResponse` detects the preview; the plugin sets `private, no-store` on it |
| `grooveshop-storefront-ui-node-nuxt/server/middleware/3.csp.ts`, `server/plugins/csp-nonce.ts` | Nonce policy; framing headers |
| `grooveshop-storefront-ui-node-nuxt/server/utils/auth.ts` | Forwarded headers, client IP |
| `grooveshop-storefront-ui-node-nuxt/.claude/rules/auth.md` | The two-token model in the storefront |
| `grooveshop-storefront-ui-node-nuxt/.github/workflows/docker.yml` | Build-time secret handling |
| `grooveshop-agent-gateway/internal/identity/identity.go` | Bearer verification and RFC 9728 challenge |
| `grooveshop-agent-gateway/internal/server/internalapi.go` | Internal-token routes |
| `grooveshop-media-stream/src/MediaStream/RateLimit/`, `Validation/` | Adaptive limiter, secret guard, SSRF guard |
| `grooveshop-infrastructure/manifests/app-constructs/grooveshop/base/ingress-traefik.yaml`, `middleware-ratelimit.yaml`, `middleware-body-limit.yaml` | Shared middlewares |
| `grooveshop-infrastructure/manifests/app-constructs/grooveshop/overlays/production/ingress-platform.yaml` | Control-plane basic auth |
| `grooveshop-infrastructure/docs/sealed-secrets-key-management.md` | Sealed Secrets key handling |
