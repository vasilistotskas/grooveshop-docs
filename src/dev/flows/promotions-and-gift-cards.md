---
title: Promotions & gift cards
description: "Coupon and automatic promotion rules, which one a cart line gets, the on-offer flag and search filter, the gift-card ledger, refund-to-card, the two-tier gates, and the manual cache purge the offers page needs."
---

# Promotions and gift cards

Two features that both reduce what a shopper pays, and that are deliberately
**not** the same kind of thing. A promotion is a **discount**: it reduces the
order's taxable value and is evaluated fresh against the cart every time.
A gift card is a **payment instrument**: an accounting liability with an
append-only ledger, redeemed against the amount due, never against the goods
value.

The order they apply in is fixed and stated in `src/promotion/engine/__init__.py`:
product markdown (already inside `Product.final_price`) → promotions →
loyalty redemption → gift-card payment.

## Diagram

```mermaid
flowchart TD
  Cart["Cart"] --> Bind["B2B pricing binding"]
  Bind --> Eval["PromotionEngine.evaluate"]
  Eval --> Gate{"is_enabled: plan AND setting"}
  Gate -- "no" --> Empty["empty result"]
  Gate -- "yes" --> Cand["collect_candidates: automatic + attached codes"]
  Cand --> Elig["check_eligibility per candidate"]
  Elig --> Amt["claim per line / BXGY / gift / free shipping"]
  Amt --> Settle["settle: who holds each line"]
  Settle --> Result["CartDiscountResult"]

  Result --> Preview["cart read + checkout quote"]
  Result --> Create["order create with lock"]
  Create --> Rec["record_redemptions: redemption rows"]

  Due["amount due"] --> Plan["GiftCardService.plan_redemption"]
  Plan --> Ledger["REDEEM rows, negative"]
  Refund["order fully refunded / canceled"] --> Credit["REFUND_CREDIT rows"]
```

## How it works

### One engine, four callers, one answer

`PromotionEngine.evaluate(cart)` is the only place a discount is computed.
Four surfaces call it: the cart serializer (preview), the cart's parcel for
the shipping reads (`src/cart/services.py`), `CouponService.apply` when a
code is attached, and the checkout quote (`OrderQuoteService.quote` in
`src/order/checkout/quote.py`), which `POST /cart/quote` runs unlocked and
`create_order_from_cart` runs with `lock=True`. The order's total and the
recorded discount are not two calls: they are one locked evaluation, whose
result feeds both `CheckoutService._require_quoted_total` and
`record_redemptions`. **All of them must agree to the cent**: an order whose
locked total is not the client's `expectedTotal` is refused 409
`total_changed`, and one whose own sum is not the quote's is rolled back.

`lock=True` takes `select_for_update` on the candidate `Promotion` rows and
is used **only** inside the order-create transaction, so usage-limit
enforcement is race-free. Preview surfaces evaluate without locks; the
order-create recomputation with the lock held is the source of truth.

### What a promotion is

`src/promotion/models/promotion.py: Promotion` is a translatable rule with:

| Axis | Field | Values |
|---|---|---|
| Trigger | `trigger` | `AUTOMATIC` (every eligible cart) or `CODE` (needs a coupon) |
| Benefit | `benefit_type` | `PERCENTAGE`, `FIXED_AMOUNT`, `FREE_SHIPPING`, `BXGY`, `FREE_GIFT` |
| Target | `target_scope` | `ORDER`, `PRODUCTS`, `CATEGORIES` |

Bundles are deliberately **not** a benefit type: the enum's comment calls
them a catalog construct — a composite product with component stock — not a
cart rule.

Conditions are `min_quantity` (eligible units after scope and exclusions),
`min_subtotal` (VAT-inclusive items total), `first_order_only`,
`usage_limit_total`, `usage_limit_per_customer`, plus exclusions
(`excluded_products`, `excluded_categories`, `exclude_discounted_products`).
Category targeting includes subcategories automatically — `_descendant_index`
expands every candidate's categories from **one** descendant query and hangs
the result on the in-memory instance for that evaluation only.

`Promotion.clean()` enforces the shape rules: a percentage benefit between 0
and 100, a positive fixed amount, `ends_at` after `starts_at`, BXGY needing
both quantities and a get-discount between 0 and 100, and a free gift needing
at least one gift unit. `is_live` is `is_active` plus the schedule window.

### Coupon codes

`PromotionCode` belongs to a `CODE` promotion and carries its own
`usage_limit` (1 for single-use bulk codes), an optional `assigned_to` user
or `assigned_to_email` for personal coupons, and `is_active`. Codes are
stored uppercase — `save()` normalises — and looked up that way.

`CartPromotionCode` is the attachment. The schema allows several rows per
cart so multi-code checkout can ship later without a migration, but
`CouponService.apply` enforces **one coupon per cart in v1**: applying a new
code deletes the previous row.

`CouponService.apply` refuses an unknown or inactive code with
`discount_code_invalid`, a non-live promotion with the precise window reason,
and — after attaching — re-evaluates; if the cart itself makes the code
ineligible, it **detaches the code again** and raises with the exact reason
rather than leaving a dead code on the cart.

Rejection reasons are a closed vocabulary, `CouponRejectionReason`. All but
three follow the ACP discount-extension error vocabulary verbatim:
`discount_code_not_started`, `discount_code_not_applicable` and
`discount_code_gift_unavailable` have no ACP equivalent, and the agent
gateway reports them as `discount_code_invalid`
(`internal/checkout/discounts.go: mapDiscountReason`).

**A code is accepted only when it changes the outcome.** Every way a code
could be attached for nothing is a refusal, decided once in
`PromotionEngine.classify` (`src/promotion/engine/evaluation.py`) and in `settle`
(`src/promotion/engine/stacking.py`), and mirrored by the picker:

| Situation | Reason |
|---|---|
| Nothing in the cart is in the code's scope (after exclusions), checked by `check_eligibility` before any minimum | `not_applicable` |
| A buy-X-get-Y short of its group, or a reward-pool offer whose reward is not in the cart (`bxgy_shortfall`) | `minimum_not_met` |
| Worth nothing for any other reason, e.g. a reward-pool offer whose rewards cannot be bought (`worthless_code_reason`) | `not_applicable` |
| A monetary code that holds no line, or that the cart is no cheaper with | `combination_disallowed` |
| A free-shipping code on a cart an automatic promotion already ships free | `combination_disallowed` |
| A gift code whose gift is inactive or out of stock | `gift_unavailable` |

Before this, a GaN-charger code on a cart of cables computed to zero, was
silently dropped, and the picker offered it while `apply` accepted it for
nothing (demo store, 2026-10-10); a redundant SHIPFREE "applied" the same
way.

`CartDiscountResult.blocking_rejections` filters three reasons out, because
dropping the code changes nothing the cart preview showed:
`combination_disallowed` (the code lost to a better automatic promotion, or
the automatic ones already give what it would, so the shopper is charged no
more than the code alone would give), `not_applicable` (the item it covered
was removed after applying, so it discounted nothing) and
`gift_unavailable` (the gift ran out after the code was applied — a freebie
must not hold the paid goods hostage, the rule `_inject_promotion_gifts`
follows too).

### Which promotion a line gets

Promotions compete for each **line** of the cart, not for the whole cart. The rule
and its cases are in `grooveshop-django-api/docs/promotions.md`; the tests read the
amounts from that table.

- A line is held by one promotion that does not combine (`stackable` off), or by
  all the combining ones that cover it together, whichever way the shopper pays
  least. "20% off A" and "50% off B" are both given.
- `claim_for` (`src/promotion/engine/benefits.py`) says what a promotion would take
  off each line (`LineClaim`). A percentage is worked out for one unit and rounded to
  the cent, so a line costs its quantity times the price on the page.
- `settle_lines` (`src/promotion/engine/lines.py`, pure) decides who holds each line.
  No line gets less than its best line-level discount: a percentage without a
  ceiling, a buy-X-get-Y, or the combining percentages together.
- A fixed amount, or a promotion whose `max_discount_amount` the cart reaches, is
  given **once** and split over the lines it holds. One off the whole order never
  stands beside another order-wide discount that one of the two does not combine
  with.
- Of two worth the same, one that does not combine comes before the combining ones,
  one without a code before a code, then the lower `priority`, then the older.
- A condition counts lines whoever holds them: `min_subtotal` over the whole cart,
  `min_quantity` over the eligible units only (`src/promotion/engine/eligibility.py`).
- `settle` (`src/promotion/engine/stacking.py`) settles the cart with and without
  its code, and uses the code only when the cart costs less with it. A code that is
  not used is `combination_disallowed`, which does not block the order.

Free shipping and a free gift hold no line, so they are given beside whatever wins
and `stackable` is ignored for them (a free-shipping *code* is
refused when an automatic promotion already waives shipping, see above). A gift is an
entitlement only while the lowest-pk active gift product has the stock to hand over
(`gift_entitlement`); a sold-out gift pauses the offer silently, and only
"no active gift at all" is logged, as a misconfiguration.

### Recording

`record_redemptions(order, result)` (`src/promotion/engine/redemptions.py`) must run in the same transaction and
under the same locks as the `evaluate(lock=True)` that produced the result.
It writes a `PromotionRedemption` per applied promotion — **including
zero-amount rows for free shipping and free gifts**, without which their
usage limits would count nothing — and mirrors a summary into
`order.metadata` under `promotions`, `promotion_gifts` and
`promotion_free_shipping`. `PromotionRedemption` is the usage-limit ledger;
counting it under the promotion lock is what makes limit enforcement
race-free. A redemption of an order canceled before it was paid is kept but
not counted (`src/promotion/managers/redemption.py: counted_redemption_q`,
from `src/order/closed_unpaid.py: closed_unpaid_q`): usage limits, the
first-order rule, offer lists and the admin's Redemptions column skip it, and
an order paid before it was canceled still counts.

`CouponService.clear_after_order(cart)` detaches the code once the order
exists — the redemption rows are the durable record.

Gifts add parcel weight. `gift_weight_grams` exists because shipping quotes
are weight-banded, and every surface that prices shipping must include the
gift or the courier upcharges the voucher later.

### Near misses

An **automatic** promotion short of exactly one minimum is reported as a
`NearMissEntry`, which powers the storefront's "add X more to unlock" teaser
(`app/components/Cart/Banners.vue`). Exactly one distance is set:

- `remaining_amount`: only the minimum subtotal is missing
  (`minimum_near_miss`).
- `remaining_quantity`: only units are missing. That is a `min_quantity`, or
  what a buy-X-get-Y still needs (`bxgy_shortfall`): "buy 2 get 1" with two
  eligible units in the cart reports 1; a reward-pool offer reports its
  missing buy units, or — once the buy side is met — 1 with
  `reward_products` set to the sellable reward products (one reward unit
  already earns the offer).

**A teaser is a promise, so the engine checks it.** `_teaser_holds` rebuilds
the cart as it would be after following the teaser (`items_after_teaser`:
units onto the cheapest counted line, or one unit of the cheapest reward)
and runs the full classification and split over its lines. Only a teaser
whose promotion then holds a line is shown. That removed "-5% from 3 items" on
two cables, where the third cable unlocks a "2+1" worth more
(demo store, 2026-10-10), and it also hides a gift teaser while the gift is
sold out and a reward-pool teaser that is short on both sides.

A promotion short of both minimums produces no teaser, since there is no
single thing to add. Codes never produce near misses (they produce a
rejection), and neither does a cart holding none of the promotion's units.
The cart exposes the list as `promotionNearMiss` with `remainingAmount`,
`remainingQuantity`, `rewardProducts` (rendered as linked product chips) and
`freeShipping`. Both designs render every teaser except the free-shipping
ones, which the cart's free-shipping progress already tells (below; the cart
store's `getOfferNearMisses`).

### The checkout's offer

`POST /cart/quote` answers `checkoutOffer` (`src/order/checkout/offer.py:
CheckoutOfferService.for_quote`), `null` while `CHECKOUT_OFFER_ENABLED` is off:
a near miss of one reward product, priced by the quote's own engine on the cart
plus one unit. `offerPrice` is what `itemsSubtotal - discountTotal` rises by in
the next quote; `price` is what one unit costs this shopper alone in a cart. The
near misses are taken by `priority`, then age, without those out of stock, and
at most `MAX_OFFERS_PRICED` (3) are priced, since each runs the engine twice on
every quote. One gives way to the next when `offerPrice` is not below `price`,
when adding it makes a coupon block the order, or when the chosen delivery
refuses the bigger parcel. A coupon that blocks the order already means no
offer, and a promotion with a limit per customer is left out until an account or
an email is known.

The storefront draws it with `app/components/Checkout/Offer.vue` in every design
and adds it, on the shopper's press only, with `useCheckoutSubmit`'s `addOffer`,
through `POST /cart/item`. An add and an order never overlap, and the offer is
gone once an order exists or while an order request's outcome is unknown. Stock
is held at the order's submit for the whole cart, so the added line needs no
hold of its own.

### Free shipping: one distance

A cart can reach free shipping two ways, and checkout
(`ShippingQuote.shipping_cost`) honours both: a live FREE_SHIPPING promotion
waives every carrier's price (`free=promotion_result.free_shipping`), and a
carrier's `ShippingRate.free_shipping_threshold` zeroes that carrier and kind
once `threshold_value` reaches it. The cart tells the shopper ONE distance,
`freeShippingProgress`, decided by `ShippingQuote.free_shipping_progress` with
those same two rules, so the line cannot promise what checkout will not give:

```mermaid
flowchart TD
  Eval["PromotionEngine.evaluate"] --> Waived{"result.free_shipping?"}
  Waived -- "yes" --> Free["free: true, source: promotion"]
  Waived -- "no" --> Routes["collect routes"]
  Rates["ShippingPolicy.free_threshold_rates(country, weight, items)"] --> Routes
  Near["FREE_SHIPPING near-miss teasers, already checked by _teaser_holds"] --> Routes
  Routes --> Met{"a rate's threshold reached?"}
  Met -- "yes" --> FreeT["free: true, source: threshold"]
  Met -- "no" --> Cheapest["cheapest route; a promotion wins a tie"]
```

- **Promotion routes** are the FREE_SHIPPING near-miss teasers, so every
  condition the engine checks holds for them too: scope (a category promotion
  is no route for a cart outside it), first order (no route for an anonymous
  cart), usage limits, and the wholesale gate (no retail promotion reaches a
  B2B cart unless `B2B_ALLOW_PROMOTIONS` is on). An amount teaser's distance
  is its `remaining_amount`, measured on the products before discounts as the
  engine judges a minimum; a units teaser costs what `teaser_cost`
  (`src/promotion/engine/teasers.py`) adds, the engine's own `items_after_teaser` simulation, so "2 more items"
  can be weighed against euros.
- **Threshold routes** are `ShippingPolicy.free_threshold_rates`: the
  `active_rate` gate (active provider, registered adapter, the provider
  supports the kind, `is_kind_enabled`, an active rate), a threshold set, and
  the weight cap and parcel size of `assert_available` for this cart. Their
  distance is the threshold minus `threshold_value`, the products after
  discounts.
- **No address yet.** Rates are judged for `ShippingPolicy.initial_country_code()`,
  the store's first shipping country, the one checkout preselects; the payload
  echoes `countryCode`. A promotion route holds in every country.
- **Shape.** `free`, `source` (`threshold` or `promotion`), exactly one of
  `remainingAmount` and `remainingQuantity` while not free, `threshold` (what
  a meter fills to; `null` for a units route or a waiving promotion),
  `progress` (how far along the chosen route the cart is, `0` to `1`, four
  decimal places half-up, `1` once `free`, from the same numbers as
  `remainingAmount` or `remainingQuantity`: threshold minus remaining over
  threshold for an amount, `min_quantity` minus remaining over `min_quantity`
  for a promotion's units; `src/order/checkout/shipping_quote.py: _progress_ratio`),
  and `null` for the whole field when the cart has no route at all. The
  storefront's notice draws a progress bar from it for a threshold, a
  promotion's minimum subtotal and its minimum quantity alike.
- **The storefront** renders it in both designs: `Shipping/FreeShippingNotice`
  (the default's cart page, drawer and product page) and webside's
  `Shipping/FreeShippingNotice` on its cart page. `/shipping/free-shipping-info`
  is only the store's standing "free over X" line where there is no cart: a
  visitor who has added nothing, webside's product page.

Staging webside, 2026-10-28: a 19,99 € cart showed "add 19,01 € to unlock
«free shipping from 39 €»" (the teaser) next to "add 30,01 € for free shipping"
(the store's 50 € threshold, read from `/shipping/free-shipping-info`).

The cart's `appliedCoupons` gives one entry per attached code with what the
engine decided for it — `amount`, `freeShipping`, `gift`, or the
`rejection` reason — and exactly one of them holds, because a code that
changes nothing is refused. `app/components/Checkout/CouponInput.vue` renders
it, so a free-shipping code reads "free delivery" and an idle one says why.
The agent gateway reads the same two fields
(`internal/checkout/pricing.go: addDiscounts`): ACP `discounts.applied` lists
one entry per offer with its own amount (automatic ones flagged), and a
refused attached code goes under `discounts.rejected`, never `applied`
(`internal/acp/render.go: renderDiscounts`).

### Discovery: three surfaces, one rule

"May a shopper be told about this promotion?" has exactly one answer, in
`PromotionQuerySet.publicly_listable` (`src/promotion/managers/promotion.py`):
every live automatic promotion, plus code promotions with at least one
**publicly advertisable** code (`publishable_code_q` — not personal, not a
single-use bulk code), minus anything that has hit `usage_limit_total`. All
three discovery surfaces below compose it, so none can advertise an offer
the cart would then refuse.

They also share one payload shape — `PublicPromotionSerializer` — which is
what lets the storefront render the same card everywhere from a single
`app/composables/usePromotionOffer.ts` (headline, conditions, expiry, icon,
colour, and the translated ACP rejection vocabulary).

#### The offers page

`GET /api/v1/promotion` (`src/promotion/views.py: PublicPromotionListView`).
Results are ordered `priority, id` — the same order the engine applies them
in, so the page reads top to bottom the way a cart accumulates.

The storefront page is `app/pages/offers/index.vue` (cards in
`app/components/Offers/Card.vue`), gated by
`app/middleware/promotions-enabled.ts`, and its proxy
`server/api/promotions/index.get.ts` uses `useBackendFetch` (a raw `$fetch`
carries no `X-Forwarded-Host` and would resolve the public schema, giving
every tenant an empty list).

#### The product page panel

`GET /api/v1/promotion/product/{product_id}`
(`src/promotion/views.py: ProductPromotionListView` →
`src/promotion/product_offers.py: ProductPromotionService`) answers the narrower
question a shopper actually has: what is running **for this item**. Each row
carries a `relation` (`src/promotion/enum.py: ProductPromotionRelation`) saying
why it is relevant, because `target_scope` alone cannot express it:

| `relation` | Meaning |
|---|---|
| `PRODUCT` | The promotion names this product |
| `REWARD` | The shopper **receives** it — the FREE_GIFT gift, or a BXGY reward-pool item |
| `CATEGORY` | Its category is targeted (MPTT descendants included) |
| `ORDER` | Store-wide; true of every product |

Scope and exclusions are resolved with the same rules
`matching_items` (`src/promotion/engine/scope.py`) uses at cart time — excluded products,
excluded categories (descendants included) and `exclude_discounted_products`
all suppress the buy-side claim — so an excluded product never advertises
the offer that skips it. The exclusions constrain what must be **bought**,
so they do not suppress a `REWARD` claim. `FREE_GIFT` mirrors
`gift_entitlement` exactly (lowest-pk **active** gift product with the stock
to hand over), so a promotion with two gifts never promises the one nobody
would receive, and a sold-out gift is not advertised.

An offer the product's price already holds (`PromotionEngine.single_unit_promotions`)
is left out, so "-10%" beside a price that has it is not read as a second
discount; `/offers` still lists it. Until the price record follows a promotion that
just started, the offer stays in the list.

**What a row may claim.** An offer that asks for nothing more is a reduction of the
product's price, so its row falls under the Omnibus rule. `standing`
(`src/promotion/enum.py: ProductOfferStanding`) says what the row is, by what the cart of
one piece gets at the checkout (`PromotionEngine.single_unit_carts`: the checkout's own
candidates and code identity):

| `standing` | When | The row says |
|---|---|---|
| `PRICE` | That cart gets the offer | `price`, `pricePerUnit`, and `priorPrice` with `announcedDiscountPercent` where a reduction may be announced |
| `OUTDONE` | Another offer gives that cart as much or more, or does not combine with it | That another offer does; no price, percentage or name |
| `UNAVAILABLE` | The product cannot be bought now | The code and the conditions |
| `TERMS` | It asks for more, takes nothing off one piece (a free product, less than a cent), or is no price of a product (a gift, free shipping, an amount off the whole order) | Its name, benefit and conditions; the default design leaves the benefit out of a row with a code (`Product/OfferRow.vue`) |

A reduction is announced **only for the offer whose price is the lowest one everybody can
pay now, and only as the two price records prove it**: the page's own rule asked of that
one line of prices (`src/product/pricing/evaluation.py: prior_price_with_offer`), after the
request has worked out in memory what a run would record now
(`src/product/pricing/service.py: lowest_offer_now`, which writes nothing). Any other
offer says its price alone. The rule, its reasons and its table of cases, which the tests
read, are in [Offered prices](/django/reference/offered-prices).

The storefront keeps the rule in one place for every design,
`app/composables/usePromotionOffer.ts: onProduct`: a merchant's name ("20% off chargers"),
its own percentage and its ceiling announce a reduction too, so they are said for `TERMS`
only. `app/composables/usePublicPromotions.ts: useProductPromotions` turns every row to
`TERMS` without a price for a shopper with a wholesale price of the product.

**Until when a row holds** is `validUntil`: the first end among the promotions it rests on,
the offer itself and those its cart gets. One of them can be in the page's price and have no
row ("10% off everything", which combines with the code), so `endsAt` does not say it: that is
the offer's own end, for the row's text. It covers an end alone. What else changes a row purges
it (the `promotions`, `products` and `categories` surfaces), and a page that is already open has
that at its next read. An answer that names such a moment, this one and the
[delivery date](/flows/shipping), has one rule on each side:
- `server/utils/cachedRoute.ts: defineCachedRoute` takes it as `validUntil`. The entry is
  never served stale, and an answer that stops holding within `maxAge` says `no-store`,
  which Nitro does not keep.
- `app/composables/useAnswerExpiry.ts` hides what it covers at that moment in an open page and
  asks again. The app's fetcher keeps the browser's cache out of every `/api` call
  (`app/utils/api.ts: bypassBrowserCache`), so the question reaches Django. A page that a cache
  kept past the moment hides it as it mounts and asks once it has hydrated: until then Nuxt
  answers a refresh from the page's own payload. A timer stands still while a device sleeps,
  so it judges again when the tab is shown and when the browser brings the page back. An
  answer that did not come leaves what still holds and is asked for once more; what Django
  refuses goes.

Rows sort most-specific-first (`PRODUCT`, `REWARD`, `CATEGORY`, `ORDER`) and
are capped at `MAX_PRODUCT_OFFERS`, before any price is worked out. The panel is
`app/components/Product/Offers.vue`; it renders the specific relations open
and collapses the `ORDER` ones, because a store-wide offer is true of every
product and would otherwise bury the one line about the item in front of the
shopper.

#### The checkout coupon picker

`GET /api/v1/cart/coupons` (`src/cart/views/cart.py: list_coupons` →
`src/promotion/coupon_picker.py: CouponPickerService`) lists the advertisable codes
**plus the personal coupons assigned to a signed-in customer** — the one
code a shopper is most likely to be holding is the one `/offers`
deliberately never shows them. Guests get only the public set: a guest cart
carries no verified identity to match against.

Every row carries the verdict `CouponService.apply` would give for the cart
as it stands:

| Field | Meaning |
|---|---|
| `eligible` | `apply` would accept the code |
| `reason` | ACP vocabulary when it would not; `null` otherwise |
| `discountAmount` | What applying it RIGHT NOW would take off |
| `freeShipping` | It would newly waive shipping |
| `applied` | It is the code already on the cart |

The verdicts come from the same helpers `classify` uses (`bxgy_shortfall`,
`worthless_code_reason`, `gift_entitlement`), and `settle_codes` weighs each
code against the cart without one, worked out once, so every refusal in the
table above reads the same here as at `apply`.

Two subtleties, both load-bearing:

- **`apply` raises on `COMBINATION_DISALLOWED` too.** A coupon the cart is no
  cheaper with is refused by `settle`, and `CouponService.apply` raises on *any* rejection —
  so such a row must be `eligible: false`, not an enabled button that
  answers 400. (`blocking_rejections` excludes the same reason, but that is
  about aborting order creation, not about accepting a code.)
- **`discountAmount` is measured against the automatic offers alone**, not
  the cart's current total, because applying a coupon *replaces* the
  attached one (one coupon per cart in v1).

Cost: ONE `collect_candidates` pass, then the pure split over the lines
re-run per candidate — not an `evaluate()` per code, which would have made
the checkout page pay ~15 queries for every code the store publishes.
`tests/unit/promotion/test_coupon_picker.py` pins both the apply-parity
contract and the query budget.

The storefront trigger and modal are
`app/components/Checkout/CouponPicker.vue`, mounted inside
`app/components/Checkout/CouponInput.vue` so the cart and checkout pages
both get it. The proxy `server/api/cart/coupons.get.ts` is deliberately
**uncached** and never SSR-rendered: every field except the offer copy
depends on the cart and the signed-in shopper.

`/offers` is indexable, so it also has an entry in
`shared/utils/gatedRoutes.ts: FEATURE_GATED_ROUTES` — the `promotions`
store feature from `TenantConfig.features` — which the sitemap
(`server/plugins/sitemap-tenant-gate.ts`) and the navigation menus read.
Without that entry a store with promotions off advertised a URL it then
404s. The other gated
storefront routes (`/gift-cards`, `/gift-cards/success`, `/feedback`) carry
`robots: false` and never reach a sitemap at all; removing that noindex from
one of them means adding it to this table.

### The on-offer flag: API field and search filter

The three surfaces above describe promotions. The catalogue asks a different,
per-product question: **is this product on offer right now?** One SQL
expression answers it, `src/promotion/offers.py: offer_kind_expression`, and gives
one of three values:

| `offerKind` | When |
|---|---|
| `MARKDOWN` | The product carries a product-level discount (`discount_percent > 0`). This value wins over `PROMOTION`. |
| `PROMOTION` | A live promotion covers the product (rules below), and promotions are enabled for the store. |
| `null` | Neither applies. |

The promotion branch is `covered_by_live_promotion`, built on
`live_offer_promotions`. It is stricter than `publicly_listable`, which it
builds on, because only some promotions put a price offer on a product:

- **AUTOMATIC only.** A code promotion offers nothing until the shopper types
  the code.
- **`target_scope` PRODUCTS or CATEGORIES.** Category scope includes the MPTT
  subtree, as in `matching_items`. ORDER scope is cart-level
  and never marks a product.
- **Every benefit type except FREE_SHIPPING.** Free shipping is a shipping
  perk, not a price offer.
- **Exclusions remove the product:** `excluded_products`, and
  `excluded_categories` with their subtrees. `exclude_discounted_products`
  needs no clause of its own, because a marked-down product is already
  `MARKDOWN`.
- **Only the products the shopper buys are marked.** The reward side of a
  BXGY or FREE_GIFT promotion is not.
- **Gated by `PromotionEngine.is_enabled()`** (plan flag and merchant
  setting). With promotions off, the cart grants nothing, so nothing is
  advertised.

Every API surface reads this one expression, so a filter and an answer cannot
disagree:

- **Product list and detail.** `offerKind` comes from the
  `ProductQuerySet.with_offer_kind()` annotation
  (`src/product/managers/product.py`), which `src/product/views/product.py` applies.
  `src/product/serializers/product.py` reads the annotation and nothing else.
- **Search index.** `ProductTranslation` indexes a filterable `on_offer`
  (`src/product/models/translation.py`). The bulk queryset annotates it once per sync
  (`get_meilisearch_queryset`, `indexed_offer_kind`), and
  `src/search/views/product.py` filters on it when the request carries `onOffer=true`.
- **Search result cards.** `src/search/serializers.py` resolves `offer_kind` from
  the product.

#### Storefront

- **Filter.** The **On offer** filter
  (`app/components/Products/Filters/Availability.vue`) reaches the search
  endpoint through `app/components/Products/List.vue` →
  `server/api/products/search.get.ts`. The mega-menu's **On offer** button
  links to `/offers`, not to this filter.
- **Badge.** `app/components/Product/Card.vue` shows "−N%" for an announced
  reduction only (`announcedDiscountPercent`, through
  `app/composables/useShopperPrice.ts`), an order-wide one included. It does not
  read `offerKind`. Sold out takes precedence.
- **Discounted products.** The `discounted` order of a product section asks for
  `minAnnouncedDiscountPercent=1` and `onOffer=true`
  (`server/utils/builderData/queries.ts`), so an order-wide percentage does not fill
  it with the whole catalogue.

#### Keeping the index in step

The same queue also keeps the consumer price records in step (see
[The listed price and the Omnibus prior price](#the-listed-price-and-the-omnibus-prior-price)):
its drain task re-records the products' prices first, then reindexes them, and
it no longer depends on Meilisearch being online.

`on_offer` can go stale without any Product being saved: an admin edits a
promotion, a window opens or closes, or a usage limit is reached. Three
producers feed one coalescing queue in `src/promotion/offer_sync.py`.

**Signals** (`src/promotion/signals.py`) fire on:
- a promotion save or delete;
- its four scope M2M sets;
- a redemption that moves it across `usage_limit_total`.

What each signal records:
- A change that leaves the new scope readable records the **promotion id**,
  and its products are resolved later.
- A change that destroys the old scope (delete, `pre_remove`, `pre_clear`)
  records the **product ids** at once, while those rows still exist.
- A promotion on the whole order that is deleted, or moved to products or
  categories, marks the **whole catalogue**: its old scope was every product.

When a mark is the whole catalogue, or a promotion on the whole order
(`src/promotion/offers.py: any_order_wide`), the task re-records every product's price
in batches and reindexes the ones that moved (`refresh_catalogue`).

**The window sweep** is the beat entry `reindex-offer-window-changes`
(`src/settings/schedule.py`, every 5 minutes). It runs
`tenant.tasks.fanout_reindex_offer_window_changes` →
`refresh_window_changes`:
- It refreshes (price records, then the index) the products of every active
  promotion whose `starts_at` or `ends_at` fell inside `(cursor, now]`.
- The cursor (`WINDOW_SWEEP_NAME`, a row of `core.models.SweepCursor`) moves only after the
  refresh. A crash repeats the window instead of skipping it.
- A store's first sweep looks one day back (`FIRST_WINDOW`). Reindexing is idempotent.

**Coalescing:**
- Marks are stored as per-schema cache sets, then committed.
- One `reindex_offer_products_task` runs `REINDEX_DELAY_SECONDS` (15 s) after
  the first mark and drains them all. An admin save that fires a dozen signals
  refreshes once.

Switching promotions off or on moves every promoted price at once, so it
does not mark products: `src/promotion/signals.py` registers
`src/tenant/switches.py: on_switch_change` to queue the store's whole
`product.tasks.reevaluate_price_episodes` sweep (through
`src/tenant/celery.py: dispatch_on_commit`, schema pinned) when a save in a
tenant schema changes the merchant's stored `PROMOTIONS_ENABLED`, or when a
`Tenant` save changes `promotions_enabled`. `pre_save` snapshots of the
stored values tell a real change from an unrelated or unchanged save
(extra-settings seeding a new schema writes the default the store already
had), and a partial `Tenant` save whose `update_fields` leaves the flag out
never counts.

One change is **not** covered: the reverse side of the M2M
(`product.promotions.add`). The nightly full sync (`sync-meilisearch-indexes`
→ `tenant.tasks.fanout_sync_meilisearch_indexes`) repairs it, and the nightly
`reevaluate-price-episodes` beat entry does the same for the price records.

A deploy that changes the indexed fields needs a one-time
`meilisearch_sync_all_indexes --all-tenants --app product`, or `onOffer` filters
on documents that lack the field.

### The listed price and the Omnibus prior price

A reduction a customer is shown (a struck "was" price, a "−N%" badge, an
"offer" label) must state the **prior price**: the lowest price of the 30 days
before the reduction started. The API records it, so a client never derives it
from the list price. The rule is the strictest of Greece and Cyprus, so there is
no per-country switch.

What is recorded:
- `ProductPriceSpell` is an append-only record of the consumer **gross** unit
  price per period. It is the legal record: the history purge never touches it
  and nothing deletes a spell.
- `Product.effective_price` is the price a shopper pays for one unit now:
  `final_price` minus what the **unconditional automatic promotions** take off.
  `Product.prior_price` is the frozen reference and
  `Product.reduction_started_at` marks the reduction in force. All three are
  derived columns, written only by `src/product/pricing/service.py`.

What counts as a reduction:
- a product markdown (`discount_percent > 0`), or
- an automatic percentage off products, categories or the whole order, without a
  ceiling, with no minimum quantity or subtotal, no first-order rule and no
  per-customer limit (`price_reducing_promotions`).

Conditional promotions, buy-X-get-Y, gifts and free shipping are deals on a basket, not
a price the product is offered at, and record nothing. The unit discount is computed by
the cart's own rules over a one-line cart (`PromotionEngine.single_unit_discount`), so a
listing and the cart agree to the cent.

A code every shopper is shown, a fixed amount off products or categories and a
percentage with a ceiling do not lower the page's price: a second piece would cost more
than the page says, or a cart without the code would. But one piece did cost less, so
`ProductOfferSpell` (`src/product/models/offer_spell.py`) records that lower price, and
it counts among the prices of the 30 days before a reduction. A minimum one piece meets
still counts; an amount off the whole order records nothing.
- `OfferPeriod` (`src/promotion/models/offer_period.py`) keeps the terms of each offer
  from one change to the next, written right after the change commits
  (`src/promotion/offer_periods.py: record_offer_periods`). A run that comes later
  replays them, so it records what was offered then and not what is offered now.
- A reader that locks no product (`lowest_offer_now`, `preview_plans`) reads the periods
  first, then both price records in one statement (`_stored_spells`): a run writes both in
  one transaction, so a price it recorded in between is in what is read. The preview of a
  catalogue file, for staff alone, can still miss one for a moment.
- `began_after`, on `OfferPeriod` and on `ProductOfferSpell`, is the last run over every product that compared all offers with
  the kept periods and did not find this one. The change that began an offer can be lost
  with its process, so the 30 days before it end there: a lost note makes them longer,
  which can only lower the earlier price. Where it is empty nothing is announced.

How `evaluate_reduction` decides (pure, `src/product/pricing/evaluation.py`):
- The reference is the minimum price of the 30 days **before** the reduction
  started, fixed at the start, never rolling.
- A product on sale for less than 30 days announces nothing.
- A further drop inside an uninterrupted reduction keeps the reference only
  within 60 days of the start. A price increase, the reduction stopping, or the
  price reaching the reference ends the episode; the next reduction is new.
- The announced percent is the floor of the drop **from the prior price** to the
  effective price (CJEU C-330/23), never from the list price.

Every path that moves a price records it: `Product.save` (price, markdown,
VAT), a `Vat` rate edit or deletion, an unconditional promotion starting,
ending or being edited (the offer queue above), a promotion window opening or
closing (the sweep above), and the nightly `reevaluate-price-episodes`
reconciliation. A price field must never change through `queryset.update()`.

The API exposes `priorPrice`, `effectivePrice` and `announcedDiscountPercent`
from the stored columns (no query per row) and `prior_price` /
`announced_discount_percent` in the Meilisearch document. `discountPercent`,
`discountValue` and `priceSavePercent` are the merchant's markdown, deprecated
for one release. Full reference:
[Product pricing](/django/reference/product-pricing), and for the prices no page showed
[Offered prices](/django/reference/offered-prices).

### Gift cards: a ledger, not a balance column

`src/giftcard/models.py` is explicit: balance is **always** derived by summing
`GiftCardTransaction.amount`, floored at zero. There is no cached balance
column to drift.

Ledger kinds are signed: `ISSUE`, `REFUND_CREDIT` and a positive `ADJUST`
add; `REDEEM`, `EXPIRE` and a negative `ADJUST` remove. The table is
append-only — corrections are new `ADJUST` rows, never edits.

Two partial unique constraints anchor idempotency:
`(gift_card, order)` for `REDEEM`, and the same pair for `REFUND_CREDIT`, so
a retried order-create cannot double-redeem and racing refund tasks cannot
double-credit.

A card is redeemable when it is `ACTIVE`, unexpired, and has a positive
balance. Expiry defaults to `GIFT_CARD_VALIDITY_DAYS` after issue (the field
help text notes the Greek five-year rule); empty means never.

### Redemption planning

`plan_redemption(codes, amount_due, lock=...)` computes how much the given
cards can settle, **smallest balance first** so near-empty cards drain, and
returns a `RedemptionPlan`. `OrderQuoteService.quote` calls it
(`src/order/checkout/quote.py`), against what is due after loyalty, so the same
maths runs in `POST /cart/quote`, in the locked quote of order creation and
at the actual redemption, and `CheckoutService._require_quoted_total` refuses an
order whose own sum is not the quote's.

Two refusals are worth knowing:

- A card whose balance currency differs from the order currency is **refused
  by code**, naming the card. There is no FX rate anywhere in the codebase,
  and silently treating a 100 USD card as 100 EUR extinguished more liability
  than instrument.
- Partial coverage is trimmed so the provider remainder is never a
  sub-minimum sliver below `MIN_PROVIDER_CHARGE`; the trimmed value stays on
  the card. The loop iterates because popping a fully-trimmed card changes
  the remainder again.

`record_plan` writes the negative `REDEEM` rows and mirrors the split into
`order.metadata["gift_cards"]`; `redeem` is plan-with-lock plus record in one
step.

### Guessing a code is budgeted, using one is not

The quote and order creation each say what a card settles (or that the code
is no card), so each could be used to guess codes. A request that carries
`giftCardCodes` therefore gets a `GiftCardCodeThrottle`, added by the one
helper `giftcard.throttles.gift_card_code_throttles` that the two views
call from `get_throttles` (`src/giftcard/throttles.py`):

- **Only a code new to the cart counts.** The cart keeps the codes it has been
  allowed to try for `GIFT_CARD_CODES_SEEN_TTL_SECONDS` (default 1800) as keyed
  digests (`salted_hmac` with SHA-256), never the code, shared by the three
  routes. A checkout that
  re-prices one card on every change is never refused; a request with several
  new codes costs that many. A request this budget refuses records nothing,
  so its codes stay new.
- **The caller pays**, from the `gift_card_check` scope (6 a minute) that
  `/giftcard/check` spends too, so a guess is counted once wherever it is
  made: the signed-in customer, else the cart for a request carrying the
  gateway's secret (every buyer of a platform arrives from the gateway's
  address), else the address. A buyer behind the gateway therefore gets six new
  codes a minute per cart.
- **The check and the count are one step per caller**, made while the budget's
  key is held (`CustomCache.lock`), so guesses that arrive together are counted
  one after the other.
- **The codes are read by the route's request serializer's own field**
  (`get_value`, then `run_validation`), so a JSON list, repeated form keys and
  indexed form keys are counted exactly as they are priced. A value the field
  refuses answers 400 with nothing priced and nothing counted.

### Purchase, delivery and refund

A storefront purchase is a `GiftCardPurchase`, deliberately **not** an
`Order` — orders drag stock, shipping, courier dispatch and the AADE
retail-receipt pipeline behind them, all wrong for a multi-purpose voucher.

`complete_purchase` is webhook-driven and idempotent through its status
guard. It flips the purchase to `PAID`, mints the card through `issue`,
queues the buyer's receipt, and queues delivery **only when the card is due**.

Two querysets of `src/giftcard/managers.py` hold the rules. `mailable` is whose
code may be mailed: never a card that is blocked, expired or empty, that has no
recipient, or whose payment is in an open dispute. The delivery task, the daily
sweep, the admin's resend and the expiry reminder all go through it.
`due_for_delivery` is a mailable card not sent yet whose `deliver_at` has come,
or that was bought without one, and whose address has not refused it
`MAX_DELIVERY_REFUSALS` (3) times in a row. A card staff issued without a date is
never due: they send it with the resend. A delivery that sent nothing (gift cards were off,
the mail failed, the task was lost) is made again by the daily sweep.

**An address that refuses the mail** is counted in `src/giftcard/delivery.py`, once
per attempt: an SMTP refusal, a request Resend does not accept (422), a permanent bounce or an address on the provider's
list that Resend reports after it took the mail (`EmailType.on_refusal`, which also
clears `delivered_at`), or the store's own suppression list. The attempt is
`GiftCard.delivery_ref`, the uuid of its `EmailLog` row. At the third in a row, or
at the first for a card no sweep sends, staff get `team.giftcard_not_delivered`. A
corrected address or the resend starts the count again. Gift cards that are off
and a mail server that is down are not counted. A mail the provider took and could
not send (`email.failed`) is no refusal: the sweep goes on sending the card, and
staff are told once after three in a row (`GiftCard.delivery_failures`). A card no
sweep sends (`is_swept`, `src/giftcard/delivery.py`) is reported at the first failure
and not tried again.

A delivery date is at least one day before the card expires
(`GiftCardService.validate_delivery_date`), since the sweep is daily and an
expired card is never sent. The purchase API answers 400
`gift_card_delivery_after_expiry`, and the admin form refuses the save.

A card is mailed once however its delivery is queued: the purchase, the
daily sweep, and every copy of their tasks (a retry, a message delivered
again) run `src/giftcard/tasks.py: deliver_gift_card_email`, which reads
`delivered_at` and sends under an advisory lock on the card
(`core.db.locks.held_across_calls`). A run that waits finds the card
delivered. A worker that dies mid-send takes the lock with it, and the run
after it sends the card rather than never; if the mail had already left,
that run sends it under the same delivery id, which Resend drops by its
`Idempotency-Key` and SMTP does not. The admin's **Resend delivery email**
is a new delivery on purpose: it clears `delivered_at`, so the card is
mailed again.

Refunds go back to the source cards, **whole and once**.
`src/giftcard/signals.py` listens on `order_canceled` and on `order_refunded`,
and for a refund acts only when the order's `payment_status` is REFUNDED,
that is with the refund that leaves nothing to refund. The payment
ledger decides that (`src/order/payments/payment_ledger.py: PaymentLedger.refund_status`,
refunded against captured), however many refunds it took. It queues
`credit_refund_to_gift_cards(order_id)`, and
`GiftCardService.credit_refund` writes one `REFUND_CREDIT` per card for
exactly what that card's `REDEEM` row took from it. A partial refund
credits nothing: the provider pays its share back first, and a slice of
the redemption on top of it handed back more than the refund was worth (a
EUR 5 refund once put EUR 60 back on a card). Crediting proportionally
would not work either, because the `(gift_card, order)` constraint allows
one `REFUND_CREDIT` per card, so a later refund could never top the card
up. Full-only returns exactly provider share plus redemption, the order's
total, over the order's life. The provider refund only ever covers the
provider-charged remainder.

A refund of a gift-card **purchase** reaches the store from the provider: a
Viva 1797 against the purchase
(`src/order/webhooks/viva/gift_cards.py: _process_gift_card_purchase_event`),
verified by the same `_verify_viva_reversal` as an order refund but bound
to the purchase's own order code, since that code is visible to the buyer;
or Stripe's `charge.refunded` for the purchase's intent
(`src/order/webhooks/stripe/refunds.py`), which reads the refunds as Stripe
holds them now. The card is the whole purchase, so refunds add up on
`GiftCardPurchase.refunded_amount`
(`GiftCardService.record_provider_refunds`; `add_provider_refund` for Viva,
which reports each refund once and lists none) and the payment is reversed
only once they reach the price; a part refund leaves the buyer the value
still owned. A lost dispute reverses it at once
(`lose_dispute`, `src/giftcard/disputes.py`), and a Viva Refund Claimed type (the
cardholder's bank taking the money back) counts as one, whatever amount it
names; an open dispute voids nothing and puts the cards on hold (below). Reversing voids every card of the
purchase, spent or not. What was already spent, or paid back by staff, is
recorded as `unrecovered_amount` and mailed to the store. Each Viva refund
counts once: its `VivaWebhookEvent` row, unique per transaction and event
type, is written in the same transaction, so a parallel duplicate rolls its
increment back.

Three daily sweeps run, each reached through a per-tenant fanout wrapper
rather than scheduled directly — beat fires in the public schema, where the
gift-card tables are empty. The beat entries point at
`tenant.tasks.fanout_deliver_scheduled_gift_cards`,
`fanout_send_gift_card_expiry_reminders` and `fanout_expire_gift_cards`,
which dispatch `giftcard.tasks.deliver_scheduled_gift_cards`,
`send_gift_card_expiry_reminders` (only a card already delivered, since the
reminder carries its code; each warned exactly once via
`expiry_reminder_sent_at`; `GIFT_CARD_EXPIRY_REMINDER_DAYS` of 0 disables)
and `expire_gift_cards` per schema. Expiry runs at 03:00 Athens, the other
two at 06:00. All three do nothing while `GiftCardService.is_enabled()` is
false (the delivery and reminder tasks return `skipped`,
`GiftCardService.expire_cards` returns 0): no card can be spent then, so
nothing expires or is announced.

The time gift cards are off does not count against a card either.
`giftcard.models.GiftCardPause` (on `src/core/models.py: FeaturePauseModel`, at
most one open span, a partial unique constraint) records each span the
store had them off. `GiftCardService.sync_pause` opens a span while they are
off and, when they are back on, closes it and moves `expires_at` forward by
its length for every `ACTIVE` card whose expiry is after the span began.
`src/tenant/switches.py: on_switch_change` queues `sync_gift_card_pause` in the
store's schema whenever `GIFT_CARDS_ENABLED` or `Tenant.gift_cards_enabled`
really changes, and `expire_cards` syncs first too, which opens a span for a
store that was already off before spans were recorded. The cards due meanwhile
then go out with the next delivery sweep.

### A card on hold

While the purchase's `dispute_status` is open its cards are on hold
(`GiftCard.is_on_hold`, no flag of its own). The quote and order creation refuse
the code with `gift_card_on_hold`, and `POST /api/v1/giftcard/check` answers
`isRedeemable: false` with that `reason` and a `detail` to show. The hold is named
only when it alone keeps the card from paying: a blocked, expired or empty card
stays `gift_card_not_redeemable`. `GET /giftcard/mine` says `onHold`.

A held card does not expire, and a win moves its expiry on by the time since
`GiftCardPurchase.disputed_at`. Order creation locks the card before it reads the
hold, and opening a dispute writes the hold before it locks the card, so an order
under way is either refused or counted as spent. An order already placed stands.
What was spent is in the dispute's email and on the purchase's admin page.

Each dispute has a row of its own (`GiftCardDispute`), and
`src/giftcard/disputes.py` is the only writer of the rows and of the purchase's
`dispute_status`, which sums them up: lost once one is, else open while one is, else
won. So a payment with two disputes holds its cards until none is open. When the
provider's report never comes, staff close a dispute from the purchase
(`close_by_staff`, `order.change_order`): the provider is asked first, and an outcome
it contradicts is refused (`CONTRADICTS`). A later report still counts. The reason
staff write (`GiftCardDispute.close_reason`) can name the buyer, so an erasure
empties it. The table of cases is in
`grooveshop-django-api/docs/order/withdrawal.md`, §7.6.

### Withdrawing from a purchase

Buying a card is a distance contract, so the withdrawal function takes the
purchase. `src/giftcard/withdrawals.py` is the only writer of
`GiftCardWithdrawal`; the two public endpoints are
`POST /api/v1/giftcard/withdrawal/lookup` and
`POST /api/v1/giftcard/withdrawal` (`src/giftcard/views.py`). They have no
feature switch and share the order lookup's throttle budget. A guest names
the purchase by its number and the buyer's email; a purchase made signed in
is opened by that account alone. The period is `max(14, RETURN_WINDOW_DAYS)`
as recorded on the purchase when it was made, counted from the payment and
ending on the next working day.

Submitting blocks the card under its row lock, records the statement and
mails the buyer and the store. It pays nothing back: staff refund in the
provider's dashboard, and the refund webhooks close the statement once
nothing is owed (`GiftCardWithdrawalService.recheck`). What is owed is one
function, `owed_amount`: the price less what orders used, less what was
already refunded or removed by staff. Value that returns to the blocked card
later opens a closed statement again. The store's admin page can reject a
statement or record a refund made outside the provider
(`src/giftcard/admin.py: GiftCardWithdrawalAdmin`). The rules and the
event-by-event table are in the Django repo's `docs/order/withdrawal.md`.

The buyer learns of the right from the receipt (the contract's durable
record): the purchase number, the terms of withdrawal, how to use the online
form and the seller in its body, with the model withdrawal form and the terms
accepted as PDFs (`src/giftcard/receipt_documents.py`). The terms are
`GiftCardPurchase.terms_version`, recorded from the `legalDocuments` of
`POST /api/v1/giftcard/purchase`, checked as an order's are
(`OrderLegalAcceptanceService.accept`): a version no longer in force, or a
text the store cannot show, is refused before anything is written, and so is a
purchase without the field (400). A purchase made while the field was optional has
no terms, and its receipt says nothing of them. A statement
closes as soon as nothing is owed. `GET /api/v1/settings/public` answers
`withdrawalTakesGiftCards`, true while gift cards are on or the store has a
paid purchase, so the withdrawal page keeps asking after the switch is off.

### The gates

Both features are two-tier and both service layers check the plan tier
themselves, not just at the endpoint. The reason is the same in both
docstrings: order create runs with **no permission classes** (it must serve
guest checkout), so an endpoint-only gate is bypassed entirely by the path
that matters.

| Feature | Plan flag | Runtime setting | Service check |
|---|---|---|---|
| Promotions | `Tenant.promotions_enabled` | `PROMOTIONS_ENABLED` (default off) | `PromotionEngine.is_enabled` |
| Gift cards | `Tenant.gift_cards_enabled` | `GIFT_CARDS_ENABLED` (default off) | `GiftCardService.is_enabled` |

Endpoints answer **404**, never 403: `PublicPromotionListView` chains
`IsPromotionsEnabled` and `IsPromotionsRuntimeEnabled`, and `GiftCardViewSet`
chains `IsGiftCardsEnabled` and `IsGiftCardsRuntimeEnabled`, adding
`IsAuthenticated` on exactly one action, `mine`. `purchase_status` has no
feature gate at all: the shopper polling it has already paid, and a store
that never sold cards has no purchase to find. Everything but `mine` is
`AllowAny` and relies on a tight throttle instead.

While promotions are off, `src/cart/serializers/cart.py` lists no applied coupon
(`applied_coupon_codes` and `applied_coupons` are empty): no code applies, and
one listed with no discount could not be removed. The `CartPromotionCode`
rows stay for when the store turns promotions back on.

On the storefront, `app/middleware/promotions-enabled.ts` and
`app/middleware/gift-cards-enabled.ts` apply the same two tiers. Both ship
the runtime default **off** and both fail **open** on a settings-endpoint
outage (`onError: true`) — an outage must not take the page down for stores
whose plan enables it, and Django still gates the data.

## Invariants

- **Preview and charge agree to the cent.** Every surface calls the same
  `evaluate`, and order create recomputes under a lock.
- **Money is never created.** No line is discounted below zero;
  a gift card's plan is clamped to the amount due and its balance.
- **The gift-card ledger is append-only.** Never update or delete a
  transaction; write an `ADJUST`.
- **One coupon per cart** in v1, enforced in `CouponService.apply`.
- **The on-offer filter and `offerKind` agree.** Both read
  `offer_kind_expression`; never compute "on offer" anywhere else. The badge on a
  card shows the announced reduction, not this flag.
- **A reduction is announced only with its prior price.** `priorPrice` and
  `announcedDiscountPercent` come from `ProductPriceSpell` and `ProductOfferSpell`; never compute a
  "was" price or a percentage from `price` or `discount_percent`.
- **Free shipping and free gifts always combine**; `stackable` does not apply to them.
- **A product page never shows less than a cart charges.** Only a discount every cart
  gives on each unit moves the listed price (`price_reducing_promotions`).
- **A cart tells one free-shipping distance**, `freeShippingProgress`,
  decided by the rules checkout charges with. A storefront never computes
  one from a threshold, and never shows a free-shipping teaser beside it.
- **Non-monetary applications still write redemption rows**, or their usage
  limits count nothing.
- **A wholesale cart does not stack retail promotions** unless
  `B2B_ALLOW_PROMOTIONS` is on — see [B2B](/flows/b2b).
- **Gift cards reduce what the provider is charged, not the taxable order
  value.** The card sale itself is never submitted to myDATA.
- **A disabled feature 404s.** Both tiers, both services, both storefront
  middlewares.

## Failure modes

- **The free-shipping line undershoots with a percentage promotion.** A
  threshold's distance is the shortfall in `threshold_value`; when a
  percentage promotion runs, adding exactly that much in goods also grows the
  discount, so the cart lands a little short. The promotion's own teaser is
  exact (`_teaser_holds` simulates it).

- **An ended offer is still on the offers page.** Saving a promotion, a translation of it
  or a code purges the `promotions` surface (`src/promotion/cache_surfaces.py`): the Nuxt
  `PublicPromotionList` and `ProductPromotionList` handlers and the rendered `/offers`
  and `/products` routes. A `starts_at` or `ends_at` that passes saves nothing: the window
  sweep, every 5 minutes, purges for it (`src/promotion/offer_sync.py:
  announce_listing_change`), so the offers page can show an ended offer until then. An open
  product page does not: it drops the row at its `validUntil`, and its proxy keeps no answer
  past that moment.
- **An admin-issued gift card is never emailed.** `src/giftcard/admin.py:
  save_model` routes a new card through `GiftCardService.issue`, which mints
  the code and the `ISSUE` row and sends nothing. `deliver_scheduled_gift_cards`
  only picks up cards with a **non-null** `deliver_at` in the past, so a card
  issued with the field blank is never swept either. The two ways it reaches
  the recipient are the admin's **Resend delivery email** detail action (which
  clears `delivered_at` and dispatches `deliver_gift_card_email`) and setting
  a `deliver_at` so the sweep finds it. Purchased cards are unaffected —
  `complete_purchase` dispatches delivery itself.
- **The demo store's published gift card refills every night.** Visitors
  may spend `DEMO-GIFT-25` (`src/devtools/demo_account/content.py: GIFT_CARD_CODE`), and
  the nightly `reset_demo_account` returns it to its seeded balance: the
  issued value less the demo shopper's seeded order spend
  (`GIFT_CARD_SPENT`), so the account page shows a part-spent card. One
  `ADJUST` row covers the difference from the raw ledger sum, then the card
  is set active with a fresh validity window (`_restore_gift_card`). The
  spends stay on its history, their guest orders `SET_NULL`. Demo tenants
  only, and no other card is touched.
- **A coupon silently does nothing.** Check `is_active` on both the code and
  the promotion, `is_live` (the schedule window), the assignment fields for a
  personal coupon, and then the other promotions: a code the cart is no cheaper
  with is reported as `combination_disallowed` and is deliberately
  non-blocking.
- **409 `total_changed` at order create.** Something repriced between the
  quote and the order: a promotion's window closed, a usage limit filled, a
  gift card was spent elsewhere, or a wholesale binding changed. It is also
  answered, whatever total the client sent, when a live carrier price left its
  cache before the locked quote ran ([Checkout and payment](checkout-and-payment.md)):
  then nothing was repriced. The locked recomputation is right; the client
  shows the new total and orders again.
- **A partial refund put nothing back on the gift card.** By design: the
  redemption comes back with the refund that makes the order REFUNDED, or
  with a cancel. A card that needs value back before then gets a manual
  `ADJUST`.
- **A refunded gift-card purchase left the card spendable.** The
  refunds so far are below the purchase amount (`refunded_amount` on the
  purchase says how much came back). Once they reach it every card of the
  purchase is voided; what was already spent stays spent, is recorded as
  `unrecovered_amount` and is mailed to the store.
- **A gift card in the wrong currency blocks checkout.** By design — the
  error names the card. There is no conversion path.

## Related

- [Checkout and payment](/flows/checkout-and-payment)
- [Order lifecycle](/flows/order-lifecycle)
- [B2B](/flows/b2b)
- [Loyalty](/flows/loyalty)
- [Caches and purging](/operations/caches)

## Source

| File | Role |
|---|---|
| `grooveshop-django-api/src/promotion/models/promotion.py` | `Promotion`, conditions, `clean()`, `is_live` |
| `grooveshop-django-api/src/promotion/models/code.py` | `PromotionCode`, assignment, usage limit |
| `grooveshop-django-api/src/promotion/models/cart_code.py` | `CartPromotionCode`, one-per-cart in v1 |
| `grooveshop-django-api/src/promotion/models/redemption.py` | `PromotionRedemption`, the usage ledger |
| `grooveshop-django-api/src/promotion/enum.py` | Trigger, benefit, scope, rejection vocabulary |
| `grooveshop-django-api/src/promotion/managers/promotion.py` | `publicly_listable`, `publishable_code_q` — the ONE advertisability rule |
| `grooveshop-django-api/src/promotion/engine/evaluation.py` | `PromotionEngine`: `evaluate`, `classify`, `single_unit_promotions`, `single_unit_discount`, `is_enabled` |
| `grooveshop-django-api/src/promotion/engine/eligibility.py` | `collect_candidates`, `check_eligibility` |
| `grooveshop-django-api/src/promotion/engine/benefits.py` | `claim_for`, `gift_entitlement`, `gift_pairs` |
| `grooveshop-django-api/src/promotion/engine/stacking.py` | `settle`, `settle_codes`: the promotions that hold a line, and the codes refused |
| `grooveshop-django-api/src/promotion/engine/lines.py` | `LineClaim`, `settle_lines` |
| `grooveshop-django-api/docs/promotions.md` | The rule, and the table of cases the tests read |
| `grooveshop-django-api/src/promotion/engine/bxgy.py` | `bxgy_wants`, `bxgy_discounted_units` |
| `grooveshop-django-api/src/promotion/engine/scope.py` | `matching_items`, category scope expansion |
| `grooveshop-django-api/src/promotion/engine/teasers.py` | `teaser_cost`, `items_after_teaser`, `minimum_near_miss`, `bxgy_shortfall`, `worthless_code_reason` |
| `grooveshop-django-api/src/promotion/engine/redemptions.py` | `record_redemptions` |
| `grooveshop-django-api/src/promotion/engine/results.py` | `CartDiscountResult` and the other value types an evaluation returns |
| `grooveshop-django-api/src/promotion/coupons.py` | `CouponService`, `CouponError` |
| `grooveshop-django-api/src/promotion/product_offers.py` | `ProductPromotionService` |
| `grooveshop-django-api/src/promotion/models/offer_period.py` | `OfferPeriod`: the terms of an offer from one change to the next |
| `grooveshop-django-api/src/promotion/offer_periods.py` | Writes and replays the periods, and deletes the ones nothing reads (`forget_unread_periods`) |
| `grooveshop-django-api/src/promotion/coupon_picker.py` | `CouponPickerService` |
| `grooveshop-django-api/src/promotion/offers.py` | `offer_kind_expression`, `live_offer_promotions`, `price_reducing_promotions`, `any_order_wide`, `scope_product_ids` — the ONE on-offer rule |
| `grooveshop-django-api/src/promotion/offer_sync.py` | Coalesced refresh queue (price records, then `on_offer` reindex) and the window sweep |
| `grooveshop-django-api/src/promotion/signals.py` | Promotion, scope and usage-limit changes that queue the reindex |
| `grooveshop-django-api/src/promotion/tasks.py` | `reindex_offer_products_task`, `reindex_offer_window_changes_task` |
| `grooveshop-django-api/src/product/models/price_spell.py` | `ProductPriceSpell`, the append-only price record |
| `grooveshop-django-api/src/product/models/offer_spell.py` | `ProductOfferSpell`, the lower price an offer gave one piece |
| `grooveshop-django-api/src/product/pricing/offer_prices.py` | `offers_of_one_piece`: the standing and the prices of a product's offers |
| `grooveshop-django-api/src/product/pricing/evaluation.py` | `evaluate_reduction`, `prior_price_with_offer`, `announced_discount_percent` — the Omnibus rule |
| `grooveshop-django-api/src/product/pricing/service.py` | The one writer of spells and the derived `Product` columns |
| `grooveshop-django-api/src/product/tasks.py` | `reevaluate_price_episodes`, `sync_price_records` |
| `grooveshop-django-api/src/product/managers/product.py` | `ProductQuerySet.with_offer_kind()` |
| `grooveshop-django-api/src/product/models/product.py`, `grooveshop-django-api/src/product/models/translation.py` | `Product.offer_kind`; `ProductTranslation`'s indexed `on_offer` field and `get_meilisearch_queryset` |
| `grooveshop-django-api/src/search/views/product.py` | The `onOffer` search filter |
| `grooveshop-django-api/src/promotion/views.py` | `PublicPromotionListView`, `ProductPromotionListView`, and their two gates |
| `grooveshop-django-api/src/cart/views/cart.py` | `apply_coupon`, `remove_coupon`, `list_coupons`, `quote` |
| `grooveshop-django-api/src/giftcard/throttles.py` | `GiftCardCheckThrottle`, `GiftCardCodeThrottle`, `gift_card_code_throttles` |
| `grooveshop-django-api/src/order/checkout/service.py` | Where order creation runs the locked evaluation, `record_redemptions` and `clear_after_order` |
| `grooveshop-django-api/src/order/checkout/offer.py` | `CheckoutOfferService`: the one product the checkout offers |
| `grooveshop-django-api/src/order/checkout/quote.py` | `OrderQuoteService.quote` |
| `grooveshop-django-api/src/order/checkout/quote_types.py`, `grooveshop-django-api/src/order/checkout/shipping_quote.py` | `threshold_value`, `FreeShippingProgress` (`quote_types.py`), `ShippingQuote.free_shipping_progress` (`shipping_quote.py`) |
| `grooveshop-django-api/src/shipping/policy.py` | `free_threshold_rates`, `initial_country_code` |
| `grooveshop-django-api/src/cart/serializers/cart.py` | `free_shipping_progress`, `promotion_near_miss` (with `freeShipping`) |
| `grooveshop-storefront-ui-node-nuxt/app/components/Shipping/FreeShippingNotice.vue` | The default free-shipping line and meter |
| `grooveshop-storefront-ui-node-nuxt/app/components/variants/webside/Shipping/FreeShippingNotice.vue` | Webside's free-shipping line |
| `grooveshop-storefront-ui-node-nuxt/app/stores/cart.ts` | `getOfferNearMisses`: the teasers less the free-shipping ones |
| `grooveshop-django-api/src/giftcard/models.py` | `GiftCard`, `GiftCardTransaction`, `GiftCardPurchase` (`refunded_amount`, `unrecovered_amount`), `GiftCardWithdrawal`, `GiftCardPause` |
| `grooveshop-django-api/src/giftcard/managers.py` | `GiftCardQuerySet`: `mailable`, `due_for_delivery` |
| `grooveshop-django-api/src/giftcard/delivery.py` | An address that refuses a card's email: the attempts, the count, the staff email |
| `grooveshop-django-api/src/giftcard/disputes.py` | A purchase's disputes, the hold they put on its cards, and closing one by hand |
| `grooveshop-django-api/src/giftcard/services.py` | Issue, plan, record, `credit_refund`, `record_provider_refunds`, expiry, `sync_pause` |
| `grooveshop-django-api/src/giftcard/withdrawals.py` | `GiftCardWithdrawalService` and `owed_amount`: withdrawing from a purchase |
| `grooveshop-django-api/src/giftcard/signals.py` | Cancel credit-back, and refund credit-back only on REFUNDED |
| `grooveshop-django-api/src/order/payments/payment_ledger.py` | `PaymentLedger.refund_status`, which decides when an order is REFUNDED |
| `grooveshop-django-api/src/order/webhooks/viva/gift_cards.py` | `_process_gift_card_purchase_event`: purchase refunds accumulated, card voided at the purchase amount |
| `grooveshop-django-api/src/giftcard/tasks.py` | Delivery, receipts, reminders, expiry, refund credit |
| `grooveshop-django-api/src/giftcard/admin.py` | `save_model` issuing, Resend delivery action |
| `grooveshop-django-api/src/giftcard/views.py` | `check`, `purchase`, `purchase_status`, `mine` |
| `grooveshop-django-api/src/promotion/cache_surfaces.py` | The `promotions` surface, which declares no `invalidated_by` |
| `grooveshop-django-api/src/tenant/permissions.py` | The plan and runtime permission classes |
| `grooveshop-django-api/src/tenant/switches.py` | `on_switch_change`: reprice on the promotions switch, pause sync on the gift-cards switch |
| `grooveshop-storefront-ui-node-nuxt/app/pages/offers/index.vue` | The offers page |
| `grooveshop-storefront-ui-node-nuxt/app/components/Offers/Card.vue` | One offer card |
| `grooveshop-storefront-ui-node-nuxt/app/composables/usePromotionOffer.ts` | Headline, conditions, expiry, rejection copy — shared by all three surfaces; `onProduct`, what a product page's row may claim |
| `grooveshop-storefront-ui-node-nuxt/app/composables/usePublicPromotions.ts` | The offers of a page: rows that stopped holding, and wholesale prices |
| `grooveshop-storefront-ui-node-nuxt/app/composables/useAnswerExpiry.ts`, `grooveshop-storefront-ui-node-nuxt/server/utils/cachedRoute.ts` | An answer that says until when it holds: in an open page, and in Nitro's cache |
| `grooveshop-storefront-ui-node-nuxt/app/components/Product/Offers.vue` | The product page's offer panel |
| `grooveshop-storefront-ui-node-nuxt/app/components/Checkout/CouponPicker.vue` | The checkout coupon picker |
| `grooveshop-storefront-ui-node-nuxt/app/components/Product/Card.vue` | The photograph's badge: sold out, announced reduction, new |
| `grooveshop-storefront-ui-node-nuxt/app/components/Products/Filters/Availability.vue` | The **On offer** filter |
| `grooveshop-storefront-ui-node-nuxt/app/middleware/promotions-enabled.ts` | Two-tier route gate |
| `grooveshop-storefront-ui-node-nuxt/app/middleware/gift-cards-enabled.ts` | Two-tier route gate |
| `grooveshop-storefront-ui-node-nuxt/server/api/promotions/index.get.ts` | Cached offers proxy |
| `grooveshop-storefront-ui-node-nuxt/server/api/promotions/product/[product_id].get.ts` | Cached per-product offers proxy |
| `grooveshop-storefront-ui-node-nuxt/server/api/cart/coupons.get.ts` | Coupon picker proxy — deliberately uncached |
| `grooveshop-storefront-ui-node-nuxt/server/api/giftcard/` | Check, purchase, status, mine |
| `grooveshop-storefront-ui-node-nuxt/server/plugins/sitemap-tenant-gate.ts` | `/offers` sitemap gating |
