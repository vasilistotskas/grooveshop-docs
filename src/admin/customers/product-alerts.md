---
title: Product alerts
description: The "back in stock" and "price drop" alerts your customers request for a product, what email they get, how to offer price-drop alerts on a product, and how an alert is removed.
---

# Product alerts

A customer can ask you to send them one email when a sold-out product is back, or when its price drops to an amount they choose. This page explains where these options appear and what you do.

Alerts have no screen of their own in the admin. The only per-product setting is under <span class="sidebar-path">Catalog → Products</span>.

## What you see

On the store, the customer sees:

| Alert | Where it appears | When the email goes out |
|---|---|---|
| **Back in stock** | A **Notify me** button on the page of a sold-out product, and a small **Notify me** button with a bell on its card in product lists, in the place of the buy button (on a phone, the bell alone). For a signed-in customer who already has the alert on, the card's button reads **Alert on** (on a phone, a ringing bell). Visitors who are not signed in always see **Notify me**. | When the product's stock goes from zero to more than zero. |
| **Price drop** | A **Price-drop alert** button on the product page, only if you have switched it on for that product. | When the final price falls to the price the customer chose, or lower. |

In the window that opens, the customer enters their email. If they are signed in, their account email is used. For a price drop they also enter a **Target price**, which must be below today's price.

A signed-in customer's alert is on at once. A visitor's is not: they are told to check their inbox, and the alert starts only when they open the email and press **Confirm alert** on the page it links to. The link works for a week. An alert never confirmed is deleted after that. Confirming also turns this kind of alert email back on for that address, if its owner had unsubscribed from it.

Each alert sends **one** email and then switches itself off. After that the customer can ask for it again.

## Tasks

### Offer price-drop alerts on a product

Price-drop alerts are off on every new product. Switch them on only where you plan to lower the price.

1. Open the product under <span class="sidebar-path">Catalog → Products</span>.
2. On the **Customer Alerts** tab, tick **Price-drop Alerts Enabled**.
3. Click **Save**.

If you untick it later, customers cannot request new alerts. Alerts already requested stay active.

### Remove an alert on request

1. If the customer has an account, they sign in, open the product and click the alert button again. For a back-in-stock alert, the button on the product's card works too. They see the alert is active and click **Turn the alert off**.
2. If they requested it as a visitor, with only an email, ask the platform team to remove it. Send the email and the product. See [When to contact support](/admin/help/contact-support).

## Things to know

- **What counts as a price drop:** the price the customer pays for the product, with its discount, VAT and any automatic promotion that applies without conditions. The alert starts when you change the price, discount or VAT rate on the product. A promotion that starts does not start it.
- **What the email says:** the new price and the customer's target. It adds the lowest price of the 30 days before the reduction when the store may show a struck-through price for the product, and says so if the price includes an offer.
- **While the product is not on sale, no alert is sent.** Alerts wait and go out when it returns to sale, if they are due then.
- **To switch all alerts off**, turn off the `PRODUCT_ALERTS_ENABLED` setting under <span class="sidebar-path">Settings → Store Settings</span>. It is on from the start. While it is off, the buttons leave the store and no email is sent.
- **Email language:** a customer with an account gets it in the language they chose. A visitor gets it in the language they were browsing in when they asked, or the store's default language if that is not one the store serves.
- **[Favourites](/admin/customers/favourites) are a different thing.** A customer with a product in their favourites sees a notification in their account, not an email.
- **When a customer deletes their account**, the alerts on their account are deleted too, and so are those they asked for as a visitor with one of the account's verified email addresses. Alerts are included in their [data export](/admin/customers/data-exports).

## Related

- [Favourites](/admin/customers/favourites)
- [Products](/admin/catalog/products)
- [Emails](/admin/settings/emails)
- [When to contact support](/admin/help/contact-support)
