---
title: Notifications & email
description: "Two delivery channels for the same events: ticket-authenticated WebSocket toasts and tenant-branded transactional email, with the dedup rules that keep them in step."
---

# Notifications & email

Every customer-facing event has up to two deliveries: a database
notification that reaches the browser over a WebSocket, and an email.
They are dispatched from the same signal receiver and suppressed
together, because a customer who gets one and not the other reads it as a
bug. Guests are the deliberate exception — they have no account to
address a toast to, so they get the email only.

Both channels are asynchronous. Nothing in a request path sends mail or
pushes a socket message directly; every dispatch is a Celery task, and
every one of them lands after the creating transaction commits, through
`tenant.celery.dispatch_on_commit`.

## Diagram

```mermaid
sequenceDiagram
  participant D as Django signal
  participant Q as Celery
  participant DB as Notification tables
  participant CL as Channels layer
  participant B as Browser
  participant M as Mail transport

  D->>Q: dispatch_on_commit notify_*_live
  D->>Q: dispatch_on_commit send_*_email
  Q->>DB: create Notification + NotificationUser
  DB->>Q: post_save signal
  Q->>CL: send_to_user_group(user_id), group tenant_schema_user_id
  CL->>B: send_notification frame
  Q->>M: send_email via emails.transport
  B->>D: GET websocket ticket
  D-->>B: single-use ticket, 60s
  B->>CL: connect ws with ticket
```

## How it works

### The notification model

`Notification` (`src/notification/models/notification.py`) is a translatable
row: `link`, `kind`, `category`, `priority`, `notification_type`,
`expiry_date`, and per-language `title` / `message` through parler.
`NotificationUser` (`src/notification/models/user.py`) is the join to a user
with `seen` and `seen_at` — one notification can fan out to many users.

`notification_type` is a `CharField` that names `NotificationTypeEnum` in
`choices` but is not constrained in the database, so an ad-hoc admin
broadcast needs no migration. Every event fired from application code uses a
member of `src/notification/enum.py: NotificationTypeEnum`. That enum is the
one place new event types are added, and it reaches the storefront as a
typed union through the OpenAPI contract.

`src/notification/services.py: create_user_notification` is the only
sanctioned creator. It takes a `{language_code: {title, message}}` map,
writes one translation row per locale in `PARLER_LANGUAGES[SITE_ID]`,
falls back `en` then `el` for a locale the caller did not supply, skips
an entry that resolves empty, and creates the `NotificationUser` row
inside one atomic block.

**A notification is written once per dispatch.** Inside a task the creator
stamps `Notification.dispatch_key`, made of what the notification is about:
the task id, the user, the type, the link and `distinct_by`
(`tenant.celery.dispatch_key`), never its words, so a copy that renders it
differently (a product renamed in between) is the same notification. The
column is unique when set (`notification_dispatch_key_unique`). Another copy
of the task (a retry, a message delivered again, the sweep's copy of a
publish) gets back the row the first one wrote, or nothing when the user has
removed it since, and no second push is queued; a copy running at the same
moment waits on the unique index for the first to commit. A task that writes
several notifications of one type and link to one user tells them apart with
`distinct_by`: `blog.tasks.notify_comment_liked_task` passes the liker.

### WebSocket delivery

`NotificationUser` post-save fires `src/notification/signals.py:
handle_notification_created`, which serialises the row plus its
translations (cached 60 seconds, so a broadcast to N users does not issue
N translation queries) and enqueues `send_notification_task`. That task
sends through `src/notification/groups.py: send_to_user_group`, which
names the group from the worker connection's schema (`user_group`) and
gives the push a deadline of its own: `NOTIFICATION_PUSH_TIMEOUT_SECONDS`
(env, default 5). At the deadline it raises `TimeoutError`, which the task
retries like any transient error. The Redis socket timeout cannot serve as
that deadline: it is sized for the consumer's blocking receive and bounds
each Redis command, and one `group_send` sends several. The task's own
`soft_time_limit` and `time_limit` are two and three times the deadline
(`NOTIFICATION_TASK_SOFT_TIME_LIMIT`, `NOTIFICATION_TASK_TIME_LIMIT` in
`src/settings/websocket.py`), backstops for a send the deadline cannot
interrupt. The task claims the row before it pushes, by stamping
`NotificationUser.pushed_at` where it is empty (a compare-and-set), and gives
the claim back when the push raises, so the retry pushes it: a copy that
finds the row claimed pushes nothing, because the storefront shows a toast
for every frame. Two windows remain. A worker that dies between the claim
and the push loses that toast; the notification stays in the user's list.
A push that raises after some of the user's sockets already got the frame
gives the claim back too, and its retry shows those sockets the toast a
second time.

**The group name is `tenant_{schema_name}_user_{user_id}`.** The schema
segment is what stops tenant A's user 42 receiving tenant B's user 42's
messages on a shared Redis channel layer. Every sender and the consumer
use the same helper; nothing builds the string by hand.

`src/notification/consumers.py: NotificationConsumer` joins that group on
connect and is server-push only, with one exception: it answers the
storefront's heartbeat `ping` with `pong` (`HEARTBEAT_PING`,
`HEARTBEAT_PONG`), and reads and discards every other client frame.
An anonymous scope is accepted and then closed with code 4003, because
Channels requires the handshake to complete before an application close
code can be delivered. `force_logout` is a second handler on the same
consumer. The Knox tokens are revoked in the request, and the push is
queued after the commit as `src/user/tasks.py: push_force_logout`
(`dispatch_on_commit`): by the receivers in `src/user/signals.py` for a
password change or reset, by `src/user/services/logins.py` for an email change,
and by `src/user/views/account.py: delete_account` itself, which calls the same
helpers before it queues the deletion. The task pushes `force.logout`
through the same `send_to_user_group`, with the same retry policy and time
limits, and a push that fails never turns the saved change into an error.
The push is best effort: the tokens are already dead, and the consumer
closes with 4003 so an open tab re-authenticates sooner, but a push still
undelivered after its retries leaves those sockets open. The consumer
keeps a socket whose `authenticated_at` (stamped in `connect`, after the
ticket was checked) is later than the push's `revoked_at`, so that a
socket of a later sign-in is not closed; a socket whose ticket was checked
just before the revocation and whose `connect` finished just after it is
kept too.

A password change or reset ends every login, the caller's included, and every
push device. A new email
address ends every login but the one that changed it
(`src/user/services/logins.py: keep_only_this_login`): the other sessions, API
tokens, socket tickets and AI agent tokens end, and the session that confirmed
the address gets a new API token on the answer to that request
(`meta.access_token`), its old one dead, and keeps its push device. The push names that login, so its open
sockets stay and move to the new token while the others close with 4003.

The route is `ws/notifications/` (`src/asgi/__init__.py`), wrapped in
`AllowedHostsOriginValidator` → `TenantWebsocketMiddleware` →
`TokenAuthMiddlewareStack`.

### WebSocket auth is a single-use ticket

Knox tokens and cookies are **not** accepted on the socket URL.
`POST /api/v1/websocket/ticket`
(`src/notification/views/websocket.py: create_websocket_ticket`) requires an
authenticated HTTP request, refuses if the user has no live Knox token,
and returns a URL-safe ticket of 32 bytes of entropy (a 43-character
string) cached for 60 seconds (`WS_TICKET_TTL_SECONDS`) against the login that
asked for it, named by the digest of its API token.

`src/core/middleware/channels.py: TokenAuthMiddleware` reads `?ticket=` and
consumes it with an atomic Redis `GETDEL` — a compare-then-delete has a
window in which two concurrent connects both succeed. It then re-checks
that this login's token is still live, so a login ended between minting and
connecting opens nothing, although another login of the same customer may go on.

The consumption runs inside `tenant_context(tenant)` using the tenant the
WebSocket middleware already resolved. Without that binding the cache key
would be built with whatever schema prefix the executor thread last left
behind, the lookup would miss, and a legitimate connection would be
closed as anonymous. Cross-tenant replay is structural rather than
checked: both the ticket cache key and the Knox token table are
schema-scoped, so a ticket minted on one tenant finds nothing on another.

The storefront side is `app/plugins/websocket.client.ts`. It fetches a
ticket through `server/api/websocket/user/ticket.get.ts`, connects to
`wss://{apiDomain}/ws/notifications/?ticket=…`, disables automatic
reconnect (the ticket is spent) and reconnects manually, fetching a fresh
ticket each time. A `BroadcastChannel` keeps tabs in step.

**Reconnecting.** Every attempt that fails schedules the next: a socket
that drops, and a ticket that cannot be fetched (the network down, a 5xx).
Two cases stop it. A 401 on the ticket means the session is gone, and
goes through `auth:change`. A store with no API host to connect to (neither
the tenant's `apiDomain` nor `NUXT_PUBLIC_DJANGO_HOST_NAME`) gets a warning
and no socket, and no retry follows: a retry cannot fix configuration, so
the socket stays off until the host is set and the page is reloaded. The delay starts at `RECONNECT_BASE_DELAY_MS`
(1 s) and doubles up to `RECONNECT_MAX_DELAY_MS` (30 s). It starts over
only after a socket the server answered `STABLE_ANSWERED_HEARTBEATS` times
(two pongs, about a minute of proven life), so a socket that opens and is
closed again soon cannot reconnect every second. Each attempt carries a
number that every close and every new attempt moves. A ticket that arrives
after a sign-out, or after a newer attempt started, opens nothing, and the
late close event of a socket closed on purpose neither schedules a
reconnect nor logs a line. A drop is logged as one browser line
(`Disconnected`, with the close code, the attempt and the delay), and a
sign-out as one (`Closed`), since every line is a request to
`/api/_evlog/ingest`, which `server/middleware/2.evlog-ingest-rate-limit.ts`
limits per IP and store; the
socket's `error` event is not logged, because a browser gives it no detail
and the close that follows carries the code.

**The heartbeat.** The plugin sends `ping` every 30 seconds and closes a
socket that sends nothing back within 5 seconds of a ping (any frame
counts, a notification too), which is how a connection a proxy dropped
without a word is found; the reconnect above then opens a new one. The
consumer's `pong` is the plugin's `responseMessage`, so VueUse's
`useWebSocket` takes it as the answer and never hands it to the
notification handler, which reads JSON only. The two sides share the
strings (`HEARTBEAT_PING` and `HEARTBEAT_PONG` in the consumer, the same
names in the plugin), so a change to one changes both; the interval and
the timeout are the plugin's alone (`HEARTBEAT_INTERVAL_MS`,
`HEARTBEAT_PONG_TIMEOUT_MS`). A consumer that does not answer gets every
socket closed at the first pong deadline, 35 seconds after it opens, unless
some other frame (a notification) arrived in those 5 seconds; the reconnect
delay then grows to its cap; a client that does not treat
`pong` as the answer parses it as a notification and logs `ws:parse`
every 30 seconds.

### Web push

A signed-in customer can also get a notice on their own device. It needs
customer accounts and the store setting `WEB_PUSH_ENABLED` (off by default).
`tenant/resolve` gives the storefront `features.webPush` and `vapidPublicKey`.
The full contract, with the requests and the retry table, is
`grooveshop-django-api/docs/web-push.md`.

- **Which notices.** `create_user_notification` queues one task per device,
  after commit, for the types in `WEB_PUSH_TYPES`: order, payment, shipment,
  parcel and favourite restock. Price drops, loyalty, comment likes and untyped
  (staff-written) notifications never leave the bell. Only the title is sent,
  in the device's language, encrypted (aes128gcm), with the notification id as
  the tag and a link on the store's primary domain.
- **Keys.** Each store has its own VAPID pair, generated by the platform. The
  private key is encrypted with the store encryption keys. A new pair loses
  every subscription.
- **A device belongs to a login.** The row keeps the session key. Every send
  checks that this session still signs the account in. Rows are deleted at once
  by a sign-out or an ended session (that login's), a changed or proven email
  address (every other login's), a password change, deactivation or account
  deletion (all). The daily sweep removes the rest
  ([Data retention](/operations/data-retention)).
- **Allowed hosts.** `PUSH_SERVICE_HOSTS` (env) lists the push services an
  endpoint may name, checked at registration and at delivery. HTTPS only, no
  redirects.
- **Limits and retries.** `PUSH_DEVICES_PER_ACCOUNT` (10) per account. A notice
  lives `PUSH_TTL_SECONDS` (a day) from creation. 404 and 410 delete the device;
  429, 5xx, network and database errors retry up to three times within that life
  (429 and 5xx honour `Retry-After`); other answers are logged once and dropped.
- **Service worker.** `public/push-sw.js` shows the notice and opens its address,
  never another origin's. It has no `fetch` handler and no cache. The storefront
  registers it only when the customer switches notices on, or to replace a key the
  store has changed. A browser Django no longer lists drops its subscription when the
  settings page opens. No page load asks for the permission. On iPhone and iPad web push needs the
  store on the home screen. At sign-out the storefront also tells Django and ends
  the browser's subscription (`app/utils/webPush.ts`).

### The email system

Every email is an **email type** (`src/emails/types.py: EmailType`), declared
in its domain app's `emails` module (the `src/order/emails/` package for orders,
`src/product/emails.py`, `src/user/emails.py`, `src/tenant/emails.py`, ...) through
`emails.declare`. A type
names its template pair (`src/core/templates/emails/<directory>/<name>.html` and
`.txt`), its subject (a gettext msgid with named fields), the builder that
reads the domain for its context, a `sample` the preview renders, its
recipients and its gates. `EmailsConfig.ready` collects the declarations and
`emails.registry` refuses a type with no template pair, and a template file
that no type names in a directory the catalogue uses, so a template cannot
exist without a type. `base/email_base.html` is the shared layout.

A task never builds a message: it calls `emails.send.send_email(key, obj)`,
which checks the gates and the store's switch, finds the recipients, skips a
marketing mail the recipient opted out of, renders through
`emails.render.render` in the recipient's language, builds the headers and
hands the message to `emails.transport`, the only module that builds one
(`tests/unit/emails/test_only_transport_sends.py` fails for any other). The
admin preview (`src/emails/preview.py`, on an email's page under Settings → Emails) calls the same
`render`: for a real order through `order.emails.previews.preview_object`, which finds
the refund, receipt, dispute or shipment the email is about, else from the
type's `sample`. The preview is therefore the mail that is sent, subject and
context included. The builders read the order's lines inside
`translation.override`: parler fixes a model's language when the instance is
created, so lines loaded before the override named every product in the
worker's language. The full reference is the Django repository's
`docs/emails/index.md`.

**The platform's own mail** (`Owner.PLATFORM`) is sent from the `public`
schema whatever store is bound: the billing notices to a store's owner
(`platform.billing_*`, in the store's default locale), the staff password
reset (`platform.staff_password_reset`, in the asked store's language, with the
link on the host that asked), and the operators' alerts to `ADMINS`
(`platform.billing_stage_copy`, `platform.health_alert`,
`platform.backup_failed`, in the platform's language). They carry the
platform's name, logo and contact address and the sender `"{SITE_NAME}"
<DEFAULT_FROM_EMAIL>`, are required (no switch), and are listed on no store's
email page. `mail_admins` is not called anywhere in the project.

**Account emails** (allauth: sign-in code, email confirmation, password
reset, security notices, MFA and connected-account notices) are 19 email
types, `account.*`, `mfa.*` and `social.*` (`src/user/emails.py`), required and
customer-facing. Their templates live in
`src/core/templates/emails/{account,mfa,social}/`, each an HTML and a text
file. `UserAccountAdapter.send_mail` maps allauth's template prefix to the
type (an unmapped prefix raises, so a mail a later allauth adds cannot go
out unbranded) and queues `send_allauth_email_task`, which calls
`send_email`: the pipeline renders with `build_email_context`, so
`SITE_NAME` and `SITE_URL` name the store, and sends with the store's
`From`. The send is in a task because allauth's own `send_mail` talks SMTP
inside the view, where a transient 421 became a 500 on sign-up. The
subject is the type's msgid; allauth's `[store name]` prefix is gone.
allauth's own `current_site` is not in the context and must not be:
`SITE_ID` is one store's `Site` row, and every other store would sign its
mail with that name.

### The email log and the transports

Every outcome of `send_email` is a row of `EmailLog` (`src/emails/models.py`,
written by `src/emails/log.py`), in the schema the mail is sent under: a store's
rows in its own schema, a platform type's in `public`. The row is created
`QUEUED` before the transport runs, then becomes `sent` or `failed`; a
closed gate, a switched-off type, no recipient or an opt-out is one row with
that status. It holds the type key, the language, the subject, a keyed hash
of the address and a masked form (`j***@e***.com`), the provider and its
message id, and the failure's class and SMTP or HTTP code. It holds no
address and no body, and a provider's error text is never stored, because it
can quote the recipient. Rows older than `EMAIL_LOG_RETENTION_DAYS` (store
setting, 90, `0` keeps) are deleted nightly with their provider events; see
[Data retention](/operations/data-retention).

**One delivery per dispatch.** Inside a task the row's `uuid` is the
delivery id, derived from the task id plus the type, the recipient's hash
and the subject (`src/emails/log.py: delivery_id`), so every copy of one
dispatch (a retry, a message delivered again, the sweep's copy of a
publish) finds the row the first one wrote: a row the provider has is not
sent again. Any other goes back to `queued` and is sent, once the copy has
passed the same gates as the first: an opt-out, a suppression or a switch
that holds now ends it with a skip row of its own. `log.delivering`
reads the row, and the transport sends, under an advisory lock on the
delivery (`core.db.locks.held_across_calls`), so a copy that starts while
another is sending waits for its answer and then finds the row `sent`. A
send outside a task is a delivery of its own, under a fresh uuid. See
[Email delivery](/django/reference/emails/delivery) and
[Copies of one dispatch](/django/celery#copies-of-one-dispatch).

`settings.EMAIL_TRANSPORT` picks the one transport that carries the mail:
`smtp` (Django's backend over the `EMAIL_HOST*` relay) or `resend` (Resend's
HTTP API, `src/emails/resend.py`). Resend returns a message id, which is stored
and sent back in the webhook; SMTP returns none. A message posted to Resend
carries `Idempotency-Key` (the log row's uuid, the same for every copy of
one dispatch) and two hidden tags,
`schema` and `log`, never a header. **Which team's key signs the request is
decided by the sending domain**: a store that sends from its own verified
domain uses the key on its `Tenant` row and, with none, fails instead of
borrowing the platform's (the platform's team does not own that domain);
every other store and every platform type uses `RESEND_API_KEY`. A timeout,
a connection error, a 5xx and a 429 are retried by the calling task; any
other 4xx is permanent. Selecting `resend` while a store with its own verified domain has no key is refused: `migration_preflight` fails the deploy (`emails.E001`), the tenant admin refuses the save, and both dashboards flag the store. Production uses `resend`; see [Resend setup](/operations/resend).

### Provider events, the webhook and suppression

What Resend reports about a message arrives at `POST /resend/webhook/`
(`src/emails/webhooks.py`), mounted on every host. The delivery is verified on
the raw body (`src/emails/webhooks.py`, through the Standard Webhooks library:
HMAC-SHA256 over the id, timestamp and body, within a five-minute tolerance)
with the secret of the host it reached: the
store's own `Tenant.resend_webhook_secret` on a store's host, the platform's
`RESEND_WEBHOOK_SECRET` on the platform host, never one for the other. The
view then queues `emails.tasks.process_provider_event` and answers 200. The
task routes the event by its signed `schema` tag (a store's endpoint speaks
only for that store), finds the `EmailLog` row by both the `log` tag and the
provider id, records the event once per `svix-id`, and moves the row's status
forward only. A permanent bounce adds an `EmailSuppression` for every email, a
spam complaint one for marketing only plus an `EmailOptOut`. `send_email` asks
the list before it renders: a suppressed address gets a `skipped_suppressed`
row, and a required mail to a fully suppressed address is also logged as a
warning. Setup and failure modes: [Resend setup](/operations/resend).

### The admin pages

A store's staff see the emails under Settings → Emails (status, log,
suppression list, preview, test send): `src/emails/admin.py`, over the store's
schema. The control plane has the same pages over `public`, in the platform
admin's sidebar (`PlatformEmailSwitchAdmin`, `Owner.PLATFORM` types grouped by
who receives them, the platform's log and suppression list, a throttled test
send to the operator's own address, and a dashboard alert when the platform's
own mail failed in the last 7 days). Every platform type is required, so the
page has no switches. What differs follows the schema: a store type's page is
a 404 on the platform and the reverse, the preview form has no order field
(there is no order table in `public`), `send_test` runs under `owner_schema`
so a platform test is rendered and logged in `public`, and the figures'
cache key carries the schema so the two pages never share an answer.

### Tenant branding

Every email context is built by
`src/core/utils/email_context.py: build_email_context`, which supplies
`SITE_NAME`, `SITE_URL`, `INFO_EMAIL`, `STATIC_BASE_URL`, `SITE_LOGO_URL`,
`THEME` and `LANGUAGE_CODE` from the active tenant and the email's language and merges the caller's keys on top.
Routing every task through it is what made the per-tenant logo branch in
`email_base.html` live; before that, every tenant's mail silently carried
the platform logo.

`_email_logo_url` uses the tenant's logo when set, the platform's static
logo **only** for the platform tenant, and an empty string otherwise — the
base template then renders the store name as a text wordmark, so an
unbranded tenant's mail never wears another store's brand.

Envelope addressing comes from `src/emails/sender.py: from_address`,
and the sending domain decides it, not the merchant's preference. A tenant
whose own domain is verified in Resend — `Tenant.from_email` set **and**
`Tenant.from_email_verified` ticked — sends as `"{store name}" <from_email>`.
Every other tenant sends as `"{store name}" <DEFAULT_FROM_EMAIL>`: the
platform envelope Resend can sign, with the merchant's brand in the
sender line and their own address in `Reply-To` via `store_reply_to`.

`from_email_verified` **is** the safety property, which is why it is
platform-only and absent from `TENANT_SELF_EDITABLE_FIELDS` — a store
operator can propose a `from_email`, but only the platform can certify
that Resend holds a DKIM key for that domain. Putting an unsignable
address in `From` fails DMARC alignment and lands the mail in spam.

Transactional mail carries `List-ID` and a `mailto:` `List-Unsubscribe`
from `src/emails/headers.py: build_transactional_list_headers`.
`List-Unsubscribe-Post=One-Click` is deliberately omitted — there is no
programmatic unsubscribe for a receipt, and advertising one without a
matching endpoint penalises the sender. A transactional type that names a
marketing type in `EmailType.unsubscribes_from` is the exception: the
[consent notice](#checkout-reminders) carries the reminder's one-click pair, so
the mail program's button withdraws the consent.

**Marketing mail** is different: every `Kind.MARKETING` type carries the
full RFC 8058 pair (`src/emails/headers.py: build_list_unsubscribe_headers`)
whose URL is `src/emails/optout.py: unsubscribe_url`, a signed, store-scoped
token for that type. A mailbox provider POSTs it
(`POST /api/v1/emails/unsubscribe/<token>`), which records `EmailOptOut`
for that type only. A GET of the same URL never opts anyone out: it
redirects to the storefront confirm page.

A link in a mail BODY (today only the re-engagement email) is
`optout.confirm_url`: the storefront page `/email/unsubscribe/<token>`,
which does nothing on load (link scanners prefetch body links) and offers
two buttons: "stop these emails" (the same POST) and "stop all marketing
emails" (`POST /api/v1/emails/unsubscribe/<token>/all`, through
`src/user/services/subscription.py: unsubscribe_from_all_marketing`: every
marketing type, the account's `marketing_opted_out_at` and its active topic
subscriptions). `send_email` reads `EmailOptOut` for every marketing send;
no task filters on its own. See `grooveshop-django-api/docs/emails/sending.md`.

Only the customer lifts an opt-out, from the storefront account's email
page ("Store emails", `app/composables/useEmailPreferences.ts` in both
designs): `GET`/`PATCH /api/v1/user/email-preferences`
(`src/user/views/email_preferences.py`, proxied by
`server/api/user/email-preferences.{get,patch}.ts`) lists the marketing types
the store sends (`src/emails/preferences.py: offered_types`) and applies the
choices through `src/user/services/subscription.py: set_marketing_preferences`.
Turning a type on under a row for several types keeps the row and adds the
type to its `except_types`, so the other choices stand and a type added later
is still covered. `marketing_opted_out_at` is cleared only when no marketing
type is declined any more, so a type the store does not send today keeps it
set.

#### Mail sent without consent

Every marketing type states its `basis`
(`grooveshop-django-api/src/emails/types.py: MarketingBasis`): `consent`
(the recipient asked for that mail) or `existing_customer` (Law 3471/2006
art. 11(3)). An `existing_customer` type (the review request, the
re-engagement email, an account's checkout reminder) goes only to an address
or account with a completed purchase, asked on every send by
`src/emails/customers.py: recipients_of`; a recipient marked `consented`
(a guest who ticked the reminder box) is not checked.

A buyer can refuse that mail where the address is collected. One unticked box
(`grooveshop-storefront-ui-node-nuxt/app/components/MarketingOptOut.vue`) sits
beside the email field at checkout and on every sign-up form:

- the order takes `marketingOptOut` (`CheckoutService._refuse_marketing`);
- a sign-up takes `marketing_opt_out` (`user.signup_form.StoreSignupForm`);
- a sign-up through a provider, which may have no form, keeps the tick in the
  `marketing-opt-out` cookie (30 minutes, strictly necessary, value
  `refused`) and the storefront server sends it as the header
  `X-Marketing-Opt-Out: 1` with any request that can create an account
  (`server/utils/marketingOptOut.ts`); `SocialAccountAdapter.save_user`
  records it when the sign-up needs no form. A sign-in drops the cookie.

Each writes an `EmailOptOut` of type `*without_consent` in the order's or
account's transaction (`user.services.subscription.refuse_marketing_without_consent`).
It covers types added later, never lifts an earlier refusal, and no answer says
whether an address had refused. Django's rules are in its
`docs/emails/sending.md`.

### Language selection

`Order.language_code` is captured at creation from the active request
locale (`CheckoutOrderFields._seed_language_code`, validated against
`settings.LANGUAGES`). Every customer-facing order email wraps its render
in `translation.override(get_order_language(order))`
(`src/core/utils/i18n.py`), which falls back to the user's language and then
to the store's: `store_language()` is the bound tenant's
`default_locale`, and `settings.LANGUAGE_CODE` only where no store is
bound (the public schema). A guest product alert stores the visitor's
`X-Language` in `ProductAlert.language_code` (`active_language_code`,
empty when none was stated or it is not served) and its email uses it,
else the store's language.

**Emails to the store render in the store's language**, subject included:
`send_admin_new_order_email`, the B2B application, dispute, low-stock,
review-pending and stale-ACS alerts all wrap their render in
`translation.override(store_language())` (`src/order/tasks/email.py`,
`src/b2b/tasks.py`, `src/product/tasks.py`, `src/shipping_acs/tasks/tracking.py`), never in
the worker's active locale. So do the contact-form and feedback
notifications (`src/contact/tasks.py`), which also set the submitter's address
as `Reply-To` after validating it as one bare address.

### Link language

A storefront link opens the storefront in the language the email is
written in. The storefront runs @nuxtjs/i18n `prefix_except_default`, so
the one rule lives in `src/core/utils/tenant_urls.py:
storefront_locale_prefix`: a link gets a `/<code>` prefix only when the
tenant serves that language and it is not the unprefixed locale;
otherwise it has no prefix.

- **Served locales** — `tenant_storefront_locales` mirrors the
  storefront's `shared/i18n/tenantLocales.ts: tenantAllowedLocales`:
  `Tenant.available_locales` filtered to `STOREFRONT_LOCALES`, or
  `[default_locale]` when the list is empty. `STOREFRONT_LOCALES`
  mirrors the storefront's `SUPPORTED_LOCALES` (`el`, `en`). It is a
  second list, kept in step by hand: a language added to
  `settings.LANGUAGES` has no storefront routes until the storefront
  serves it.
- **Unprefixed locale** — `STOREFRONT_DEFAULT_LOCALE` (`el`), which
  mirrors the storefront's build-time `DEFAULT_LOCALE`. It is a constant
  rather than `settings.LANGUAGE_CODE`, because env can override that
  setting without a storefront rebuild. The coupling is written down once,
  beside `STOREFRONT_LOCALES`. Change both repos in the same release.

`get_tenant_frontend_url(path, *, language)` requires the language. Every
caller passes the value it hands `translation.override`, so the link and
the copy cannot disagree. `build_email_context(*, language, ...)` makes
`SITE_URL` the localized home page, and the templates that append
`/account/orders/...` to it inherit the prefix. A merchant-facing email
passes `store_language()`, the language it renders in.
`get_tenant_base_url` is still the bare origin, for callers that need a
host rather than a page (`List-ID`, Meta's base check).

allauth builds its email links (`activate_url`, `password_reset_url`,
`signup_url`) from `HEADLESS_FRONTEND_URLS` before it knows who the
recipient is. `UserAccountAdapter.send_mail` decides the email's
language and each type's builder localizes those three keys with
`localize_storefront_url`. The language is the user's (`get_user_language`)
when allauth's context names one. Otherwise it is the visitor's
(`resolve_request_language(self.request)`), as for the unknown-account and
account-already-exists emails. allauth's `BaseAdapter` reads
`self.request` from `allauth.core.context.request`, which
`AccountMiddleware` sets.

In-app notifications are the exception: a notification is read in
whatever language its viewer is browsing, so `Notification.link` stores a
**locale-neutral path**. It has no host and no locale prefix, for example
`/account/orders/42`, and may carry a query and a fragment. Tasks build it
with `src/core/utils/tenant_urls.py: storefront_path`. The field is a
`CharField` with `validate_storefront_path`, and
`src/notification/services.py: create_user_notification` runs that validator
too, because `objects.create` skips field validators. The storefront opens
the path under the viewer's current locale with `useLocalePath()`
(`useNotificationsBell`, which both designs' bells share:
`app/components/User/NotificationsBell.vue` and the webside design's
`app/components/variants/webside/User/NotificationsBell.vue`). Migration `notification.0017_notification_link_storefront_path`
rewrote the absolute links stored before this change to neutral paths.
It cleared links that pointed at a host outside the tenant's domains.

### What the order-received email says

`send_order_confirmation_email` (`src/order/tasks/email.py`) sends
`order_payment_confirmed` for an online payment that has completed, and
`order_received` otherwise. The second states only what is true when it
is sent:

| Context value | Set when | Renders |
|---|---|---|
| `order.is_paid` | the store has the money, including a transfer already marked received | the "payment is confirmed" opening and the **Paid** status; an unpaid order shows no status line |
| `collected_on_delivery` | the pay-way is collected on delivery (`COURIER_CASH`, `CARRIER_TERMINAL`) | the opening without "waiting for payment" |
| `payment_instructions` | not paid, and the settlement is `OFFLINE_TRANSFER` or `CARRIER_TERMINAL` | "How to complete your payment" with `PayWay.instructions` |
| `payment_reference_needed` | not paid, and the settlement is `OFFLINE_TRANSFER` | the "include your order number in the payment reference" line |
| `confirmation_note` | the pay-way's `PayWay.confirmation_note` is not empty, whatever the settlement and the payment state (both `order_received` and `order_payment_confirmed` carry it, though a shopper gets one of them) | a card right after the order block (number, date, status), before "How to complete your payment"; the text email prints it before the shipping address; the thank-you page shows it too |
| `expects_payment_confirmation` | not paid, and the pay-way is not collected on delivery | the promise of a second email; COD stays Pending until the carrier pays out, so it gets none |

Cash or card to the courier needs nothing from the shopper and gets no
instructions. `confirmation_note` is not "how to pay", so it is built apart
(`order.emails.customer._pay_way_rich_text(pay_way, "confirmation_note")`, HTML with its
relative links resolved on the store, text with tags stripped) and an emptied
note prints no card. Every order-received email ends with the line saying the
store will email as the order progresses. The subject is
`Order Received - #{order_id}` («Λάβαμε την Παραγγελία σας! — #…» in
Greek). `tests/integration/order/test_received_email_wording.py` pins each
row.

### Escaping admin-authored HTML

`PayWay.instructions` is authored in the admin WYSIWYG editor, so it is
HTML. The `.html` template renders it with `|safe`
(`order_received.html`). The `.txt` template cannot render the same value
— Django autoescapes `.txt` templates too, so the customer would see
literal `&lt;div&gt;`. The task therefore precomputes
`unescape(strip_tags(payment_instructions))` and the text template
renders **that** with `|safe`, purely to stop the plain-text template
re-escaping the `&`, `<` and `>` that survived
(`order_received.txt`). Any new admin-authored HTML field needs the same
pair.

### Dedup of email and toast per event

Both channels dedupe, by different mechanisms, and are suppressed
together.

- **One rule for the six order emails** (confirmation, status, shipping,
  refund, receipt, credit document): `src/order/communications/email_claim.py`.
  Each email has a mark, read and written under the order's row lock: absent,
  the id of the task that is sending it, or sent. Every try of a task takes the
  mark, and sends only when nobody had it or it already holds that task's id.
  A task that did not send and will not retry gives back its own mark, and only
  its own, so the next task that asks can send. An email the store has turned
  off is marked sent (not the confirmation), so turning it on sends nothing
  about the past. Staff can send one again from the order's page, under the same mark
  ([Staff send an email again](/django/reference/order/email-again)). A killed worker's message is delivered again under
  the same id and goes on. Most marks are keys of `order.metadata`, such as
  `shipping_notification_email_sent` and `status_update_email_sent_<STATUS>`;
  the confirmation's is `confirmation_email_sent_at` once it is sent.
- **An email that was given back goes out only when something asks again.** A
  new tracking number asks for the shipping email. Correcting the order's
  address asks for nothing.
- **The refund confirmation is one email per refund, not per order.**
  `handle_order_refunded` queues `send_refund_confirmation_email(refund_id)`
  on commit for each REFUND row of the payment ledger, so an order
  refunded in parts sends one email per part. Its mark is a
  `RefundNotification` row (`src/order/models/refund_notification.py`), whose
  `sending_task` is empty once the email is sent. A refund the ledger already
  holds never signals again, so the webhook that reports a refund the
  platform made sends no second email.
- **Chained transitions** call
  `OrderLifecycleService.suppress_customer_status_notifications`, which
  pre-stamps the email reservation key **and** `suppress_status_ws_<status>`.
  `handle_order_status_changed` reads the second one and skips the live
  dispatch, so the two channels stay in lockstep.
- **PENDING and PROCESSING never reach the customer.**
  `handle_order_status_changed` skips them for email;
  `src/order/communications/notifications.py: _ORDER_STATUS_COPY` has no entry for them, so
  `notify_order_status_changed_live` returns a skip. They are internal
  milestones already covered by the order-received or payment-confirmed
  message.
- **The shipped email self-gates on three conditions.** It is dispatched
  from two events — `order_status_changed` reaching SHIPPED, and
  `order_shipment_dispatched` when tracking first lands — and sends only
  when `status == SHIPPED`, a tracking number exists **and** a shipping
  carrier is set. Whether it is due is judged under the order's lock, in the
  step that takes or gives back the mark. Whichever fires first returns a
  no-op `True` and leaves the mark to nobody, so the second one can send.

### Which events emit what

An order is announced once, when it is confirmed
(`src/order/lifecycle/service.py: OrderLifecycleService.confirm`, which
claims `Order.confirmed_at` with one `UPDATE ... WHERE confirmed_at IS
NULL` and sends `order_confirmed`; the receiver is
`src/order/signals/handlers.py: handle_order_confirmed`). The claim takes
only an order that is due and not canceled: nothing is left to pay online,
or the online payment is COMPLETED
(`src/order/lifecycle/confirmation.py: due_for_confirmation`). An order
with nothing left to pay online (cash or card on delivery, BOX NOW pay on
the go, bank transfer, an online payment already taken) is confirmed at
creation; a card order by whichever path sees its payment settled first
(Stripe `payment_intent.succeeded` or a poll, `checkout.session.completed`,
the Viva 1796, its return page, the sweep's read-back, a payment taken at
once). The claim and the signal run in one atomic block, so a failed
announcement rolls the claim back; the order then heals itself, because
every sight of a settled payment calls `confirm`, also one that applies
nothing (a repeated or stale event, a session settled again, a Viva 1796
already applied, a poll that finds the payment completed). A card order
nobody paid is never announced, and its cancel is silent to the customer.

| Event | Email | Live notification |
|---|---|---|
| Order confirmed (`order_confirmed`, once per order) | `send_order_confirmation_email` (`order_received` or `order_payment_confirmed`), and `send_admin_new_order_email` to the merchant | `notify_payment_confirmed_live` for an order paid online, `notify_order_created_live` otherwise |
| Card order created, payment still due | none | none |
| Card payment failed (Stripe `payment_intent.payment_failed`, Viva 1798) | none: the failure is recorded | none |
| → PENDING, → PROCESSING | none | none |
| → SHIPPED with tracking | `send_shipping_notification_email` | SHIPPED toast |
| → DELIVERED | `send_order_status_update_email` | DELIVERED toast |
| → COMPLETED | `send_order_status_update_email` | COMPLETED toast |
| → CANCELED | `send_order_status_update_email` | CANCELED toast |
| → RETURNED, → REFUNDED | `send_order_status_update_email` | none |
| Refund recorded | `send_refund_confirmation_email` | `notify_order_refunded_live` |
| Retail receipt registered with myDATA | `send_invoice_email`, chained from `send_invoice_to_mydata` once the MARK is on the PDF (never for an unregistered receipt) | — |
| Retail credit document registered with myDATA | `send_credit_email` (`credit_email_sent_<id>` flag) | — |
| Stripe or Viva dispute opened; dispute lost (chargeback) | `send_dispute_notification_email` to the store contact address (`lost=True` for a loss) | — |
| Checkout left without an order (hourly sweep) | `send_checkout_abandonment_emails`, see [Checkout reminders](#checkout-reminders) | — |
| ACS parcel out for delivery | `acs_out_for_delivery` | `ACS_OUT_FOR_DELIVERY` |
| BoxNow parcel at locker | `boxnow_parcel_at_locker` | `BOXNOW_PARCEL_AT_LOCKER` |
| ACS shipment stale | `stale_shipments_alert` to operators | — |
| Carrier rejected a shipment, or a verified webhook failed to apply | `ops.shipment_rejected`, `ops.webhook_failed` through `src/shipping/alerts.py` | — |

There is no standalone "tracking available" toast. It used to fire at
voucher mint — the same premature moment as the old shipped email — and
was removed with it as redundant against the SHIPPED toast.

### Checkout reminders

The reminder of a checkout left without an order is off until a store saves its
hours in `CHECKOUT_ABANDONMENT_REMINDER_HOURS` (a JSON list, up to five rising
whole numbers from 1 to 168, `[]` by default). The rules, the consent and the
retention are the Django repo's `docs/order/emails-and-notifications.md` §6.8,
and `src/cart/checkout_reminder.py` holds them. The shape:

- **A visit** (`cart.CheckoutVisit`, one per cart) is stamped by
  `POST /cart/quote` for a signed-in shopper. A guest has one only after
  ticking the box. Stock reservations are no signal.
- **Who is written to.** A signed-in shopper with a completed purchase at the
  store (Law 3471/2006 art. 11(3)), or a guest who ticked. A newsletter
  subscription is no ground: its consent is to news and offers. An
  `EmailOptOut` wins.
- **The guest's box** is `app/components/Checkout/ReminderOptIn.vue`, in every
  design, drawn only while the tenant preference `checkoutReminders` is true
  (the store sends reminders), under the email and phone fields. It posts the
  address once ticked and valid, and deletes it when unticked. It is drawn from
  the cart's `checkoutReminderRequested` (the tick alone, never whether an
  email will go out), so it stays ticked after a reload. A changed address
  unticks the box and withdraws the consent: only a new tick gives one for the
  new address (`app/stores/checkoutReminder.ts`). The consent sentence is added by
  the storefront's server from `shared/i18n/checkoutReminderConsent.ts`, the
  same module the label renders (`server/api/cart/checkout-reminder.post.ts`).
- **A guest is told of the consent first** (`cart.reminder_consent_notice`,
  `src/cart/consent_notice.py`), as Directive 2/2011 of the Greek data
  protection authority, art. 4(2)(a), asks of consent given on a web page. The
  hourly sweep sends it `CHECKOUT_REMINDER_NOTICE_AFTER_MINUTES` (30) after the
  guest was last at the checkout, while a reminder could still follow it and the
  cart holds something to order. It names no product and is no marketing, so it
  goes out although the address refused the mail sent without consent; its link
  and its one-click `List-Unsubscribe` headers are the reminder's own
  (`EmailType.unsubscribes_from`). The type is `required` (no switch) and
  gated by `cart.reminder_switch.reminders_are_sent`, so it stops with the
  reminders. Once per consent: `CheckoutVisit.informed_at` is written only after
  the email was sent, under an advisory lock on the cart, and another address is
  told anew. So is a box ticked again, unless the log says an earlier email to the
  address was sent or delivered in the last
  `CHECKOUT_REMINDER_NOTICE_COUNTS_DAYS` (7), since it last ordered, and
  counted the very steps the store has now: the visit then takes that email's
  time and steps (`src/cart/notice_log.py: delivery_for`). Nothing is kept for
  this: the delivery id in the email log is made of the address hash, the steps
  and a number, used again only for an attempt the provider never took. A failure leaves the consent untold for the next run; only a refusal of
  the address itself (`core.retry.is_recipient_refused`) or a suppression deletes
  the address, so refused credentials or a refused sender lose no guest. It is
  not sent to a signed-in shopper, to an address that confirmed a newsletter of
  the store, to an address no reminder could reach (which is then deleted), or
  to one that got `CHECKOUT_REMINDER_NOTICES_PER_ADDRESS` (3) of them within
  `GUEST_SEQUENCE_REST` (30 days), counted in the email log since it last
  ordered (deleted too).
- **The reminder waits.** A guest gets none until
  `CHECKOUT_REMINDER_AFTER_NOTICE_HOURS` (12) hourly runs after the one that
  sent that email, counted from that run's start and to the nearest run
  (`HALF_A_RUN`), unless the address confirmed a newsletter before
  (`src/cart/checkout_reminder.py: may_be_reminded`). The step is not spent
  meanwhile and the catch-up time does not grow. Of the steps that waited the
  latest goes alone, and the next keeps its own time. In hours after the guest
  was last at the checkout:

  | The store's list | First reminder | Second |
  |---|---|---|
  | `[1, 24]` | 12.5 to 13.5 | 24 to 25 |
  | `[1, 14]` | 12.5 to 13.5 | 14 to 15 |
  | `[1, 3, 6]` | 12.5 to 13.5, the 6-hour one | none |

  A visit that takes an earlier email's time (above) waits from that time.
- **Before the first reminder the log is asked what became of that email**
  (`src/cart/notice_log.py: status_of`, from `may_be_reminded`), since only the
  log hears from the provider afterwards. Sent or delivered: the reminder may
  leave once the wait is over. Delayed, a passing bounce included: it waits.
  Anything else: `informed_at` is cleared and the guest is told again, as a new
  delivery, by the rules above; a permanent bounce or a complaint has put a hold
  on the address, which is then deleted. No row counts as told: the log keeps one
  for a day at least. Over SMTP nothing says more than that the mail was taken.
- **The email's limits hold.** The visit keeps the steps the email counted
  (`CheckoutVisit.told_hours`, written once per consent, before it leaves), and
  the guest gets only steps that are both in that list and in the store's list
  now (`checkout_reminder.steps_for`), each once: a checkout visit more than a
  day after a reminder ends a told guest's consent. One email can count for two
  carts, so a reminder sent for one ends the other's consent
  (`_spend_guest_sequence`). The hourly purge also deletes the address once the
  last of those steps and its catch-up time are over (`forget_told_guests`).
- **The privacy policy** describes the reminders through the marker
  `<div id="checkout-reminders">` (`src/page_config/legal_disclosures.py:
  GENERATED_BLOCKS`): a section on who gets them, what is kept and for how long,
  empty while `reminders_are_sent` is false. Its durations come from
  `src/cart/reminder_switch.py` and `OLD_GUEST_CART_CLEANUP_DAYS`. The
  platform's privacy text carries the marker
  (`src/page_config/migrations/0045_privacy_checkout_reminders.py` rewrites the
  translations still on the previous platform text); a merchant's own text gets
  it added by hand. A change to who is reminded, what is kept or for how long
  also changes `src/core/templates/legal/checkout_reminders.html`. A new
  generated block ships one release before the text that marks it.
- **Sending** is hourly. `claim_due_reminder` spends the step under the cart's
  row lock before the send, so two workers never send it twice. Of several due
  steps only the latest goes, up to `CHECKOUT_REMINDER_CATCH_UP_HOURS` late. A
  failed send gives the step back to the next run; only a refusal of the address
  itself spends it, and a guest's address goes. The run sends the reminders
  first and the consent emails after them; the task's time limit ends it, giving
  back the step it interrupted, and so does a refusal of the store's own mail
  credentials, with one line in the log
  (`src/order/tasks/periodic.py: send_checkout_abandonment_emails`).
- **A guest's address gets one sequence in 30 days** per store unless it ordered
  since, because anyone can type someone else's.
- **When no reminder may follow** (the store sends none, an opt-out, the
  address had its sequence, an order of the cart waits for payment or was placed
  elsewhere, after the last step or one that could not go out) the address and
  everything kept with it go, and the tick stays
  (`src/cart/models/checkout_visit.py: forget_address`) until the hourly purge
  deletes the whole visit (`src/cart/checkout_reminder.py: ended_visits`).
- **The link.** A signed-in shopper's is `/cart/recover/{uuid}` (sign in, then that
  shopper's cart). A guest's is `/cart/restore/{uuid}`, a server route that
  posts to Django's `POST /cart/claim` (`server/routes/cart/restore/`,
  `server/utils/cartLink.ts`, `server/utils/cartClaim.ts`). A shopper whose
  cart holds products keeps it, and an account always keeps its own: the link's
  lines are added by the sign-in merge's rules, quantities up to the stock, and
  the link's cart is gone with its reminders. A guest with no lines goes on with
  the link's cart. A link whose cart is gone adds nothing (the shopper's own
  cart while it holds lines; else Django's claim answers 404
  `cart_not_found`, which the route catches: the shopper lands on the cart
  page with the session unchanged). The answer's
  `merged` is true only when this claim added products to a cart that already
  held some, and the cart page then says so. What did not fit is said there too
  ([Checkout](/flows/checkout-and-payment)). The assistant's checkout link
  (`/cart/claim`) goes the same way.
- **A merged cart's coupon** (`src/promotion/coupons.py: CouponService.merge`,
  at sign-in too): it keeps its own code unless an order would be refused for
  it. Then, or with none, it takes the other cart's if an order would not be
  refused for that one.
- **What ends it:** order creation, an opt-out, a guest's sign-in (the merge
  deletes the guest cart, and its visit with it), the last step, and the
  hourly purge ([Data retention](/operations/data-retention)).

### Celery delivery and retries

Every email and live-notification task extends
`src/core/monitored_task.py: MonitoredTask`, which extends
`src/tenant/celery.py: TenantTask`. `TenantTask.apply_async` stamps a
`_schema_name` header (preferring an explicit one from the caller) and
`__call__` re-enters that schema — via `tenant_context` with the real
`Tenant` row, not `schema_context`, because a bare `FakeTenant` carries
no credential fields and every `tenant.credentials.*` read would see the
store as unconfigured. `MonitoredTask` adds success and failure logging
with arguments scrubbed by `_safe_repr`.

Retry policy differs by intent, and no task retries every exception: each
`autoretry_for` names a transient set from `src/core/retry.py` (see
[Retry policy](/django/celery#retry-policy)). The six customer emails that
hold a mark (`src/order/communications/email_claim.py`) — confirmation, refund
confirmation, status update, shipping notification, receipt and credit
document — use
`max_retries=3, default_retry_delay=300` (the status update adds backoff and
jitter), catch broadly and retry through `MonitoredTask.retry`, which stops
at once on a permanent failure (`core.retry.is_permanent_failure`), and
give back the mark when no retry follows. The rest do not follow that shape:
the merchant and dispute emails hold no mark and use
`autoretry_for=MAIL_TRANSIENT_ERRORS` with backoff and jitter,
`send_invoice_to_mydata` uses `max_retries=5, default_retry_delay=120`, and
the two B2B profile emails use `max_retries=5` with `MAIL_TRANSIENT_ERRORS`,
backoff and jitter. Live-notification tasks
(`src/order/communications/notifications.py: TASK_DEFAULTS`) retry only on
`TRANSIENT_DB_ERRORS` (`OperationalError`, `InterfaceError`) with backoff and
jitter: an `IntegrityError` will not resolve on retry. A retried or
redelivered task writes no second `Notification` and sends no second mail
([A notification is written once per dispatch](#the-notification-model),
[One delivery per dispatch](#the-email-log-and-the-transports)).

`dispatch_on_commit` is the standard enqueue — it defers to
`transaction.on_commit` so a worker never sees a row the creating
transaction has not committed.

### The production transport

Production sends through **Resend's HTTP API**: `EMAIL_TRANSPORT: 'resend'` in
`grooveshop-infrastructure/manifests/app-constructs/grooveshop/overlays/production/patches/backend-config-patch.yaml`.
`RESEND_API_KEY` and `RESEND_WEBHOOK_SECRET` come from `backend-secrets`, which
every Django container (backend, celery-worker, celery-beat, flower) and the
PreSync hook read through `envFrom`. The platform sender,
`DEFAULT_FROM_EMAIL`, is in
`grooveshop-infrastructure/manifests/app-constructs/grooveshop/base/backend.yaml`.
`EMAIL_TIMEOUT` (20 seconds by default, `EMAIL_SEND_TIMEOUT` in
`src/settings/email.py`) is the request's connect and read timeout; it bounds
each wait, not the whole message.

**Per-tenant sending domains.** `webside.gr` is verified on Resend with
DKIM selector `resend`; the Return-Path rides `rsend.webside.gr` in
eu-west-1 (`send.webside.gr` is published too), which is a subdomain of
the From domain, so SPF aligns under DMARC's relaxed default while DKIM
signs `d=webside.gr` directly. Onboarding another store's
own domain, with its own Resend team and key, is in
[Resend setup](/operations/resend#onboard-a-store-with-its-own-domain).
**Leave the apex MX and apex SPF alone** — inbound mail for
addresses like `info@` and `orders@` is Cloudflare Email Routing and has
nothing to do with sending; adding Resend's MX would break it.

### Mailpit on staging

Staging routes all outbound mail into an in-cluster Mailpit instance:
`EMAIL_BACKEND`, `EMAIL_HOST=mailpit`, `EMAIL_PORT=1025` and
`EMAIL_USE_TLS=False` are patched onto the backend, celery-worker,
celery-beat and flower deployments in
`grooveshop-infrastructure/manifests/app-constructs/grooveshop/overlays/staging/`.
The relay user and password are still passed, the password from staging's own
sealed secret, and Mailpit accepts any because it runs with
`MP_SMTP_AUTH_ACCEPT_ANY`. Mail therefore does not leave the cluster,
so a staging refresh cannot email real customers. See
[Staging](/operations/staging).

## Invariants

- **Channel-layer group names come from `src/notification/groups.py:
  user_group`.** Never build `tenant_…_user_…` by hand.
- **The socket accepts only a ticket.** No Knox token in a URL, no
  cookie. Tickets are single-use, 60 seconds, consumed with `GETDEL`.
- **`create_user_notification` is the only creator.** It owns the
  translation fan-out and the atomic write that triggers delivery.
- **Email and toast are suppressed together**, through the paired
  metadata flags.
- **Take the mark before the send; give it back when nothing was sent and no
  retry follows.** A deferral that will legitimately re-fire leaves no mark.
- **Customer-facing mail wraps in `translation.override(get_order_language(order))`;
  merchant and operator mail does not.**
- **Admin-authored HTML renders `|safe` in `.html` and
  `unescape(strip_tags(...))|safe` in `.txt`.**
- **Operational alerts are `ops.*` email types sent to `store_operators()`**,
  never to `settings.ADMINS`; a store with no address skips them.
- **Guests get email, not toasts.** `_load_order` drops an order with no
  `user_id`; the email uses `order.email`.
- **A webhook delivery is verified on the raw body with the secret of the
  host it reached, before anything is parsed**, and a store's secret can never
  write into another store.
- **A send leaves an `EmailLog` row whatever happens**, and no column of it
  holds an address, a body or a provider's error text.
- **A copy of a dispatch repeats no effect that is recorded as done.** The
  mail's row and `Idempotency-Key` come from the task id, the notification
  from its `dispatch_key`, the push from its `pushed_at` claim. A worker lost
  between an effect and its record is the window that stays: a toast claimed
  and never pushed is lost, and a mail that left before its row was marked is
  sent again by the next copy, which Resend drops by its `Idempotency-Key`
  and SMTP does not.
- **A store with its own verified domain never sends with the platform's
  Resend key.** `emails.sender.own_sender()` decides, and a missing store key
  is `ResendNotConfigured`, not a fallback.

## Failure modes

- **Socket closes 4003 immediately.** Either the ticket was already
  consumed (a reconnect reusing a dead URL — automatic reconnect is off
  for this reason), the user's account was deactivated, or their Knox
  tokens were revoked. A missing tenant is **not** a cause here: the
  tenant middleware runs first and closes 4004 before the ticket is ever
  read.
- **Socket closes 4004.** `src/tenant/middleware_ws.py` found no active
  tenant for the host. See [Multi-tenancy](/platform/multi-tenancy).
- **No toast but the email arrived.** Expected for a guest order. For a
  signed-in customer, check whether the transition is in
  `_ORDER_STATUS_COPY` and whether `suppress_status_ws_<status>` was
  pre-stamped by a chained transition.
- **Two near-identical emails seconds apart.** A chained transition was
  added without `silent_for_customer` or the suppression helper.
- **The email never arrives and the mark holds a task's id.** That task is
  still sending or waiting for its retry, which sends the email by itself. Or
  it ended in a way that gives nothing back: the hard time limit, or a
  database that refused the write twice. Then nothing sends that email again.
- **The subject line is wrong but the template is right.** Every
  non-empty `core.Translation` row overrides the compiled catalogue in
  every pod and worker (`src/core/rosetta_storage.py: apply_db_overlay`), and
  a fresh `manage.py shell` does not apply the overlay, so it will insist
  the catalogue is fine. The rendered subject is in the worker log line
  and in the order's history note. `manage.py translation_overlay_audit -l el`
  lists every override side by side with the text served without it.
  A fuzzy entry, makemessages' guess, never becomes an override:
  `import_po_to_translations` skips it, and saving one in Rosetta stores
  an empty row, which also withdraws an earlier override of the key. In
  April 2026 imported guesses retitled the English "Order Received" email
  "Order Delivered". Each pod logs `Translation overlay applied for <lang>:
  N rows, M change …` once it has applied the overlay, and the M rows are
  the ones changing what customers read.
- **A store's mail fails with `ResendNotConfigured` and the log row is
  `failed`.** The store has its own verified domain (`from_email` and
  `from_email_verified`) and no `resend_api_key`, or, for any other store or
  a platform type, `RESEND_API_KEY` is empty. Fix the credential; the task does
  not retry it.
- **A row stays `queued`.** The process died between creating the row and the
  transport answering; the mail may or may not have left. The copy of the
  task that runs next (its message is delivered again) finds the row and
  sends it under the same `Idempotency-Key`. Resend answers that repeat with
  the first send's response and sends nothing (a key is kept 24 hours); SMTP
  has no such key, so over SMTP the mail can arrive twice.
- **Plain-text mail shows raw markup.** An admin-authored HTML field was
  rendered into a `.txt` template without the strip-and-unescape step.
- **A notification task fails on the same error every time.** Only a
  dropped database connection (`TRANSIENT_DB_ERRORS`) is retried, three
  times; anything else is a bug being surfaced rather than masked.

## Source

| File | Role |
|---|---|
| `grooveshop-django-api/src/order/lifecycle/service.py` | `OrderLifecycleService.confirm`: the once-per-order claim of `Order.confirmed_at`, never for a canceled order |
| `grooveshop-django-api/src/order/lifecycle/cancel.py` | `OrderCancellation._cancel_order_locked` silences the cancel of an unconfirmed order |
| `grooveshop-django-api/src/order/lifecycle/confirmation.py` | `due_for_confirmation`, `paid_online`, `backfill_confirmed_at` |
| `grooveshop-django-api/src/order/signals/handlers.py` | `handle_order_created`, `handle_order_confirmed` (the emails and the one toast) |
| `grooveshop-django-api/src/order/checkout/order_fields.py` | `CheckoutOrderFields._seed_language_code`: `Order.language_code` at creation |
| `grooveshop-django-api/src/notification/models/notification.py` | `Notification` fields, expiry |
| `grooveshop-django-api/src/notification/models/user.py` | `NotificationUser`, seen state |
| `grooveshop-django-api/src/notification/enum.py` | Kind, category, priority, `NotificationTypeEnum` |
| `grooveshop-django-api/src/notification/services.py` | `create_user_notification` and locale fallback |
| `grooveshop-django-api/src/notification/signals.py` | Post-save fan-out and the translation cache |
| `grooveshop-django-api/docs/web-push.md` | The web push contract |
| `grooveshop-django-api/src/notification/web_push.py`, `src/notification/devices.py`, `src/notification/models/push.py` | Delivery, device registration, the device row |
| `grooveshop-django-api/src/user/services/logins.py` | Which endings remove push devices |
| `grooveshop-django-api/src/settings/integrations.py` | The `PUSH_*` settings |
| `grooveshop-storefront-ui-node-nuxt/public/push-sw.js` | The push service worker |
| `grooveshop-storefront-ui-node-nuxt/app/composables/useWebPush.ts`, `app/utils/webPush.ts`, `app/components/Account/Notifications/PushSettings.vue` | The switch, the device list, taking the subscription back |
| `grooveshop-django-api/src/notification/tasks.py` | `send_notification_task`, its retry policy and time limits |
| `grooveshop-django-api/src/notification/groups.py` | `user_group` name format, `send_to_user_group` and its deadline |
| `grooveshop-django-api/src/settings/websocket.py` | `NOTIFICATION_PUSH_TIMEOUT_SECONDS` and the task time limits derived from it |
| `grooveshop-django-api/src/user/signals.py`, `src/user/tasks.py` | Token revocation and the queued `push_force_logout` |
| `grooveshop-django-api/src/notification/consumers.py` | `NotificationConsumer`, `force_logout`, close codes, the heartbeat answer |
| `grooveshop-django-api/src/notification/views/websocket.py` | Ticket minting, TTL, Knox liveness check |
| `grooveshop-django-api/src/core/middleware/channels.py` | `GETDEL` ticket consumption, tenant binding |
| `grooveshop-django-api/src/asgi/__init__.py` | WebSocket routing and middleware stack |
| `grooveshop-django-api/src/emails/types.py`, `src/emails/registry.py` | `EmailType` and the catalogue of every email |
| `grooveshop-django-api/src/emails/send.py`, `src/emails/render.py`, `src/emails/transport.py` | `send_email`, `render`, the one sender |
| `grooveshop-django-api/src/emails/resend.py` | The Resend HTTP client: which team's key, the request, the error text |
| `grooveshop-django-api/src/settings/email.py` (`MAILERS`), `src/core/mail.py` | The `default` and `relay` mailers built from the `EMAIL_*` environment variables, and the demo-recipient filter every send passes |
| `grooveshop-django-api/src/emails/log.py`, `src/emails/status.py`, `src/emails/tasks.py` | The `EmailLog` writes, the status enum, the retention sweep and the event task |
| `grooveshop-django-api/src/emails/webhooks.py`, `src/emails/events.py`, `src/emails/suppression.py` | The webhook receiver, the signature check, the event's effect, the suppression list |
| `grooveshop-django-api/src/emails/models.py` | `EmailLog`, `EmailEvent`, `EmailSuppression`, `EmailSwitch`, `EmailOptOut` |
| `grooveshop-django-api/src/emails/preview.py` | The admin preview of any registered email |
| `grooveshop-django-api/src/emails/admin.py`, `src/emails/switches.py`, `src/emails/figures.py`, `src/emails/testsend.py` | The Emails pages of the store admin and the platform admin: grouping, figures, test send |
| `grooveshop-django-api/src/tenant/emails.py` | The platform's own email types (billing, staff reset, health, backup) |
| `grooveshop-django-api/src/core/utils/email_context.py` | `build_email_context`, tenant logo resolution |
| `grooveshop-django-api/src/core/utils/i18n.py` | `get_order_language`, `get_user_language` |
| `grooveshop-django-api/src/core/utils/tenant_urls.py` | `STOREFRONT_LOCALES`, `STOREFRONT_DEFAULT_LOCALE`, `storefront_locale_prefix`, `get_tenant_frontend_url`, `localize_storefront_url`, `storefront_path` |
| `grooveshop-django-api/src/user/adapter.py` | `UserAccountAdapter.send_mail` (allauth prefix to email type, queues the send) |
| `grooveshop-django-api/src/user/emails.py` | the 19 allauth email types, `AllauthMail`, `ALLAUTH_TYPES`, link localization |
| `grooveshop-django-api/src/notification/migrations/0017_notification_link_storefront_path.py` | Link field change and the rewrite of existing links |
| `grooveshop-storefront-ui-node-nuxt/app/components/User/NotificationsBell.vue` | Opens a notification path under the viewer's locale |
| `grooveshop-django-api/src/emails/sender.py` | `from_address`, `reply_to`, `store_reply_to` |
| `grooveshop-django-api/src/emails/recipients.py` | `store_operators`, `store_operator_addresses` (the store's own inbox list) |
| `grooveshop-django-api/src/emails/headers.py` | `build_list_unsubscribe_headers`, `build_transactional_list_headers` |
| `grooveshop-django-api/src/order/tasks/email.py` | The order email tasks but the shipping, invoice and credit ones, `alert_payment_without_order_task` |
| `grooveshop-django-api/src/order/communications/email_claim.py` | `EmailClaim` and the marks of the six order emails |
| `grooveshop-django-api/src/order/tasks/shipping_email.py` | The shipping email's task, `shipping_email_settled`, `shipped_email_waits` |
| `grooveshop-django-api/src/order/tasks/receipts.py`, `grooveshop-django-api/src/order/tasks/credit_receipts.py` | The receipt and credit email tasks (`send_invoice_email` in `receipts.py`, `send_credit_email` in `credit_receipts.py`) |
| `grooveshop-django-api/src/order/emails/customer.py` | The types and builders (subject, context) of the emails about one order, `shipment_email` for a carrier's own |
| `grooveshop-django-api/src/order/emails/ops.py` | The staff alerts about a payment or a refund that needs a person |
| `grooveshop-django-api/src/order/emails/previews.py` | The preview's samples, `preview_object`, `ORDER_EMAIL_KEYS` |
| `grooveshop-django-api/src/contact/tasks.py` | The store's contact-form and feedback notifications |
| `grooveshop-django-api/src/emails/views.py` | The unsubscribe endpoints (one-click, "all", and the GET redirect to the confirm page) |
| `grooveshop-django-api/src/user/views/email_preferences.py` | The customer's marketing email choices, the one place an opt-out is lifted |
| `grooveshop-django-api/src/user/services/subscription.py` | `set_marketing_preferences` and `unsubscribe_from_all_marketing` |
| `grooveshop-django-api/src/emails/preferences.py` | `offered_types`, the marketing types the store sends |
| `grooveshop-storefront-ui-node-nuxt/app/composables/useEmailPreferences.ts` | The account's "Store emails" list and switches, for both designs |
| `grooveshop-storefront-ui-node-nuxt/server/api/user/email-preferences.get.ts` | Proxy for `GET /api/v1/user/email-preferences` |
| `grooveshop-storefront-ui-node-nuxt/server/api/user/email-preferences.patch.ts` | Proxy for `PATCH /api/v1/user/email-preferences` |
| `grooveshop-django-api/src/order/models/refund_notification.py` | `RefundNotification`, the claim on one refund's email |
| `grooveshop-django-api/src/order/communications/notifications.py` | `_ORDER_STATUS_COPY` and the five live-notification tasks |
| `grooveshop-django-api/src/core/monitored_task.py` | `MonitoredTask` |
| `grooveshop-django-api/src/tenant/celery.py` | `TenantTask`, `dispatch_on_commit` |
| `grooveshop-django-api/src/core/templates/emails/` | Every template pair and `base/email_base.html` |
| `grooveshop-storefront-ui-node-nuxt/app/plugins/websocket.client.ts` | Connect, heartbeat, reconnect, cross-tab broadcast |
| `grooveshop-storefront-ui-node-nuxt/server/middleware/2.evlog-ingest-rate-limit.ts` | The per-IP, per-store limit on the browser-log ingest the socket's lines go through |
| `grooveshop-storefront-ui-node-nuxt/server/api/websocket/user/ticket.get.ts` | Ticket proxy |
| `grooveshop-infrastructure/manifests/app-constructs/grooveshop/overlays/staging/` | Mailpit patches |
