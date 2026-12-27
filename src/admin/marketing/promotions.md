---
title: Promotions
description: "How to set up cart discounts: automatic and coupon-code promotions, benefit types, targeting, limits, and stacking."
---

# Promotions

<span class="sidebar-path">Marketing → Promotions → Promotions</span>

A promotion is a discount rule for the cart, such as "10% off orders over €50" or "free shipping". An automatic promotion applies by itself. A code promotion needs a coupon, which you create under [Coupon codes](/admin/marketing/coupon-codes).

## What you see

| Column | What it shows |
|---|---|
| **Name** | The promotion's name and, below it, which products it covers. |
| **Trigger** | **Automatic** or **Coupon code**. |
| **Benefit** | For example `-10%`, `-€5.00`, or the kind of benefit (free shipping, gift and so on). |
| **Status** | **Draft** (inactive), **Scheduled** (starts later), **Live** (running now), **Ended**. |
| **Starts At** / **Ends At** | When it runs. Empty means no limit. |
| **Redemptions** | How many orders used it, not counting those canceled before they were paid. |

Below each row a **Redemptions** table opens with the orders that got the discount. Search finds a promotion by its name or by any of its codes.

The promotion page has four tabs:

- **General**: name and description in each language, **Trigger**, **Benefit Type**, **Benefit Value**, **Active**, **Starts At**, **Ends At**.
- **Benefit Details**: the quantities for "buy X get Y" and the gift product.
- **Targeting**: which products or categories it covers and which are excluded.
- **Conditions & Limits**: minimum amount or quantity, first order, stacking, usage limits.

### Benefit types

| Benefit type | What it does |
|---|---|
| **Percentage off** | A percentage off the products the promotion covers. |
| **Fixed amount off** | An amount off, given once per order and shared across the products it covers. |
| **Free shipping** | Sets shipping to zero. Always combines with other promotions. |
| **Buy X get Y discounted** | For example "buy 2, get 1 free": for every 3 eligible products in the cart, the cheapest one is discounted. |
| **Free gift item** | Adds a gift product to the order at no charge. |

## Tasks

### A store-wide automatic discount

1. Click **Add** and enter a name in each language.
2. Set **Trigger** to **Automatic**, **Benefit Type** to **Percentage off** and **Benefit Value** to, say, 10.
3. On the **Targeting** tab leave **Entire order**, or pick products or categories.
4. On the **Conditions & Limits** tab set a **Minimum Subtotal** (for example €50) if you want one.
5. Set **Starts At** and **Ends At**, tick **Active** and save.

If its start has come, the promotion shows on the storefront within about ten seconds of saving. One with a later start shows within about five minutes of it.

### A coupon-code campaign

1. Create the promotion as above, but with **Trigger** set to **Coupon code**, and leave **Active** unticked. Save.
2. Click **Generate codes** at the top right for many single-use codes, or add one easy code (for example `SUMMER10`) under [Coupon codes](/admin/marketing/coupon-codes).
3. Open the promotion, tick **Active** and save. Without an active code it cannot be switched on.

### Buy 2, get 1 free

1. **Benefit Type**: **Buy X get Y discounted**.
2. On the **Benefit Details** tab: **Buy Quantity** 2, **Get Quantity** 1, **Get Discount Percent** 100 (100 means free, 50 means half price).
3. Leave **Reward Products** empty if the free item comes from the same products; otherwise pick them.

### Offer one more product at the checkout

The order summary can offer the customer one product at the price of a promotion you already run, for example a case with a phone.

1. Make a promotion with **Benefit Type** set to **Buy X get Y discounted** and **Trigger** set to **Automatic**. Under **Reward Products** choose **one** product.
2. Open <span class="sidebar-path">Settings → Store Settings</span>, type `CHECKOUT_OFFER_ENABLED` in the search and open it. It is off by default.
3. Turn **Value** on and click **Save**. `PROMOTIONS_ENABLED` must be on too.

To stop showing it, turn the same switch off. The promotion goes on working in the cart.

When the cart holds X and not Y, the summary shows Y with two prices: what it adds to this order, and what it costs on its own. It is never added by itself: the customer presses **Add**.

- **With several such promotions**, one shows: the one with the lowest **Priority** number, and the older of two with the same number. If it cannot be offered to this customer, the next one is tried, up to three in that order. Those whose Y is out of stock are passed over and do not count.
- **Y is not offered** when it does not fit the chosen delivery, when it would not cost less than on its own, or when the cart has a coupon that cannot be used with the order.
- **A promotion with a Per-customer Usage Limit** shows to a guest only once they have typed their email.
- **The name of the promotion is not shown there**, and no "-50%": the law treats this as an offer tied to the order, not as a price reduction.

### Stop a promotion right away

1. Tick its row in the list and choose **Deactivate selected promotions**.
2. The cart refuses it immediately and the storefront updates by itself.

### Duplicate a promotion

Open the promotion and click **Duplicate**. The copy has the same settings and products, "(copy)" in its name, and is inactive. Coupon codes are not copied.

## What an offer says on the product page

"Offers for this product" has a row for each running offer shoppers may be told about that covers the product, at most eight. One the price already includes has no row. The store writes the row by itself, from what a cart with **one** piece of the product gets at the checkout. There is nothing to fill in.

| The offer | What its row says |
|---|---|
| One piece gets it, for example "20% off with SUMMER10" | What one piece costs with it. When the law allows a reduction to be announced, also the lowest price of the 30 days before the reduction, struck through, and the percentage between the two. |
| Another offer gives one piece as much or more, and the two do not combine | "Another offer gives one item as much or more", with no price and no percentage. |
| It asks for more: a second piece, a minimum one piece does not reach, a first order. Or it is a gift, free shipping or an amount off the whole order, or it takes nothing off one piece, such as a free product | An automatic offer: its name, benefit ("-20%", "2+1 free") and conditions. A code: the code, name and conditions; the standard design does not repeat the benefit, so say it in the name. |
| The product cannot be bought now | Its code and its conditions, with no price. |

**Example.** A lamp has cost €12.40 for two months, and today you publish the code `SUMMER10` for 20% off. The row says €9.92, "Lowest price in the 30 days before the reduction" €12.40, and -20%. Had the lamp cost €9.92 on one of those 30 days, the row would say €9.92 alone.

### Why an offer shows its price without a percentage

- **Another offer gives one piece a lower price.** Only the offer with the lowest price everybody can get announces a reduction.
- **The product was as cheap, or cheaper, in the 30 days before.** An earlier offer counts, also one with a public code. So does a better offer that ran beside this one and has ended.
- **You made the offer smaller, or raised the product's price.** It is then a new reduction, and the cheaper price just before counts.
- **The product could be bought for less than 30 days** before the offer, or was unavailable for 30 days or more and came back.
- **The store has no record of when the offer began.** This is so for an offer that already ran when the store began to keep that date. Its next start is recorded.

You cannot turn the percentage on by hand: the store states a percentage only when its own price history supports it, as the EU rule on price reductions asks. The percentage can be smaller than the offer's: it is measured from the earlier price.

## Things to know

- **Two switches.** Promotions work only if your plan includes them and `PROMOTIONS_ENABLED` is on under <span class="sidebar-path">Settings → Store Settings</span> (off by default). While it is off, **Promotions** is in the last group of the menu, **Rarely used or off**, marked **Off**, and you can prepare promotions without shoppers seeing them.
- **New promotions start inactive.** Nothing applies until you tick **Active**.
- **A promotion is switched on only when it is complete.** One for specific products or categories names at least one, a free gift names exactly one gift product, and a coupon promotion has an active code. You can save it without them while it is off. The bulk action that switches promotions on leaves the incomplete ones off and says how many.
- **The storefront updates on its own.** Saving, the bulk activate or deactivate actions, and changes to coupon codes refresh the offers within about ten seconds. A promotion that starts or ends on its dates follows within about five minutes; the cart applies it, or refuses it, from the exact moment. You do not need to clear the cache. An ended offer's row leaves the product page at once.
- **How they combine.** Each product in the cart gets what saves the customer most: one promotion that is not **Stackable**, or all the stackable ones that cover it, added up in **Priority** order (lower number first). So "20% off mugs" and "50% off lamps" are both given in one cart, each on its own product, even when neither is stackable. Between two that save the same, the lower **Priority** number wins.
- **An amount off is given once per order**: a **Fixed amount off**, or a percentage with a **Maximum Discount Amount**. It goes to products that no better promotion holds. Of the amounts off the whole order that are not stackable, an order gets one.
- **What the product page shows.** An automatic percentage with no conditions and no **Maximum Discount Amount** shows in the product's price, whether it covers products, categories or the **Entire order**. No cart charges more than that price. An order-wide one reaches the price of every product it does not exclude a few minutes after you save it. It does not put every product under the **On offer** filter, which lists products with a discount of their own or with a promotion on products or categories. A **Fixed amount off**, or a percentage with a **Maximum Discount Amount**, stays out of the price, because an order gets it once.
- **A minimum also counts products another promotion holds.** **Minimum Subtotal** counts the whole cart; **Minimum Quantity** counts only the pieces of the products the promotion covers.
- **A coupon code is used only when the order costs less with it.** Otherwise the customer is told that the cart already has an equal or better offer.
- **Free shipping and a free gift** are always given beside the rest.
- **Free shipping** does not open a new destination: the shipping option must already be available for the order's country and weight.
- **An automatic free-shipping promotion with a minimum** appears in the cart's free-shipping line, not as a separate "add X more" message. When its minimum is closer than your couriers' **Free Shipping Threshold**, the line counts down to the promotion's minimum instead, so the customer never sees two different amounts. The line shows a progress bar for a promotion's minimum amount and for its minimum quantity of products, as it does for a courier's **Free Shipping Threshold**. See [Shipping providers](/admin/settings/shipping-providers).
- **Gift out of stock.** If the gift product is not available, the order goes through without the gift.
- **Limits count orders.** **Total Usage Limit** and **Per-customer Usage Limit** count orders that got the discount. An order canceled before it was paid does not count, so its use comes back; one that was paid and then canceled still counts.
- **First order and per-customer limits** are checked by account and by checkout email, so a guest who later opens an account does not get the discount twice.
- **Business customers.** Carts with wholesale prices get no promotions unless you turn on `B2B_ALLOW_PROMOTIONS`. See [Customer groups & price lists](/admin/customers/groups-and-price-lists).
- **An offer everybody can use counts as a price of the product.** A percentage off, or an amount off products or categories, that everybody can get on one item counts, with a public code too, and can lower the earlier price of later reductions. An amount off the whole order, free shipping, gifts, buy X get Y, personal or single-use codes, first-order offers and minimums one item does not meet do not.
- **Wholesale customers see no offer prices on these rows.**
- **The name of an offer is not shown beside its price.** A name such as "20% off chargers" announces a percentage of its own, and the row may state only the one measured from the earlier price. The offers page shows the name.
- **An offer leaves the product page at the moment it ends**, also in a page a shopper already has open. When another promotion that is in its price ends first, the row gets its new price at that moment.
- **A Per-customer Usage Limit is written on the row** ("Once per customer"). The page is the same for everybody, so it does not know who has already used it.
- **What shoppers see.** The offers page and the offers panel on a product page show automatic promotions and those with a public code. The product page leaves out the ones its price already holds, so nobody reads them as a second discount. Personal and single-use codes never appear there.
- The discount an order got is recorded in **Promotion Discount** on the **Payment Information** tab and does not change if you edit the promotion later.

## Related

- [Coupon codes](/admin/marketing/coupon-codes)
- [Redemptions](/admin/marketing/redemptions)
- [Gift cards](/admin/marketing/gift-cards)
- [Cache](/admin/settings/cache)
- [Store settings](/admin/settings/store-settings)
