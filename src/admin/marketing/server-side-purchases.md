---
title: Server-side purchase reporting
description: Report purchases to Google Analytics 4 and Google Ads from the server so ad blockers and closed tabs do not lose conversions.
---

# Server-side purchase reporting

<span class="sidebar-path">Settings → Store Profile</span> and <span class="sidebar-path">Settings → Store Settings</span>

When a customer completes an order, your store can report the purchase to Google Analytics 4 and Google Ads directly from the server, alongside the browser tags. A purchase that would otherwise be lost to an ad blocker or a tab closed before the confirmation page loads still reaches Google — only for shoppers who accepted the relevant cookies.

## What you see

On the **Marketing** tab of <span class="sidebar-path">Settings → Store Profile</span>:

| Field | What it is for | Who edits it |
|---|---|---|
| **Google Analytics Tracking ID** | Your GA4 measurement ID (`G-…`). Required for both the browser tag and server-side GA4. | Owner / Admin |
| **Google Analytics API secret** | Your GA4 Measurement Protocol API secret. Stored encrypted and never shown again after saving. | Owner / Admin |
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
   - the numeric ID of your purchase conversion action (in Google Ads: **Goals → Conversions**, the Website action that your browser tag already feeds — digits only, not the conversion label).
4. Once the platform team confirms your account and enters the IDs, you will see them read-only on the **Marketing** tab so you can confirm the connection.
5. Open <span class="sidebar-path">Settings → Store Settings</span> and switch `GOOGLE_ADS_SERVER_PURCHASES_ENABLED` on.

Google matches server-side purchases with the browser tag by order number inside the same website conversion action, so each purchase is counted once.

### Check what was sent

Platform superusers can inspect one row per order in two read-only logs:

- <span class="sidebar-path">System → Audit & Logs → GA4 Event Log</span>
- <span class="sidebar-path">System → Audit & Logs → Google Ads Event Log</span>

Each row shows whether the order is **Pending**, **Sent**, **Skipped** (with the reason, such as missing cookie consent) or **Failed**. Rows are kept for 90 days. Store staff do not see the **System** section; if you need a specific order checked, [contact support](/admin/help/contact-support) with the order number.

## Things to know

- **Offline-payment orders are reported when placed.** Orders paid by cash on delivery, bank transfer or in store are reported to GA4 and Google Ads when the order is placed, not when payment arrives days later, so they match the storefront's confirmation-page tag and are counted once. Online-payment orders are reported when payment is confirmed.
- **Consent is always respected.** Nothing is sent to GA4 unless the shopper accepted analytics cookies, and nothing is sent to Google Ads unless the shopper accepted advertising cookies. For Google Ads, if the shopper had neither an ad click ID nor advertising-data consent for hashed contact details, the order is skipped.
- **Settings off means nothing is sent.** Both `GA4_MEASUREMENT_PROTOCOL_ENABLED` and `GOOGLE_ADS_SERVER_PURCHASES_ENABLED` default to off. Switching them on or off does not affect your storefront's browser tags, which run independently.
- **GA4 72-hour limit.** Google Analytics rejects events older than 72 hours, so an order paid more than 72 hours before the send is skipped.
- **Google Ads 14-day trial.** When a Google Ads account first starts receiving server-side purchases, Google runs a 14-day trial during which the conversions appear in reporting only and are not used for bidding. After 14 days they become biddable automatically.
- **The GA4 API secret is never shown again.** Leave **Google Analytics API secret** empty when editing other fields on the **Marketing** tab to keep the saved secret, or paste a new one to replace it.

## Related

- [Store profile](/admin/settings/store-profile)
- [Store settings](/admin/settings/store-settings)
- [Order source](/admin/sales/order-source)
- [When to contact support](/admin/help/contact-support)
