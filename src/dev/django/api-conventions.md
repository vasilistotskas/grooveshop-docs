---
title: API conventions
description: "How every GrooveShop REST endpoint behaves: camelCase bodies, authentication classes, default permissions, pagination, translations, error shape, OpenAPI decorators and the health and WebSocket endpoints."
---

# API conventions

Everything is mounted under `api/v1/` from `src/urls/__init__.py`, served by DRF
ViewSets built on `BaseModelViewSet`, and described by drf-spectacular. The
Nuxt storefront never calls Django directly from the browser; its server
routes proxy and validate against the generated contract
(see [OpenAPI contract](/django/openapi-contract)).

## camelCase everywhere

Request and response bodies are camelCase on the wire and snake_case in
Python. `src/settings/api.py` wires `djangorestframework-camel-case` at every
layer: `CamelCaseJSONRenderer` and `CamelCaseBrowsableAPIRenderer` in
`DEFAULT_RENDERER_CLASSES`, the three `CamelCase*Parser` classes in
`DEFAULT_PARSER_CLASSES`, `CamelCaseMiddleWare` in `MIDDLEWARE` (`src/settings/application.py`), and the
`camelize_serializer_fields` post-processing hook in
`SPECTACULAR_SETTINGS`, so the schema is camelCase too. Query parameters
follow through `CamelCaseFilterMixin` and `CamelCaseOrderingFilter`
(`src/core/filters/`). Write `created_at` in Python; the client sends and
receives `createdAt`.

## Authentication

`REST_FRAMEWORK["DEFAULT_AUTHENTICATION_CLASSES"]` lists three
authenticators, in this order:

1. `core.api.tokens.BoundedTokenAuthentication`: Knox tokens with the
   `Bearer` keyword. Settings: 7-day TTL, auto-refresh after one day,
   a 30-day absolute wall (`AUTO_REFRESH_MAX_TTL` and
   `KNOX_ABSOLUTE_MAX_AGE`, kept in sync), 10 tokens per user. `knox` is a
   tenant app, so a token is a per-schema row and `request.user` is a
   customer of the store being served.
2. `tenant.api_tokens.PlatformStaffTokenAuthentication`: platform staff
   tokens with the `StaffBearer` keyword. It returns `None` for anything
   else, which is why it can coexist with Knox: two authenticators that
   both claim `Bearer` cannot. It stamps the user as a public-schema
   identity (see the synced
   [API staff identity](/django/reference/api-staff-identity) page).
3. `rest_framework.authentication.SessionAuthentication`: the Django
   session, used by the admin and the browsable API.

Login, signup, email verification, MFA, passkeys and social providers are
django-allauth headless, mounted at `_allauth/` outside `i18n_patterns`
(`src/urls/__init__.py`) with `HEADLESS_CLIENTS = ("app",)` and a custom token
strategy (`src/core/api/tokens.py: SessionTokenStrategy`). Social providers
configured in `TENANT_APPS`: Google, Facebook, GitHub, Discord. The storefront
signs in only with the providers that have allauth's token flow, Google and
Facebook ([Security](/platform/security)).

## Permissions

`DEFAULT_PERMISSION_CLASSES` is `IsAuthenticatedOrReadOnly`: anonymous
GET/HEAD/OPTIONS works for catalogue endpoints without per-ViewSet
overrides, writes require a user. Any endpoint that needs an anonymous
write (guest checkout, contact form, cart mutations) sets
`permission_classes = [AllowAny]` explicitly. Store-scoped administrative
routes use `StoreStaffModelPermissions`; object ownership uses
`IsOwnerOrAdmin` and `IsOwnerOrAdminOrGuest`. Details and code in
[Base classes & patterns](/django/patterns).

Throttling is global (`AnonRateThrottle`, `UserRateThrottle`, disabled when
`DEBUG`) plus named scopes for contact, feedback, attachments, payment,
cart mutation, the checkout quote (`cart_quote`, `cart_quote_anon`: the quote
is repeated on every change of a checkout and has a budget of its own, not the
cart's write budget), gift-card guessing (`gift_card_check`, spent by
`/giftcard/check` and by any quote or order carrying
`giftCardCodes`, counting only codes new to the cart) and order creation
(`DEFAULT_THROTTLE_RATES`, applied by the classes in each app's
`throttles.py` on the bases in `src/core/api/throttling.py`). `NUM_PROXIES` is 1 because Traefik
is the single trusted hop. A guest's cart, order and payment calls made
through the agent gateway are budgeted per cart or order rather than per
address, when they carry the gateway's secret and name a cart or an order;
otherwise they fall back to the client address
([Agentic commerce](/flows/agentic-commerce#django-s-rate-limits-on-gateway-calls)).

## Pagination

Default paginator: `PageNumberPaginator`, `PAGE_SIZE` 12, `page_size` up to
100. `?pagination_type=` selects `pageNumber` (default), `cursor` or
`limitOffset`. `?pagination=false` returns an unpaginated array only for the
country list and `/giftcard/mine` (the viewset's `unpaginated_actions`);
every other list ignores it and keeps the envelope. Every paginated response
is the same envelope:

```json
{
  "links": { "next": null, "previous": null },
  "count": 42,
  "totalPages": 4,
  "pageSize": 12,
  "pageTotalResults": 12,
  "page": 1,
  "results": []
}
```

The schema for the envelope comes from each paginator's
`get_paginated_response_schema()` (`src/core/pagination/`).

## Translations

Translatable models expose a `translations` object keyed by language
code. JSON clients send it as nested JSON; multipart clients (image
uploads) send `translations.<lang>.<field>` keys, which
`TranslationsProcessingMixin.process_translations_data()`
(`src/core/utils/views.py`) folds back into the nested shape before
validation. The default language translation is required where the
serializer mixes in `RequiredDefaultTranslationMixin`; other languages are
optional.

## Serializer tiering

Each model has separate List, Detail and Write serializers, mapped to
actions through `crud_config(list=..., detail=..., write=...)`. List
serializers stay narrow so `for_list()` querysets stay cheap; Detail adds
the nested relations `for_detail()` prefetches; Write carries only
writable fields. A custom action gets its own `ActionConfig` entry so the
schema and the runtime agree.

## Error shape

`REST_FRAMEWORK["EXCEPTION_HANDLER"]` is
`src/core/api/exception_handler.py: exception_handler`. It keeps the body DRF
gives an error (`{"detail": "..."}` for a plain error, the field keys for
a validation error) and adds:

- `code`: a stable snake_case string, never passed through `_()`. A plain
  error carries its own; a validation error the one code all its messages
  share, else `invalid`. Left out when the body already has a `code` key
  (a coupon code field, say).
- `fields`, on validation errors below 500 only: the same field keys, each
  a list of `{message, code}`, nested where the serializer nests.

Clients branch on `code` and show `message`; they never compare translated
text, which is why a `ValidationError` is raised with `code=` (for example
the review refusal's `must_have_purchased`). Three things bypass it: a
response a view builds itself (`return Response(..., status=400)`, as
`OrderViewSet.create` does; every such 4xx/5xx body sets a `code` of its
own, which a static guard over the whole project enforces, and provider
webhook receivers and the allauth rate-limit answer are exempt because
another protocol defines their body), a bare-list body from a `ValidationError`
raised outside a serializer, and any exception that is not an
`APIException`, which Django logs as a 500 with no body of ours. The
OpenAPI schema publishes the shapes as the `ApiError`, `ApiValidationError`,
`ApiFieldError` and `ApiFieldErrors` components
(`src/core/api/schema.py: publish_error_schemas`, a postprocessing hook), and
the storefront's `describeApiError` reads them.

Per operation, the schema still documents non-2xx responses with
`ErrorResponseSerializer` (`src/core/api/serializers.py`):

```python
class ErrorResponseSerializer(DetailSerializer):
    error = serializers.CharField(required=False)
```

`create_schema_view_config(..., error_serializer=ErrorResponseSerializer)`
attaches it to 400, 401, 403, 404 and 500 for every action.

## OpenAPI decorators

- `@extend_schema_view(**create_schema_view_config(...))` on a ViewSet
  generates one `@extend_schema` per `serializers_config` key from the
  model's verbose names (`src/core/utils/serializers.py`).
- `@extend_schema(...)` directly on function views and on actions that need
  a bespoke summary, parameters or a binary response.
- `@extend_schema(exclude=True)` hides infrastructure endpoints such as
  `health/live`.
- `SPECTACULAR_SETTINGS["ENUM_NAME_OVERRIDES"]` pins enum component names
  (`OrderStatus`, `BoxNowParcelState`, `ShippingKind`, ...) so a colliding
  choice set does not get auto-renamed on every regeneration and break
  generated frontend imports.
- `DEFAULT_SCHEMA_CLASS` is `core.api.schema.AutoSchema`; the
  post-processing hook `postprocess_schema_parameters_to_accept_strings`
  lives next to it.

The schema itself is served at `/api/v1/schema`, with Swagger UI at
`/api/v1/schema/swagger-ui` and Redoc at `/api/v1/schema/redoc`
(`src/urls/__init__.py`). Outside `DEBUG` these require authentication
(`SERVE_PERMISSIONS`).

## Health endpoints

- `GET /api/v1/health` (`src/core/api/health_api.py: health_check`) pings the
  database, Redis and Celery workers and returns
  `{"database": bool, "redis": bool, "celery": bool}`. Suitable for a
  startup gate.
- `GET /api/v1/health/live` (`health_live`) touches no backing service, has
  no authentication and no throttle, and is what the Kubernetes probes use
  so a slow dependency can never de-register a healthy worker.
- The ASGI layer answers `/health/` before Django is involved
  (`src/asgi/__init__.py`).
- Because no probe touches the database, a worker whose connection pool has
  leaked would stay in service while every request it takes times out. The
  worker watches for that itself (`src/core/db/pool_watch.py`, switched on in
  each server worker by `gunicorn.conf.py`): when a request's wait for a
  pooled connection runs out, no connection is free and every connection has
  been out longer than `DB_POOL_LEAK_SECONDS` (`src/settings/database.py`,
  which refuses a bound not longer than the statement timeout, or one that is
  not a finite number, so a running query is never taken for a leak; a request
  that holds its connection longer than the bound, across many statements or a
  slow call to another service, is), it checks the database on a connection of
  its own (`src/core/db/backend/base.py`), waiting at most the connection
  timeout plus the statement timeout, with one such check running at a time.
  If the database answers, the worker logs an ERROR and ends itself so
  gunicorn starts a fresh one; if the database refuses or does not answer in
  time, the outage is the database's and no worker ends. See
  [Monitoring](/operations/monitoring#failure-modes) for the log line.

## WebSocket

`ws/notifications/` (`src/asgi/__init__.py`) is the only socket. The client
first calls `POST /api/v1/notification/websocket/ticket`
(`src/notification/views/websocket.py`, `IsAuthenticated`) and connects with
`?ticket=<token>`; `src/core/middleware/channels.py: TokenAuthMiddleware`
consumes the ticket atomically from Redis. Knox tokens and session cookies
are not accepted on the socket. Groups are `tenant_{schema}_user_{id}`
(`src/notification/groups.py`).

## Versioning

There is one version, `api/v1`, as a URL prefix in `src/urls/__init__.py`. There is
no DRF versioning class and no header negotiation. Breaking changes are
managed through the OpenAPI contract and a coordinated storefront release,
not a second prefix.

## Invariants

- Two `Bearer` authenticators cannot coexist; platform staff use
  `StaffBearer` (`src/settings/api.py`, `src/tenant/api_tokens.py`).
- Anonymous writes are opt-in per ViewSet with `AllowAny` (`src/settings/api.py`,
  comment on `DEFAULT_PERMISSION_CLASSES`).
- The paginated envelope has the same seven keys for all three paginators
  (`src/core/pagination/`).
- Webhook receivers (`stripe/`, `viva-wallet/webhook/`, `boxnow/webhook/`)
  and allauth headless are mounted at the root, outside the locale prefix,
  on both hosts (`src/urls/__init__.py`).

## Source

| File | Role |
|---|---|
| `grooveshop-django-api/src/settings/api.py`, `grooveshop-django-api/src/settings/auth.py`, `grooveshop-django-api/src/settings/application.py` | `REST_FRAMEWORK`, `SPECTACULAR_SETTINGS` (api); `REST_KNOX`, `HEADLESS_*` (auth); `MIDDLEWARE` (application) |
| `grooveshop-django-api/src/urls/__init__.py` | `api/v1/` mounts, schema and health routes, `_allauth/` |
| `grooveshop-django-api/src/core/api/tokens.py` | `BoundedTokenAuthentication`, `SessionTokenStrategy` |
| `grooveshop-django-api/src/tenant/api_tokens.py` | `PlatformStaffTokenAuthentication` |
| `grooveshop-django-api/src/core/api/permissions.py` | Permission classes |
| `grooveshop-django-api/src/core/api/throttling.py` | The throttle bases (`ResilientThrottleMixin`, `UserOrIpRateThrottle`, `GatewayIdentMixin`, `StaffLoginThrottle`) |
| `grooveshop-django-api/src/cart/throttles.py`, `src/order/throttles.py`, `src/giftcard/throttles.py`, `src/contact/throttles.py`, `src/search/throttles.py` | The scoped throttles, one module per app (also `agent`, `b2b`, `emails`, `product`, `recommendation`, `shipping_acs`, `shipping_boxnow`, `user`) |
| `grooveshop-django-api/src/core/pagination/` | Envelope |
| `grooveshop-django-api/src/core/utils/views.py` | Multipart translation folding |
| `grooveshop-django-api/src/core/api/exception_handler.py` | The one DRF exception handler: `code` and `fields` |
| `grooveshop-django-api/src/core/api/schema.py` | `ERROR_SCHEMAS`, `publish_error_schemas` |
| `grooveshop-django-api/src/core/api/serializers.py` | `ErrorResponseSerializer`, `HealthCheckResponseSerializer` |
| `grooveshop-django-api/src/core/api/health_api.py` | `health_check`, `health_live` |
| `grooveshop-django-api/src/core/db/pool_watch.py`, `grooveshop-django-api/src/core/db/backend/base.py`, `grooveshop-django-api/gunicorn.conf.py` | The leaked-pool watch, the backend that records hand-outs and runs its database check, the hook that switches it on in each worker |
| `grooveshop-django-api/src/core/api/views.py` | `BaseModelViewSet`, `unpaginated_actions` |
| `grooveshop-django-api/src/notification/views/websocket.py`, `src/core/middleware/channels.py` | WebSocket ticket and auth |
