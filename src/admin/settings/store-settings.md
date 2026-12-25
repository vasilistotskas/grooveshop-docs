---
title: Store settings
description: How to change one of the store's operating settings, how to switch a feature on, and what each setting does, by category, with its default.
---

# Store settings

<span class="sidebar-path">Settings → Store Settings</span>

These are the store's operating settings: feature switches, limits, legal details, alert emails. Admins and Owners can change them.

## What you see

A list with one row per setting. Columns: **Name**, **Category**, **Type**, **Current Value**, **Description**. Above the list you search by name or description. Under **Filters** you pick a **Category**.

A setting's form has three parts: **Setting Information**, **Value** and **Validation**. You fill in only the value field that matches the **Type**. For example, a switch is the **Value (Boolean)** tick box.

## Tasks

### Change a setting

1. Open <span class="sidebar-path">Settings → Store Settings</span>.
2. Type the setting's name in the search, for example `DISPATCH_CUTOFF`, and open it.
3. Change the value and click **Save**.

If the value is not in the right format, saving is refused with a message and nothing changes.

### Switch a feature on

Several features need two things: your plan must include them, and you switch their setting on yourself.

1. Look at the sidebar. If the feature is there marked **Off**, your plan includes it. If it is missing, ask the platform team.
2. Prepare what it needs (tiers, coupons, price lists). Its pages work normally while it is **Off**.
3. Open the feature's setting from the table below and tick **Value (Boolean)**.

| Feature | Sidebar | Setting |
|---|---|---|
| Loyalty | <span class="sidebar-path">Customers → Loyalty</span> | `LOYALTY_ENABLED` |
| Wholesale | <span class="sidebar-path">Customers → Wholesale</span> | `B2B_WHOLESALE_ENABLED` |
| Promotions and coupons | <span class="sidebar-path">Marketing → Promotions</span> | `PROMOTIONS_ENABLED` |
| Gift cards | <span class="sidebar-path">Marketing → Gift Cards</span> | `GIFT_CARDS_ENABLED` |
| Product suggestions | <span class="sidebar-path">Marketing → Recommendations</span> | `PRODUCT_SUGGESTIONS_ENABLED` |

The Blog has no setting of yours: it appears when your plan includes it.

### Turn reviews off across the store

1. Open the setting `PRODUCT_REVIEWS_ENABLED`.
2. Untick **Value (Boolean)** and click **Save**.

Reviews leave the product pages, the review form goes, and so do the stars on product cards. **Reviews** also leaves the admin sidebar. The reviews you already have stay and show again as soon as you switch it back on.

### Add an announcement bar

The announcement bar is a line above the store's header. Open the setting `ANNOUNCEMENT_BAR` and enter in **Value (JSON)**:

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
2. Tick **Value (Boolean)** and click **Save**.

From then on the store collects the pages that were added, changed, renamed or taken off the store: products, blog posts, product and blog categories, and the pages you build in the page builder. Every half hour it sends the search engines one message with their addresses, in every language the store is available in. Only pages your customers can open are announced: products that are **Active**, blog posts and pages that are published, and product categories that are active together with every category above them; a draft is never mentioned. A page you remove from the store is announced too, so the search engines drop it sooner, and a page you rename is announced under both its old and its new address. Nothing else is needed from you. Google does not take part in this, and a search engine may still decide not to visit a page. The setting is off until you switch it on. A scheduled post is announced in the first message after it goes live on the store, which happens within about a minute of its date.

### Open links to other sites in a new tab

1. Open the setting `EXTERNAL_LINKS_NEW_TAB_ENABLED`.
2. Tick **Value (Boolean)** and click **Save**.

From then on, every link in your texts that leads to another site opens in a new tab: in blog posts, product and category descriptions, author bios, pages and the text sections of the page builder. The setting does not change a link to your own store, whether it is written with your store's domain (with or without `www.`) or as a path such as `/products`, nor a link to the addresses your store serves its images and files from. A link you set to open in a new window in the editor keeps doing so either way. The setting is off until you switch it on.

### Set the same-day dispatch time

1. Open the setting `DISPATCH_CUTOFF`.
2. Enter the time as HH:MM, for example `14:00`. The default is `15:00`.

An order placed before this time on a working day ships the same day. After it, or on a weekend or public holiday, it ships the next working day. The estimated delivery date (on the product page and on each new order) and the "order before…" line on the store come from this. The date needs **Delivery Days (max)** on the shipping rate: a rate without it gives the order no date. Empty means every order on a working day ships that day.

### Run the store without customer accounts

For a store that sells to guests only, or presents its work and sells nothing.

1. Open the setting `CUSTOMER_ACCOUNTS_ENABLED`.
2. Untick **Value (Boolean)** and click **Save**.

From then on nobody can sign up or sign in on the store. The sign-in and sign-up pages, password reset, sign-in with Google or Facebook, the account pages and linking an AI assistant to an account are gone, and the store shows no sign-in button. A customer who was signed in is signed out on their next visit.

What needs an account goes off with it: favourites, reviews (with the stars on product cards), blog comments and likes, loyalty and wholesale. Their own settings keep their values, so when you switch accounts back on, each one comes back as you left it, and customers sign in again with their existing accounts.

Guests still check out, and the links in their order emails open the order without a sign-in. That link works for 14 days after the order (the default), so a delivery email sent after that no longer opens it: send the customer their order details yourself if they ask. A link already sent in an order email before you switched accounts off still points to the customer's account page, which a store without accounts no longer serves, and a sent email cannot be changed: be ready to help those customers too. The newsletter form, product alerts and the contact form keep working. Your customers' details, orders and addresses are kept. You and your team sign in to the admin as before.

## Settings by category

Defaults are the values a new store starts with. Amounts are in euros.

### Storefront UI

| Setting | What it does | Default |
|---|---|---|
| `MOBILE_BOTTOM_NAV_ENABLED` | The navigation bar at the bottom of the screen on phones and tablets. The default design shows **Home**, **Search**, **Saved**, **Basket** and **Account**; a store with its own design may show others, for example **Home**, **Shop**, **Blog**, **Basket** and **Account**. A tab is shown only while its feature is on. **Basket** opens the basket panel. See [Page builder](/admin/content/page-builder#the-header-the-phone-menu-and-the-tab-bar). | on |
| `STICKY_ADD_TO_CART_ENABLED` | The "add to cart" bar that stays on screen as you scroll a product page. | on |
| `CART_DRAWER_SUGGESTIONS_ENABLED` | Up to two suggested products ("Add the finishing touch") in the basket panel that opens from the basket button or after adding a product. Shown only when product suggestions are on. Off keeps the panel to the products in the basket; the basket page's suggestions are not affected. | on |
| `RECENTLY_VIEWED_ENABLED` | The "Recently viewed" strip on the home page. A visitor sees it only if they accepted **Personalisation** in the cookie choices, so a store with no cookie banner does not show it. The recent searches follow the same rule. | on |
| `PRODUCT_ASSURANCES_ENABLED` | The box under the buy button on a product page with the delivery time, what shipping that product costs, the payment methods and the return period. Each line shows only when the store has that information (for example delivery days on the shipping rates). | on |
| `EXTERNAL_LINKS_NEW_TAB_ENABLED` | Links in your texts that lead to another site open in a new tab. Links to your own store keep what the editor chose. See the task above. | off |
| `CHAT_WIDGET_ENABLED` | The AI shopping assistant button. Agent commerce must be on too. | on |
| `PRODUCT_REVIEWS_ENABLED` | Reviews everywhere: on product pages, the stars on cards, the customers' "My reviews". | on |
| `PRODUCT_REVIEWS_PURCHASE_REQUIRED` | Only someone who bought the product can review it. Off: any signed-in customer can. A buyer's review always carries the verified-purchase badge. Switch it off if you want more reviews early on. | on |
| `ACCOUNT_REVIEWS_ENABLED` | The "My reviews" page in the customer's account. Does not affect reviews on product pages. | on |
| `BLOG_COMMENTS_ENABLED` | Comments and likes under blog posts. | on |
| `BLOG_COMMENTS_MODERATION_ENABLED` | New comments and replies wait for your approval before readers see them, and so does an approved comment the customer changes. See [Comments](/admin/content/blog/comments#approve-comments-before-they-show). | off |
| `BLOG_COVER_CROP_POSITION` | Which part of a blog post's image stays when it is cut to fit: `attention` (the part that draws the eye), `center` (the middle) or `entropy` (the part with the most detail). Applies to every post. It can take a few minutes to show; clear **Storefront pages** on the [Cache](/admin/settings/cache) page to see it at once. | `attention` |
| `BLOG_FAQ_FIRST_OPEN_ENABLED` | In a blog article, the first answer of the first FAQ block is open when the page loads. The other answers stay closed. | off |
| `BLOG_LISTEN_ENABLED` | Blog articles show "Listen to the article", with pause and stop. The reader's browser or device does the reading: no cost and no audio files. The button shows only where there is a voice for the article's language. Some browsers' voices send the article's text to their maker. Code, tables, embeds and the store's own sections inside the article are not read. | off |
| `BLOG_READING_AIDS_ENABLED` | Blog articles show a thin bar at the top of the screen that fills as the article is read and, after the first screen, a "Top" button back to the start. No bar in a browser that cannot draw it, or for a reader who asked for less motion. | off |
| `NEWS_SITEMAP_ENABLED` | Gives Google News its own list of the articles published in the last two days, at `/news-sitemap.xml`. It works only while the blog is on. Turn it on only if you publish news often, then submit that address in Google Search Console. After two days without a new article the list is empty, and Search Console may warn that it is; that is expected. The publication name in it is your store's name, which must be the name Google News shows for you. | off |
| `FAVOURITES_ENABLED` | Favourites: the hearts, the favourites page, and the notifications in the customer's account when a favourite drops in price or is back in stock (no emails: those are [Product alerts](/admin/customers/product-alerts)). | on |
| `NEWSLETTER_ENABLED` | Newsletter subscriptions: the customer's account page, the footer form, the box on the sign-up form and the box at checkout. Off hides all of them. A page with a newsletter sign-up section of the page builder does not show the footer form as well. Unsubscribe links in emails already sent always work. | on |
| `NEWSLETTER_DAILY_LIMIT` | The most newsletter emails the store sends in a day; a larger [campaign](/admin/customers/campaigns) goes on the next morning after 10:00. 0 means no limit: only if your email plan has none. | 50 |
| `FEEDBACK_ENABLED` | The store's feedback page. | on |
| `PRODUCT_ALERTS_ENABLED` | The "notify me" alerts for back in stock or price drop, and their emails. | on |
| `PRICE_HISTORY_ENABLED` | The **Price history** button beside the rating on product pages. It opens how the price has changed over time, with the change and the lowest and highest price. It shows only prices the store already published. | on |

### Invoicing & myDATA

Fill in the business details **before the first receipt**. They are printed on every receipt and shown at the bottom of the store. To find them all together, search for `INVOICE_SELLER_`.

| Setting | What it does | Default |
|---|---|---|
| `INVOICE_SELLER_NAME` | Company name (the full legal name, ΕΠΩΝΥΜΙΑ). | empty |
| `INVOICE_SELLER_DISTINCTIVE_TITLE` | Distinctive title (ΔΙΑΚΡΙΤΙΚΟΣ ΤΙΤΛΟΣ) the store trades under, if it differs from the company name. Receipts print it under the company name, and the store footer shows it in place of the company name. Leave it empty to use the company name everywhere. | empty |
| `INVOICE_SELLER_LEGAL_FORM` | Legal form (IKE, AE, OE, sole trader). The law requires it on the store. | empty |
| `INVOICE_SELLER_VAT_ID` | VAT ID (ΑΦΜ). | empty |
| `INVOICE_SELLER_TAX_OFFICE` | Tax office (ΔΟΥ). | empty |
| `INVOICE_SELLER_REGISTRATION_NUMBER` | GEMI number. | empty |
| `INVOICE_SELLER_BUSINESS_ACTIVITY` | Business activity. | empty |
| `INVOICE_SELLER_ADDRESS_LINE_1`, `INVOICE_SELLER_ADDRESS_LINE_2`, `INVOICE_SELLER_CITY`, `INVOICE_SELLER_POSTAL_CODE`, `INVOICE_SELLER_COUNTRY` | The registered address. | empty |
| `INVOICE_SELLER_PHONE`, `INVOICE_SELLER_EMAIL` | Phone and email on the receipt. | empty |
| `INVOICE_SELLER_IN_LIQUIDATION` | Tick only if the business is in liquidation. | off |
| `B2B_INVOICING_ENABLED` | The customer can ask for an invoice instead of a receipt at checkout. | on |
| `B2B_WHOLESALE_ENABLED` | Switches wholesale on (business customers, customer groups, price lists). | off |
| `B2B_ALLOW_PROMOTIONS` | Promotions and coupons also apply on top of wholesale prices. | off |
| `B2B_LOYALTY_ENABLED` | Wholesale orders earn and redeem loyalty points. | off |
| `MYDATA_ENABLED` | The platform itself issues your retail receipts to AADE's myDATA. Off: you issue them in your own fiscal device or with your provider. | off |
| `MYDATA_FHM_EXEMPTION_GROUND` | The legal ground of your exemption from a fiscal device, as your accountant confirmed it. While it is empty, no receipt is issued. | empty |
| `MYDATA_AUTO_SUBMIT` | The receipt is issued by itself when the order ships (for a courier or locker order, before the courier collects the parcel), and the credit document when money is refunded. | off |
| `MYDATA_ENVIRONMENT` | `dev` for testing (not tax documents) or `prod` for real receipts. With `MYDATA_ENABLED` on, any other value means the platform issues no receipt, and platform staff see a red alert on their Dashboard until it is corrected. | dev |
| `MYDATA_INVOICE_SERIES_PREFIX`, `MYDATA_CREDIT_SERIES_PREFIX` | The series prefix for receipts and credit documents. | GRVP, GRVC |
| `MYDATA_ISSUER_BRANCH` | Your AADE branch code; 0 is the head office. | 0 |
| `MYDATA_GIFT_CARD_PAYMENT_TYPE` | How an amount paid by gift card is declared to AADE: 3 cash, 5 on credit. | 3 |
| `MYDATA_LOADING_STREET`, `MYDATA_LOADING_NUMBER`, `MYDATA_LOADING_POSTAL_CODE`, `MYDATA_LOADING_CITY` | The dispatch point settings (street, number, postcode, city): the street, the number, the postcode (a Greek one) and the city of the place your parcels leave from. Fill in all four: then a courier or locker order's receipt is issued before the courier collects the parcel and declares the movement of the goods. Until then it is issued when the order ships, without it. The **Open the dispatch point settings** link on the Dashboard alert leads to them. | empty |
| `MYDATA_REQUEST_TIMEOUT_SECONDS` | How many seconds the store waits for AADE to answer, from 1 to 120. Leave it as it is. With `MYDATA_ENABLED` on, a value outside that range means the platform issues no receipt, and platform staff see a red alert on their Dashboard until it is corrected. | 30 |

Set the myDATA settings together with your accountant. See [Receipts](/admin/sales/receipts), and [Receipts for courier and locker orders](/admin/sales/movement-receipts) for the dispatch point.

### Promotions & Gift Cards

| Setting | What it does | Default |
|---|---|---|
| `PROMOTIONS_ENABLED` | Switches promotions and coupons on. | off |
| `GIFT_CARDS_ENABLED` | Switches gift cards on. | off |
| `GIFT_CARD_MIN_AMOUNT`, `GIFT_CARD_MAX_AMOUNT` | The smallest and largest gift-card amount a customer can buy. | 10.00 and 500.00 |
| `GIFT_CARD_VALIDITY_DAYS` | How many days a gift card is valid; 0 never expires. Greek law requires at least five years. | 1825 |
| `GIFT_CARD_EXPIRY_REMINDER_DAYS` | How many days before expiry the holder gets a reminder; 0 none. | 30 |
| `GIFT_CARD_STAFF_DAILY_LIMIT` | The most one Admin or Staff member can put on gift cards in any 24 hours, issuing and adding to balances together. Above it only the Owner can, and the card's movement records that. Lower it for a tighter cap per person; 0 turns it off. | 1000.00 |
| `GIFT_CARD_STAFF_ISSUE_LIMIT` | The most an Admin or Staff member can put on gift cards in one step: issuing a card, or adding to a card's balance. Above it only the Owner can, and the card's movement records that. Lower it if many people issue cards; 0 turns the limit off. See [Gift cards](/admin/marketing/gift-cards). | 500.00 |

### Loyalty

| Setting | What it does | Default |
|---|---|---|
| `LOYALTY_ENABLED` | Switches loyalty on (earning and redeeming points). | off |
| `LOYALTY_POINTS_FACTOR` | Points per euro. | 1.0 |
| `LOYALTY_PRICE_BASIS` | Which price earns points. | final_price |
| `LOYALTY_REDEMPTION_RATIO_EUR` | How many points make one euro of discount. | 100 |
| `LOYALTY_REDEMPTION_RATIO_USD` | Does not apply, since the store sells in euros. | 100 |
| `LOYALTY_POINTS_EXPIRATION_DAYS` | After how many days points expire; 0 never. | 0 |
| `LOYALTY_REFERRAL_REFERRER_POINTS`, `LOYALTY_REFERRAL_FRIEND_POINTS`, `LOYALTY_REFERRAL_MAX_FRIENDS` | Points when a customer brings a friend: what each earns and for how many friends. Off while the friend's points are 0. See [Loyalty](/admin/customers/loyalty#invite-a-friend). | 0, 0, 20 |
| `LOYALTY_QUIZ_POINTS`, `LOYALTY_QUIZ_DAILY_LIMIT` | Points for finishing the quiz of a blog post, once per customer and post, and how many quizzes a day are rewarded. 0 points gives none and shows readers nothing about points; a limit of 0 does the same. See [Loyalty](/admin/customers/loyalty#points-for-blog-quizzes). | 0, 1 |
| `LOYALTY_TIER_MULTIPLIER_ENABLED` | Tiers multiply the points earned. | off |
| `LOYALTY_NEW_CUSTOMER_BONUS_ENABLED`, `LOYALTY_NEW_CUSTOMER_BONUS_POINTS` | Welcome points for a new customer, and how many. | off, 100 |
| `LOYALTY_XP_PER_LEVEL` | Experience points (XP) per level. | 1000 |
| `LOYALTY_REFUND_ALLOWS_NEGATIVE_BALANCE` | When an order is canceled or refunded in full, the points it earned are taken back. If the customer has already spent them: on, all of them are taken back and the balance goes below zero, later purchases pay it off and the customer cannot redeem until it is positive again; off, the take-back stops at zero and the store absorbs the spent points. Switch it off if you would rather never show a customer a negative balance. See [Loyalty](/admin/customers/loyalty). | on |

### Shipping

Shipping costs, free-shipping thresholds and countries are not here. They are the rates of your shipping zones: see [Shipping zones](/admin/settings/shipping-zones).

| Setting | What it does | Default |
|---|---|---|
| `ACS_DYNAMIC_PRICING_ENABLED` | ACS works out the shipping cost at checkout. If ACS does not answer, the normal rate is charged. | off |
| `ACS_SINGLE_DOWNLOAD_MARKS_PRINTED` | When your staff download one ACS voucher, it is marked printed. Off: only the bulk label printing marks vouchers. A customer's own download never does. See [ACS Courier](/admin/shipping/acs#print-the-labels). | on |

### Orders & Checkout

| Setting | What it does | Default |
|---|---|---|
| `CART_ENABLED` | The cart on the store. Switch it off only if the store does not sell yet. | on |
| `STOCK_RESERVATION_TTL_MINUTES` | How many minutes stock is held for a customer who is at checkout. | 30 |
| `ORDER_MAX_UNPAID_ONLINE_ORDERS` | How many unpaid online-payment orders one customer can have at once. Each one holds stock. Past the limit, the customer must pay or cancel one, or choose cash on delivery or another offline method. Raise it if genuine customers are refused; 0 means no limit. | 5 |
| `ORDER_AUTO_CANCEL_FAILED_PAYMENT_MINUTES` | Minutes after a failed online payment until the order is canceled and its stock returns. | 30 |
| `ORDER_ONLINE_PAYMENT_HOLD_MINUTES` | How long an unpaid online-payment order holds its stock, and how long its payment link stays payable (the payment provider gets the same expiry). From 30 to 1092. Raise it if customers often pay late, for example from a bank app; lower it if unpaid orders keep stock from other shoppers. | 30 |
| `ORDER_ONLINE_PAYMENT_GRACE_MINUTES` | Extra minutes before an expired unpaid order is canceled, so a payment confirmation still on its way finds the order open. A confirmation after the cancel is still recorded, but then needs a refund. Leave it as it is. | 5 |
| `ORDER_ONLINE_PAYMENT_MAX_HOLD_MINUTES` | The longest an online-payment order may hold its stock in total, from when it was placed. A new payment link (a retry) can move the expiry later, never past this; after it the customer orders again from their cart. At least the hold above, and at least 31. | 60 |
| `ORDER_UNPAID_ONLINE_ALERT_THRESHOLD` | When this many online-payment orders wait for their payment at once, the platform team gets a warning: that many unpaid orders hold stock other shoppers cannot buy. 0 turns it off. | 25 |
| `ORDER_FOLLOW_UP_DAYS` | After how many days without delivery an order goes into **Orders to follow up**. 0 turns it off. | 7 |
| `CHECKOUT_ABANDONMENT_REMINDER_HOURS` | The hours after a checkout visit at which a reminder email goes out, as a list such as `[1, 24]`. `[]` keeps reminders off. Check your privacy policy before you turn them on. A guest is first sent an email about their consent, and their first reminder waits about 12 hours after it, unless their address already confirmed one of your newsletters: see [Cart reminders](/admin/sales/carts#cart-reminders). | `[]` |
| `CHECKOUT_OFFER_ENABLED` | The order summary at checkout offers one more product at the price of an automatic "buy X, get Y" promotion. It is added only if the customer presses **Add**. Needs `PROMOTIONS_ENABLED` on. See [Promotions](/admin/marketing/promotions#offer-one-more-product-at-the-checkout). | off |
| `REVIEW_REQUEST_DELAY_DAYS` | After how many days from delivery a customer gets one email asking them to review the products they have not reviewed yet. 0 turns it off. See [Reviews](/admin/catalog/reviews). | 0 |
| `CART_ABANDONED_HOURS` | After how many hours without activity a cart counts as abandoned in the **Carts** list. | 24 |
| `ABANDONED_CART_CLEANUP_DAYS` | After how many days empty guest carts are deleted. | 7 |
| `OLD_GUEST_CART_CLEANUP_DAYS` | After how many days guest carts are deleted. | 30 |

Low stock is not a setting here. The low-stock email (checked every hour) uses each product's own **Low Stock Threshold**, set on [Products](/admin/catalog/products). The number beside **Products** in the sidebar and **Running low on stock** on the [Dashboard](/admin/getting-started/dashboard) count active products that are at or below their own threshold and still have at least 1 unit. A threshold of 0 keeps a product out of both.

### Emails & Engagement

| Setting | What it does | Default |
|---|---|---|
| `CONTACT_EMAIL` | Used only while the **Contact Email** on the [Store profile](/admin/settings/store-profile) is empty. It then receives the contact-form messages and is the reply address of the store's emails. The email shown on the store's pages is `INVOICE_SELLER_EMAIL`. | empty |
| `REENGAGEMENT_EMAIL_MAX_COUNT`, `REENGAGEMENT_EMAIL_COOLDOWN_DAYS` | The most "we miss you" emails a customer gets, and how many days apart. | 3, 90 |
| `INACTIVE_USER_THRESHOLD_DAYS` | After how many days without activity a customer counts as inactive. | 60 |
| `CONTACT_RETENTION_DAYS` | After how many days contact messages and feedback are deleted. 0 keeps them forever. | 365 |
| `CONTACT_ATTACHMENTS_ENABLED` | Visitors can attach files to the contact form. | off |
| `CONTACT_ATTACHMENTS_MAX_COUNT` | Files per message. | 3 |
| `CONTACT_ATTACHMENTS_MAX_MB` | Largest size per file in MB. It cannot go above 25. | 10 |
| `CONTACT_ATTACHMENTS_TYPES` | The file types accepted, separated by commas, for example `application/pdf,image/jpeg`. | application/pdf |
| `CONTACT_ATTACHMENTS_RETENTION_DAYS` | After how many days the file is deleted while the message stays. 0 keeps it. | 90 |

See [Messages & feedback](/admin/customers/messages-and-feedback).

### Agent Commerce

| Setting | What it does | Default |
|---|---|---|
| `AGENT_COMMERCE_ENABLED` | AI shopping assistants can see the catalogue and place orders, and the store's own shopping assistant works. Your plan must include it too. | on |
| `AGENT_HOSTED_PAYMENT_ENABLED` | An AI assistant can choose an online payment, and the customer pays on Viva Wallet's or Stripe's page. | on |
| `PRODUCT_FEEDS_ENABLED` | The feeds (product files for Meta, TikTok and Google). They stop when `AGENT_COMMERCE_ENABLED` is off. | on |
| `STAFF_AI_ACCESS_ENABLED` | Your team can [connect their own AI app](/admin/getting-started/ai-apps) to read the store, each with what their role allows. What the app reads goes to its provider. Turning it off blocks every app at once; turning it back on lets apps connected before read again. | off |
| `AGENT_PROPOSAL_TTL_MINUTES` | How many minutes a [change your team's AI app proposes](/admin/getting-started/ai-apps#changes-the-app-proposes) (one that customers would see or be told about) waits for someone to confirm it in <span class="sidebar-path">Settings → AI Changes</span>. After that it expires and the app has to ask again. From 10 to 10080 (one week). | 60 |

### Analytics

| Setting | What it does | Default |
|---|---|---|
| `META_CAPI_ENABLED` | The store also sends events to Meta directly: product views, adds to cart, checkouts, purchases, refunds and new accounts, only for shoppers who accepted advertising cookies ([what is sent](/admin/marketing/server-side-purchases)). Switch it on after you enter the Meta details on the [Store profile](/admin/settings/store-profile). | off |

### Search

| Setting | What it does | Default |
|---|---|---|
| `SEARCH_MAX_LIMIT` | The most results one search returns. Leave it as it is. | 100 |
| `INDEXNOW_ENABLED` | The store tells search engines (Bing, Yandex, Naver and others, not Google) about new, changed and removed products, blog posts, categories and page builder pages. See the task above. | off |

### Admin History

| Setting | What it does | Default |
|---|---|---|
| `ADMIN_LOG_RETENTION_DAYS` | After how many days an entry of the admin history (who added, changed or deleted what) is deleted. 0 keeps the whole history forever. | 730 |

### Uploaded files

| Setting | What it does | Default |
|---|---|---|
| `UNREFERENCED_FILES_DELETE_ENABLED` | A weekly check deletes uploaded files that nothing in the store has used for 60 days, for example a picture you replaced. Off, nothing is deleted. | off |

What counts as use, and what to expect when you switch it on:

- A file counts as used while anything in the store still names it: the image library, a text, a page or an older version of one, a record in the history. So a file you replaced can stay much longer than 60 days.
- The 60 days are counted while the setting is off too. The first check after you switch it on can delete files right away.
- A picture in an email sent long ago can show as broken once its file is deleted.
- Invoices, receipts, files customers attached to messages and data exports are never touched.

### Other

| Setting | What it does | Default |
|---|---|---|
| `CATALOGUE_ENABLED` | Product lists, product pages and search. Switch it off only if the store presents work and does not sell. | on |
| `CUSTOMER_ACCOUNTS_ENABLED` | Customer accounts: sign-up, sign-in and the account pages. Off also switches off favourites, reviews, blog comments, loyalty and wholesale. See the task above. | on |
| `PRODUCT_SUGGESTIONS_ENABLED` | Switches product suggestions on. | off |
| `DISPATCH_CUTOFF` | The same-day dispatch time. See the task above. | 15:00 |
| `RETURN_WINDOW_DAYS` | How many days after delivery a customer can return a product, as your return policy page says. Google then shows your return terms for every country you ship to. Leave it at 0 to give Google only the link to your return policy page. Google reads this setting, not the page: when you change the return window on the page, change it here too (the admin reminds you each time you save the return policy page). At most 365 days. A value above 14 also lengthens the time customers have to withdraw from orders placed after the change; orders placed before 15 December 2026 took the value it had on that day (see [Withdrawals](/admin/sales/withdrawals)). | 0 |
| `RETURN_FEES` | Who pays to send a return back: `free` (you pay) or `customer` (the customer pays the return shipping). Google shows it with the return window. Leave it empty if your policy does not say. | empty |
| `ANNOUNCEMENT_BAR` | The announcement bar. See the task above. | empty |
| `BUSINESS_HOURS` | The store's opening hours. | empty |
| `STORE_OFFICES` | The addresses of your offices or shops. | empty |
| `STORE_GEO_LAT`, `STORE_GEO_LNG` | The store's position on the map, in decimal degrees, for example `40.565129` and `22.119096`. | empty |
| `FUNDING_BANNER` | The EU/ESPA co-funding strip at the top of every page. | off |
| `AUTH_PANEL` | The photo and line beside the sign-in and sign-up pages. Without them your logo shows. | empty |
| `SOCIAL_LOGIN_PROVIDERS` | Which accounts (e.g. Google) customers can sign in with. | `["*"]` |
| `DEMO_ACCOUNT_ENABLED`, `DEMO_ACCOUNT_EMAIL`, `DEMO_ACCOUNT_PASSWORD`, `DEMO_ACCOUNT_B2B_EMAIL`, `DEMO_ACCOUNT_B2B_PASSWORD` | For a demo store only. **Do not switch them on**: they show every visitor an account's email and password. | off, empty |

Examples for the JSON settings. Enter them in **Value (JSON)** and change the values.

`BUSINESS_HOURS`: all seven days are required. `null` means closed.

```json
{
  "timezone": "Europe/Athens",
  "schedule": {
    "mon": { "opens": "09:00", "closes": "17:00" },
    "tue": { "opens": "09:00", "closes": "17:00" },
    "wed": { "opens": "09:00", "closes": "17:00" },
    "thu": { "opens": "09:00", "closes": "17:00" },
    "fri": { "opens": "09:00", "closes": "17:00" },
    "sat": { "opens": "10:00", "closes": "14:00" },
    "sun": null
  }
}
```

`STORE_OFFICES`: up to 10 addresses. `label` and `street` are required.

```json
[
  {
    "label": "Κεντρικό κατάστημα",
    "street": "Τσιμισκή 10",
    "postal": "54624",
    "city": "Θεσσαλονίκη",
    "phones": ["2310 000000"],
    "i18n": { "en": { "label": "Main store", "street": "10 Tsimiski St", "city": "Thessaloniki" } }
  }
]
```

`FUNDING_BANNER`: enter the address of the official logo image, its width and height in pixels, and the page describing the funded project.

```json
{
  "enabled": true,
  "image": "https://the-image-address.png",
  "width": 728,
  "height": 90,
  "alt": "Λογότυπα ΕΣΠΑ και Ευρωπαϊκής Ένωσης",
  "link": "/espa",
  "label": "Δείτε την πράξη"
}
```

`AUTH_PANEL`: a line, and its translation.

```json
{ "tagline": "Χειροποίητα κοσμήματα από το 1990", "i18n": { "en": { "tagline": "Handmade jewellery since 1990" } } }
```

`SOCIAL_LOGIN_PROVIDERS`: `["*"]` every available one, `["google"]` Google only, `[]` none.

## Things to know

- When you switch a feature on or off, the store updates by itself within a few minutes. For other settings, if a page still shows the old value, clear **Storefront pages** on [Cache](/admin/settings/cache).
- A setting's **Type** cannot change. Do not delete settings or add new ones: the store reads only the settings in this list.
- The currency is not a setting. The store sells in euros.
- While legal details of the business are missing, the [Dashboard](/admin/getting-started/dashboard) reminds Owners and Admins.
- The name, logo, colours and the payment and courier credentials are on the [Store profile](/admin/settings/store-profile).

## Related

- [Store profile](/admin/settings/store-profile)
- [Cache](/admin/settings/cache)
- [Automatic tasks](/admin/help/automatic-tasks)
- [First steps](/admin/getting-started/first-steps)
