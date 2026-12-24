---
title: Storefront rendering contracts
description: "How the storefront draws what depends on the visitor while its pages are cached anonymously: the session after hydration, the favourites hearts, cache keys of list routes, the phone-target source rules, responsive images and the blog post's cover in search."
---

# Storefront rendering contracts

The storefront serves most pages from Nitro's cache, rendered once without a
visitor and replayed to everyone (see [Caches and purging](/operations/caches),
layer 3). Anything that depends on who is looking therefore has to appear
**after** the browser has mounted, as a patch over the HTML it was sent. A
component that draws the signed-in state in its first client render hydrates over
anonymous markup, and Vue's production hydration rewrites a differing text but
leaves a differing attribute or class as the server sent it. This page
holds the rules that keep it so, each tied to the file that implements it and the
source rule that checks it.

## The anonymous-render contract

`shared/constants/prerender.ts` states it: while a render is being stored
(`event.context.cache`), `app/plugins/setup.ts` skips the session, account and
cart, and nuxt-auth-utils skips its session fetch, so the cached HTML and payload
are anonymous by construction. The session reaches the client once the app has
resolved.

## The session after hydration

`useSessionAfterHydration()` (`app/composables/useSessionAfterHydration.ts`)
returns `loggedIn` and `user` that stay the guest's (`false`, `null`) until the
component has mounted (`useMounted`), so the first render equals the server's and
the signed-in parts appear right after. Use it, not `useUserSession()`, for
anything that changes what a lazily hydrated component draws. A handler that runs
on a click may read either.

It holds for what the component renders itself, not for a `Lazy*` child. A
`Lazy*` element is an async component: it hydrates after its parent has mounted,
when the session is already the reader's. So a `Lazy*` element may name the
session **only in its own `v-if` / `v-else-if`**: false on the first render, the
element is created after mount and never hydrated. A state that follows the
session is two such elements, not one whose props follow it.

The article's comments block is the example. `app/components/Blog/Post/Comments/index.vue`
draws `<LazyEmptyState v-if="showEmptyState && !loggedIn">` for the guest and a
second `<LazyEmptyState>` for the signed-in reader, instead of one whose text
follows the session. The comment list is derived from the request's data plus the
pages it moved on from (`app/composables/useBlogPostComments.ts`), not copied from a
watcher, which a server render never runs again, so the comments and their count
are in the server HTML (`test/e2e/blogComments.ts` finds them on a real server in
both designs). `useBlogCommentList` (`app/composables/useBlogCommentList.ts`) puts
the reader's own comments first and marks them as theirs only after mount, by a
stable partition.

`test/unit/source-rules/session-after-hydration.spec.ts` holds this for every
user of the accessor, directly or through a composable that calls it: the session
names (`loggedIn`, `user`, under whatever alias) may appear on a `Lazy*` element
only in its own `v-if` / `v-else-if`.

## Text typed before a form hydrates

A lazily hydrated component (a builder section under `hydrateOnVisible`, a `Lazy*`
element with `hydrate-on-visible`) is live server HTML for a while before Vue takes
it over, as is a whole page until its scripts have run and its setup's `await`s
have answered, and a visitor can type into its fields, or their browser fill them.
Vue's hydration force-patches an `<input>`'s `value` from the vnode, so a field
bound with `:value`, as Nuxt UI's `UInput` binds it, was emptied when the
component hydrated (the newsletter band: filled, then empty 1.5 seconds later), and
what was typed into a `UTextarea` never reached the model. Vue's `v-model` keeps
typed text only on a plain `text` input or a textarea.

`useKeepTypedBeforeHydration(state, onKept?)`
(`app/composables/useKeepTypedBeforeHydration.ts`) keeps it: in `onBeforeMount`,
when the component's root is still the server's element, it reads every text-type
input and textarea inside it whose `name` is a key of `state` and whose value
differs from the one the server rendered; in `onHydrated`, before anything more can
be typed, it writes those values into `state`, which draws them back. Writing after
hydration, as `v-model` does, keeps the hydration free of a mismatch (an input is
checked against its `value` attribute, which typing does not change; a textarea has
none, so Vue's development build reports its typed text as a mismatch, and
production checks neither). A component
mounted in the browser has no server element and keeps nothing. Call it in setup
before any `await`. `onKept` gets what was kept, by field name, for a form that
acts on a field's `change`, which the browser fired before anything listened; it can
run before the component has mounted, so it uses no template ref.

`useNewsletterSignup` calls it for every newsletter form (the band, and both
designs' footer forms). The checkout's details step calls it in both designs, and
commits a kept email to the checkout reminder (`reminder.commit`): a consent still
ticked from before a reload was given for another address.

`test/unit/source-rules/typed-text-survives-hydration.spec.ts` holds it: every
lazily hydrated component that draws a text field on the server (the builder's
sections registered with `lazySection` or `idleSection`, and every `Lazy*` element
with a `hydrate-on-*` strategy, followed into the components they draw, outside an
overlay) calls the mechanism, itself or through `useNewsletterSignup`.

## Cache keys of list routes

A cached list route's key is built from every parameter the handler forwards to
Django, by `queryCacheKey(event, schema)` (`server/utils/queryCacheKey.ts`): it
reads the route's own validated query schema, in the schema's order, so the key
does not depend on the order a caller wrote them in, a parameter that is
forwarded is always in it, and one that is dropped never is. A filter Django adds
is keyed the day the schema is regenerated. Use it as
``tenantCacheKey(event, `name:${queryCacheKey(event, schema)}`)``.

Before it, a post's comments were cached under a key built from parameters the
route drops (cursor, pagination type, language) and without the one it forwards
(`page`), so page 2 was answered from page 1's entry and "load more" loaded
nothing. The routes that use it:

- `server/api/blog/authors/index.get.ts`, `blog/categories/index.get.ts`,
  `blog/comments/index.get.ts`, `blog/posts/index.get.ts`,
  `blog/posts/[id]/comments.get.ts`, `blog/tags/index.get.ts`
- `server/api/content-pages/index.get.ts`, `countries/index.get.ts`,
  `regions/index.get.ts`

A spec holds every one of them to the rule, and an end-to-end spec reads page 2 of
a post's comments on a real server.

## Favourites hearts

Every product heart, in both designs, shows the signed-in shopper's favourite
without its caller asking, because the pages are cached anonymously. The files:
`app/composables/useProductFavouriteToggle.ts` (the heart's behaviour),
`app/stores/user.ts` (the lookups and their bookkeeping),
`app/components/Button/Product/AddToFavourite.vue` and
`app/components/variants/webside/Button/Product/AddToFavourite.vue` (the drawing),
`app/plugins/auth.ts`, and `FAVOURITES_LOOKUP_MAX_IDS`, `FAVOURITE_ID_UNKNOWN` in
`shared/constants/index.ts`.

- **One batched lookup.** Each heart registers its product when it mounts
  (`lookUpFavourites`). The user store collects the registrations of one tick
  (`queueMicrotask`) and sends them as one `POST
  products/favourites/favourites-by-products`, deduplicated and split at
  `FAVOURITES_LOOKUP_MAX_IDS` (100, the Django view's limit). A product is asked
  about once a session (`known`); a failed lookup is forgotten so the next heart
  asks again. It runs only in the browser, signed in, with the favourites feature
  on. The listing's and the product page's own lookups are gone.
- **A heart draws the guest's state until mounted.** It draws `drawnFavouriteId`
  from the shared toggle: none until the heart has mounted, the store's after. A
  heart that hydrates after another one asked (a section hydrated on scroll) would
  otherwise draw the store's answer over the anonymous HTML. The icon, colour,
  title and `aria-pressed` all follow it. The default design's product cards draw
  their hearts inside `<ClientOnly>`, so those never hydrate.
- **A click waits for the session.** On a cached page the session reaches the
  client after the page has resolved, and a heart can be clicked first. The click
  waits for it (the heart shows it is busy) and then decides, so a signed-in
  shopper is never told to sign in.
- **The server already settled it.** `already_favourited` on an add means the
  product is a favourite whose id is not known yet: `FAVOURITE_ID_UNKNOWN`, the
  heart is pressed, no further request. A removal of an unknown id asks the server
  for it first (`resolveFavouriteId`), then deletes; a 404 on a removal means it
  is already gone. The shopper gets the toast of the change they wanted, not an
  error. The heart always says its favourite went, so the favourites page drops
  the card.
- **Answers land only in the session and question that asked.** The store counts
  its account resets (`session`), and a lookup's answer, a click's answer and the
  favourites list write nothing into a session that did not ask. Each product
  remembers the lookup that last asked about it (`latestLookup`) and only that
  lookup's answer is kept, so an older answer arriving last cannot overwrite a
  newer one; a click made while a lookup was out wins over its answer.
- **The account state follows the session's user.** `app/plugins/auth.ts` resets
  it (`clearAccountState`) when the session's user turns into another user, since
  a tab that missed another tab's sign-out takes the next shopper's session from an
  allauth answer with no sign-out event.
- The heart keeps one accessible name in both states, `Favourite: <product>`, and
  says its state in `aria-pressed`.

## One newsletter form a page

A page that draws the newsletter section (`PageSection/NewsletterSignup.vue`)
shows no footer form, in both designs; every other page keeps the footer's. It is
decided by the server's HTML and one CSS rule, not by component state:

- The section marks its band `data-newsletter-section`, and only when it is
  drawn (`available`: the feature on, the form available), so a section that
  draws nothing marks nothing.
- Every footer form carries `data-footer-newsletter`: the default design's
  `Chrome/FooterNewsletter.vue`, webside's `Footer/Newsletter.vue` and the phone
  wrapper in webside's `Chrome/Footer.vue` (which holds the lazily hydrated form).
- One rule in `app/assets/css/main.css` joins them:
  `:root:has([data-newsletter-section]) [data-footer-newsletter] { display: none; }`.

Why not component state. On the server the footer's async setup runs alongside
the page body's, so the footer cannot know which sections the page draws before it
renders; a state shared between them would be set too late for the footer's own
server render. With the rule, the first paint has one form, nothing moves after
hydration, and the server and client markup are the same, so there is no
hydration mismatch. A browser without `:has()` shows both forms, as before.
`test/unit/source-rules/one-newsletter-form.spec.ts` keeps the marker, the three
footer attributes and the rule together.

## Phone-target source rules

happy-dom lays nothing out, so the classes that size a control are the contract,
checked by two source rules. A control in the flow takes its real size below `sm`
(`max-sm:min-h-11`, with `max-sm:min-w-11` when it is an icon alone); a control
floating over a picture keeps its size and takes a 44px hit area from an `::after`
that no `overflow-hidden` ancestor clips.

- `test/unit/source-rules/product-page-targets.spec.ts`: the product page and
  gallery of both designs (`Storefront/ProductDetail.vue`,
  `variants/webside/Storefront/ProductDetail.vue`, `Product/Images.vue` and
  its webside twin).
- `test/unit/source-rules/default-design-phone-targets.spec.ts`: the default
  design's shared chrome and cards, and webside's cart line, which the first rule
  does not reach: `Product/Card.vue`, `Chrome/MobileMenu.vue`, `Chrome/Navbar.vue`,
  `Chrome/Footer.vue`, `Language/Switcher.vue`, `Search/Input.vue`, the listing's
  toolbar, category chips, active filters and pagination, `Cart/Drawer.vue`,
  `Cart/ItemCard.vue`, `Quantity/Selector.vue`, and webside's `Cart/ItemCard.vue`,
  `Quantity/Selector.vue` and `Chrome/CheckoutHeader.vue`. It also holds the
  layout choices that make 44px fit a 320px screen: the footer's link rows 44px
  apart with no gap, the pagination wrapping instead of overflowing, the cart
  line's stepper giving way before its 44px remove button, and the checkout
  header's side columns shrinking.

## Responsive images

An image's HTML is the same for every visitor: which file a screen downloads is
the browser's choice, from the `srcset` and `sizes` the page gives it, never a
user-agent branch on the server. The device class the server reads from the
user agent picked the blog cover's size until 2026-11 and sent a tablet the
phone's file.

- **`sizes` on an image component is @nuxt/image's list**, `breakpoint:width`
  pairs over the screens `image.screens` in `nuxt.config.ts` defines
  (`xs:50vw md:33vw lg:20vw xxl:256px`). @nuxt/image does not read a
  media-query string: its `parseSizes` keeps the last bare token, so
  `(max-width: 640px) 400px, 672px` became `sizes="672px"` with one candidate
  for every screen. A breakpoint the config does not define (`2xl`) is read as
  a width of that many pixels (`2xl` is 2px) and becomes the size below every
  other. `test/unit/source-rules/image-sizes-are-breakpoint-lists.spec.ts`
  checks every value a template hands an image component: a static attribute,
  a literal binding, a `const` the binding names and the strings a function it
  calls returns. Native `<img>` and `<source>` take the browser's own syntax.
- **The default design's blog cover is art-directed**: a 4:3 frame on a phone,
  21:9 from `sm` (`Storefront/BlogPost.vue`). `<NuxtPicture>` takes no media
  sources (nuxt/image#309), so each cut is a native `<source>` with a `media`
  query, a srcset on the media service's rendition ladder (widths it serves as
  asked) and the browser's `sizes`; the `<img>` inside carries the alt text and
  the placeholder. Each cut is preloaded with the same `media`, so a screen
  downloads one file. The container's width is a theme setting, so the wide
  cut claims the screen's width; the media service never serves more than the
  original.
- **Webside's cover** is one cut at the article column's shape
  (`WEBSIDE_ARTICLE_COLUMN_MAX_WIDTH`), `xs:400px sm:672px`, drawn narrower at
  the same shape on a phone (`variants/webside/Storefront/BlogPost.vue`).
- **One crop position, chosen by the store**: every renderer of a blog cover (the
  post's cover in every design, lists, cards, the related posts, its `og:image`,
  its schema.org images and the RSS thumbnail) passes the media service the
  store's `blogCoverCropPosition` as `position`, so every rendition is cut by the
  same rule. Only `center` keeps one point: with `attention` and `entropy` Sharp
  picks the point for each requested shape, so two shapes can show different
  parts of the photograph (`app/composables/useBlogCoverPosition.ts`;
  `server/utils/rssFeed.ts` reads it from the request's tenant and keys its
  cache on it). The value is the store setting `BLOG_COVER_CROP_POSITION`
  (`attention`, the default, `center` or `entropy`; refused otherwise by
  `tenant.validators.validate_blog_cover_crop_position_setting`), served in
  `TenantConfig` (`src/tenant/serializers.py`). A change moves Django's
  resolve cache on (`src/tenant/signals.py`) and, like every store setting,
  queues a purge of the `settings` surface, which drops the storefront's tenant
  config and moves its epoch, so pages are rendered anew. That surface purges no
  page at the Cloudflare edge: a copy there lasts its own lifetime unless
  `store_pages` is purged (see [Caches &amp; purging](/operations/caches#the-tenant-config-epoch)).

## The blog post in search

`useBlogPostPage` (`app/composables/useBlogPostPage.ts`) writes the post's
structured data for every design:

- `Article.image` names three ImageObject nodes of the cover, in the shapes
  Google's Article documentation lists (16:9, 4:3, 1:1; `ARTICLE_IMAGE_SIZES`,
  the boxes asked for, 1200 wide), each with an `@id` under the page's URL
  (`#/schema/image/cover-1200x675`) and the size it is served at.
- `WebPage.primaryImageOfPage` is a reference to the 16:9 node, not a second
  copy, and the Article's `thumbnailUrl` is its URL.
- `og:image` is the social card asked for at `OG_IMAGE_BOX` (1200×630), and
  `og:image:width`/`height` state the size it is served at.

## The size an og or Article image states

Every og:image of an uploaded image (blog posts, blog categories, blog authors
and products, in every design; `useOgImage`) and each Article ImageObject
states the size the media service serves it at, which is the box asked for
only when the source covers it. The service never enlarges a source: it scales
the box down until it fits inside the source, keeping its shape, so a 1600×900
cover asked for at 1200×630 is served 1200×630 and a 1080×720 one 1080×567. `servedCoverSize` (`shared/utils/servedImageSize.ts`)
computes it from the size Django stores for the file (`mainImageWidth` /
`mainImageHeight`, EXIF orientation applied) with the same expression as the
media service's `boxWithinSource`, in the same order of evaluation, so a .5
case rounds the same way (675 × (440 / 1200) is 247.49999999999997, served
247). It holds only for the media service's contract sizes
(`renditions.sizes.contract`: 1200×630, 1200×675, 1200×900, 1200×1200), which
it answers exactly instead of snapping them up its width ladder. A change to
`boxWithinSource` changes this helper in the same release.

No size is stated when the source has none (an SVG, a file not measured yet),
nor on a product category page, whose og:image comes from a search result,
which carries no image size, or is the store's logo.

The `@id`s are absolute because `@unhead/schema-org` resolves a relative
reference by looking the node up when the referring node is resolved, so the
result depended on the order the nodes were registered in.

## Source

| File | What |
|---|---|
| `grooveshop-storefront-ui-node-nuxt/shared/constants/prerender.ts` | The anonymous-render contract |
| `grooveshop-storefront-ui-node-nuxt/app/composables/useSessionAfterHydration.ts` | The session as the first render may draw it |
| `grooveshop-storefront-ui-node-nuxt/app/components/Blog/Post/Comments/index.vue`, `app/composables/useBlogPostComments.ts`, `app/composables/useBlogCommentList.ts` | The comments block |
| `grooveshop-storefront-ui-node-nuxt/test/unit/source-rules/session-after-hydration.spec.ts` | Source rule: a `Lazy*` element names the session only in its own `v-if` |
| `grooveshop-storefront-ui-node-nuxt/app/composables/useKeepTypedBeforeHydration.ts`, `app/composables/useNewsletterSignup.ts`, `app/components/Checkout/StepPersonalInfo.vue`, `app/components/variants/webside/Checkout/StepPersonalInfo.vue`, `test/unit/source-rules/typed-text-survives-hydration.spec.ts` | Text typed before a form hydrates is kept |
| `grooveshop-storefront-ui-node-nuxt/server/utils/queryCacheKey.ts` | `queryCacheKey` |
| `grooveshop-storefront-ui-node-nuxt/app/composables/useProductFavouriteToggle.ts`, `app/stores/user.ts`, `app/plugins/auth.ts`, `shared/constants/index.ts` | The favourites hearts |
| `grooveshop-storefront-ui-node-nuxt/app/components/PageSection/NewsletterSignup.vue`, `app/components/Chrome/FooterNewsletter.vue`, `app/components/variants/webside/Footer/Newsletter.vue`, `app/components/variants/webside/Chrome/Footer.vue`, `app/assets/css/main.css`, `test/unit/source-rules/one-newsletter-form.spec.ts` | The one-newsletter-form rule |
| `grooveshop-storefront-ui-node-nuxt/test/unit/source-rules/product-page-targets.spec.ts`, `test/unit/source-rules/default-design-phone-targets.spec.ts` | Source rules for 44px targets |
| `grooveshop-storefront-ui-node-nuxt/test/unit/source-rules/image-sizes-are-breakpoint-lists.spec.ts`, `nuxt.config.ts` (`image.screens`) | `sizes` is a breakpoint list |
| `grooveshop-storefront-ui-node-nuxt/app/components/Storefront/BlogPost.vue`, `app/components/variants/webside/Storefront/BlogPost.vue`, `app/composables/useMediaStreamImage.ts` | The blog cover of each design |
| `grooveshop-storefront-ui-node-nuxt/app/composables/useBlogPostPage.ts`, `shared/constants/index.ts` | The post's structured data, `og:image` and the Article's image shapes |
| `grooveshop-storefront-ui-node-nuxt/app/composables/useBlogCoverPosition.ts`, `server/utils/rssFeed.ts` | The store's crop position, in pages and in the feed |
| `grooveshop-django-api/src/tenant/serializers.py`, `src/settings/store_settings.py` | `BLOG_COVER_CROP_POSITION`, served as `blogCoverCropPosition` |
| `grooveshop-storefront-ui-node-nuxt/shared/utils/servedImageSize.ts`, `app/composables/useOgImage.ts` | The served size of an og or Article image |
| `grooveshop-media-stream/src/MediaStream/Processing/jobs/webp-image-manipulation.job.ts` (`boxWithinSource`), `src/MediaStream/common/utils/config-schema.util.ts` (`renditions.sizes.contract`) | The box the media service serves, and the sizes it answers exactly |
| `grooveshop-media-stream/src/MediaStream/common/constants/rendition-presets.constant.ts` | The rendition ladder the cover's widths are steps of |
