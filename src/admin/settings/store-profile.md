---
title: Store profile
description: Your store's name, logo, contact email, the credentials that connect it to Viva Wallet, Stripe, ACS, BoxNow and myDATA, and your AI provider.
---

# Store profile

<span class="sidebar-path">Settings → Store Profile</span>

This is your store's identity: name, logo, contact email and the credentials for payments, couriers and myDATA. Admins and Owners can open it.

## What you see

A form with tabs. It shows what you can change and, read-only, what the platform team sets and you may want to know: your plan and until when it is paid, the languages of the store, whether your sender address is in use and whether your Google Ads account is linked.

| Tab | What you change |
|---|---|
| **Identity and contact** | Name, description, **Contact Email**, default language, logos, favicon and social links. **Languages of the store** shows, read-only, the languages your store is served in. |
| **Plan & Billing** | Nothing. It shows your **Plan** and **Paid Until**, the date it is paid until, or **No end date**. |
| **Marketing** | The IDs for Google Analytics, Google Ads, Meta, TikTok and Microsoft Clarity, and the keys for reporting purchases from the store itself. **Google Ads linked by the platform** shows a tick once the platform team has linked your account. Clarity records how visitors use the store once they accept analytics cookies. On checkout and account pages it records the actions but masks the content. Before you enter its project ID, add Clarity to your cookie and privacy pages. |
| **Email & Security** | **From Email**, **Newsletter From Email** and **TOTP Issuer**. **Your sender address is in use** shows a tick once emails go out from your own address. |
| **Payments** | Your Viva Wallet and Stripe credentials. |
| **Shipping** | Your ACS and BoxNow credentials. |
| **Invoicing & myDATA** | Your AADE myDATA credentials. |
| **AI** | The AI provider, model, API key and reasoning effort of your store's chat assistant and the page builder's AI tools, and the monthly token budget they are held to. |

To change the plan or the languages, or to ask about the features your plan includes or the currency, which are not shown here, [contact support](/admin/help/contact-support).

## Tasks

### Change the logo

1. Open the **Identity and contact** tab.
2. In **Logo (Light)** and **Logo (Dark)** enter the address (URL) of the image. The light logo is for light backgrounds, the dark one for dark backgrounds.
3. Click **Save**.

The logo also appears on the sign-in and permission pages a customer sees when connecting an AI assistant (Claude, ChatGPT and others) to their account at your store. Without a logo, those pages show your store's name.

Your store's colours, corners and fonts are its theme, which you change in the [page builder](/admin/content/page-builder#change-the-colours-corners-and-fonts).

### Link your social profiles

1. Open the **Identity and contact** tab.
2. Paste the full address of each profile, starting with `https://`, in its field: **Discord URL**, **Facebook URL**, **Instagram URL**, **LinkedIn URL**, **Pinterest URL**, **Reddit URL**, **TikTok URL**, **Twitter / X URL** and **YouTube URL**.
3. Click **Save**.

Every store design shows them as icons in the footer, X included. A field left empty shows nothing. The order of the icons belongs to the store's design, not to this form.

### Verify the store with Google or Bing
1. In Google Search Console or Bing Webmaster Tools, add your store and choose to verify it with an HTML tag. Copy only the code from the tag's `content` part.
2. Send the code to the [platform team](/admin/help/contact-support), who add it to your store's pages. Pinterest works the same way.
3. When they tell you it is in place, go back and click Verify.

### Set the contact email

1. Open the **Identity and contact** tab, which is the first.
2. In **Contact Email** enter the address where customers should reach you.
3. Click **Save**.

This email receives the contact-form messages and shows at the bottom of the store's emails. When customers reply to a store email, the reply goes there. Operational alerts arrive there too, for example about a parcel that is not moving. If you leave it empty, contact-form messages and replies go to the `CONTACT_EMAIL` setting instead; if that is empty too, contact-form messages reach no one. The email shown on the store's pages is `INVOICE_SELLER_EMAIL` in [Store settings](/admin/settings/store-settings).

### Enter the credentials of a payment provider or courier

1. Open the **Payments** or **Shipping** tab.
2. Copy each credential from your Viva Wallet, Stripe, ACS or BoxNow account into the matching field.
3. Click **Save**.
4. Switch the method or courier on. See [Payment methods](/admin/settings/payment-methods) and [Shipping providers](/admin/settings/shipping-providers).

### When Viva Wallet is offered at checkout

Viva Wallet is offered to customers only when all four of its credentials are filled in on the **Payments** tab: **Viva Wallet Client ID**, **Viva Wallet Client Secret**, **Viva Wallet Merchant ID** and **Viva Wallet API Key**. If any one of them is empty, Viva Wallet is hidden at checkout, with no error shown. There is no platform default to fall back on, so a store that leaves one empty takes no Viva Wallet payments. See [Payment methods](/admin/settings/payment-methods).

### Take Viva Wallet or BoxNow live

Both have separate credentials for testing and for real sales.

- **Viva Wallet**: when you enter the live credentials, set **Viva Wallet Live Mode** to Yes. Otherwise payments go to Viva Wallet's test environment and you are not paid.
- **BoxNow**: tick **BoxNow Live Mode** when you enter the live credentials. While it is off, the store talks to BoxNow's test environment. BoxNow works only when the client ID, client secret, partner ID and **BoxNow Warehouse ID** are all filled in; the **BoxNow Notify Phone** is optional.

The switch must always match the credentials you entered.

### Set up the AI assistant

The store's chat assistant, and the page builder's AI tools as they arrive, run on an AI provider you choose, with your own key. Usage is billed to your account at that provider.

1. Create an API key in your account with the provider.
2. Open the **AI** tab.
3. Choose the **AI Provider**, type the **AI Model** exactly as the provider names it, and paste the key in **AI API Key**.
4. Optionally choose an **AI Reasoning Effort**: how much the model thinks before it answers. Leave it empty to use the model's own default. Pick a value the provider lists for your model; a value the model does not accept makes the chat answer with an error.
5. Optionally set an **AI Monthly Token Budget**: the most tokens (what is sent to the model and what it answers, together) the AI features may spend with your key in a calendar month. Leave it empty for no cap.
6. Click **Save**.

- **The budget.** **AI tokens this month** on the same tab shows what the store's AI features have spent since the 1st, with every key you used this month. Once it reaches the budget, the chat assistant tells shoppers it is not available right now, until the next month starts or you raise the budget above what was already spent (it answers again within about a minute). The answer that crosses the budget is still given in full, so the month can end slightly above it. Your provider's own spending limits apply as well.
- **All three together.** Saving refuses a provider without a model and a key, or a key without the other two.
- **The key is never shown again.** After saving, the key field stays empty. Leave it empty to keep the saved key, or paste a new one to replace it. Someone who can only view the store sees whether a key is saved, never the key.
- **Changing the provider needs that provider's key.** Saving refuses a new provider with the old key, so your key is never sent to another company.
- **To switch AI off**, clear **AI Provider**, **AI Model** and **AI Reasoning Effort** and click **Save**. The saved key is removed with them.
- **There is no platform key.** Without your own, the store has no chat assistant.

## Things to know

- **Language.** The **Default Locale** is the language of the emails the platform sends to you, for example about a new review. It must be one of the store's languages, which **Languages of the store** shows on the same tab. If you choose another, saving is refused with a message that names the ones you can choose. Only the platform team can add or remove a language.
- **Description in other languages.** The **Store Description** is in the default language. For another language fill in **Store Description (other languages)**, for example `{"en": "Handmade jewellery from Thessaloniki"}`.
- **Sender email.** The **From Email** (e.g. orders@your-domain.com) takes effect only after the platform team confirms it. Until then emails go out from the platform's address with your store's name. **Your sender address is in use**, on the same tab, shows a tick when it does.
- **Newsletter sender.** **Newsletter From Email** gives your [newsletter campaigns](/admin/customers/campaigns) an address of their own, on the same domain as **From Email**. Empty means **From Email**.
- **TOTP Issuer.** The name your customers see in the code app on their phone. Empty means the store name.
- **Google Ads.** Enter the **Google Ads Conversion ID** first (`AW-` followed by digits). Without it, saving refuses the conversion labels.
- **Something you cannot change here**, such as the currency, the languages or the plan: ask the platform team.
- Changes show on the store within a few minutes. If a page still shows the old logo, clear **Storefront pages** on [Cache](/admin/settings/cache).
- The store's operating settings (switches, limits, legal details) are on another page: [Store settings](/admin/settings/store-settings).

## Related

- [First steps](/admin/getting-started/first-steps)
- [Store settings](/admin/settings/store-settings)
- [Payment methods](/admin/settings/payment-methods)
- [Shipping providers](/admin/settings/shipping-providers)
- [BoxNow](/admin/shipping/boxnow)
