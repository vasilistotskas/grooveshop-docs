---
title: Server-side purchase reporting
description: Report purchases to Google Analytics 4 and Google Ads, and views, carts and purchases to Meta, from the server so ad blockers and closed tabs do not lose them.
---

# Server-side purchase reporting

<span class="sidebar-path">Settings → Store Profile</span> and <span class="sidebar-path">Settings → Store Settings</span>

When a customer completes an order, your store can report the purchase to Google Analytics 4 and Google Ads directly from the server, alongside the browser tags. A purchase that would otherwise be lost to an ad blocker or a tab closed before the confirmation page loads still reaches Google — only for shoppers who accepted the relevant cookies.

## What you see

On the **Marketing** tab of <span class="sidebar-path">Settings → Store Profile</span>:

| Field | What it is for | Who edits it |
|---|---|---|
| **Google Analytics Tracking ID** | Your GA4 measurement ID (`G-…`). Required for both the browser tag and server-side GA4. | Owner / Admin |
| **Google Analytics API secret** | Your GA4 Measurement Protocol API secret. Stored encrypted and never sent to the storefront. | Owner / Admin |
| **Add this email as a user in Google Ads** | The platform's service account email that you add as a user in Google Ads (shown when configured on the platform). | Read-only |
| **Google Ads Customer ID** | Your Google Ads account's 10-digit customer ID without dashes. | Platform team (read-only for store) |
| **Google Ads Manager Customer ID** | Your manager account's 10-digit customer ID without dashes, if your account is reached through a manager account. | Platform team (read-only for store) |
| **Google Ads Purchase Conversion Action ID** | The numeric ID of the website purchase conversion action that your browser tag already feeds. | Platform team (read-only for store) |

Under <span class="sidebar-path">Settings → Store Settings</span>, two switches turn each integration on or off (both default to off):

- `GA4_MEASUREMENT_PROTOCOL_ENABLED` — server-side Google Analytics 4 purchases.
- `GOOGLE_ADS_SERVER_PURCHASES_ENABLED` — server-side Google Ads purchases.

## Tasks

### Set up server-side Google Analytics 4

1. In Google Analytics, open **Admin → Data streams**, choose your web stream, open **Measurement Protocol API secrets**, click **Create** and copy the secret.
2. In your store admin, open <span class="sidebar-path">Settings → Store Profile</span> and go to the **Marketing** tab.
3. Check that **Google Analytics Tracking ID** holds your GA4 measurement ID (`G-…`).
4. Paste the secret into **Google Analytics API secret** and click **Save**.
5. Open <span class="sidebar-path">Settings → Store Settings</span> and switch `GA4_MEASUREMENT_PROTOCOL_ENABLED` on.

**What figures are sent.** Product values and item prices are sent net of VAT (after line discounts), all VAT (products, shipping and payment-method fee) is sent together as tax, and shipping is sent separately net of VAT. The payment-method fee's net amount is not reported because GA4 has no field for it. The storefront's browser tag reports the exact same figures, and Google counts each order once by its order number.

### Set up server-side Google Ads

1. In your store admin, open <span class="sidebar-path">Settings → Store Profile</span> and go to the **Marketing** tab. Copy the address shown in **Add this email as a user in Google Ads**.
2. In Google Ads, open **Admin → Access and security** and add that email as a user of your Google Ads account. Without this step, Google refuses every order.
3. Send the platform team:
   - your Google Ads customer ID (10 digits, without dashes — shown top right in Google Ads as `123-456-7890`),
   - your manager account's 10-digit customer ID if your account is accessed through a manager account, and
   - the numeric ID of your purchase conversion action (in Google Ads: **Goals → Conversions**, the Website action that your browser tag already feeds — digits only, not the conversion label). It must be an action set up with code, through the Google tag or Google Tag Manager: Google does not combine server-side purchases with a URL-based action or an imported Google Analytics conversion.
4. Once the platform team confirms your account and enters the IDs, you will see them read-only on the **Marketing** tab so you can confirm the connection.
5. Open <span class="sidebar-path">Settings → Store Settings</span> and switch `GOOGLE_ADS_SERVER_PURCHASES_ENABLED` on.

Google matches server-side purchases with the browser tag by order number inside the same website conversion action, so each purchase is counted once.

### Check what was sent

Platform superusers can inspect one row per order in two read-only logs:

- <span class="sidebar-path">System → Audit & Logs → GA4 Event Log</span>
- <span class="sidebar-path">System → Audit & Logs → Google Ads Event Log</span>

Each row shows whether the order is **Pending**, **Sent** (Google received it; Google may still not count a purchase it cannot use), **Skipped** (with the reason, such as missing cookie consent) or **Failed**. Rows are kept for 90 days. Store staff do not see the **System** section; if you need a specific order checked, [contact support](/admin/help/contact-support) with the order number.

## Meta: what the server sends

With `META_CAPI_ENABLED` on, your store also reports events to Meta from the server, beside the Meta Pixel in the shopper's browser. A shopper whose browser blocks the Pixel is still counted, and Meta counts one event where both arrive. Three things are needed on the **Marketing** tab of <span class="sidebar-path">Settings → Store Profile</span> and in <span class="sidebar-path">Settings → Store Settings</span>: the **Meta Pixel ID**, the **Meta CAPI Access Token** and `META_CAPI_ENABLED`.

Nothing goes to Meta for a shopper who has not accepted advertising cookies.

| What the shopper does | Event sent from the server |
|---|---|
| Views a product page | A product view (ViewContent) |
| Adds a product to the cart, or raises its quantity | An add to cart (AddToCart), for the units added |
| Places an order | A checkout start (InitiateCheckout) and, for cash on delivery and other offline payments, the purchase |
| Pays an online order | The purchase (Purchase) |
| Gets a refund | A refund event |
| Creates an account | A registration (CompleteRegistration) |

- **Views and carts carry the price the product page shows.** A wholesale buyer's own price is not sent.
- **What views and carts carry about the shopper.** Their browser, their network (IP) address and Meta's own cookie ids, with which Meta can recognise them, next to the product and its price. Never a name, email or account.
- **Ordering again** from an old order does not send an add to cart from the server. The Pixel in the browser still does.
- **Nothing for you to do** once the three settings are in place. Page views are reported by the Pixel only.

## Things to know

- **Offline-payment orders are reported when placed.** Orders paid by cash on delivery, bank transfer or in store are reported to GA4 and Google Ads when the order is placed, not when payment arrives days later, so they match the storefront's confirmation-page tag and are counted once. Online-payment orders are reported when payment is confirmed.
- **Consent is always respected.** Nothing is sent to GA4 unless the shopper accepted analytics cookies, and nothing is sent to Google Ads unless the shopper accepted advertising cookies. For Google Ads, if the shopper had neither an ad click ID nor advertising-data consent for hashed contact details, the order is skipped.
- **Nothing is sent, and no log row is written, while a part is missing.** Both `GA4_MEASUREMENT_PROTOCOL_ENABLED` and `GOOGLE_ADS_SERVER_PURCHASES_ENABLED` default to off. With a switch on, nothing is sent either while **Google Analytics Tracking ID** or **Google Analytics API secret** is empty (GA4), while the Google Ads IDs are not entered yet (Google Ads), or while the store is suspended. Switching them on or off does not affect your storefront's browser tags, which run independently.
- **GA4 72-hour limit.** Google Analytics only takes events up to 72 hours old, so an order paid more than 72 hours before the send is not sent to GA4 and shows as **Skipped**. Google Ads has no such limit.
- **Google Ads 14-day trial.** For the first 14 days after the server starts reporting to your purchase conversion action, purchases the server reports that your browser tag missed appear in reporting but are not used for bidding, and the server does not change the values the tag reported. After 14 days they become biddable automatically, and for a purchase the tag already reported, the server's value permanently replaces the tag's. The two report the same figures, so the value normally stays the same.
- **Keep the GA4 API secret filled in.** Owners and admins see the saved secret in its field. Saving the **Marketing** tab with **Google Analytics API secret** empty removes the secret, and server-side GA4 stops. Paste a new one to replace it.

## Related

- [Store profile](/admin/settings/store-profile)
- [Store settings](/admin/settings/store-settings)
- [Order source](/admin/sales/order-source)
- [When to contact support](/admin/help/contact-support)
