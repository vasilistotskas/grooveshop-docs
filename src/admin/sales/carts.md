---
title: Carts
description: See what shoppers have in their carts, which carts were left behind, and what the platform cleans up and emails on its own.
---

# Carts

<span class="sidebar-path">Sales → Carts</span>

A cart holds what a shopper has picked before they place the order. This screen is for looking: what people are about to buy, how many carts were left behind, and whether a customer's "my cart is wrong" has a basis.

Signed-in customers have one cart that follows their account. Guests get one per browser.

## What you see

### The list

| Column | What it shows |
|---|---|
| **Owner** | The customer's name and email, or "Guest" and the cart number. |
| **Type** | **User** or **Guest**. |
| **Cart source** | Where the shopper came from when they started the cart. A **-** means the cart is from before 17 October 2026, when the store started recording it, or it never held a product. See [Order source](/admin/sales/order-source). |
| **Activity** | **Active**, or **Abandoned** once untouched for longer than `CART_ABANDONED_HOURS` (24 hours by default). |
| **Items** | Total quantity and number of different products. |
| **Total** | The cart's value now, and the saving when a product is on sale. |
| **Last Activity** | The last time the shopper used the cart, to within a few minutes. |
| **Created At** | When the cart was created. |

### Filters and search

- **Cart Type**: **Authenticated Users**, **Guest Users** or **Abandoned Carts** (the same rule as the **Abandoned** badge).
- **Activity Status**: active within the last `CART_ABANDONED_HOURS` hours, idle for up to 7 days, or idle for 7+ days.
- **Source type** and **Cart source**: where the cart was started.
- **Checkout**: **Checkout started, awaiting payment**.
- Dates, the customer, and a range for **Total Items**.

The search box finds a cart by number, or by the customer's email, username or name.

### The cart page

**Cart Owner**, an **Activity** block with the dates, a **Summary** with the totals, and a **Cart Items** tab with each product, quantity, unit price, total and discount.

A **Unit Price** written as "€10.00 → €12.40" is the price before VAT, then what the shopper pays with VAT and any discount. It is not an old price next to a new one.

## Tasks

### See what a customer has in their cart
1. Search by the customer's email.
2. Open the cart. The **Cart Items** tab shows the products, and **Summary** shows the totals as the store calculates them right now.

### Review abandoned carts
1. In the filters choose **Cart Type → Abandoned Carts**.
2. The **Total** column shows what each cart is worth.

The store can email shoppers about a checkout they left, on its own (see [Cart reminders](#cart-reminders) below). There is no "send a reminder" button here.

### Find shoppers stuck at the card payment
1. In the filters choose **Checkout → Checkout started, awaiting payment**.
2. The list shows the carts whose order is still waiting for its payment. Find the order itself in <span class="sidebar-path">Orders</span> by the customer's email.

### Change when a cart counts as abandoned
1. Open <span class="sidebar-path">Settings → Store Settings</span> and search for `CART_ABANDONED_HOURS`.
2. Enter the number of hours without activity, and save. The **Activity** column and the **Abandoned Carts** filter follow it.

## Cart reminders

A shopper who reaches checkout and leaves without ordering can get an email with what is in their cart. Cart reminders are **off until you set their hours**.

::: warning Check your privacy policy first
**Before you turn reminders on, check your privacy policy.** If you changed its text or wrote it yourself, add the reminders section to it first: see [Your privacy policy](#your-privacy-policy).
:::

### Turn them on

1. Open <span class="sidebar-path">Settings → Store Settings</span> and search for `CHECKOUT_ABANDONMENT_REMINDER_HOURS`.
2. Enter the hours after the checkout visit at which to write, as a list: `[1, 24]` sends one email after an hour and one after a day. Up to five whole numbers from 1 to 168, each larger than the one before.
3. Save. To stop the reminders, enter `[]`.

Until then nothing is recorded about checkout visits, so shoppers who left before you turned them on get nothing.

### Who gets them

| Shopper | Gets reminders when |
|---|---|
| Signed in | They have bought from your store before (paid or received, not cancelled or returned). Subscribing to your newsletter alone is not enough: that consent is to news and offers, not to messages about a cart. |
| Not signed in | They ticked the reminder box at checkout. |

Someone who unsubscribed from these emails, or from all your marketing emails, gets none, ticked box or not. A signed-in customer who [refused marketing emails](/admin/customers/subscriptions) at checkout or sign-up gets none either; a shopper who is not signed in and ticked the reminder box still does, even if they have an account.

### Guests are told of their consent first

Nobody checks the address a guest types at checkout, so it may be somebody else's. The law asks the store to tell that address that consent to email was given, and how to take it back, before it writes anything else. So a guest who ticked the box and left without ordering first gets one email, with the subject **This address was given for cart reminders** and your store's name.

- It says when and on which store's checkout the box was ticked, what the reminders are, how many can follow at most and until when. It has a link that withdraws the consent (the mail program's own unsubscribe button does the same) and a link to your privacy policy. It names no product and sells nothing.
- It leaves between 30 and 90 minutes after the guest was last at checkout. Someone who orders within minutes never gets it.
- **The first reminder waits about 12 hours after it.** This changes what early hours do for guests. The hours below are counted from the visit to checkout. With `[1, 24]` a guest's reminders leave 12½ to 13½ hours and 24 to 25 hours after it. With `[1, 14]` they leave 12½ to 13½ hours and 14 to 15 hours after it. With `[1, 3, 6]` only one goes out, the 6-hour one, 12½ to 13½ hours after it. Only the first reminder waits, so two can arrive close together. Signed-in customers are not affected.
- **The guest gets no more than the email announced.** It says how many reminders can follow and until when. An hour you add to the list later does not reach a guest who already got this email; an hour you remove stops for everybody.
- **A guest who comes back within 7 days** and ticks the box again gets no second email, when the email log shows the first one as **Sent** or **Delivered**, they have not ordered since and your hours are the same. The 12 hours are then counted from that first email, so a reminder can follow sooner.
- You cannot switch it off on its own. It goes out while your store sends reminders, and stops when you turn them off.

It is not sent to:

- a signed-in customer (their reminder rests on an earlier purchase);
- a guest whose address already confirmed one of your newsletters: they have shown it is theirs, and get reminders at your hours;
- an address no reminder could reach anyway, for example because it unsubscribed, or already had its series of reminders in the last 30 days;
- a guest whose cart holds nothing that can still be ordered;
- an address that got three of these emails within 30 days without ordering, because somebody else may be typing it.

If the email does not go out, the store tries again at the next hourly run, for as long as a reminder could still follow it, and no reminder leaves before the email has. If the address itself is refused, the store stops trying and deletes it.

Before a guest's first reminder, the store also checks that the email arrived, as far as your email provider reports it:

- while it is delayed, the reminder waits;
- if it failed, the guest is sent the email again, by the same rules, and the 12 hours start over;
- if it bounced for good or was marked as spam, the store deletes the address and no reminder goes out.

### What the shopper sees

With reminders on, a shopper who is not signed in sees an optional box under the email and phone fields at checkout, not ticked: *"I want the store to email me reminders about my cart if I do not complete my order. I can unsubscribe at any time. Read the Privacy Policy."* Its wording is fixed, because it is the record of their consent. Once ticked it stays ticked, after a reload too, until the shopper unticks it (which withdraws it), orders, or the time for the last reminder has passed. Changing the email address also unticks it: the new address needs a tick of its own.

Each product appears with its main photo; one without a photo shows only its name. The preview and the test email under <span class="sidebar-path">Settings → Emails</span> use up to two of your own active products.

The email explains why it came and lets them unsubscribe. A customer who was signed in is asked by its link to sign in, and then sees their own cart. The link in a guest's email opens the cart it was about:

| The shopper who follows it | What they get |
|---|---|
| Has products in another cart | They keep that cart and the reminded cart's products are added to it, up to the stock. |
| Has an empty cart | They go on with the reminded cart. |
| Is signed in | Their own cart, with the reminded cart's products added to it, up to the stock. |

When the two carts are put together, the reminded one is gone, and a box ticked on it no longer counts. The cart page tells the shopper when products from it were added to the one they had. A link whose cart no longer exists adds nothing.

### Your privacy policy

The platform's privacy text describes cart reminders by itself, and only while your store sends them. If your privacy page still has the platform's text, you have nothing to do. In a language where you changed the text or wrote it yourself, add the section to it once: it then shows while reminders are on and disappears while they are off. You can copy its code from **Platform update to review** on the page (see [Pages](/admin/content/pages#review-a-legal-text-update-from-the-platform)), or:

1. Open <span class="sidebar-path">Content → Pages</span> and the `privacy` page.
2. In the **Body**, open **View → Source code**.
3. Paste this where the section belongs. If your text already has its own part about cart reminders, put it in place of that part.

   ```html
   <div id="checkout-reminders"><p>Filled in automatically: cart reminders.</p></div>
   ```

4. Click **Save** in the code window.
5. Do the same in every language tab, then save the page.

The editor shows only the short note inside. Shoppers never see the note: they see the section on who gets reminders, what is kept and for how long, filled in from your settings. See [Pages](/admin/content/pages).

### Things to know about reminders

- **Ordering ends the reminders.** So does ordering from another device.
- **Only what can still be bought is shown.** A product you withdrew or that is short of stock is left out. If nothing is left, no email goes out.
- **One series per guest address in 30 days**, unless they ordered in between, because somebody can type another person's address.
- **Coupons when two carts are put together** (by a reminder link, or at sign-in): see [Coupon codes](/admin/marketing/coupon-codes#things-to-know).
- **The job runs every hour.** A reminder can leave up to about an hour after its time. One that could not go out within a day of its time is dropped. When you change the list, a time that is before the last reminder a shopper got is skipped. A time you add after it, and that has already passed, can still go out at the next run, within the same day (not to a guest whose [consent email](#guests-are-told-of-their-consent-first) did not announce it).
- **A store that does not want them** can also switch the email off under <span class="sidebar-path">Settings → Emails</span>.

## Things to know

- **Prices in a cart are live.** The unit price is the product's price right now, so a price change shows here at once.
- **Wholesale carts show retail prices here.** Customer-group prices are applied when the store loads the cart for an approved business customer, not on this screen. See [Customer groups & price lists](/admin/customers/groups-and-price-lists).
- **Avoid editing a customer's cart.** The customer is not told about your change. Removing a product you no longer sell is the only edit worth making.
- **A cart holds up to 100 different products.** The quantity of each is not counted. A shopper whose cart is full is told so when they try to add another product, and can still change quantities or remove something to make room. When a shopper signs in and has two carts, or follows a link to another cart, their own keeps its products and takes what fits; they are told once if something was left out.
- **A product you switch off or delete stays in the carts that hold it.** The shopper sees **No longer sold** on its line and its name at the top of the cart. They cannot change its quantity, and once they remove it checkout opens again for what is left in the cart.
- **Guest carts are deleted automatically.** Empty guest carts are deleted after 7 days without activity, and every guest cart after `OLD_GUEST_CART_CLEANUP_DAYS` days (30). Customer carts are never deleted.
- **A cart does not hold stock.** Stock is held only once checkout starts, for a limited time (see [Orders](/admin/sales/orders#what-happens-automatically)). While another shopper's checkout holds some of the stock, a cart that asks for more than it can have says how many that is, or **Not available right now** when it is none. The same words show when you have none left. The pieces held by the shopper's own unpaid order usually do not stand in their way: the new order takes its place. The cart looks again each time the shopper opens it or comes back to the tab, so they can go on once the pieces are free.
- **A cart survives the card payment page.** If a shopper goes to Viva Wallet or Stripe and comes back without paying, the cart is still there. It empties only once the payment succeeds, or straight away for cash on delivery.
- **Hiding the cart.** A store that is not selling yet can hide the cart from its storefront with `CART_ENABLED`. This screen keeps working.
- A separate **Cart Items** screen, not in the menu, lists every cart line. Open it from the [command palette](/admin/getting-started/search-and-command-palette) with **Ctrl+K** (**⌘K** on a Mac).
- **Changing a line's quantity.** On **Cart Items**, select lines and choose **Increase quantity by 1** or **Decrease quantity by 1**. Decreasing stops at 1: a line at quantity 1 stays, and a warning tells you to use **Remove from cart** (Staff, who do not see it, are told that someone whose role may delete cart items has to remove it). Only Owners and Admins see **Remove from cart**, because Staff cannot delete (see [Roles & team](/admin/getting-started/roles-and-team)).

## Related

- [The Cart page in the page builder](/admin/content/page-builder#the-cart-page)
- [Orders](/admin/sales/orders)
- [Order source](/admin/sales/order-source)
- [Products](/admin/catalog/products)
- [Customer groups & price lists](/admin/customers/groups-and-price-lists)
