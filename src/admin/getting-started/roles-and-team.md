---
title: Roles & team
description: Add and remove team members, choose their role and see what Staff, Admin and Owner may do.
---

# Roles & team

<span class="sidebar-path">Settings → Team</span>

This is where you decide who gets into your store's admin and with which role. Admins and Owners see **Team**.

## What you see

A list with one row per member of your store. Columns: **Member**, **Role**, **Active**, **Created At**. You can filter by role and by **Active**. The list has no search.

A member's form has three fields:

| Field | Meaning |
|---|---|
| **Email address** | Only when you add someone: the exact email of the person's existing platform account. Afterwards the form shows the **Member** instead, and it cannot be changed. |
| **Role** | **Staff**, **Admin** or **Owner**. An Admin does not see the Owner choice. |
| **Active** | Untick it to cut access without deleting the member. |

## Tasks

### Add a member

1. If the person has no platform account, ask the platform team to create one. A store cannot create accounts.
2. Open <span class="sidebar-path">Settings → Team</span> and click **Add**.
3. Type the person's **Email address** exactly as their account has it, and choose the **Role**. Leave **Active** ticked.
4. Click **Save**. The person can sign in straight away. If the account has no authenticator app yet, they [set one up](/admin/getting-started/sign-in#set-up-the-second-step-once) at that first sign-in: ask them to do it the same day. An account that already has one, for example from another store, uses it here too.

The form does not list people to choose from. An address with no platform account is refused, and so is someone who is already on the team.

The form opens with the role **Member**. That role gives no access at all, so always change it.

### Change a role

1. Open the member from the list.
2. Change the **Role** and click **Save**.

Only an Owner can change another Owner or make someone an Owner.

### Remove a member

Untick **Active** (easy to undo) or delete the member. On their next click the person loses access.

A store must always keep at least one active Owner. The last one cannot be removed, made inactive or given another role; make someone else Owner first.

## What each role can do

| Capability | Staff | Admin | Owner |
|---|---|---|---|
| View, add and edit sales, catalog, customers, marketing, content and shipping | yes | yes | yes |
| Payment methods, shipping providers, VAT rates, email templates | yes | yes | yes |
| Delete | no | yes | yes |
| [Store Profile](/admin/settings/store-profile) | no | yes | yes |
| [Store Settings](/admin/settings/store-settings) | no | yes | yes |
| [Cache](/admin/settings/cache) | no | yes | yes |
| [Storefront texts](/admin/content/storefront-texts) | view only | yes | yes |
| Team | no | yes | yes |
| [Profit](/admin/sales/profit), [Expenses](/admin/sales/expenses) and the [cost price](/admin/catalog/products) of a product | no | no | yes |
| Edit or remove an Owner | no | no | yes |

Whatever a role cannot open does not even appear in its sidebar.

## When a colleague changes the same page

On the admin's pages, saving stores only what you changed. What a colleague or an order changed while you had the page open stays.

- **If you both changed the same field**, nothing is saved yet. The message shows what you wrote and the field shows what holds now. Correct it if needed and save again.
- **If you delete a row of the page, or remove a file, that a colleague has just changed**, nothing is saved yet either. You are asked once: mark it again if it should still go, and save.
- **Whenever nothing was saved**, everything else you typed is still there. Only new photos and files must be chosen again.
- **If you both choose a new file for the same field**, the last one saved stays.

Two places work differently:

- **A newsletter campaign.** If someone saved it after you opened it, copy what you wrote, open it again and write it there. See [Campaigns](/admin/customers/campaigns).
- **The page builder** asks you which version to keep. See [When a colleague edits at the same time](/admin/content/page-builder#when-a-colleague-edits-at-the-same-time).

## Things to know

- **Always keep two Owners.** Nothing stops the last Owner from being removed, and after that only the platform team can appoint a new one. Appoint the next Owner before you remove yourself.
- A role applies to one store. The same person can be Owner in one store and Staff in another.
- There are no other permissions to set up. The role decides everything.
- If a colleague cannot find **Store Settings**, **Cache**, **Store Profile** or **Team**, their role is Staff. Change it if they need those.
- **Profit**, **Expenses** and the **Cost price** of a product are for the Owner only. An Admin does not see them, even though an Admin sees everything else in the store.

## Related

- [Sign-in & password](/admin/getting-started/sign-in)
- [Store profile](/admin/settings/store-profile)
- [Welcome](/admin/)
