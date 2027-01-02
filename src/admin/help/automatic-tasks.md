---
title: Automatic tasks
description: What your store does on its own every day (cancellations, alerts, deleting old data) and which setting changes each one.
---

# Automatic tasks

Some work happens on its own, at fixed times: unpaid orders are cancelled, shipments are updated, old data is deleted. Times are Greek time and the platform team sets them. You change the "how much" and the "whether" from your store's settings.

<span class="sidebar-path">Settings → Store Settings</span>

## What you see

Automatic tasks have no screen of their own. You see their result on orders, on shipments and in the emails you or your customers receive. The "Setting" column names the key you change in Store Settings and, in brackets, its starting value.

### Orders and stock

| What happens | When | Setting |
|---|---|---|
| After a failed payment, the shop cancels a pending order if it still awaits online payment. Its stock comes back. | every 15 minutes | `ORDER_AUTO_CANCEL_FAILED_PAYMENT_MINUTES` (30 minutes) |
| An online order that was never paid is cancelled once its payment window has passed. Its stock comes back. | every 15 minutes | `ORDER_ONLINE_PAYMENT_HOLD_MINUTES` (30 minutes), `ORDER_ONLINE_PAYMENT_GRACE_MINUTES` (5 minutes), `ORDER_ONLINE_PAYMENT_MAX_HOLD_MINUTES` (60 minutes) |
| Stock held for a customer at checkout is released if they did not finish the order. | as soon as the time runs out | `STOCK_RESERVATION_TTL_MINUTES` (30 minutes) |
| Shoppers who left checkout without ordering get the [cart reminder](/admin/sales/carts#cart-reminders) emails due. A guest is first sent the [email about their consent](/admin/sales/carts#guests-are-told-of-their-consent-first), unless their address already confirmed one of your newsletters. | every hour | `CHECKOUT_ABANDONMENT_REMINDER_HOURS` (`[]`, off) |
| An order that was delivered and is paid moves to "Completed". The customer gets no email. | every hour | — |
| You get one email, at the **Contact Email**, about active products that are low or out of stock. Each product is listed once, until its stock rises above the threshold again. | every hour | the **Low Stock Threshold** field of each product (10; 0 stops it) |
| Empty guest carts are deleted. | every day 04:00, 7 days after the last change | — |
| Guest carts not opened for a long time are deleted. Registered customers' carts stay. | every day 06:00 | `OLD_GUEST_CART_CLEANUP_DAYS` (30 days) |

Cash on delivery and other offline payments are never cancelled automatically. No unpaid order gets a reminder email.

### Refunds and receipts

| What happens | When | Setting |
|---|---|---|
| Viva Wallet or Stripe is asked about each refund that has had no answer for more than an hour. A refund the provider made is recorded; one it reports failed is released, so its amount can be refunded again. A refund it cannot account for stays open, on the Dashboard as **Refunds with an unknown outcome**, for you to [record its outcome](/admin/sales/refunds-and-disputes#a-refund-s-result-is-unknown). | every hour | — |
| Refunds that waited for another refund to be settled are placed on the receipt. Receipts that waited for a refund are issued, and the credit documents that follow are requested. | every 5 minutes | — |

### Shipping

| What happens | When | Setting or action |
|---|---|---|
| The progress of ACS and BoxNow parcels is updated. | every 15 minutes | — |
| The day's ACS pickup list is issued. | Monday–Friday 16:30 | — |
| A check for waiting voucher requests runs. It sends nothing while the wait is on. Once the wait is over and ACS answers a simple question, it sends one waiting request. The others are sent only after ACS returns a voucher for that one, not when it refuses it. See [ACS Courier](/admin/shipping/acs#voucher-requests-waiting-for-acs). | every 5 minutes | the action **ACS answers again: send one request** |
| You get an email about ACS parcels with no movement for three days. | every day 09:00 | the email can be [switched off](#stop-an-email-to-the-store) |
| The cash-on-delivery money ACS paid out the day before is recorded. The order becomes paid. | every day 02:30 | — |
| You get an email about cash-on-delivery parcels delivered more than ten days ago that ACS has not paid out yet. | every day 03:00 | the email can be [switched off](#stop-an-email-to-the-store) |
| The lists of BoxNow lockers and ACS stations are refreshed. | every day 02:00 and 03:00 | — |

These emails to the store go to the **Contact Email** and the **Owner Email** of the Store Profile.

### Customers, loyalty and gift cards

| What happens | When | Setting |
|---|---|---|
| Loyalty points past their validity expire. Time when Loyalty was off does not count. | every day 03:00 | `LOYALTY_POINTS_EXPIRATION_DAYS` (0; they never expire) |
| A gift card's remaining balance expires on its expiry date. | every day 03:00 | `GIFT_CARD_VALIDITY_DAYS` (1825 days, that is 5 years from issue) |
| A gift card whose delivery date came is sent, and so is a paid card that could not be sent earlier (gift cards were off, or its email failed). Not one whose address has refused it three times in a row. | every day 06:00 | — |
| A [newsletter campaign](/admin/customers/campaigns#schedule-it) you scheduled starts at its time. If it cannot, it becomes a draft again and you get an email. | every minute | — |
| A [newsletter campaign](/admin/customers/campaigns) larger than the day's limit goes on with the next subscribers. | every day after 10:00 | `NEWSLETTER_DAILY_LIMIT` (50 a day; 0 means no limit) |
| The recipient of a gift card with a balance, who was sent the card, gets one reminder before it expires. | every day 06:00 | `GIFT_CARD_EXPIRY_REMINDER_DAYS` (30 days; 0 stops it) |
| A customer whose order was delivered gets one email asking them to review the products they have not reviewed yet, unless they unsubscribed from marketing emails or refused them at checkout or sign-up. Never twice for the same order. | every day 12:00 | `REVIEW_REQUEST_DELAY_DAYS` (8 days after delivery; 0 stops it) |
| A customer who has bought from your store and has not signed in for a long time gets a "We miss you!" email, unless they unsubscribed from it or from all marketing emails, or refused marketing emails at checkout or sign-up. | 1st of the month 06:00 | `INACTIVE_USER_THRESHOLD_DAYS` (60 days), `REENGAGEMENT_EMAIL_MAX_COUNT` (3; 0 stops it), `REENGAGEMENT_EMAIL_COOLDOWN_DAYS` (90 days between two emails) |

While gift cards are off, no card expires and no card or reminder is sent.

### Deleting old data

| What is deleted | When | Setting |
|---|---|---|
| Messages and Feedback (customers' comments about the store), with their attachments. | every day 04:00 | `CONTACT_RETENTION_DAYS` (365 days; 0 keeps them all) |
| The files a customer attached to a message. The message itself stays. | every day 04:00 | `CONTACT_ATTACHMENTS_RETENTION_DAYS` (90 days) |
| Answers to the forms of your pages. Suspected spam nobody handled is deleted after 30 days, or with the other answers if you keep those for fewer days. 0 does not keep it. | every day 04:00 | `FORM_ANSWERS_RETENTION_DAYS` (365 days; 0 keeps all but that spam) |
| Files uploaded to a contact form that was never sent. | every hour | — |
| The file of a customer data export, seven days after it was ready. | every day 03:00 | — |
| Guest Newsletter sign-ups not confirmed within 30 days. | every day 04:00 | — |
| Devices a customer switched notices on for, once that sign-in has ended, or after 180 days in which nothing was sent to them and the notices were not switched on again. | every day 04:00 | — |
| Customer notifications older than a year. | 1st and 15th of the month 06:00 | — |
| The admin history (who added, changed or deleted what), once an entry is two years old. | every day 04:00 | `ADMIN_LOG_RETENTION_DAYS` (730 days; 0 keeps it all) |
| The record of which product suggestions were shown and clicked, after 90 days. | every day 04:00 | — |
| The delivery record of each event sent to Meta, after 90 days. | every day 04:00 | — |
| The tracking details of an ACS or BoxNow parcel, two years after the parcel was delivered, returned or cancelled. | every day 04:00 | — |
| Expired sign-in sessions, the device and address records of sessions that no longer exist, and expired app sign-in tokens. | every Monday 04:00 | — |

### Search

| What happens | When |
|---|---|
| The storefront search is updated again for every product and blog post. | every day 02:00 |
| When a promotion starts or ends, search shows the new price. | within 5 minutes |
| Bing, Yandex, Naver and other search engines are told about the products, blog posts, categories and page builder pages that were added, changed or taken off the store. Nothing is sent when nothing changed. | every 30 minutes, if `INDEXNOW_ENABLED` is on (off) |

## Tasks

### Change a setting

1. Open <span class="sidebar-path">Settings → Store Settings</span>.
2. Type the key in the search box, for example `ORDER_AUTO_CANCEL_FAILED_PAYMENT_MINUTES`.
3. Open the setting, change the value and click **Save**.

The new value applies from the next time the task runs.

### Stop an email to the store

The emails that tell you something needs a person are not store settings. Each one has its own switch on the <span class="sidebar-path">Settings → Emails</span> page, and switching one off stops only that one. Only Owners and Admins see the page.

1. Open <span class="sidebar-path">Settings → Emails</span>.
2. Find the email under **Alerts when something needs a person**.
3. Move its switch to **Off**. The change applies at once, and moving it back to **On** turns the email on again.

Emails your customers or the law need, such as the order confirmation, show **Required** instead of a switch. An email marked **Off:** followed by a reason, for example a feature you have not turned on, is not sent whatever its switch says. The alerts go to the **Contact Email** and the owner's email on the [Store profile](/admin/settings/store-profile); a store with neither gets none of them.

Even with an email off, some of the work stays in **Needs attention** on the [Dashboard](/admin/getting-started/dashboard): ACS parcels that are not moving, cash on delivery you have not received, ACS payouts that match no shipment, ACS voucher requests that got no answer, ACS vouchers that match no order, canceled orders that still hold a payment, and reviews waiting for approval. The other emails are the only warning.

| The email comes when |
|---|
| Once a day, for ACS parcels without movement or without a voucher. |
| ACS delivered a cash-on-delivery parcel and has not paid the money out. |
| ACS paid out money that matches none of your shipments. |
| A voucher request to ACS got no answer, so ACS may already hold a voucher for the order. It comes once for each request with an unknown outcome, so a new request that is also lost brings another. Details in [ACS Courier](/admin/shipping/acs#a-voucher-request-that-got-no-answer). |
| ACS named vouchers on a refused pickup list that match none of your shipments. It comes the first time ACS names each voucher. Details in [ACS Courier](/admin/shipping/acs#vouchers-that-match-no-order). |
| A courier refused to create a shipment, for example because of a wrong address. The order also gets a note. |
| BoxNow sent a parcel update the store could not apply. |
| A payment arrived for an order already canceled, and you have to refund it. |
| A refund through Stripe failed, although the customer had been told it went through. |
| A gift card's payment was disputed, or was refunded or charged back after part of the card had been spent. |
| A gift card did not reach its recipient: the address refuses it, or your email provider could not send it. |
| A newsletter campaign paused by itself before everybody got it. It says why and what to do. |
| A scheduled newsletter campaign did not start at its time, and nobody got it. It says why and what to do. |
| A payment does not match its order. The order is not marked paid. |
| A review is waiting for approval. |

ACS emails are only sent while ACS is an active shipping method of your store.

### Make something happen now

| You want | Where | Button |
|---|---|---|
| The ACS pickup list before 16:30 | <span class="sidebar-path">Shipping → ACS Shipments</span> | **Issue ACS pickup list now** |
| The progress of one ACS parcel | on the shipment's page | **Re-poll ACS tracking** |
| The progress of several ACS parcels | select them in the list | **Re-poll tracking for selected shipments** |
| The list of BoxNow lockers | <span class="sidebar-path">Rarely used or off → Pickup Points → BoxNow Lockers</span> | **Sync lockers from BoxNow API** |

If you need ACS's cash-on-delivery payouts recorded sooner, ask [support](/admin/help/contact-support).

## Things to know

- If an automatic email did not arrive, check its setting first. For the emails to the store that tell you something needs a person, check instead that the **Contact Email** or the owner's email on the [Store profile](/admin/settings/store-profile) is filled in, and that the email is not switched off on <span class="sidebar-path">Settings → Emails</span>.
- You cannot change when the tasks run. If a time does not suit you, talk to [support](/admin/help/contact-support).

## Related

- [Store settings](/admin/settings/store-settings)
- [Orders](/admin/sales/orders)
- [Daily shipping routine](/admin/shipping/daily-routine)
- [ACS Courier](/admin/shipping/acs)
- [BoxNow](/admin/shipping/boxnow)
- [When to contact support](/admin/help/contact-support)
