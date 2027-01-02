---
title: Dashboard
description: What the admin's home page shows for the period you choose, and what work is waiting.
---

# Dashboard

<span class="sidebar-path">Dashboard</span>

The first page after you sign in. It shows how the store did over a period and what is waiting for someone to handle. A section for a feature you do not have, or for a page your role cannot open, is not shown.

## What you see

### Top of the page

A greeting with your name and today's date. On the right you pick the period: **7 days**, **30 days** (the starting choice), **13 weeks** or **12 months**. The **New product** button opens an empty product form.

Every period ends today and is compared with the same length of time just before it. For example, **7 days** is today and the six days before.

### Alerts

They appear under the greeting, only when something needs fixing:

- **Your legal pages need an update**: the platform added a part to its legal documents or rewrote them. Your pages did not change by themselves, because their text is yours. Open each one to see what changed and update your text.
- **Your business's legal details are missing**: the law requires the store to show who is selling. The alert lists what is missing and has a **Fill in details** link.
- **Details needed to issue receipts are missing**: only while myDATA is on. Without the company name, VAT ID and tax office, receipts cannot reach AADE.
- **Set the dispatch point for courier receipts**: only while myDATA is on and ACS or BOX NOW is switched on. A receipt for a courier or locker order must name the place the parcel leaves from, so until all four settings of it (street, number, postcode, city) are filled in, those receipts are issued at shipping without the movement. **Open the dispatch point settings** leads to the settings. See [Set your dispatch point](/admin/sales/movement-receipts#set-your-dispatch-point).
- **Parcels that left while myDATA was unreachable**: parcels that left before myDATA registered their receipt, because myDATA did not answer. The receipt is sent again by itself, with AADE's lost-connection indication, until it is registered, so you do nothing. See [If myDATA does not answer](/admin/sales/movement-receipts#if-mydata-does-not-answer).
- **Receipts of canceled orders not canceled in myDATA**: a receipt of an order canceled before its parcel left that is still waiting, more than 15 minutes later, to be canceled in myDATA. The order's notes say why; if myDATA had refused the receipt, correct it and press **Send receipt to myDATA**. See [If the order is cancelled before the courier collects the parcel](/admin/sales/movement-receipts#if-the-order-is-cancelled-before-the-courier-collects-the-parcel).

Owners and Admins see the two about missing details. Once you fill the details in, the alert goes away. The three myDATA alerts about the dispatch point, parcels that left while myDATA was unreachable, and canceled receipts not canceled are shown to platform staff only.

When a refund needs a person, these appear too. Each lists up to five orders, with links, and an **Open the orders** link to the list. Everyone who can edit orders sees the first three:

- **Refunds with an unknown outcome**: refunds sent to Viva Wallet or Stripe that have had no result for more than an hour. The platform asks the provider about them every hour, and what it cannot settle stays here. Each keeps its money aside until resolved. Check the provider's account, then use **Record refund outcome** on the order. See [A refund's result is unknown](/admin/sales/refunds-and-disputes#a-refund-s-result-is-unknown).
- **Gift card and points refunds left unfinished**: the part of a refund going back onto gift cards and points stopped half-way. Its amount stays aside until it is finished. Press **Return and refund** on the order. For a goodwill refund, **Goodwill amount** is already filled in with the part that stopped; for a refund of products, switch on **Retry the pending refund**. Confirming finishes it. See [Finish a gift card and points refund that stopped](/admin/sales/refunds-and-disputes#finish-a-gift-card-and-points-refund-that-stopped).
- **Receipts waiting for a refund**: orders that have shipped but whose receipt waits for a refund to be settled, each named with the refund it waits for. Resolve that refund, and the receipt is issued on its own. See [A receipt is waiting for a refund](/admin/sales/receipts#a-receipt-is-waiting-for-a-refund).

Everyone who can see credit documents sees the other three, which are for your accountant:

- **A refunded credit document was reversed**: the provider reported a refund failed after its credit document was issued. The money did not reach the customer. **Open the credit documents** leads to the list. See [A refund failed after its credit document](/admin/sales/receipts#a-refund-failed-after-its-credit-document).
- **Refunded money beyond the receipt**: orders refunded more for goods than their receipt holds, so the rest has no credit document.
- **Receipts short of goods the customer kept**: a refund a receipt was issued without failed afterwards, so the receipt needs correcting.

The last two clear when you press **Acknowledge receipt differences** on the order. See [Clear a receipt difference](/admin/sales/receipts#clear-a-receipt-difference). Every other alert goes away by itself once its cause is resolved.

### Headline figures

Four cards for the period. Each shows the change against the previous period and a small line with its trend.

| Card | What it counts |
|---|---|
| **Revenue** | What the orders sent in the period are worth without VAT, shipping and fees included, less the refunds made in the period: the same figure as [Turnover](/admin/sales/turnover). |
| **Orders** | Every order in the period, whatever its status. |
| **Average order** | Revenue divided by the orders sent in the period. Shows **—** if none was sent. |
| **New customers** | New customer accounts. Underneath, how many of the customers who paid ordered again. |

### Sales chart

One bar per day, week or month, depending on the period. Above the chart you choose **Revenue** or **Orders**.

### Needs attention

Work that is waiting. Each row opens its list already filtered to those records. When nothing is waiting, it reads **All caught up: nothing is waiting for you.**

| Row | What it counts |
|---|---|
| **Orders to process** | Orders in **Pending**. |
| **Orders to follow up** | Orders placed `ORDER_FOLLOW_UP_DAYS` or more calendar days ago that are still **Pending**, **Processing** or **Shipped**: the customer is still waiting for the parcel. Also a **Pending** or **Processing** order whose BoxNow parcel was canceled, and an open order whose BoxNow parcel is late and may still arrive, at any age. A card order still waiting for its payment is never counted. |
| **Closed orders to refund** | Canceled, or returned unpaid, and you still hold money of the customer. See [A closed order is still paid](/admin/sales/refunds-and-disputes#a-closed-order-is-still-paid). |
| **Payments to review** | Card payments waiting for your decision, on orders still **Pending** whose payment you have not accepted: an amount that did not match the order's total, or a Viva Wallet payment refunded or disputed before it reached the order. Only you can decide them. See [A payment that does not match its order](/admin/sales/orders#a-payment-that-does-not-match-its-order). |
| **Orders paid twice** | The customer paid more than the order is for: refund it. If the first payment had gone back and a courier then collected cash, first ask the customer whether they kept the goods: if they did, press **The customer kept the goods** on the order's page. See [A customer paid twice](/admin/sales/orders#a-customer-paid-twice). |
| **Lost disputes to settle** | You lost a card dispute and have not said yet whether the goods came back, so the receipt is not credited. See [Settle a lost dispute](/admin/sales/refunds-and-disputes#settle-a-lost-dispute). |
| **Cash on delivery not received** | Orders delivered more than 10 days ago whose cash on delivery has not reached you, from any courier. Above the list you read what to do for each. ACS: ask for the payout, see [ACS Courier](/admin/shipping/acs#cash-on-delivery-that-never-arrived). BoxNow: see [A delivered BoxNow order is still unpaid](/admin/shipping/boxnow#a-delivered-boxnow-order-is-still-unpaid). Another company: record the cash once it comes, see [Another courier company collected the cash](/admin/sales/orders#another-courier-company-collected-the-cash). |
| **ACS voucher requests to check** | Orders whose voucher request to ACS got no answer, so ACS may already hold a voucher for them. Nothing more is sent for these orders until you adopt the voucher, ask again or close the check. An order that no longer needs a voucher stays counted until you close it. See [ACS Courier](/admin/shipping/acs#a-voucher-request-that-got-no-answer). |
| **ACS voucher requests are held** | ACS stopped answering, so the voucher requests of new orders wait instead of being sent. Shown while the hold is closed or requests wait behind it. Nothing is wrong with those orders and you do nothing: they are sent by themselves once ACS answers again. See [ACS Courier](/admin/shipping/acs#voucher-requests-waiting-for-acs). |
| **ACS vouchers matching no order** | Vouchers ACS named on a refused pickup list that match none of your shipments, which you have not yet adopted, deleted at ACS or marked as checked. See [ACS Courier](/admin/shipping/acs#vouchers-that-match-no-order). |
| **Stale ACS shipments** | Parcels with no movement for three days, or orders still without a voucher (the courier's shipping label) one day on. |
| **Running low on stock** | Active products that are **Low stock**: in stock, but at or below their own **Low Stock Threshold**. A product with a threshold of 0 is never counted. |
| **Receipts rejected by myDATA** | Receipts to correct and send again. |
| **Returned parcels to check in myDATA** | Return receipts myDATA refused, or still open. See [When a parcel comes back undelivered](/admin/sales/movement-receipts#when-a-parcel-comes-back-undelivered). |
| **Returned parcels not recorded in myDATA** | Parcels that came back with no return receipt, and parcels sent back that the courier has not reported as arrived after 10 days; check you have each and record it from its order. |
| **Sales without a receipt** | Orders whose receipt you canceled in myDATA [without issuing another](/admin/sales/receipts#issue-another-receipt-after-a-cancellation), or whose [customer had kept the goods](/admin/sales/refunds-and-disputes#the-customer-kept-the-goods) and that have no receipt since, or whose first receipt could not be issued after every try; press **Issue receipt (myDATA)** on each. |
| **Reviews to approve** | Reviews customers cannot see yet. |
| **Blog comments to approve** | Comments readers cannot see yet. |
| **New messages** | Contact-form messages from the last 7 days. |
| **Form answers to look at** | Answers sent through the forms of your pages that nobody has marked as handled. |
| **Form answers held as spam** | Suspected spam that nobody has marked as handled. It is not emailed, and is deleted after 30 days, or with the other answers if you keep those for fewer days. |
| **Business accounts to verify** | Business-customer applications waiting for review. |

A row appears only when it has something to count and you can open its list.

### The other cards

- **Latest orders**: the six most recent, whatever the period.
- **Best sellers**: the five products with the most units sent in the period, minus those returned.
- **Checkout funnel**: how many carts started, how many became orders and how many were paid.
- **Where orders come from**: the five biggest order sources, and the rest together as **Other**. See [Order source](/admin/sales/order-source).
- **Store search**: how many searches were made, how many found nothing, and the lists **Found nothing** and **Top searches**.

## Tasks

### See another period

Click **7 days**, **30 days**, **13 weeks** or **12 months**. Every period figure changes. **Latest orders** and **Needs attention** stay the same.

### Clear what is waiting

Click a row in **Needs attention**. Once you have dealt with its records, the row goes away.

### Improve search

Look at the **Found nothing** list. For each word customers search without a result, add the product they want, or put the word in the right product's name.

## Things to know

- Revenue counts an order on the day it was sent, whatever the payment method, so a cash-on-delivery order counts when the parcel ships, not when the courier pays you. A day that is over only changes when a refund is made. See [Turnover](/admin/sales/turnover) for the full rule.
- Order figures update as soon as an order changes, and new customers within 5 minutes. **Store search** and the carts in **Checkout funnel** update within 15 minutes.
- Guest orders (no account) do not count towards customers who ordered again.

## Related

- [Welcome](/admin/)
- [Orders](/admin/sales/orders)
- [Reviews](/admin/catalog/reviews)
- [Messages & feedback](/admin/customers/messages-and-feedback)
- [Search & command palette](/admin/getting-started/search-and-command-palette)
