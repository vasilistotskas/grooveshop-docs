---
title: Welcome
description: What the store admin is, who signs in, what each role sees and how the sidebar is organised.
---

# Welcome

The admin is your store's back office. From here you manage products, orders, customers, shipping and settings. It opens at an address of its own (`https://api.your-store.gr/admin/` for a store at `your-store.gr`) and only ever shows your own store's data.

If you are just starting, go to [First steps](/admin/getting-started/first-steps).

## Roles

Every member of your team has one of three roles.

| Role | What they can do |
|---|---|
| **Staff** | View, add and edit orders, products, customers, marketing, content, shipping, payment methods and VAT, and preview email templates. Cannot delete anything and does not see the store's settings. |
| **Admin** | Everything Staff can, plus deleting, **Store Profile**, **Team**, **Store Settings** and **Cache**. Cannot edit or remove an Owner. |
| **Owner** | Everything an Admin can, plus managing the other Owners. |

The platform team that hosts your store also sees a **System** section. Details in [Roles & team](/admin/getting-started/roles-and-team).

## What you see

### The sidebar

The sidebar shows only what concerns you and your store. The sections, in order:

- **At the top, without a heading**, the pages of every day: **Dashboard** (the period's figures and what is waiting, see [Dashboard](/admin/getting-started/dashboard)), **Orders**, **Products**, **Reviews** and **Customers**. See [Orders](/admin/sales/orders) and [Products](/admin/catalog/products).
- **Sales**: Withdrawals, Receipts, Credit Documents, Return Receipts, Carts, Turnover, Profit, Expenses. See [Receipts and credit documents](/admin/sales/receipts).
- **Catalog**: Categories, Brands, Catalogue files. See [Categories](/admin/catalog/categories).
- **Customers**: Messages, Form answers, Feedback, Wholesale, Loyalty, Newsletter. See [Messages & feedback](/admin/customers/messages-and-feedback) and [Form answers](/admin/customers/form-answers).
- **Marketing**: Promotions, Gift Cards, Recommendations. See [Promotions](/admin/marketing/promotions).
- **Content**: Pages, Storefront Texts, Edit storefront, Page builder, Blog. See [Pages](/admin/content/pages).
- **Shipping**: ACS Shipments, ACS vouchers matching no order, ACS voucher holds, BoxNow Shipments. See [The daily routine](/admin/shipping/daily-routine).
- **Settings**: Store Profile, Team, AI Changes, Store Settings, Payment Methods, Shipping Providers, Shipping Zones, Emails. See [Store settings](/admin/settings/store-settings).
- **Rarely used or off**: the last group, folded. Click its title to open it.

### Rarely used or off

Two kinds of page wait in this group, so that the rest of the menu stays short:

- **Pages you open a few times a year**: Manufacturers, Attributes, Images, Tags, Addresses, Favourites, Notifications, Accepted legal texts, Redirects, Pickup Points, VAT Rates, Translations and Cache.
- **What you have switched off**, marked **Off**. When you switch a feature on, it moves to its own section.

Nothing is lost there: every page works as usual, and **Ctrl+K** (**⌘K** on a Mac) finds it by name. A page that is switched on and where work can wait for you is never among them.

An entry with a sub-menu opens when you click it. If only one page of the sub-menu concerns you, the entry opens that page directly.

### Why something is missing from the sidebar

- **Your role.** A screen your role cannot open is not shown at all.
- **Your plan.** Loyalty, Wholesale, Promotions, Gift Cards, Recommendations and Blog appear only when your plan includes them. If you downgraded and the feature still holds records (gift cards with a balance, for instance), those pages stay under **Rarely used or off**, read-only and marked **Off**, so you can still look things up.
- **Your settings.** A plan feature you have switched off stays in the sidebar, under **Rarely used or off** and marked **Off**, so you can set it up before customers see it, but only for Owners and Admins, who can switch it back on in Store Settings. Staff do not see an **Off** menu. Pages that only collect what customers send (Reviews, Feedback, Favourites, Newsletter, Blog Comments, Receipts, Credit Documents, Gift Cards, Points Transactions and the like) show while their feature is on, or while they hold something, and are marked **Off** when only the second is true.
- **A shop you have not opened.** With the catalogue or the cart switched off, Products and the other catalogue pages move to **Rarely used or off**, marked **Off**, for Owners and Admins only, and Carts and Orders appear only if some already exist.
- **Your couriers.** The ACS or BoxNow pages appear only while that courier is active.

Every switch is on [Store settings](/admin/settings/store-settings).

### Numbers next to the sidebar

Seven entries show a number. It counts work that is waiting and hides when it is zero.

| Entry | What it counts |
|---|---|
| **Orders** | Orders in status **Pending**. |
| **Products** | Active products at or below their own **Low Stock Threshold**, with at least 1 in stock. |
| **Reviews** | Reviews **Waiting for approval**. |
| **Messages** | Contact-form messages from the last 7 days. |
| **Form answers** | Answers to your forms **To look at**, not counting suspected spam. |
| **Wholesale** | Business-customer applications waiting for review. |
| **Blog** | Blog comments waiting for approval. |

Messages have no "read" mark. The number drops by itself as messages turn a week old.

### Top and bottom of the page

- The field at the top of the sidebar finds pages and records. So does **Ctrl+K** (**⌘K** on a Mac). See [Search & command palette](/admin/getting-started/search-and-command-palette).
- Your name at the bottom of the sidebar opens your account: theme (**Light**, **Dark**, **System**), the admin language, **View site** (opens the store), **Change password** and **Log out**.
- The bottom of every page shows the platform **Version**. Quote it when you report a problem. The **Help & Guides** link to this guide is there too.

## Things to know

- On a phone, lists become cards and some buttons move. See [On a phone](/admin/getting-started/on-a-phone).
- Countries, regions, store addresses and the schedule of automatic tasks are managed by the platform team. See [When to contact support](/admin/help/contact-support).
- The admin language changes only your own view, not the store.

## Related

- [First steps](/admin/getting-started/first-steps)
- [Sign-in & password](/admin/getting-started/sign-in)
- [Roles & team](/admin/getting-started/roles-and-team)
- [FAQ](/admin/faq)
