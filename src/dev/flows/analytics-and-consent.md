---
title: Analytics & consent
description: "Cookie consent categories, which trackers load only after consent, server-side Meta Conversions API with event deduplication, and what staging deliberately disables."
---

# Analytics and consent

Nothing that tracks a shopper loads before they answer the banner. The
browser side enforces that by making consent the script's **load trigger**,
not a flag passed to a script that has already downloaded; the server side
enforces it by refusing to dispatch a Conversions API event for an order
whose stored consent snapshot does not say `ads`.

Every tracker id is **per tenant** with no platform or environment fallback —
a shared id would mix ad accounts and analytics properties across merchants.

The banner is asked only where the store uses something optional: a Google
(Analytics or Ads), Meta, TikTok, OpenAI or Microsoft Clarity id on the tenant
(`useTenantStore().hasOptionalServices`). A store with none sets no optional
cookie and loads no third-party script, so there is nothing to ask. One rule for
every design: the one banner stays away, the footer shows no cookie-settings
entry, and no `banner_shown` impression is counted.

The banner is one component for every design, `Chrome/CookieConsent.vue`, with
no design variant: a compact card on a phone and a slim bar from `lg`. Its first
layer says what the necessary cookies do and that, with consent, the store adds
personalisation (its own browser storage, `personalization_storage`: the viewed
products and the searches) and third-party cookies for statistics and
advertising. **Accept** grants every optional category, and the first layer
names each group they fall into: personalisation, statistics and advertising.
The advertising group is one switch in Settings too, and carries Google's three
ad signals (`ad_storage`, `ad_user_data`, `ad_personalization`;
`app/utils/cookieGroups.ts`). **Reject** (necessary only)
and **Accept** (everything) have equal weight. The providers the store uses, the transfer outside the EU, the way to withdraw and the cookie policy
sit behind its "Providers and transfers" disclosure. "Settings" opens
`Cookie/Preferences.vue`, the same screen the footer's cookie entry opens: a
bottom sheet on a phone, a modal from `sm` up, one row per group
(`app/utils/cookieGroups.ts`), the providers each group's categories load
(`useTenantStore().servicesLoadedBy`) and **Reject all**, **Accept all** and
**Save choices**.

Order acquisition source is deliberately **not** behind the banner: it is
first-party, per-tab `sessionStorage`, keeps no click-id values, and leaves the
browser only inside the shopper's own order. See
[Checkout & payment](/flows/checkout-and-payment#_9-acquisition-source).

## Diagram

```mermaid
flowchart TD
  Visit["First visit"] --> Banner["cookie banner"]
  Banner --> Tel["POST /api/analytics/cookie-consent"]
  Banner --> Dec{"ad_storage granted?"}
  Dec -- "no" --> None["no pixel tag injected"]
  Dec -- "yes" --> Trig["useScriptTriggerConsent"]
  Trig --> Meta["Meta Pixel"]
  Trig --> TT["TikTok Pixel"]
  Trig --> OAI["OpenAI pixel"]
  Banner --> GDec{"analytics_storage or ad_storage granted?"}
  GDec -- "no" --> NoG["gtag never loads"]
  GDec -- "yes" --> GA["gtag, told through consent.update"]
  Banner --> Clar{"analytics_storage granted?"}
  Clar -- "yes" --> Clarity["Microsoft Clarity, told through consentv2"]
  Clar -- "withdrawn" --> Erase["clarity stop, _clck and _clsk erased, reload"]

  Checkout["Checkout submit"] --> Build["buildMetaPayload"]
  Build -- "no consent" --> Null["meta omitted"]
  Build -- "consent" --> Ids["event_ids + consent.ads"]
  Ids --> Proxy["orders proxy adds fbp/fbc/IP/UA"]
  Proxy --> Order["order.metadata.meta"]
  Order --> CAPI["Celery: Conversions API"]
  CAPI --> Log["MetaCapiEventLog"]
```

## How it works

### The consent categories

`nuxt.config.ts` configures `cookieControl` with two necessary categories —
one whose id is the single letter **`n`** (it lists the real cookie ids
`i18n_redirected`, `ncc_c`, `ncc_e`, `ncc_s`, the invitation cookie and
`marketing-opt-out`, the visitor's own refusal of marketing email while they
sign up through a provider, the language a shopper left for the payment page in,
and `cart-notice`, that products did not fit in their cart, until a page says so) and `functionality_storage` — and five
optional ones that mirror
Google Consent Mode v2: `ad_storage`, `ad_user_data`,
`ad_personalization`, `analytics_storage`, `personalization_storage`.
Consent Mode's `security_storage` is not offered (storefront #721): the Google
tag's default keeps it `denied` and no update changes it, because Google's tags
act only on `ad_storage`, `analytics_storage`, `ad_user_data` and
`ad_personalization`. The `ncc_c` cookie holds the category list a decision was
made on, and `ncc_s` holds the optional services the banner named
(`shared/utils/optionalServices.ts: optionalServiceNames`). A decision counts
only when `ncc_c` matches the configured category list (`isConsentCurrent`) and
`ncc_s` covers every optional service the store lists now
(`runtime/cookies/methods.ts: isDecisionEffective`, the one rule the app's
plugin and the server's signup proxy both apply), so any change to the category
list or a newly added service asks every visitor again once. The removal of
`security_storage` did, which also replaced every Accept that had granted it
without the banner naming it.

`runtime/cookies/plugin.ts` treats the three consent cookies (`ncc_c`, `ncc_e`
and `ncc_s`) as the one source of truth, in every tab and on the server. It
derives `isConsentGiven`, `cookiesEnabledIds` and `cookiesEnabled` as read-only
computed values from their `useCookie` refs, which Nuxt keeps in step across
the store's open tabs (through CookieStore `change` events or a
`BroadcastChannel`). When `isDecisionEffective` is false, `isConsentGiven` is
`false` and `cookiesEnabledIds` and `cookiesEnabled` are `undefined`. A tab
restored from the back/forward cache re-reads the cookies from the document on
`pageshow`. Only `useCookieConsent().save()`
(`app/composables/useCookieConsent.ts`) writes those cookies, in order —
`ncc_e`, then `ncc_s`, then the marker `ncc_c` last — so no other tab sees a
decision before its enabled ids and services are written; an imported change is
never written back. `app/composables/useCookieControl.ts` is a thin accessor
over that plugin state, and downstream gates read `isConsentGiven` (a current
decision covering the store's services exists), `cookiesEnabledIds` (which
categories are on) and `cookiesEnabled` (their category objects).

A consent to email is not a cookie category and is not held in these cookies.
The box for cart reminders that a guest ticks at the checkout is recorded by
Django with its sentence, and the guest is told of it by email before the first
reminder, unless the address already confirmed a newsletter: see [Checkout reminders](/flows/notifications-and-email#checkout-reminders).

### Consent as a load trigger

`app/composables/setups.ts: useAdStorageConsent()` — declared without
`export`, so it is private to that module despite the name — is the shared
gate for
every advertising pixel, and it requires **both** conditions:

- `isConsentGiven` is true, so nothing fires for a visitor who never chose.
- `cookiesEnabledIds` contains `ad_storage`, so a visitor who accepted the
  banner but switched advertising off in the preferences is honoured.

`setupMetaPixelConsent`, `setupTikTokPixelConsent` and
`setupOpenAIPixelConsent` each pass that computed boolean to
`useScriptTriggerConsent({ consent })` and use the result as the script's
`trigger`. That is the documented binary load gate: the tag is injected only
once consent flips true. It gates the load and nothing after it:
`useScriptTriggerConsent` resolves one promise, so withdrawing consent removes
no tag and stops no script that has already loaded.

The comment records the pattern that was replaced and why. Combining
`defaultConsent: 'denied'` with a manual `consent.grant()` watcher left the
registry in a loaded-but-empty state — registered with no DOM tag and an
`fbq` queue that never drained — because `defaultConsent` is a vendor-side
flag that never gates injection.

All three setups are **client-only**. Since `@nuxt/scripts` 1.2 the registry's
`use()` is invoked eagerly, dereferencing `window.fbq` or `window.ttq` and
throwing during prerender, so each returns early on the server and the
consumer composables fall back to a no-op proxy.

### Addresses that hold a secret

Every tracker sends the page's address with its hits, and most offer no way to
change it. Some addresses are keys: a password reset, an email confirmation, an
unsubscribe link, a data export, and a guest order's uuid, which opens the order
without a login. `isPrivateUrl` (`shared/utils/privateUrls.ts`) names them,
by path and by query, following a `next` or `redirect` that points at one.
`useTrackingAllowed` in `app/composables/useStorageConsent.ts` blocks tracking
on these addresses, so no tag loads, whatever the visitor chose. Nor does a `Referer` tell
one: every page of the store says `strict-origin` ahead of everything it loads (`app.head` in
`nuxt.config.ts`), so whoever is asked for something, the store's own files included, and
the page a visitor goes on to learn the store's origin and no path. It is on every page because
one reached inside the store keeps the rule of the document it began with. Those pages are
reached from outside in a new document, so nothing has loaded yet, and the
trackers load once the visitor moves on. A new page with a secret in its address
goes in that list, and `test/unit/source-rules/private-urls.spec.ts` fails for a
dynamic page that names itself as one and is not listed.

The checkout's own success page cannot be listed away, because it is where a
purchase is reported. So `/checkout/success/{uuid}` keeps the order in the
browser (`app/utils/checkoutArrival.ts`) and replaces itself with the plain
`/checkout/success`, where the trackers run and the address holds nothing. The
order is read from `sessionStorage`, so a reload and a language switch keep it;
the same plain address in a new tab has no order and answers 404. Whether a
purchase has been reported is kept per order in `localStorage`, so opening the
old link again does not report it twice. Meta's server events name the same
plain address as `event_source_url`.

A guest's uuid is also limited on the server: `Order.opens_for_guest` opens the
order for `GUEST_ORDER_ACCESS_DAYS` after it was placed (14 by default), so a link
that was seen somewhere stops working by itself. Store staff and a signed-in
owner are not limited.

### What the browser keeps for personalisation

The products a visitor viewed (`grooveshop:recently-viewed`) and what they
searched for (`search:recent:<locale>`) are kept in `localStorage` only under
`personalization_storage` (`usePersonalizationConsent`). Storing them is not
needed for the page asked for, and `functionality_storage` is no home for them:
it is necessary, so on after a rejection too. Without that answer the two
composables read and write nothing, and
`app/plugins/personalization-storage.client.ts` removes what an earlier visit
left, on load and on a withdrawal. A store with no optional service asks nothing
(above), so its visitors cannot agree: it keeps neither list, and its "Recently
viewed" strip and recent searches stay empty until it has a banner.

Still kept without consent, as decisions rather than gaps: the visitor's own
accessibility choices and a dismissed announcement, which they asked for; the
per-order flags that stop a purchase being counted twice; and the per-tab
`order-attribution` and `recommendation-attribution` in `sessionStorage`,
sent only to our own order and add-to-cart calls; and
`localStorage["order-awaiting-payment"]`, which holds `{ uuid, until }` (the
order's uuid and its payment deadline, nothing else). It is strictly necessary
to pay for the order the shopper placed, read by no tracker and only by our own
`GET /api/orders/uuid/<uuid>`, and removed after the deadline, when the order is
paid or closed, or on a 404 or 403 (`app/utils/orderPayment.ts`, and
`app/composables/useAwaitingPaymentOrder.ts` for the paid, closed, 404 and 403
cases).

### Embedded players

An iframe contacts its host as soon as it loads, so `sanitizeRichHtml` turns
every allowed embed into a button (`shared/utils/html.ts`), and
`app/plugins/embed-facade.client.ts` loads the player when it is pressed. A
YouTube video's poster is served by the store's own media host (`youtube/<id>/…`
on Media Stream), so an embed contacts YouTube only once its button is pressed,
and YouTube's image host is not in the CSP. A YouTube video that is Made For
Kids, or whose status is not known (a playlist included), is not played in the
page: what stands in its place is a link that opens it on YouTube (`embeddedVideos`, the Django repo's `docs/youtube-videos.md`). What
else loads after consent is set out above. Other embeds have a plain
button.

### When a store adds a service

A consent covers the services it was given for, the ones the banner named. The
`ncc_s` cookie keeps which those were, and `isDecisionEffective`
(`runtime/cookies/methods.ts`) checks it against the store's current optional
services (`shared/utils/optionalServices.ts: optionalServiceNames`). When the
store adds a service the visitor did not answer for, the saved decision stops
counting: `isConsentGiven` becomes `false` and `cookiesEnabledIds` becomes
`undefined`, so the trackers' gates stay closed and the banner asks again.
Nothing resets state or rewrites the cookies; the existing cookies stay until
the visitor answers. Removing a service asks nobody. A decision with no `ncc_s`
predates it and counts only on a store that lists no optional services, so it is
asked again once on any store with one. The banner's disclosure and the
preferences name the services.

### Withdrawing consent

`setupConsentWithdrawal` reloads the page when an optional category that was on
is turned off, or when the decision stops counting and `cookiesEnabledIds`
becomes `undefined`. The store moves between pages without leaving the document,
so a loaded pixel would otherwise keep running for the rest of the visit. A new
document is what stops it: the gates are closed, so no tag is injected. Because
the plugin derives `cookiesEnabledIds` from the consent cookies, a withdrawal in
one tab drops the category in the store's other open tabs too and reloads them
as well. It waits for `afterNextPaint()`, by when the decision is in its
cookies. `afterNextPaint()` resolves in the next task instead of waiting for an
animation frame (which browsers pause in background tabs) when the tab is
already hidden, and also when it hides before the frame, so a hidden tab
reloads at once. A page with something under way on it (`usePageHold`: an order
on its way or not answered yet) is reloaded as soon as that ends, and Clarity
records nothing of it meanwhile (`useRecordingHold`). A visitor answering the banner for the first time, or adding a
category, is not reloaded.

### Microsoft Clarity

`setupClarityConsent` loads the store's project (`Tenant.clarity_project_id`)
once the shopper grants `analytics_storage`, through the same load trigger. It
differs from the pixels in four ways, from Microsoft's documentation, its client
code and measuring it on webside:

- **The decision is sent as `consentv2`.** Clarity has required a consent signal
  for visits from the EEA, the UK and Switzerland since 31 October 2025. The
  `defaultConsent` and `consent.set` of `useScriptClarity` wrap the deprecated
  first API, so the setup calls `clarity('consentv2', …)` through the proxy.
  Microsoft requires both fields: `analytics_Storage` is `granted`, since the
  tag loads only then, and `ad_Storage` follows the shopper's `ad_storage`
  choice.
- **Withdrawing stops it, and the page erases its cookies.** The withdrawal holds
  the recording (`setupConsentWithdrawal`), so Clarity gets `clarity('stop')` at
  once, and the page itself erases `_clck` and `_clsk`; the reload follows.
  `clarity('consent', false)` is not used: contrary to Microsoft's documentation
  it does not stop tracking. clarity-js restarts without cookies and keeps
  uploading, measured on webside at 8 uploads in the 40 s after withdrawing.
- **It records the page, so private content is masked.** Clarity's default
  Balanced mode hides inputs, numbers and email addresses and uploads other
  text, a name or a street address included. `data-clarity-mask` masks an
  element and all it contains in the browser, so the content is never uploaded.
  It is on the checkout layout, the account shell, the checkout success page,
  the signed-in identity in the account menus, in every design, and a post's
  quiz. `test/unit/source-rules/clarity-masks-private-surfaces.spec.ts` holds
  the list.
- **A page can ask not to be recorded.** A mask hides words, not which option is
  chosen or where a press lands, so the page of a post with a quiz holds the
  recording (`useRecordingHold`, called by `useBlogPostPage`). While it is held
  Clarity is stopped with `clarity('stop')`, and started again once the page is
  gone, so the rest of the visit is recorded.

Beyond loading and consent, the storefront tells Clarity two things so that a
recording can be found by what the shopper did, through `useClarity`. Both are
sent only for a store with a Clarity project and only while the shopper has
allowed `analytics_storage`:

- **The `purchase` event.** `clarity('event', 'purchase')` is sent from the
  order confirmation page with the other trackers' purchase events, once per
  order (the same guard). It carries no figures: it marks the recording, and the
  store defines a smart event on it in the Clarity dashboard.
- **The `checkout_step` tag.** `clarity('set', 'checkout_step', …)` holds the
  step of the checkout the shopper is on: `details`, `delivery` or `payment`, the
  names GA4's `checkout_error` already carries. It follows the step wherever it
  changes (the buttons, a field error that sends the shopper back, a refused
  delivery), and is set again if analytics are allowed after the checkout opened.
  The store filters recordings by it in the dashboard.
- **Clarity checks consent and the address.** `useStorageConsent('analytics_storage')`
  checks the shopper's choice and `useTrackingAllowed`. The private payment
  return page (`app/pages/checkout/success/[uuid].vue`) redirects to the plain
  `/checkout/success` before the page reports a purchase. Before the shopper
  answers, a call would wait in the script proxy's queue and be sent the
  moment they allow analytics, so `useClarity` sends
  nothing until then. Like `useMetaPixel`, it registers the script with
  `trigger: 'manual'`, so it can never be what loads it.

A store that turns Clarity on names it in its own cookie and privacy pages,
which are the store's legal text and do not change with this id.

### Pixels' automatic click tracking

`setupMetaPixelConsent` calls `fbq('set', 'autoConfig', false, pixelId)`
through the proxy, which replays it once the pixel loads. That opts the pixel
out of Meta's automatic setup. Its `document` click listener read the tapped
element's text and features on every tap: 120–196 ms of each tap on a
6x-slowed phone profile, and the longest script in 9 of 140 slow-tap reports
on webside (30 days to 2026-11-01). The store's own events, with their
Conversions API event ids, are unaffected. Only the clicks Meta infers by
itself (`SubscribedButtonClick`) stop.

`setupTikTokPixelConsent` opts the TikTok pixel out the same way, by setting
`window.ttq._o[pixelId] = { autoConfig: false }`: the second argument of
`ttq.load`, which the registry does not take and leaves empty. Once a store
turns automatic events on in TikTok Events Manager, each tap on a button would
otherwise send the button's text, value and place, a quiz's answer included.
The events the store sends itself are unaffected. Measured before the opt-out,
the pixel's `window` click listener cost 201–387 ms of each tap on the same
profile, and was the longest script in 14 of those 140 reports.

### The `trigger: 'manual'` re-arm rule

This one is load-bearing and easy to undo.

`app/composables/useMetaPixel.ts` calls `useScriptMetaPixel` again to reach
the proxy, and passes `scriptOptions: { trigger: 'manual' }`. It must.
Unhead **re-arms the trigger of every duplicate `useScript` call** on the
existing script, and a call without an explicit trigger inherits the module
default `onNuxtReady`. The composable is captured during Pinia store setup —
`app/plugins/setup.ts` instantiates the cart store in the plugin phase, before
`app.vue` setup runs — so omitting the trigger attached an unconditional
app-ready load that bypassed the consent gate entirely. In production on
2026-07-02, `fbevents.js` loaded and fired `PageView` before the banner was
answered.

`'manual'` arms nothing, so only the consent trigger registered in
`setups.ts` can initiate the load, and events queue on the `window.fbq` stub
until then.

### Registry configuration

`nuxt.config.ts` registers only `googleAnalytics` and `stripe`, and every
entry carries `trigger: false` and `proxy: false`.

- **`trigger: false`** is the documented form for composable-driven scripts. A
  bare `{}` makes the registry plugin initialize the instance at boot, and
  every later `useScript*` call reuses that instance **ignoring its own
  options** — which silently dropped the consumers' id, trigger and
  `defaultConsent`.
- **`proxy: false` on every entry** keeps the module's first-party proxy
  infrastructure fully disabled, because `anyNeedsProxy` is computed only from
  these entries. With the proxy on, the bundler rewrites vendor URLs inside
  bundled scripts to `/_scripts/p/<domain>`, but the runtime allowlist covers
  only registry-registered domains — so the non-registry Meta and TikTok
  pixels chain-loaded resources that 403'd. A composable-level opt-out cannot
  fix this; `isProxyDisabled` reads exclusively from the config.
- **`bundle: false` on the Google Analytics entry**, and again at every
  pixel composable call site (`useMetaPixel`, `useTikTokPixel` and the three
  setups all pass it in `scriptOptions`). Bundling fetches the vendor script
  at image build time, and for gtag the asset even embeds the building
  tenant's container config — one tenant's analytics baked into the shared
  image. Two scripts deliberately go without it: the `stripe` registry entry
  sets only `trigger: false` and `proxy: false`, and the Google Sign-In
  client registered by `setupSocialLogin` passes neither option. Both serve
  the same asset to every tenant, so there is nothing tenant-specific to
  bake in.

### Google Analytics

GA uses Consent Mode's **basic** implementation: the tag loads only once the
visitor grants `analytics_storage` or `ad_storage`, the two categories it
serves, so nothing reaches Google before that or after a refusal. The advanced
implementation, used until 2026-11-06, sent cookieless hits with the page's
address for every visitor. The cost is that Google no longer models the visitors
who refuse, so Analytics and Ads count fewer of them. Once loaded,
`setupGoogleAnalyticsConsent` registers `useScriptGoogleAnalytics` with
`wait_for_update: 500` and every storage denied by default **except `functionality_storage`, which starts
`granted`** — it is a necessary category, so there is nothing to ask for. The
composable calls `consent.update(...)`, mapping each of the six categories
to `granted` or `denied`: at once for the decision the visitor arrived with,
and, for a decision made on the page or arriving from another tab, after the
next paint (`afterNextPaint()` in `app/utils/scheduling.ts`, which resolves in
the next task on a page that is hidden, or hides before the frame, because
browsers pause `requestAnimationFrame` in background tabs). Once gtag has
loaded, a consent update runs its listeners and sends the hits it held back
synchronously. Inside the banner's
Accept that was ~260 ms of a 360–550 ms tap at a 6x-slowed CPU, and the
commonest slow interaction in webside's INP reports; deferred, the tap
measures 72–80 ms (2026-11-01).

The script is skipped entirely when the tenant has no measurement id, when it
does not match `/^G-[A-Z0-9]{8,}$/`, or when it is the placeholder
`G-XXXXXXXXXX` — otherwise gtag is preloaded for every visitor and sits
unused.

After consent, its load trigger is `afterLoadWhenIdle()`
(`app/utils/scheduling.ts`): it resolves after the window `load` event, at the next idle moment
(`requestIdleCallback`, at most five seconds later), with
`warmupStrategy: false`. gtag's evaluation is one ~150–180 ms task on a
phone-class CPU, followed by timer tasks of its own. Loading it on the visitor's first
interaction, as before, put that work on their next tap: a burst of taps on a
webside blog post cost 200 ms of INP against 16 ms once the tag loaded at idle
(2026-10-19). There is no warmup because the default one emitted a
`rel=preload`, so the 173 KB arrived at preload-scan time regardless of the
trigger, and a preconnect would contact Google before the visitor has done
anything.

`app/composables/useGA4.ts` exposes only the official Recommended Event
catalogue, because GA4 silently drops unknown parameters. Its events pair
with Meta equivalents fired from the same call sites; the two do **not** dedup
against each other.

### TikTok: purchase is `CompletePayment`

`app/composables/useTikTokPixel.ts` states it in its header. TikTok's
`Purchase` is a separate offline/shop event and does not power web conversion
optimisation, so the purchase event the storefront fires is
`trackCompletePayment` sending `CompletePayment`.

There is no server-side TikTok Events API leg, so no `event_id` dedup is
needed — every TikTok event is browser-only.

### Meta Conversions API

Meta is the one channel with both legs, and they must share an `event_id` or
Meta counts the conversion twice.

**Browser-only** events live entirely in `useMetaPixel`: `Search`,
`AddPaymentInfo`, `Lead` and the custom `BlogRead`; `PageView` is not sent
from the server either.
**Browser plus server** events need the same id on both: `ViewContent`,
`AddToCart` (both in [Views and carts from the server](#views-and-carts-from-the-server)),
`InitiateCheckout`, `Purchase` and `CompleteRegistration`. `Refund` is the one the comment in `useMetaPixel` groups with
them but which has no browser leg: nothing has to match its id, which is the
refund's own ledger row (`src/meta_capi/services.py: build_refund_event`,
`refund-<REFUND row>`, passed by every `order_refunded` sender), so a refund is
one event however its task runs.

Every server id is fixed before a task can run again, because a task queued
after a commit can run more than once
([Copies of one dispatch](/django/celery#copies-of-one-dispatch)) and a
fresh id per run was a second event at Meta. Without a browser-minted id,
`Purchase` falls back to `purchase-<order id>` and `InitiateCheckout` to
`initiate-checkout-<order id>`. `CompleteRegistration` takes an id the
receiver makes as it queues the event, and the browser is told it (below).
`src/meta_capi/tasks.py: _dispatch` checks `MetaCapiEventLog` for a `SENT`
row of the id and sends under an advisory lock on the event
(`core.db.locks.held_across_calls`), so two copies at the same moment send
once. A copy whose wait for the lock runs out retries and then finds the
event sent; the request to Meta is bounded by `META_CAPI_TIMEOUT_SECONDS`.
The lock does not close one window: a worker lost after Meta accepted the
event and before the `SENT` row is written leaves the copy delivered again
to send it once more, under the same id. Whether Meta drops a server event
repeated under one id is not something its documentation settles.

`app/composables/useCheckoutSubmit.ts: buildMetaPayload` mints them at
checkout and returns **`null` when `ad_storage` is not granted**, so no dedup
ids are leaked server-side for a shopper who refused marketing cookies. The
`Purchase` id is fresh on every submit, so a retry does not dedup against a
previous failed attempt; the `InitiateCheckout` id is sticky for the
checkout page's lifetime.

One id looks orphaned and is not. `add_payment_info` is minted, forwarded,
allowed through `_META_EVENT_ID_KEYS` and persisted on the order, yet no
server leg ever dispatches `AddPaymentInfo` — the event is browser-only
today. The stored id is the dedup key a future server leg would need, so do
not prune it as dead data.

`server/api/orders/index.post.ts` enriches that payload server-side and
explicitly **does not trust the client** for `client_ip_address` or
`client_user_agent` — both are read from the request. `fbp` and `fbc` are
cookies the browser pixel manages and are forwarded from the cookie header.
The real client IP comes from `CF-Connecting-IP`, falling back to
`True-Client-IP` and then to `X-Forwarded-For`; h3's default would otherwise
surface the socket address, which is the Traefik pod. The value only feeds
Meta's event matching, so a caller who forges it spoils the attribution of
their own events and nothing else — it is never used for a security
decision (that is `src/core/client_ip.py` in Django).

`src/order/checkout/order_fields.py: CheckoutOrderFields._sanitise_meta_context` filters the incoming dict to a
closed key set — `fbp`, `fbc`, `client_user_agent`, `client_ip_address`,
`event_ids`, `consent` — caps raw strings at 512 characters, restricts
`event_ids` to `purchase`, `initiate_checkout` and `add_payment_info`, and
reduces `consent` to a single boolean `ads`. An empty result skips the `meta`
key entirely rather than leaving a phantom empty bag on the order.

The success page reads the ids back through the order serializer's
`metaEventIds` field. Only the Meta pixel's `Purchase` waits on that id
(`app/composables/useCheckoutSuccess.ts`): it exists only with ad consent,
and without it the browser and server legs could not be paired. GA4, Google
Ads, TikTok and OpenAI send their purchase on their own, each loaded only
under its own consent category, so a shopper who allowed analytics and
declined ads is still counted in GA4.

**Dispatch** is signal-driven (`src/meta_capi/signals.py`):

| Signal | Event |
|---|---|
| `order_paid` | `Purchase` |
| `order_created` | `InitiateCheckout`, plus `Purchase` for **offline** pay-ways |
| `order_refunded` | `Refund` (custom), one per refund, valued at that refund's `amount` |
| `user_signed_up` | `CompleteRegistration` |

`CompleteRegistration` carries a consent gate of its own, separate from the
order-based one. It is read on the request that makes
the account, not on the sign-up's form, because consent can be withdrawn between
the two: the one that enters the mail's code
(`server/api/_allauth/app/v1/auth/email/verify.post.ts`) or a provider's sign-in
(`provider/token.post.ts` beside it). The storefront's proxy forwards no browser
cookies. `server/utils/metaCapi.ts: adConsentHeaders` adds the
consent instead, and only when the visitor's decision counts for the store as it
is now (`isDecisionEffective`, against the build's own categories, which
`modules/cookies.ts` hands the server as the `#cookie-control-options` virtual
module, and the store's optional services from `optionalServiceNames`) and its
`ncc_e` consent cookie lists `ad_storage`. A grant saved while the banner named
other categories, or before the store added a service, sends nothing, whether or
not the browser has cleared it yet:

| Header | Value |
|---|---|
| `X-Consent-Ads` | `granted` |
| `X-Meta-Fbp`, `X-Meta-Fbc` | the `_fbp` and `_fbc` cookies, when present |

`src/meta_capi/signals.py: _on_user_signed_up` sends only on
`X-Consent-Ads: granted`; a signup with no request at all, such as a
programmatic one, returns early. It fails closed because there is no order to
carry a consent snapshot. Its `event_source_url` is the store's signup page in
the request's language. The event's id is
Django's: the first answer that signs the new customer in carries it as
`meta.signed_up_event_id` beside `meta.signed_up` (`src/user/signup.py`,
`src/tenant/allauth_adapter.py`), only when Django queued its own event. The
browser leg fires on that answer (`app/plugins/auth.ts`, where GA4 and TikTok
learn of the sign-up too) under that id, so a reload, a second tab or a form sent
twice cannot part the two legs. The server leg's `client_ip_address` is `src/core/client_ip.py: edge_client_ip`,
the visitor the edge vouched for with `X-Origin-Verify`. Without that proof
no IP is sent at all (the SDK drops a `None`), because the only other
address is a proxy's, and Meta asks for the browser's real one.

The offline-pay-way branch exists because for cash on delivery the
confirmation page **is** the conversion: no webhook ever fires at purchase
time (the ACS reconcile emits `order_paid` days later at cash remittance, and
BoxNow COD has no reconcile at all). The unique `event_id` plus the SENT
short-circuit make any later `order_paid` re-dispatch a no-op, so both hooks
coexist safely.

**Gating** is `should_dispatch_for_order`, which is `is_capi_enabled()` and
`_consent_granted(order)` together. The kill switch is the
`META_CAPI_ENABLED` extra-setting, **and** both the tenant's
`meta_pixel_id` and `meta_capi_access_token` must be configured — tenant-only,
no platform fallback. Treating missing credentials as "disabled" keeps the
audit table clean and lets an operator stage credentials before flipping the
toggle. Consent defaults to **false**: without an explicit `consent.ads` on the
order, nothing is sent.

**The log table** is `src/meta_capi/models.py: MetaCapiEventLog`, one row per
`(event_name, event_id)` attempt with a **unique** `event_id`. It carries the
status (`pending`, `sent`, `failed`, `skipped`), Meta's `fbtrace_id` for
support tickets, `events_received`, the error message, and a **PII-stripped
copy** of the event body in `payload` for replay debugging.

That copy holds no plaintext personal data, and it takes two mechanisms to
get there. The SDK SHA-256 hashes the user identifiers (`em`, `ph` and the
rest) before anything is sent. The other four are not hashed at all:
`client_ip_address`, `client_user_agent`, `fbp` and `fbc` go to Meta **in
the clear**, because hashing them would break attribution. So
`src/meta_capi/tasks.py: _serialize_event_payload` pops exactly those four from
the persisted copy. The audit log is clean; the wire is not, and that is
deliberate.

`_dispatch` short-circuits when a row is already `SENT` (idempotency), then
`update_or_create`s a `PENDING` row, sends, and writes the terminal state. A
transient error is re-raised so Celery autoretries; a permanent one is logged
and stops.

The client is a facade (`src/meta_capi/client.py`) over the Facebook SDK,
centralising init and splitting exceptions into transient and permanent so the
task's `autoretry_for` works. Its API instances are **standalone per tenant**,
keyed by (token, version), never the SDK's process-global default.

### Views and carts from the server

`ViewContent` and `AddToCart` have a server leg too, so a browser that blocks
the pixel is still counted. The Django repo's `docs/meta-capi-browse-events.md`
is the reference for who is reported, the headers, what is sent, the cost and
the failure handling; this is the storefront's half.

- **The id.** The browser mints the pixel's `eventID` and sends the same one as
  `X-Meta-Event-Id`: the cart store on an add or a quantity raise
  (`app/stores/cart.ts`, `serverEventId`), `trackViewContent` through
  `POST /api/meta-capi/view-content` (`app/composables/useMetaPixel.ts`,
  `server/api/meta-capi/view-content.post.ts`). A removal or a reorder sends
  none, so it has no server leg.
- **Consent and identity of the caller.** `server/utils/metaCapi.ts:
  browseEventHeaders` adds the headers only when the store has a pixel, the
  visitor's decision counts and grants `ad_storage`, the event id is a UUID and
  the server holds the shared secret, sent as `X-Internal-Token`. The signup's
  headers come from `adConsentHeaders` in the same file.
- **Django** queues nothing without the storefront's token, `X-Consent-Ads:
  granted`, the event id and a store that can send
  (`src/meta_capi/browse.py: report_browse_event`). The request itself succeeds
  either way. Price and currency come from the database, and `user_data` holds
  only the address, user agent, `fbp` and `fbc`.

### Consent telemetry

Two server-side wide events measure the banner, both sent through
`postCookieConsentEvent` (`app/utils/cookieConsentEvents.ts`):

- `banner_shown`, from `setupCookieConsentTracking`, once per browser session
  while no decision counts. It is deduped through `sessionStorage` and forms
  the accept-rate denominator. A store with no optional service draws no
  banner, so it counts none.
- `consent_decision`, from `useCookieConsent().save()` in the tab where the
  visitor decided, when no decision counted before that save. It carries
  `accept_all`, `accept_partial` or `decline_all`, derived from the optional
  categories that save enabled.

The decision event is never sent from a watcher on the consent state. Every
open tab follows that state, so a watcher would count one click once per tab,
and again on a back/forward-cache restore. Later preference changes through
the floating control button are deliberately not re-emitted: the metric is
banner resolution, not running churn.

`server/api/analytics/cookie-consent.post.ts` rate-limits per (tenant host,
client IP) at 30 per minute, writes the fields onto the request's wide log
through `useLogger(event)`, and answers 204.

Both analytics routes pass an **explicit TTL on every `setItem`**. The
storage driver's default is the long cache TTL, which would silently stretch
the rate-limit window to an hour in production.

### The evlog keep rule

`nuxt.config.ts` samples production logs at 10 percent for `info`, 50 for
`warn`, 0 for `debug` and 100 for `error` — with a `keep` list that overrides
sampling. `/api/analytics/**` is on it, alongside `/api/cart/**`,
`/api/_allauth/**`, `/api/orders/**`, any 400-or-worse status, and anything
slower than a second.

That matters: consent decisions and recommendation impressions are **the only
record** of those events, and a 10 percent sample of a denominator is not a
denominator. Anything added under `/api/analytics/` inherits the rule; anything
added elsewhere does not.

### Content Security Policy

Every tracker origin is added to the CSP **only when the tenant has that
tracker provisioned** (`shared/utils/csp.ts`): `connect.facebook.net` for the
Meta script, `analytics.tiktok.com` and `*.tiktok.com` for TikTok,
`bzrcdn.openai.com` for the OpenAI pixel. A store that does not advertise on
ChatGPT never has that origin in its policy. The Google origins are
unconditional because gtag is the shared analytics path.

### What staging disables

`grooveshop-infrastructure/scripts/staging-arm-features.py` runs after every
production clone and arms nearly everything — then deliberately blanks the
analytics credentials the clone brought across:

| Blanked on the tenant row | Why |
|---|---|
| `ga_tracking_id`, `meta_pixel_id`, `tiktok_pixel_id`, `openai_pixel_id` | Cloned ids would report staging traffic into production properties |
| `meta_capi_access_token` | Same, for the server leg |
| The seven `acs_*` fields | ACS has no test environment; production credentials would issue real vouchers |

It also forces `META_CAPI_ENABLED` to **False** as a prod-pollution guard, and
leaves `MYDATA_ENABLED` and `ACS_DYNAMIC_PRICING_ENABLED` off — both call a
live third party with cloned production credentials. `viva_wallet_live_mode`
goes off so a staging checkout can never charge a real card.

The script refuses to run unless the tenant's primary domain carries the
`staging` marker, so a mis-pointed `kubectl` context cannot arm production.

## Invariants

- **Consent gates the script tag, not a flag.** `useScriptTriggerConsent` is
  the injection gate; `defaultConsent` alone never was one.
- **Every duplicate `useScript*` call passes `trigger: 'manual'`**, or unhead
  re-arms the script with the module default and the consent gate is bypassed.
- **Ad pixels need both `isConsentGiven` and `ad_storage`.** Either alone is
  insufficient.
- **No tracker runs on an address that holds a secret.** `isPrivateUrl` names
  them, and a new one goes on its list.
- **Every tracker id is per tenant.** No platform or env fallback, anywhere.
- **`proxy: false` on every registry entry**, and `bundle: false` on the
  Google Analytics entry and every pixel composable call site.
- **Server-side event ids are never emitted without consent.**
  `buildMetaPayload` returns `null`, and the order then carries no `meta`.
- **The server never trusts the client for IP or user agent.**
- **One `event_id` per Meta conversion**, unique in the log table, with a
  SENT short-circuit so a double dispatch is a no-op.
- **TikTok purchase is `CompletePayment`.**
- **Analytics routes are exempt from log sampling.** The `keep` list names
  the `/api/analytics/` prefix explicitly.
- **Staging never reports to a production property.**

## Failure modes

- **A pixel fires before the banner is answered.** Almost always a
  `useScript*` call site that dropped its explicit `trigger`, letting unhead
  re-arm the existing script with `onNuxtReady`. Check every consumer, not
  just the setup.
- **The pixel is registered but never loads.** The loaded-but-empty state:
  registered with no DOM tag and an undrained queue. It comes back if anyone
  reintroduces a `defaultConsent` plus manual `grant()` watcher alongside the
  trigger.
- **A bundled pixel chain-loads a 403.** The `@nuxt/scripts` proxy got
  re-enabled on some registry entry; `anyNeedsProxy` is global, so one entry
  without `proxy: false` turns it on for everything.
- **Meta reports double conversions.** The browser and server legs did not
  share an `event_id`. Check `order.metadata.meta.event_ids` — a missing key
  means the browser had no consent at submit time, so only the server leg (or
  neither) ran.
- **Meta reports nothing at all.** `is_capi_enabled()` is false: the kill
  switch is off, or the tenant is missing a pixel id or an access token.
  Missing credentials read as disabled, not as an error, so there are no
  `FAILED` rows to find.
- **`MetaCapiEventLog` rows stuck at `FAILED`.** A transient error re-raises
  and the next attempt flips the row back to `PENDING` through
  `update_or_create`; a permanent error stops there. The stored
  `error_message` and `fbtrace_id` are what to quote to Meta support.
- **A cash-on-delivery order never reports a purchase.** It should report at
  `order_created` through the offline-pay-way branch, not at `order_paid` —
  the ACS reconcile emits that days later. If it is missing, check the
  pay-way's `settlement` value.
- **Consent analytics look impossibly clean.** Check that the route is still
  under `/api/analytics/`; moving it out drops it to the 10 percent info
  sample and silently decimates the denominator.
- **A tracker is blocked in the browser console.** The tenant has the id set
  but the CSP was built without it, or vice versa — both come from the same
  tenant config in `shared/utils/csp.ts`.

## Related

- [Checkout and payment](/flows/checkout-and-payment)
- [Order lifecycle](/flows/order-lifecycle)
- [Security model](/platform/security)
- [Staging](/operations/staging)
- [Storefront service](/nuxt/)

## Source

| File | Role |
|---|---|
| `grooveshop-storefront-ui-node-nuxt/nuxt.config.ts` | Consent categories, scripts registry, evlog sampling and keep list |
| `grooveshop-storefront-ui-node-nuxt/app/composables/setups.ts` | Consent triggers, GA consent mode, banner telemetry |
| `grooveshop-storefront-ui-node-nuxt/app/utils/scheduling.ts` | `afterLoadWhenIdle`, the gtag load trigger; `afterNextPaint`, deferred consent updates and withdrawal reloads (next task on a page that is hidden or hides before the frame) |
| `grooveshop-storefront-ui-node-nuxt/app/composables/useCookieControl.ts` | Banner state accessor |
| `grooveshop-storefront-ui-node-nuxt/app/components/Chrome/CookieConsent.vue` | The one banner, every design |
| `grooveshop-storefront-ui-node-nuxt/app/composables/useCookieConsent.ts` | `useCookieConsent().save()`, the one writer of the consent cookies (`ncc_e`, `ncc_s`, `ncc_c`), and `useCookieConsentSync` |
| `grooveshop-storefront-ui-node-nuxt/app/components/Cookie/Preferences.vue` | The preferences: sheet on a phone, modal from `sm` |
| `grooveshop-storefront-ui-node-nuxt/app/utils/cookieGroups.ts` | The groups the preferences show |
| `grooveshop-storefront-ui-node-nuxt/app/composables/usePersonalizationConsent.ts` | The gate on what the browser keeps for personalisation |
| `grooveshop-storefront-ui-node-nuxt/app/plugins/personalization-storage.client.ts` | Removes it without consent |
| `grooveshop-storefront-ui-node-nuxt/app/plugins/embed-facade.client.ts` | Loads an embedded player when its button is pressed |
| `grooveshop-storefront-ui-node-nuxt/app/composables/useMetaPixel.ts` | Meta events, `event_id` minting, the manual-trigger rule |
| `grooveshop-storefront-ui-node-nuxt/app/composables/useRecordingHold.ts` | A page that asks not to be recorded |
| `grooveshop-storefront-ui-node-nuxt/app/composables/useTikTokPixel.ts` | TikTok events and `CompletePayment` |
| `grooveshop-storefront-ui-node-nuxt/app/composables/useGA4.ts` | GA4 recommended events |
| `grooveshop-storefront-ui-node-nuxt/app/composables/useOpenAIPixel.ts` | ChatGPT Ads conversion pixel |
| `grooveshop-storefront-ui-node-nuxt/app/composables/useClarity.ts` | Clarity's `purchase` event and `checkout_step` tag, behind analytics consent |
| `grooveshop-storefront-ui-node-nuxt/test/unit/source-rules/clarity-masks-private-surfaces.spec.ts` | What a Clarity recording must not read |
| `grooveshop-storefront-ui-node-nuxt/app/composables/useCheckoutSubmit.ts` | `buildMetaPayload` and its consent short-circuit |
| `grooveshop-storefront-ui-node-nuxt/app/composables/useOrderAttribution.ts` | Order acquisition capture, outside the consent gate |
| `grooveshop-storefront-ui-node-nuxt/server/api/orders/index.post.ts` | Server-side enrichment of the meta context |
| `grooveshop-storefront-ui-node-nuxt/app/utils/cookieConsentEvents.ts` | `postCookieConsentEvent`, which sends both banner telemetry events |
| `grooveshop-storefront-ui-node-nuxt/server/api/analytics/cookie-consent.post.ts` | Banner telemetry endpoint |
| `grooveshop-storefront-ui-node-nuxt/server/utils/metaCapi.ts`, `server/api/_allauth/app/v1/auth/signup.post.ts` | Consent and Meta headers to Django for a signup, a view and a cart change |
| `grooveshop-storefront-ui-node-nuxt/server/api/meta-capi/view-content.post.ts`, `app/stores/cart.ts` | The view and cart legs of the server events |
| `grooveshop-django-api/src/meta_capi/browse.py`, `src/meta_capi/views.py`, `src/cart/views/item.py` | Who is reported, and the two ways in |
| `grooveshop-storefront-ui-node-nuxt/runtime/cookies/methods.ts`, `modules/cookies.ts` | `isDecisionEffective` and `isConsentCurrent`, the rule a saved decision is read with, and the banner's options handed to the server |
| `grooveshop-storefront-ui-node-nuxt/runtime/cookies/plugin.ts` | Derives `isConsentGiven`, `cookiesEnabledIds` and `cookiesEnabled` from the consent cookies across tabs, re-reading on `pageshow` for back/forward-cache restores |
| `grooveshop-storefront-ui-node-nuxt/shared/utils/optionalServices.ts` | `optionalServiceNames`, the store's consent-gated services |
| `grooveshop-storefront-ui-node-nuxt/app/plugins/auth.ts` | The browser leg of the sign-up event, for Meta, TikTok and GA4 |
| `grooveshop-django-api/src/user/signup.py`, `src/tenant/allauth_adapter.py` | What the first signed-in answer says of a new account: `signed_up` and the event's id |
| `grooveshop-storefront-ui-node-nuxt/app/composables/useCheckoutSuccess.ts` | The browser purchase events, each under its own consent |
| `grooveshop-storefront-ui-node-nuxt/shared/utils/csp.ts` | Per-tenant tracker origins |
| `grooveshop-django-api/src/order/checkout/order_fields.py` | `CheckoutOrderFields._sanitise_meta_context`, the closed key set |
| `grooveshop-django-api/src/order/serializers/order_detail.py` | `metaEventIds` on the order payload |
| `grooveshop-django-api/src/meta_capi/services.py` | Event building, `is_capi_enabled`, consent check |
| `grooveshop-django-api/src/meta_capi/signals.py` | Which domain events dispatch which CAPI events |
| `grooveshop-django-api/src/meta_capi/tasks.py` | `_dispatch`, idempotency, retry split |
| `grooveshop-django-api/src/meta_capi/models.py` | `MetaCapiEventLog` |
| `grooveshop-django-api/src/meta_capi/client.py` | Per-tenant SDK facade |
| `grooveshop-django-api/src/tenant/credentials.py` | Tenant-only tracker credentials |
| `grooveshop-infrastructure/scripts/staging-arm-features.py` | What staging blanks and disables |
