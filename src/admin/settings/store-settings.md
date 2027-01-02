---
title: Store settings
description: How to change one of the store's operating settings, how to switch a feature on, and what each setting does, by subject, with the value it starts with.
---

# Store settings

<span class="sidebar-path">Settings → Store Settings</span>

These are the store's operating settings: feature switches, limits, legal details, alert emails. Admins and Owners can change them.

## What you see

The settings are in groups by subject, such as **Orders and checkout** or **Shipping and returns**, with the number of settings beside each. Click a subject to open it.

Each setting shows its name, what its value is now in plain words (**On**, **24 hours**, **Not set**) and one or two sentences on what it does. The small code under it, such as `DISPATCH_CUTOFF`, is the setting's fixed code: this guide uses it to name a setting, whatever the language of your admin.

A setting's own page has the same text and one box, **Value**. Under the box you see the value it had at the start. Settings that take only certain values show them as a list to choose from, and settings written as text in braces (JSON) show an example to copy, under **Write it like this:**.

## Tasks

### Change a setting

1. Open <span class="sidebar-path">Settings → Store Settings</span>.
2. Open its subject, or type a word in the search: "shipping", "reviews", or a code such as `DISPATCH_CUTOFF`. The search looks in the names, the explanations, the subjects and the codes, in Greek and in English, and ignores capitals and accents. Greek typed in Latin letters works too: "metaforika" finds what «μεταφορικά» finds.
3. Click the setting, change **Value** and click **Save**.

You can also find a setting from any page with **Ctrl+K** (**⌘K** on a Mac): type a word and pick it.

If the setting does not accept the value, a message says so under the box and nothing changes.

### Switch a feature on

Several features need two things: your plan must include them, and you switch their setting on yourself.

1. Open **Rarely used or off**, the last group of the sidebar. If the feature is there marked **Off**, your plan includes it. If it is nowhere in the sidebar, ask the platform team.
2. Prepare what it needs (tiers, coupons, price lists). Its pages work normally while it is **Off**.
3. Open the feature's setting from the table below, turn **Value** on and click **Save**. The feature then moves to its own place in the sidebar.

| Feature | Its place while it is on | Setting |
|---|---|---|
| Loyalty | <span class="sidebar-path">Customers → Loyalty</span> | `LOYALTY_ENABLED` |
| Wholesale | <span class="sidebar-path">Customers → Wholesale</span> | `B2B_WHOLESALE_ENABLED` |
| Promotions and coupons | <span class="sidebar-path">Marketing → Promotions</span> | `PROMOTIONS_ENABLED` |
| Gift cards | <span class="sidebar-path">Marketing → Gift Cards</span> | `GIFT_CARDS_ENABLED` |
| Product suggestions | <span class="sidebar-path">Marketing → Recommendations</span> | `PRODUCT_SUGGESTIONS_ENABLED` |

The Blog has no setting of yours: it appears when your plan includes it.

### Turn reviews off across the store

1. Open the setting `PRODUCT_REVIEWS_ENABLED`.
2. Turn **Value** off and click **Save**.

Reviews leave the product pages, the review form goes, and so do the stars on product cards. If you have no reviews, **Reviews** also leaves the admin sidebar; if you have, it moves to **Rarely used or off**, marked **Off**. The reviews you already have stay and show again as soon as you switch it back on.

### Add an announcement bar

The announcement bar is a line above the store's header. Open the setting `ANNOUNCEMENT_BAR`, copy the example its page shows into **Value** and change it:

```json
{
  "enabled": true,
  "text": "Δωρεάν μεταφορικά για αγορές άνω των 50 €",
  "shortText": "Δωρεάν μεταφορικά άνω των 50 €",
  "code": "AUTUMN10",
  "link": "/products",
  "color": "primary",
  "dismissible": true,
  "id": "autumn",
  "i18n": { "en": { "text": "Free shipping on orders over €50" } }
}
```

- `text`: the message, up to 200 characters, in the store's main language. `shortText` (up to 80) shows on phones.
- `code`: an optional coupon code, one word of up to 40 characters, the same in every language.
- `link`: optional, a store page (starts with `/`) or an address starting with `https://`.
- `icon`: optional, an icon name starting with `i-`, for example `i-lucide-truck`.
- `color`: one of `primary`, `secondary`, `neutral`, `info`, `success`, `warning`, `error`.
- `dismissible`: whether the visitor can close it. Change the `id` to show the bar again to those who closed it.
- `i18n`: the text in another language.

In a store with its own design the bar is a pale tint of the accent colour, with the icon first. When the full `text` starts with the `shortText`, that opening part is drawn in bold, and a phone shows the `shortText` alone, as a link when there is a `link`. The `link` also appears after the sentence as its own **Details** link. Set a `color` and the bar is filled with that colour instead of the tint.

To remove it, set `enabled` to `false`.

### Put live amounts in the announcement

Write `{freeShippingThreshold}` or `{dispatchCutoff}` in `text`, `shortText` or any language's text, and the store fills in the current value every time the bar is shown:

- `{freeShippingThreshold}`: the lowest **Free Shipping Threshold** among the active rates of the country checkout picks first (the first, in the platform's order of countries, with an active rate), in your [shipping zones](/admin/settings/shipping-zones), written as an amount in euros. It is the same amount the product page quotes for free shipping.
- `{dispatchCutoff}`: the `DISPATCH_CUTOFF` time, for example `15:00`.

An example with live amounts:

```json
{
  "enabled": true,
  "text": "Δωρεάν μεταφορικά από {freeShippingThreshold} · Παραγγελίες έως {dispatchCutoff} φεύγουν την ίδια εργάσιμη",
  "shortText": "Δωρεάν μεταφορικά από {freeShippingThreshold}"
}
```

The amount follows your shipping rates, so the bar never goes out of date. It is the lowest threshold among them: when your rates differ by country or by weight, some carts need a higher amount, so word the sentence as "from", as the example does.

When `text` or `shortText` in the visitor's language names a value the store does not have (no free-shipping threshold on any active rate of that country, or `DISPATCH_CUTOFF` empty), the bar is not shown in that language at all, on any screen, rather than shown with a gap. Any other word in braces is shown as you typed it.

### Tell search engines about new and changed pages

Search engines such as Bing, Yandex and Naver learn about a changed page by visiting your store, which can take days. Switch this on and the store tells them itself.

1. Open the setting `INDEXNOW_ENABLED`.
2. Turn **Value** on and click **Save**.

From then on the store collects the pages that were added, changed, renamed or taken off the store: products, blog posts, product and blog categories, and the pages you build in the page builder. Every half hour it sends the search engines one message with their addresses, in every language the store is available in. Only pages your customers can open are announced: products that are **Active**, blog posts and pages that are published, and product categories that are active together with every category above them; a draft is never mentioned. A page you remove from the store is announced too, so the search engines drop it sooner, and a page you rename is announced under both its old and its new address. Nothing else is needed from you. Google does not take part in this, and a search engine may still decide not to visit a page. The setting is off until you switch it on. A scheduled post is announced in the first message after it goes live on the store, which happens within about a minute of its date.

### Open links to other sites in a new tab

1. Open the setting `EXTERNAL_LINKS_NEW_TAB_ENABLED`.
2. Turn **Value** on and click **Save**.

From then on, every link in your texts that leads to another site opens in a new tab: in blog posts, product and category descriptions, author bios, pages and the text sections of the page builder. The setting does not change a link to your own store, whether it is written with your store's domain (with or without `www.`) or as a path such as `/products`, nor a link to the addresses your store serves its images and files from. A link you set to open in a new window in the editor keeps doing so either way. The setting is off until you switch it on.

### Set the same-day dispatch time

1. Open the setting `DISPATCH_CUTOFF`.
2. Enter the time as HH:MM, for example `14:00`. The default is `15:00`.

An order placed before this time on a working day ships the same day. After it, or on a weekend or public holiday, it ships the next working day. The estimated delivery date (on the product page and on each new order) and the "order before…" line on the store come from this. The date needs **Delivery Days (max)** on the shipping rate: a rate without it gives the order no date. Empty means every order on a working day ships that day.

### Run the store without customer accounts

For a store that sells to guests only, or presents its work and sells nothing.

1. Open the setting `CUSTOMER_ACCOUNTS_ENABLED`.
2. Turn **Value** off and click **Save**.

From then on nobody can sign up or sign in on the store. The sign-in and sign-up pages, password reset, sign-in with Google or Facebook, the account pages and linking an AI assistant to an account are gone, and the store shows no sign-in button. A customer who was signed in is signed out on their next visit.

What needs an account goes off with it: favourites, reviews (with the stars on product cards), blog comments and likes, notices on customers' devices, loyalty and wholesale. Their own settings keep their values, so when you switch accounts back on, each one comes back as you left it, and customers sign in again with their existing accounts.

Guests still check out, and the links in their order emails open the order without a sign-in. That link works for 14 days after the order (the default), so a delivery email sent after that no longer opens it: send the customer their order details yourself if they ask. A link already sent in an order email before you switched accounts off still points to the customer's account page, which a store without accounts no longer serves, and a sent email cannot be changed: be ready to help those customers too. The newsletter form, product alerts and the contact form keep working. Your customers' details, orders and addresses are kept. You and your team sign in to the admin as before.

## Settings by subject

The subjects are in the order of the page, and each table is in the order of its subject. The last column is the value a new store starts with; the setting's own page shows it too. Amounts are in euros.

### Store and contact

| Setting | What it does | At the start |
|---|---|---|
| **Product catalogue**<br>`CATALOGUE_ENABLED` | Shows your products, their categories and the product search. Off, visitors find none of them, and the cart, favourites, gift cards, product alerts and suggestions are off too. | On |
| **Cart and new orders**<br>`CART_ENABLED` | Lets visitors put products in a cart and order. Off, the products can still be seen but nobody can order; the orders you already have stay as they are. | On |
| **Customer accounts**<br>`CUSTOMER_ACCOUNTS_ENABLED` | Lets customers sign up and sign in. Off, everybody orders as a guest, signed-in customers are signed out, and favourites, reviews, blog comments, loyalty and wholesale are off too; no customer data is deleted. See [Run the store without customer accounts](#run-the-store-without-customer-accounts). | On |
| **Sign-in with Google, Facebook and others**<br>`SOCIAL_LOGIN_PROVIDERS` | Which outside accounts a customer can sign in with. A star means every one the platform offers, and an empty list means none. | All available |
| **Web push notifications**<br>`WEB_PUSH_ENABLED` | Signed-in customers can ask for notices on their own device about their orders, parcels and favourites back in stock. Never offers. Needs customer accounts. See [Notices on the customer's own device](/admin/customers/notifications#notices-on-the-customer-s-own-device). | Off |
| **Contact email, if the profile has none**<br>`CONTACT_EMAIL` | Where contact form messages and replies to your emails go when the Store Profile has no contact email. If the profile has one, that is used and this changes nothing. See [Set the contact email](/admin/settings/store-profile#set-the-contact-email). | Not set |
| **Opening hours**<br>`BUSINESS_HOURS` | The hours you are open each day, in 24-hour time; all seven days are needed, and null means closed that day. Visitors see them on the contact page, with an open or closed sign in the footer, and Google reads them; empty shows no hours. | Not set |
| **Shops and offices**<br>`STORE_OFFICES` | The addresses and phone numbers customers can visit or call, up to 10. They appear in the footer and on the contact page; the registered address on your receipts is a separate setting. Each needs at least a name (`label`) and a street (`street`). | Not set |
| **Map position: latitude**<br>`STORE_GEO_LAT` | The first of the two numbers of your place on the map, for example 40.565129. With the longitude it puts the pin on your store's map and tells Google where you are; empty shows no place. | Not set |
| **Map position: longitude**<br>`STORE_GEO_LNG` | The second of the two numbers of your place on the map, for example 22.119096. It works only together with the latitude. | Not set |
| **Feedback page**<br>`FEEDBACK_ENABLED` | A page where visitors tell you what they think of the store. Off, the page is gone; what you have already received stays. | On |
| **Files on the contact form**<br>`CONTACT_ATTACHMENTS_ENABLED` | Lets anybody, without signing in, attach files to a message on the contact form. The files get no public address: only your team can open them, from the message in the admin. See [Messages & feedback](/admin/customers/messages-and-feedback). | Off |
| **Files per message**<br>`CONTACT_ATTACHMENTS_MAX_COUNT` | How many files one contact message can carry, from 1 to 20. More than that are refused. | 3 files |
| **Largest file on the contact form**<br>`CONTACT_ATTACHMENTS_MAX_MB` | How big each file can be, from 1 to 25 MB. A bigger file is refused; a number above 25 counts as 25. | 10 MB |
| **Kinds of files on the contact form**<br>`CONTACT_ATTACHMENTS_TYPES` | Which kinds of files are accepted, separated by commas: application/pdf, image/jpeg, image/png, application/zip or image/vnd.dwg. The store looks inside the file, not at its name, and refuses every other kind. | application/pdf |

### How the store looks

| Setting | What it does | At the start |
|---|---|---|
| **Announcement bar**<br>`ANNOUNCEMENT_BAR` | One line above the header on every page, for example for free shipping; enabled set to false hides it. Change the id to show it again to visitors who closed it. See [Add an announcement bar](#add-an-announcement-bar). | Not set |
| **Picture beside the sign-in form**<br>`AUTH_PANEL` | The photo and the line of text next to the sign-in and sign-up forms. Without a photo, the standard design shows a plain panel with the logo and the line; a store with its own design may show none. | Not set |
| **EU funding strip (ΕΣΠΑ)**<br>`FUNDING_BANNER` | The logos of an EU or ΕΣΠΑ programme at the very top of every page, with a link to the page about it. Enabled set to false hides it; while it is true, the image with its width and height in pixels, its description (alt) and the link are required. | Off |
| **Tab bar on phones**<br>`MOBILE_BOTTOM_NAV_ENABLED` | The bar with home, search and cart at the bottom of the screen on phones. Off, visitors use the menu at the top. Which tabs it has depends on the store's design, and a tab shows only while its feature is on. See [Page builder](/admin/content/page-builder#the-header-the-phone-menu-and-the-tab-bar). | On |
| **Buy button that stays on screen**<br>`STICKY_ADD_TO_CART_ENABLED` | A small bar with the add to cart button that appears on a product page once the main button has scrolled away. | On |
| **Suggestions in the cart panel**<br>`CART_DRAWER_SUGGESTIONS_ENABLED` | Up to two suggested products in the panel that opens when something is added to the cart. They appear only while product suggestions are on; the cart page is not affected. | On |
| **Recently viewed products**<br>`RECENTLY_VIEWED_ENABLED` | A row on the home page with the products a visitor looked at before. Only visitors who accepted personalisation in the cookie choices see it. A store with no cookie banner does not show it. The recent searches follow the same rule. | On |
| **Delivery, payment and returns box**<br>`PRODUCT_ASSURANCES_ENABLED` | The box under the buy button with the delivery time, shipping cost, payment methods and return period. A line without information in your settings is left out. | On |
| **Links to other sites open in a new tab**<br>`EXTERNAL_LINKS_NEW_TAB_ENABLED` | Every link in your texts that leads to another site opens in a new tab. Links to your own pages keep what you chose in the editor. See [Open links to other sites in a new tab](#open-links-to-other-sites-in-a-new-tab). | Off |

### Products and reviews

| Setting | What it does | At the start |
|---|---|---|
| **Product reviews**<br>`PRODUCT_REVIEWS_ENABLED` | Reviews and stars on the product pages, and the form to write one. Off, they are hidden everywhere; the reviews you have are kept and come back when you turn it on. See [Turn reviews off across the store](#turn-reviews-off-across-the-store). | On |
| **Only buyers write reviews**<br>`PRODUCT_REVIEWS_PURCHASE_REQUIRED` | A customer can review only a product they bought. Off, every signed-in customer can; a buyer's review keeps its verified purchase mark either way. | On |
| **My reviews page**<br>`ACCOUNT_REVIEWS_ENABLED` | The page in a customer's account that lists the reviews they wrote. Off, only that page goes; the reviews on the product pages stay. | On |
| **Favourites**<br>`FAVOURITES_ENABLED` | The hearts on products and the favourites page in the customer's account, with a note there when a favourite drops in price or is back in stock. Off, all of these go. No email is sent for these: emails are the [Product alerts](/admin/customers/product-alerts). | On |
| **Email when back in stock or cheaper**<br>`PRODUCT_ALERTS_ENABLED` | Lets a visitor ask for an email when a product is back in stock or its price drops. Off, nobody can ask and no such email is sent. See [Product alerts](/admin/customers/product-alerts). | On |
| **Price history**<br>`PRICE_HISTORY_ENABLED` | A button on the product page that shows how the price changed over time, with its lowest and highest. It shows only prices your store has already published. | On |
| **Product suggestions**<br>`PRODUCT_SUGGESTIONS_ENABLED` | Rows of suggested products on the product page, in the cart and where something is out of stock. Your plan must include them too. See [Recommendations](/admin/marketing/recommendations). | Off |

### Orders and checkout

| Setting | What it does | At the start |
|---|---|---|
| **Stock kept during checkout**<br>`STOCK_RESERVATION_TTL_MINUTES` | How long the products of a customer who is checking out are kept for them. After that other customers can buy them again; at least 1. | 30 minutes |
| **Time to pay online**<br>`ORDER_ONLINE_PAYMENT_HOLD_MINUTES` | How long a customer has to pay an online order, and how long its stock is kept meanwhile; then the order is canceled and the stock is free again. From 30 to 1092. It never exceeds the longest time to pay; raise that one first. Raise it if customers often pay late, for example from a bank app; lower it if unpaid orders keep stock from others. | 30 minutes |
| **Longest time to pay, with retries**<br>`ORDER_ONLINE_PAYMENT_MAX_HOLD_MINUTES` | The longest an unpaid online order can keep its stock, counted from when it was placed, also when the customer tries to pay again; after it the customer orders again. From 31 to 1092, and not less than the time to pay online. | 60 minutes |
| **Extra wait before canceling an unpaid order**<br>`ORDER_ONLINE_PAYMENT_GRACE_MINUTES` | How long the store still waits for a payment confirmation after the time to pay has ended, from 0 to 60. If a payment arrives after the cancel, you must give the money back. Leave it as it is. | 5 minutes |
| **Cancel after a failed payment**<br>`ORDER_AUTO_CANCEL_FAILED_PAYMENT_MINUTES` | How long after a failed online payment the shop checks whether to cancel the order and free its stock. The customer can retry while the payment window is open. Switching to cash on delivery or bank transfer prevents this cancellation. | 30 minutes |
| **Unpaid online orders per customer**<br>`ORDER_MAX_UNPAID_ONLINE_ORDERS` | How many online orders one customer can have waiting for payment at the same time, since each one keeps stock. Past it they must pay or cancel one, or choose another way to pay; 0 means no limit. | 5 orders |
| **Orders that are taking too long**<br>`ORDER_FOLLOW_UP_DAYS` | After how many days without delivery an order is marked for follow-up, on the dashboard and in the order list. Unpaid online orders are left out. With 0 no order is marked for its days; one whose BOX NOW parcel was canceled or is late is always marked. See [Orders to follow up](/admin/sales/orders#orders-to-follow-up). | 7 days |
| **When a cart counts as abandoned**<br>`CART_ABANDONED_HOURS` | After how many hours without a change a cart is listed with the abandoned carts, in the Carts list. It sends no email and deletes nothing. | 24 hours |
| **Invoice at checkout**<br>`B2B_INVOICING_ENABLED` | Lets a customer ask for an invoice instead of a receipt, giving a VAT number, company name, tax office and activity. The platform does not issue invoices: you issue them in AADE's timologio or with your provider. Off, every order gets a receipt. | On |

Low stock is not a setting here. The low-stock email (checked every hour) uses each product's own **Low Stock Threshold**, set on [Products](/admin/catalog/products). The number beside **Products** in the sidebar and **Running low on stock** on the [Dashboard](/admin/getting-started/dashboard) count active products that are at or below their own threshold and still have at least 1 unit. A threshold of 0 keeps a product out of both.

### Shipping and returns

Shipping costs, free-shipping thresholds and countries are not here. They are the rates of your shipping zones: see [Shipping zones](/admin/settings/shipping-zones).

| Setting | What it does | At the start |
|---|---|---|
| **Last hour for same-day dispatch**<br>`DISPATCH_CUTOFF` | An order placed before this time on a working day leaves the same day; a later one leaves the next working day. It sets the delivery date customers see. Write it like 15:00; empty means every working-day order leaves that day. See [Set the same-day dispatch time](#set-the-same-day-dispatch-time). | 15:00 |
| **Live shipping cost from ACS**<br>`ACS_DYNAMIC_PRICING_ENABLED` | Asks ACS for the shipping cost of each order at checkout. If ACS does not answer, and while this is off, the customer pays the cost in your shipping zones. | Off |
| **A downloaded ACS voucher counts as printed**<br>`ACS_SINGLE_DOWNLOAD_MARKS_PRINTED` | When your team downloads one ACS voucher, it is marked as printed. Turn it off if you download vouchers first and print them later: then only printing many labels together marks them. A customer's own download never marks it. See [ACS Courier](/admin/shipping/acs#print-the-labels). | On |
| **BOX NOW locker size**<br>`BOXNOW_DEFAULT_COMPARTMENT_SIZE` | The locker size booked when no product in the parcel has its length, width and height. If only some have them, it is the smallest size that can be booked; if all do, the size comes from them. | Small locker |
| **Days to return a product**<br>`RETURN_WINDOW_DAYS` | How many days after delivery a customer can return a product, up to 365; keep it the same as the text of your returns page, since Google is told this number. More than 14 also lengthens the legal withdrawal period, only for orders placed from then on; 0 states no period, and the 14 days of the law still hold. At 0 Google gets only the link to that page. Orders placed before 15 December 2026 took the value it had on that day (see [Withdrawals](/admin/sales/withdrawals)). | Not stated |
| **Who pays for a return**<br>`RETURN_FEES` | Who pays the shipping when a product is sent back. Customers read it in the order emails and Google in your return policy; keep it the same as the text of your returns page. | Not stated |

### Business details

Fill these in **before the first receipt**. They are printed on every receipt and shown at the bottom of the store.

| Setting | What it does | At the start |
|---|---|---|
| **Legal company name**<br>`INVOICE_SELLER_NAME` | The full legal name of your business. It is printed on every receipt and shown on the store, and the law requires both. | Not set |
| **Trading name**<br>`INVOICE_SELLER_DISTINCTIVE_TITLE` | The name you trade under, if it is not the legal one. Receipts print it under the legal name and the store shows it in its place; empty, the legal name is used everywhere. | Not set |
| **Legal form**<br>`INVOICE_SELLER_LEGAL_FORM` | For example sole trader, ΟΕ, ΙΚΕ or ΑΕ. The law requires it on the store. | Not set |
| **VAT number (ΑΦΜ)**<br>`INVOICE_SELLER_VAT_ID` | The tax number of your business. The law requires it on every receipt and on the store, and without it no receipt can be sent to myDATA. | Not set |
| **Tax office (ΔΟΥ)**<br>`INVOICE_SELLER_TAX_OFFICE` | The tax office your business belongs to. The law requires it on every receipt. | Not set |
| **Business registry number (ΓΕΜΗ)**<br>`INVOICE_SELLER_REGISTRATION_NUMBER` | Your number in the business registry. It is printed on every receipt, and the law requires it on the store. | Not set |
| **Business activity**<br>`INVOICE_SELLER_BUSINESS_ACTIVITY` | What your business does, as the tax office has it. It is printed on every receipt. | Not set |
| **Registered address: street and number**<br>`INVOICE_SELLER_ADDRESS_LINE_1` | The street and number of your registered address. It is printed on every receipt and shown on the store. | Not set |
| **Registered address: floor or building**<br>`INVOICE_SELLER_ADDRESS_LINE_2` | Anything more your registered address needs, such as the floor. Leave it empty if there is nothing to add. | Not set |
| **Registered address: city**<br>`INVOICE_SELLER_CITY` | The city of your registered address, on the receipts and on the store. | Not set |
| **Registered address: postcode**<br>`INVOICE_SELLER_POSTAL_CODE` | The postcode of your registered address, on the receipts and on the store. | Not set |
| **Registered address: country**<br>`INVOICE_SELLER_COUNTRY` | The country of your registered address. Write its two-letter code, such as GR, and it is shown by name in the reader's language. | Not set |
| **Business phone**<br>`INVOICE_SELLER_PHONE` | The phone number printed on the receipts and shown on the store. Empty, none is shown. | Not set |
| **Business email**<br>`INVOICE_SELLER_EMAIL` | The email printed on the receipts and shown to customers on the store. The law requires one on the store. | Not set |
| **Business in liquidation**<br>`INVOICE_SELLER_IN_LIQUIDATION` | Turn it on only if your business is being wound up. The store then says so, as the law requires. | Off |
| **Data protection officer**<br>`DATA_PROTECTION_OFFICER_CONTACT` | The name and email of your data protection officer, if you have one. Your privacy policy states them; empty, it says nothing about one. | Not set |

### Receipts and myDATA

Set these together with your accountant. See [Receipts](/admin/sales/receipts).

| Setting | What it does | At the start |
|---|---|---|
| **Receipts issued by the platform (myDATA)**<br>`MYDATA_ENABLED` | The platform issues your retail receipts and credit documents and sends them to AADE. This is only for a business exempt from a fiscal device (ΦΗΜ), so agree it with your accountant first. The platform does not issue invoices: you issue them in AADE's timologio or with your provider. Off, you issue everything yourself. | Off |
| **Why you need no fiscal device**<br>`MYDATA_FHM_EXEMPTION_GROUND` | The legal ground that frees your business from a fiscal device (ΦΗΜ), with the accountant who confirmed it and the date. Online sales are not exempt as such. Your accountant must also confirm that issuing through the platform is still allowed. While it is empty, no receipt for a real order is issued. | Not set |
| **Issue receipts automatically**<br>`MYDATA_AUTO_SUBMIT` | The receipt is issued by itself when an order ships, or, for a courier or locker order once the dispatch point is filled in, when its voucher is created; the credit document is issued when money goes back. Off, your team issues each one from the order's page. | Off |
| **Test or real receipts**<br>`MYDATA_ENVIRONMENT` | Test sends the receipts to AADE's trial system, where they do not count for tax. Real sends them as tax documents; each one needs its own AADE credentials in the Store Profile. | Test |
| **Series of the receipts**<br>`MYDATA_INVOICE_SERIES_PREFIX` | The letters before the year in the receipt series, so GRVP gives GRVP-2026. Up to 45 characters; change it only with your accountant. The new letters count from the next receipt, and the numbers go on from where they are. | GRVP |
| **Series of the credit documents**<br>`MYDATA_CREDIT_SERIES_PREFIX` | The letters before the year in the series of the credit documents, so GRVC gives GRVC-2026. Up to 45 characters; change it only with your accountant. | GRVC |
| **Series of the return receipts**<br>`MYDATA_RETURN_SERIES_PREFIX` | The letters before the year in the series of the documents issued when a parcel comes back undelivered, so GRVR gives GRVR-2026. Up to 45 characters; change it only with your accountant. | GRVR |
| **Branch number at AADE**<br>`MYDATA_ISSUER_BRANCH` | The number AADE has for the branch that issues the receipts. 0 is the head office; change it only if you issue from another registered branch. | Head office |
| **How AADE is told of gift card payments**<br>`MYDATA_GIFT_CARD_PAYMENT_TYPE` | AADE has no payment type for gift cards, so the amount paid with one is declared as the type chosen here. Ask your accountant which one is right for you. | Cash |
| **Dispatch point: street**<br>`MYDATA_LOADING_STREET` | The street your parcels leave from. When street, number, postcode and city are all filled in, the receipt of a courier or locker order is issued before the parcel is collected and declares the movement of the goods; until then it is issued when the order ships. See [Receipts for courier and locker orders](/admin/sales/movement-receipts). | Not set |
| **Dispatch point: street number**<br>`MYDATA_LOADING_NUMBER` | The street number of the place your parcels leave from. AADE requires it together with the street, postcode and city. | Not set |
| **Dispatch point: postcode**<br>`MYDATA_LOADING_POSTAL_CODE` | The Greek postcode of the place your parcels leave from. AADE requires it together with the street, number and city. | Not set |
| **Dispatch point: city**<br>`MYDATA_LOADING_CITY` | The city your parcels leave from. AADE requires it together with the street, number and postcode. | Not set |

### Promotions and gift cards

| Setting | What it does | At the start |
|---|---|---|
| **Promotions and coupons**<br>`PROMOTIONS_ENABLED` | Applies your promotions and lets customers use coupon codes. Off, no promotion lowers a price and codes are refused; your plan must include them too. | Off |
| **One more product at checkout**<br>`CHECKOUT_OFFER_ENABLED` | Offers one more product at checkout, at the price of a “buy X, get Y” promotion the cart already meets. It is added only if the customer presses the button, and works only while promotions are on. See [Promotions](/admin/marketing/promotions#offer-one-more-product-at-the-checkout). | Off |
| **Gift cards**<br>`GIFT_CARDS_ENABLED` | Lets customers buy gift cards and pay with them. Off, they can do neither and no card expires meanwhile; your plan must include them too. See [Gift cards](/admin/marketing/gift-cards). | Off |
| **Smallest gift card**<br>`GIFT_CARD_MIN_AMOUNT` | The smallest amount a customer can put on a gift card they buy. | €10 |
| **Largest gift card**<br>`GIFT_CARD_MAX_AMOUNT` | The largest amount a customer can put on a gift card they buy. | €500 |
| **How long a gift card lasts**<br>`GIFT_CARD_VALIDITY_DAYS` | After how many days a new gift card expires; cards already issued keep their date. 1825 days are five years; 0 means it never expires. | 1,825 days |
| **Reminder before a gift card expires**<br>`GIFT_CARD_EXPIRY_REMINDER_DAYS` | How many days before a gift card expires its holder gets one email about it. 0 sends none. | 30 days |
| **Gift card limit per step, for your team**<br>`GIFT_CARD_STAFF_ISSUE_LIMIT` | The most a member of your team can put on a gift card in one step, on a new card or an existing one. Above it only the owner can, and the card's history notes it; 0 means no limit. | €500 |
| **Gift card limit per day, for your team**<br>`GIFT_CARD_STAFF_DAILY_LIMIT` | The most one member of your team can put on gift cards within 24 hours, all together. Above it only the owner can, and the card's history notes it; 0 means no limit. | €1,000 |

### Loyalty

| Setting | What it does | At the start |
|---|---|---|
| **Loyalty points**<br>`LOYALTY_ENABLED` | Customers with an account earn points when an order is completed and spend them on the next. Off, nobody earns or spends and no points expire meanwhile; your plan must include it too. See [Loyalty](/admin/customers/loyalty). | Off |
| **Points per euro spent**<br>`LOYALTY_POINTS_FACTOR` | How many points each euro of a product gives; 2 gives twice as many as 1. A change counts for orders completed from then on. | 1 point |
| **Which price earns points**<br>`LOYALTY_PRICE_BASIS` | The price the points are counted on, with or without VAT and with or without the product's discount. | Final sale price (with VAT and discount) |
| **Points for one euro off**<br>`LOYALTY_REDEMPTION_RATIO_EUR` | How many points a customer spends to take one euro off an order. A higher number makes points worth less, also those customers already have. | 100 points |
| **When points expire**<br>`LOYALTY_POINTS_EXPIRATION_DAYS` | After how many days points earned from an order expire; 0 means never. A lower number can expire points customers already have, the next night. | Never |
| **Take back points already spent**<br>`LOYALTY_REFUND_ALLOWS_NEGATIVE_BALANCE` | When an order is canceled or refunded, all its points are taken back, even if the customer has spent them: the balance goes below zero, later orders make it up, and the customer spends no points until it is above zero. Off, it stops at zero and you bear the points already spent. | On |
| **Higher tiers earn more points**<br>`LOYALTY_TIER_MULTIPLIER_ENABLED` | Multiplies the points of an order by the number you set on the customer's loyalty tier. Off, every tier earns the same. | Off |
| **Points for each level**<br>`LOYALTY_XP_PER_LEVEL` | How many points a customer earns from orders to go up one level; the levels decide the tier. Changing it changes the level of every customer; spending points never lowers one. | 1,000 points |
| **Welcome points**<br>`LOYALTY_NEW_CUSTOMER_BONUS_ENABLED` | Gives extra points to a customer whose first order is completed. The setting “How many welcome points” says how many. | Off |
| **How many welcome points**<br>`LOYALTY_NEW_CUSTOMER_BONUS_POINTS` | The extra points for the first completed order. They count only while welcome points are on. | 100 points |
| **Invite a friend: the friend's points**<br>`LOYALTY_REFERRAL_FRIEND_POINTS` | The points an invited friend earns when their first order is completed. 0 turns invitations off for both sides: the store remembers who invited a visitor before they accept cookies, which is allowed only for a reward the visitor gets too. See [Loyalty](/admin/customers/loyalty#invite-a-friend). | Off |
| **Invite a friend: the customer's points**<br>`LOYALTY_REFERRAL_REFERRER_POINTS` | The points a customer earns when a friend they invited completes a first order. They are given only while the friend's points are above 0. | No points |
| **Invite a friend: friends per customer**<br>`LOYALTY_REFERRAL_MAX_FRIENDS` | For how many friends one customer is rewarded. After that the friends still earn their own points and the customer earns no more. Nobody is rewarded when the friend's order goes to an address the customer uses, or to one a rewarded friend's order already went to. A friend whose order was refunded in full stops counting once all the points came back. | 20 friends |
| **Points for daily reading**<br>`LOYALTY_STREAK_POINTS` | The points a customer with a confirmed email earns for reading your Blog on enough days. The customer's browser reports the read, so keep it small. Before turning it on, name the reward in your loyalty terms; if you changed the platform's privacy text, review its update first, and if you wrote your own privacy policy, add its section; 0 gives none. See [Loyalty](/admin/customers/loyalty#daily-reading). | Off |
| **Reading days for a reward**<br>`LOYALTY_STREAK_DAYS` | How many days of reading earn the reward, from 1 to 31. Each day counts once. | 7 days |
| **Days a reader can miss**<br>`LOYALTY_STREAK_GRACE_DAYS` | How many days a customer can miss before the count starts over, from 0 to 7. | 1 day |
| **Reading badge in Greek**<br>`LOYALTY_STREAK_BADGE_EL` | The badge a regular reader can choose to show beside their comments, on the Greek store. Empty shows none. | Διαβάζω καθημερινά |
| **Reading badge in English**<br>`LOYALTY_STREAK_BADGE_EN` | The same badge on the English store. Empty shows none. | Daily reader |
| **Points for a blog quiz**<br>`LOYALTY_QUIZ_POINTS` | The points a customer with a confirmed email earns for finishing the quiz of an article, once for each. Before turning it on, name the quiz in your loyalty terms and, if you wrote your own privacy policy, add the section its page offers; 0 gives none. See [Loyalty](/admin/customers/loyalty#points-for-blog-quizzes). | No points |
| **Quizzes rewarded per day**<br>`LOYALTY_QUIZ_DAILY_LIMIT` | For how many quizzes one customer earns points in a day. 0 rewards none. | 1 quiz |

### Wholesale

| Setting | What it does | At the start |
|---|---|---|
| **Wholesale prices**<br>`B2B_WHOLESALE_ENABLED` | Business customers you have approved buy at the prices of their customer group. Off, everybody pays the retail price; your plan must include it too. | Off |
| **Promotions on wholesale prices**<br>`B2B_ALLOW_PROMOTIONS` | Promotions and coupons also lower wholesale prices. Off, a cart with wholesale prices gets no promotion and no coupon. | Off |
| **Loyalty points on wholesale orders**<br>`B2B_LOYALTY_ENABLED` | Wholesale orders earn and spend loyalty points. The points are counted on the retail price, so a wholesale customer earns more than they paid for. | Off |

### Emails to customers

| Setting | What it does | At the start |
|---|---|---|
| **Reminders for an unfinished order**<br>`CHECKOUT_ABANDONMENT_REMINDER_HOURS` | How many hours after leaving the checkout a shopper gets an email about their cart (abandoned carts): `[1, 24]` sends one after an hour and one after a day, and `[]` sends none. Up to five numbers from 1 to 168, each larger than the one before. Only past customers and guests who asked for it get them, never somebody who opted out of marketing email. A guest is first sent an email that says so, and the first reminder waits about 12 hours after it; a reminder you add later does not reach a guest already told. Check your privacy policy before you turn them on. See [Cart reminders](/admin/sales/carts#cart-reminders). | Off |
| **Email that asks for a review**<br>`REVIEW_REQUEST_DELAY_DAYS` | How many days after delivery a customer gets one email asking them to review what they bought, up to 365. 0 sends none; customers who opted out of marketing email never get it, and nobody does while product reviews are off. See [Reviews](/admin/catalog/reviews). | Off |
| **“We miss you” email: after how long**<br>`INACTIVE_USER_THRESHOLD_DAYS` | After how many days without signing in a customer who has bought from you gets the “We miss you” email. A lower number writes to more customers; the email itself is turned off in Emails. | 60 days |
| **“We miss you” email: days between two**<br>`REENGAGEMENT_EMAIL_COOLDOWN_DAYS` | At least how many days pass before the same customer gets this email again. | 90 days |
| **“We miss you” email: how many in all**<br>`REENGAGEMENT_EMAIL_MAX_COUNT` | The most of these emails one customer ever gets. 0 sends none. | 3 emails |
| **Newsletter**<br>`NEWSLETTER_ENABLED` | The newsletter sign-up on the store and the subscriptions page in the customer's account. Off, both are hidden and no campaign is sent; the unsubscribe links in emails already sent keep working. It covers the footer form, the box on the sign-up form and the box at checkout. | On |
| **Newsletter emails per day**<br>`NEWSLETTER_DAILY_LIMIT` | The most newsletter emails the store sends in a day; a larger campaign goes on the next day at 10:00. 50 leaves room for order emails on the free email plan of 100 a day; 0 means no limit, only for a paid plan. See [Campaigns](/admin/customers/campaigns). | 50 emails |

### Blog

| Setting | What it does | At the start |
|---|---|---|
| **Comments on articles**<br>`BLOG_COMMENTS_ENABLED` | Signed-in customers can comment on articles and like comments. Off, comments are hidden; the ones you have are kept. | On |
| **Approve comments first**<br>`BLOG_COMMENTS_MODERATION_ENABLED` | A new comment, or an approved one its writer changes, waits until your team approves it. Comments already published stay, and turning this off does not publish the ones that wait. See [Comments](/admin/content/blog/comments#approve-comments-before-they-show). | Off |
| **How cover pictures are cropped**<br>`BLOG_COVER_CROP_POSITION` | Which part of an article's picture stays when it is cropped to fit. It counts for every article and can take a few minutes to show. To see it at once, clear **Storefront pages** on the [Cache](/admin/settings/cache) page. | What catches the eye |
| **First FAQ answer open**<br>`BLOG_FAQ_FIRST_OPEN_ENABLED` | When an article opens, the first answer of its first FAQ block is already open. The others stay closed. | Off |
| **Reading progress and back to top**<br>`BLOG_READING_AIDS_ENABLED` | Shows on every article a bar with how much has been read, and a button back to the top. A reader who asked for less motion does not see the bar. | Off |
| **Listen to an article**<br>`BLOG_LISTEN_ENABLED` | Adds a button that reads the article aloud with the voice of the reader's own phone or browser. It shows only where there is a voice for the article's language. Some browsers' voices send the article's text to their maker. | Off |
| **Google News list**<br>`NEWS_SITEMAP_ENABLED` | Gives Google News a list of your latest articles, at `/news-sitemap.xml`. Turn it on only if you publish news often; it works only while your store has the blog. It holds the articles of the last two days. Submit its address in Google Search Console, which may warn when the list is empty; that is expected. Your store's name must be the name Google News shows for you. | Off |

### AI assistants

| Setting | What it does | At the start |
|---|---|---|
| **Sales through AI assistants**<br>`AGENT_COMMERCE_ENABLED` | Lets AI shopping assistants see your products and place orders for a customer. Off, the store's own chat assistant and the product lists for Google, Meta and TikTok stop too; your plan must include it. | On |
| **Online payment through AI assistants**<br>`AGENT_HOSTED_PAYMENT_ENABLED` | An AI assistant can place an order that is paid online: the customer pays on the payment company's own page. Off, it can order only with the other ways to pay, such as cash on delivery. | On |
| **Chat assistant on the store**<br>`CHAT_WIDGET_ENABLED` | The button that opens the AI assistant, which helps visitors find products. It appears only while sales through AI assistants are on. | On |
| **Brand guide in the chat assistant**<br>`CHAT_BRAND_GUIDE_ENABLED` | The chat assistant answers in your store's voice, as you set it in your [brand voice](/admin/content/page-builder#set-your-brand-voice): form of address, words that are never translated, what the store is about, tone and examples. **What to avoid** is not sent to it, so it may still use those words. Shoppers may see the rest in its answers, so write nothing there that is only for your team. It needs a saved brand voice and the chat assistant on, and each answer uses a little more of your store's AI budget. | Off |
| **Your team's own AI apps**<br>`STAFF_AI_ACCESS_ENABLED` | Members of your team can connect an AI app such as Claude or ChatGPT to the store, each with what their role allows: orders, products, customers, reviews, messages and, by role, sales and profit. What the app reads goes to the company behind it; off, every connected app is refused at its next request. See [Connect your AI app](/admin/getting-started/ai-apps). | Off |
| **Time to confirm a change by AI**<br>`AGENT_PROPOSAL_TTL_MINUTES` | How long a change proposed by a team member's AI app waits for somebody to confirm it in AI Changes. From 10 to 10080, which is a week; then it expires and the app must ask again. See [Changes the app proposes](/admin/getting-started/ai-apps#changes-the-app-proposes). | 60 minutes |

### Ads, statistics and search engines

| Setting | What it does | At the start |
|---|---|---|
| **Product lists for Google, Meta and TikTok**<br>`PRODUCT_FEEDS_ENABLED` | Gives these services an up-to-date list of your products, for ads and shopping results. Off, they can no longer read it; it works only while sales through AI assistants are on. | On |
| **Tell search engines about changes**<br>`INDEXNOW_ENABLED` | Every half hour the store tells Bing, Yandex and others which products, articles and pages were added, changed or removed, so they visit sooner. Google does not take part. See [Tell search engines about new and changed pages](#tell-search-engines-about-new-and-changed-pages). | Off |
| **Report to Meta from the store**<br>`META_CAPI_ENABLED` | Purchases, carts and product views are also sent to Meta by the store itself, so an ad blocker does not lose them. Only for customers who accepted advertising cookies, and only with the Meta pixel and access token in the Store Profile. See [what is sent](/admin/marketing/server-side-purchases). | Off |
| **Report purchases to Google Analytics from the store**<br>`GA4_MEASUREMENT_PROTOCOL_ENABLED` | Each paid order is also reported by the store itself, so an ad blocker or a closed tab does not lose it. Only for customers who accepted analytics cookies, and only with the measurement ID and API secret in the Store Profile. See [Server-side purchase reporting](/admin/marketing/server-side-purchases). | Off |
| **Report purchases to Google Ads from the store**<br>`GOOGLE_ADS_SERVER_PURCHASES_ENABLED` | Each paid order is also reported by the store itself, so an ad blocker or a closed tab does not lose it. Only for customers who accepted advertising cookies. First add the email shown in the Store Profile as a user of your Google Ads account, and wait until the platform has linked it. See [Server-side purchase reporting](/admin/marketing/server-side-purchases). | Off |

### How long data is kept

| Setting | What it does | At the start |
|---|---|---|
| **Keep contact messages and feedback**<br>`CONTACT_RETENTION_DAYS` | After how many days a contact message or feedback is deleted for good, with its files. A lower number deletes the older ones the next night; 0 keeps them for ever. The copy that arrived in your own inbox is not deleted. | 365 days |
| **Keep the files of contact messages**<br>`CONTACT_ATTACHMENTS_RETENTION_DAYS` | After how many days a file sent with a contact message is deleted for good, while the message and the file's name stay. A lower number deletes the older ones the next night, so raise it if you must keep such files longer; 0 keeps them as long as their message. | 90 days |
| **Keep the answers to your forms**<br>`FORM_ANSWERS_RETENTION_DAYS` | After how many days an answer to a [form](/admin/customers/form-answers) is deleted for good, handled or not. A lower number deletes the older ones the next night. 0 keeps them for ever, though the law lets you keep personal data only as long as you need it. Suspected spam nobody handled is deleted after 30 days, or with the other answers if you keep those for fewer days. 0 does not keep it. Visitors read this number on the form and in the platform's privacy policy; if yours is your own text, [add the section about forms](/admin/content/pages#review-a-legal-text-update-from-the-platform). | 365 days |
| **Keep the email log**<br>`EMAIL_LOG_RETENTION_DAYS` | After how many days a line of the email log is deleted for good. It says which email went to whom, with a masked address and never the text of the email. A lower number deletes the older ones the next night; 0 keeps the log for ever. Keep at least 30, or an address can get more reminders than it should. | 90 days |
| **Keep the history of your team's changes**<br>`ADMIN_LOG_RETENTION_DAYS` | After how many days the record of who added, changed or deleted what is deleted for good, with the changes made by AI apps. A lower number deletes the older ones the next night; 0 keeps the record for ever. | 730 days |
| **Keep the carts of guests**<br>`OLD_GUEST_CART_CLEANUP_DAYS` | After how many days without a change the cart of a visitor without an account is deleted. At least 1. While checkout reminders are on, your privacy policy states this number. | 30 days |
| **Delete pictures nothing uses**<br>`UNREFERENCED_FILES_DELETE_ENABLED` | Once a week, deletes the uploaded pictures that nothing has used for 60 days; they cannot be brought back. A picture in the image library, in a text, or in a page or an older version of it counts as used. The 60 days count while this is off too, so the first check can delete at once. Off, nothing is deleted. | Off |

**Before you turn on “Delete pictures nothing uses”:**

- A picture you replaced can stay much longer than 60 days: anything that still names it counts as use, a record in the history included.
- A picture in an email sent long ago can show as broken once its file is deleted.
- Invoices, receipts, files customers attached to messages and data exports are never touched.

## Things to know

- When you switch a feature on or off, the store updates by itself within a few minutes. For other settings, if a page still shows the old value, clear **Storefront pages** on [Cache](/admin/settings/cache).
- Settings are not added or deleted: you only change their values. A few that concern the hosting of the store are seen only by the platform team.
- The currency is not a setting. The store sells in euros.
- While legal details of the business are missing, the [Dashboard](/admin/getting-started/dashboard) reminds Owners and Admins.
- The name, logo, colours and the payment and courier credentials are on the [Store profile](/admin/settings/store-profile).

## Related

- [Store profile](/admin/settings/store-profile)
- [Cache](/admin/settings/cache)
- [Automatic tasks](/admin/help/automatic-tasks)
- [First steps](/admin/getting-started/first-steps)
