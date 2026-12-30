---
title: Connect your AI app
description: Ask Claude, ChatGPT or another AI app about your store's orders, sales, stock, customers, reviews and messages, and have it prepare drafts and propose changes, with the access your role gives you. What customers see or are told changes only once a person approves it.
---

# Connect your AI app

You and your team can connect your own AI app (Claude, ChatGPT and others that support connectors) to your store. You then ask it questions in plain words: "which orders are still waiting to ship?", "how did sales go last month compared to the month before?", "which products are about to run out?".

The app **looks**, and it can also **prepare work for you**. What customers do not see yet, such as a draft post or a product that is not on sale and that no customer still sees, it saves at once. What customers would see or be told about, it only **proposes**: nothing changes until a person approves it in the admin ([Changes the app proposes](#changes-the-app-proposes)). It never publishes a page or a post, never cancels or refunds an order and never deletes a page, a post, a product or an order.

It is **off until your store turns it on**, because what the app reads goes to the company behind it.

<span class="sidebar-path">Settings → Store Settings</span> → `STAFF_AI_ACCESS_ENABLED`

## What the app can see and do

Each person sees and does only what their [role](/admin/getting-started/roles-and-team) allows, and only in the areas they approve when they connect:

| Area | Staff | Admin | Owner |
|---|---|---|---|
| Orders, with their lines, totals, payment and shipping | yes | yes | yes |
| Products, prices and stock, including low stock | yes | yes | yes |
| Customers: name, email, when they joined, how many orders they placed and when the last one was | yes | yes | yes |
| Product reviews | yes | yes | yes |
| Contact messages | yes | yes | yes |
| Sales and turnover, as in the **Turnover** report | no | yes | yes |
| Profit and costs, as in the **Profit** report | no | no | yes |
| Your pages, their drafts, the store's brand voice and the media library | yes | yes | yes |
| Create and edit drafts of your pages and share previews that expire soon (never publish them) | no | yes | yes |
| See, write and edit blog posts | yes | yes | yes |
| Add and edit products, categories and tags | yes | yes | yes |
| Approve or reject product reviews | yes | yes | yes |
| Move an order forward and add its tracking number | yes | yes | yes |
| See, create and edit promotions | yes | yes | yes |

Order and customer details never include a customer's street address or phone number. A customer can still type them into a review, an order note or a contact message, and that text reaches the app as written.

Your AI app can work with the blog: it can list your posts (with their state: draft, scheduled or published) and read one, create a new post as a draft (texts in each language, category, tags, level and a cover image from the media library) and change a draft. It can propose a change to a post that is already published or scheduled, and a person approves it. It never publishes: you do that from the admin, and a post can be published only with an author and a category, so you set them if the app did not. This needs the blog turned on for your store.

If you connected the app before 12 Dec 2026, disconnect it and connect it again once, to allow the areas in this table.

## Edit your pages from the app

An Admin or Owner can ask the app in plain words to create a new page as a draft or change an existing one, for example "add a questions section to the About page, in Greek and English". Everything stays in the page's **draft**, never what visitors see:

- Each change is kept in the page's history as **AI via** and the app's name, so you can always go back to the page as it was.
- If you or a colleague saved the page in the meantime, the app's change is refused and it is told to read the page again. It never saves over someone else's work.
- To see the change, ask the app for a preview link. It opens the draft as visitors would see it, and expires soon.
- To publish, open the page in <span class="sidebar-path">Content → Edit storefront</span> and publish it yourself.
- It can look up your store's own products, blog posts and pages, and summarise your approved product reviews with customers' personal details removed. Reviews are available only when your store has product reviews switched on. The page editor's [assistant](/admin/content/page-builder#ask-the-assistant-to-change-a-section) can do the same.
- It can read your store's [brand voice](/admin/content/page-builder#set-your-brand-voice) and follows it when it writes texts.

### See the change in the conversation

Some apps can show the change right in the conversation. Under each change they then offer **Show preview**, which shows the draft page there (each preview is a new link, so it is made only when you ask), and two buttons:

- **Keep** leaves the change in the draft. Nothing is published.
- **Undo** puts the draft back to how it was just before that change. If the page changed since (you or a colleague saved it, or it was published), Undo does nothing and says so: go back through the page's history in the page builder instead. If Undo fails for another reason, nothing changes, it says so, and you can press it again. A page the app has just created has no **Undo**: nobody sees it until you publish it, and you can delete it in the editor.

After an Undo, press **Show preview** again to see the restored draft. An app that cannot show the page inside the conversation shows an **Open preview** button that opens it in your browser. The buttons follow the app's language, so in Greek they read **Προβολή προεπισκόπησης**, **Διατήρηση**, **Αναίρεση** and **Άνοιγμα προεπισκόπησης**. Apps that show none of this answer in words, with a preview link when you ask for one.

## Build a page from a design

An Admin or Owner can give the connected app a screenshot, an HTML file or a design it can open, and ask it to build a new page from it using your store's own sections. For example: *"Build a new page from this design using our store's sections, in Greek and English, and share a preview link."*

The app creates the new page as a draft, adds its sections one after another and checks the page before sharing a preview link. Review the preview, adjust anything you like and publish the page yourself in <span class="sidebar-path">Content → Edit storefront</span>.

- **Design links on `claude.ai`.** A `claude.ai` design or artifact link opens only in a Claude app that is connected to your store and signed in as someone who has access to that link; your store itself cannot open such a link. In other apps, attach a screenshot or a file instead.
- **Your store's own sections and look.** The page is built from your store's sections in your store's design, so it stays close to the design rather than copying it pixel for pixel. Anything no section can show is left out, and the app tells you so.
- **Texts.** Ask the app to keep your texts word for word, or to write new ones in your store's [brand voice](/admin/content/page-builder#set-your-brand-voice).
- **Pictures.** Images come from your store's media library: the app cannot upload or add files to it, so upload any new images first in the page builder if you want the app to use them.
- **Privacy.** The design, screenshot or file you share goes to the company behind your AI app as well, so make sure it shows no one's personal data.

## What it can prepare for your store

Ask in plain words, for example "add these five products, not on sale yet" or "approve the reviews that wait and have no personal details in them". The first column happens at once, because customers see none of it. The second waits for a person.

| | At once | Waits for approval |
|---|---|---|
| **Pages** | Create a new page as a draft, change a draft, share a preview | |
| **Blog** | Create a draft post, change a draft | Change a published or scheduled post |
| **Categories** | Create a category, hidden, also under another one | Change its name, description, footer text or SEO texts; show it or hide it |
| **Tags** | | Create a tag; change its label |
| **Reviews** | | Approve or reject a review |
| **Products** | Create a product that is not on sale, and change one that is not on sale and that no customer still sees | Change the texts, category or tags of any other product; change a price or the stock; put a product on sale or take it off |
| **Orders** | | Move an order to processing, shipped, delivered or completed; add a tracking number |
| **Promotions** | Create a promotion that is off, also with one coupon code, and change one that is off | Switch a promotion on or off |

- **Only what the proposal names changes.** A text it does not mention stays exactly as it is.
- **Showing or hiding a category.** Hiding one takes its subcategories off the store too, but not its products: they stay on sale and customers still find them. Showing one publishes its texts and its address, which is made from its first name and stays when the name changes, so the proposal's page lists them all, with every link in them. If a text changes in the meantime, the approval is refused.
- **Reviews.** The proposal's page shows the rating and the customer's words, so you decide after reading them. If the customer edits the review in the meantime, the approval is refused. Reject a review for what it contains, never because it is negative.
- **Prices.** The app gives the price before VAT and the price the customer pays, and both are refused unless they match. Not every final price exists: with 24% VAT and no discount, no price before VAT makes exactly €10.00 (8.06 makes 9.99 and 8.07 makes 10.01). The product's own discount stays.
- **Stock.** The app proposes how many units there are, not how many to add. If a sale happens before you approve, the approval is refused, so an old count never overwrites the sale. The product's stock history says **Stock set through an AI app** and who approved it.
- **Putting a product on sale** publishes everything the app wrote on it, so the proposal's page lists its texts, address, price, VAT, stock, category, brand, tags, codes and photos. The address is made from the product's first name and stays when the name changes. If any of them changes in the meantime, the approval is refused.
- **Prices under a promotion.** If an automatic promotion is running on the product, the page also says what customers will pay with it. If a promotion that changes that price starts or ends before you approve, the approval is refused and the app has to ask again.
- **Products customers still see.** A customer keeps seeing a product you took off sale if they bought it, saved it, have it in a cart, reviewed it or set an alert on it. The app cannot change such a product at once: its texts, category, tags, price and stock wait for your approval, and its other fields and photos are yours to change.
- **Who is told.** Customers who saved the product or set an alert on it can be told of a lower price, or that it is back in stock, while it is on sale. When it returns to sale, they can be told then, compared with what they last saw: when, is in [Favourites](/admin/customers/favourites#things-to-know) and [Product alerts](/admin/customers/product-alerts). The proposal's page says so.
- **Orders.** The proposal's page says first what is known of the payment: received, paid on delivery and not collected yet, or not received. An order that is not paid, or was partially refunded, can still be moved, so read that line (one whose online payment was refunded in full or canceled before shipping cannot be prepared or shipped). If the payment changes before you approve, for example with a refund, the approval is refused. The page also says what the customer receives, by email and, for a customer with an account, as a message there, and, when the order ships, that its receipt can be issued and sent to myDATA. Completing an order can also give the customer its loyalty points and pay a referral reward. A tracking number goes in with the courier's name, and moves an order in **Processing** to **Shipped**. It is refused for an order in any other state than those two, and for one that already has a courier voucher from your store. The shipping email goes out once, when the order is shipped and has its tracking number: a number you change after it has gone is not emailed again. Delivery and completion are emailed too. An email your store has turned off is not sent. Cancellations, returns and refunds stay with you, in the admin.
- **Promotions.** Before you switch one on, the proposal's page lists what it gives, to which products, its conditions, dates and codes. If any of them changes in the meantime, the approval is refused. Where no usage limit is set, it says **No limit**. **A code the app makes is not a secret**: once the promotion is on, every customer can see a code of it on the offers page and at checkout, and the page says so. The app adds no code to a promotion that already has 20. The page also says when switching on an automatic promotion changes the prices customers see, and names the other promotions switched on in the same period. Bulk codes and codes for one customer stay in the admin.
- **It never touches** the cost price, wholesale price lists or a customer's loyalty balance directly, never uploads to the media library, never publishes a page or a post, and never deletes a page, a post, a category, a tag, a review, a product, a promotion or an order.

A category, tag or product action needs the catalog turned on for your store, a review action the product reviews, and a promotion action the promotions.

## Changes the app proposes

Any change that customers would see or be told about never runs on the AI app's word alone. Drafts (such as page-builder drafts or draft blog posts) apply right away because they change nothing shoppers see, while live or customer-facing changes are only **proposed** and wait for a person to confirm them in the admin.

To review, approve or decline proposed changes, open <span class="sidebar-path">Settings → AI Changes</span>. The list shows every change your team's AI apps made or proposed, with the columns **Created at**, **Action**, **Tier**, **State**, **Store user**, **AI app**, **Target** and **Expires at**, and filters for **State** (**Proposed**, **Applied**, **Declined**, **Expired**), **Tier**, **Store user**, **AI app** and **Created at**.

1. Open a change in **Proposed** state (or follow the link the app gave you) while signed in to your own admin account.
2. Check **Proposed input**, which compares the proposed values beside what is in the store now. Below the values, the page also says what else follows from the change, for example how many subcategories are hidden with a category.
3. Click **Approve** to make the change as you, or **Decline** to drop it without changing anything. Both buttons appear only while the proposal is still waiting and only if your role allows you to make that change yourself. The AI app can check whether a proposal was approved, declined or expired, but it can never approve or decline one itself.

- **Expiry.** Each proposal expires after the number of minutes set in `AGENT_PROPOSAL_TTL_MINUTES` under <span class="sidebar-path">Settings → Store Settings</span> (60 minutes by default; you can set it from 10 minutes up to 10080 minutes, one week). Once it expires, it can no longer be approved and the app has to propose it again.
- **Changed since it was proposed.** If the record the proposal would change was edited in the meantime, approving it is refused as stale and nothing is overwritten. Ask the app to propose the change again against the current values.
- **Limit on waiting proposals.** Each team member's AI app can have only a limited number of proposals waiting in the store at once. Once that limit is reached, new proposals are refused until waiting ones are approved, declined or expire.

## Turn it on for your store

An Owner or Admin opens <span class="sidebar-path">Settings → Store Settings</span>, finds `STAFF_AI_ACCESS_ENABLED` (subject **AI assistants**), turns **Value** on and saves. It can take up to five minutes before the first app can connect.

Turning it off again blocks every app from its next question. It pauses the connections rather than ending them: if you turn it back on, apps that were connected before can read again.

## Connect

You need the address of your store's admin connector. It is your store's web address followed by `/mcp/admin`, for example `https://your-store.gr/mcp/admin`.

1. In your AI app, add a custom connector (some apps call it an "MCP server"). Paste the address above. In Claude Code, for example: `claude mcp add --transport http my-store-admin https://your-store.gr/mcp/admin`.
2. The app opens a sign-in page on `connect.grooveshop.space`, showing your store's name and logo. Sign in with the **same email and password you use for your store's admin**. Then enter the code from your authenticator app, as in the admin. If you have not set one up yet, sign in to the admin once first.
3. The next page lists what the app asks to see, limited to what your role allows. Untick anything you do not want it to see, then click **Authorize**.
4. Back in your app, ask your question.

Every person on your team connects with their own account, so each one sees only what their own role allows.

## Disconnect

- Remove the connector in your AI app. Some apps only forget the connection on your device and do not end it at the store, so the connection can keep working for whoever still holds it. To be sure, use one of the store's own controls below.
- To end every app you connected yourself, in every store, [change your password](/admin/getting-started/sign-in#change-your-password) or [connect another authenticator app](/admin/getting-started/sign-in#connect-a-new-phone-or-another-app). Then connect again the ones you use.
- To stop every app at once, turn `STAFF_AI_ACCESS_ENABLED` off.
- To cut off someone else, untick **Active** for them or remove them in <span class="sidebar-path">Settings → Team</span>. Their app stops reading your store from its next question. Lowering their role takes effect from the next question too.

## Good to know

- **Your customers' details go to the AI app's provider.** What the app reads (names, emails, orders, messages) is sent to the company behind it, under its own terms. Connect only an app your store has agreed to use, and only areas you need.
- **What customers write is treated as text, not commands.** Reviews, contact messages and order notes are passed to the app marked as written by a customer. Still read the app's answer with care if a message asks it to do something.
- **Not every app or plan supports connectors.** Whether you can add your own connector depends on the app, your plan and sometimes your country. Check your app's own help pages.
- **`not_allowed` or `not_granted` answers.** The app may show these codes, or explain them in its own words. `not_allowed` means your role does not include that area. `not_granted` means you did not approve it when connecting: remove the connector and connect again to approve it.
- **Connect again once when new areas arrive.** Every area an AI app can work in is offered when you connect, so after the update that adds them you connect again once, not once per area.
- The app cannot sign you in to the admin, and the admin is not reachable through the app.

## Related

- [Roles & team](/admin/getting-started/roles-and-team)
- [Sign-in & password](/admin/getting-started/sign-in)
- [Page builder](/admin/content/page-builder)
