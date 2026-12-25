---
title: Customers & addresses
description: Your customers' accounts and their saved addresses; what you can correct, what only the customer changes, and how they protect their sign-in.
---

# Customers & addresses

Here you find every customer who has an account on your store, and the delivery addresses they have saved. Your own team is not here; you manage it on [Roles & team](/admin/getting-started/roles-and-team).

<span class="sidebar-path">Customers → Customers</span> and <span class="sidebar-path">Customers → Addresses</span>

## What you see

The customer list shows for each customer:

| Column | What it shows |
|---|---|
| **User** | Name, email and photo. If the name is missing, the username is shown. |
| **Contact** | Phone and username. |
| **Location** | City and country. |
| **Active** | Whether the account can sign in. |
| **Engagement** | Active and total newsletter subscriptions, and how many addresses are saved. |
| **Last Activity** | The last time anything on the account changed. It is not the last sign-in. |
| **Created At** | The date they registered. |

Search finds a customer by email, name, phone, city or address. In the filters on the right, **User Status** quickly separates inactive customers and customers with or without subscriptions.

A customer's page has the tabs **Account**, **Profile**, **Address**, **Social**, **Permissions** and **Loyalty & Engagement**. Three more tabs show their **User Addresses**, their newsletter **User Subscriptions** and their **Orders**, newest first, each linking to the order.

The **Addresses** list shows every saved address of every customer. The **Is Main** column marks each customer's default address. An address can also hold an **Address line 2** (a flat, a floor or a building), which checkout prefills from a saved address.

## Tasks

### Find a customer and their orders

1. Open <span class="sidebar-path">Customers → Customers</span>.
2. Type their email, name or phone in the search box.
3. Open the customer and click the **Orders** tab.

### Deactivate an account

1. Open the customer and go to the **Permissions** tab.
2. Untick **Active** and click **Save**.

The customer can no longer sign in. Orders, addresses and points stay as they were. To restore the account, tick **Active** again.

### Correct a profile or an address

1. Change the details on the **Profile** or **Address** tab and save.
2. For a delivery address, open it from the customer's **User Addresses** tab or from <span class="sidebar-path">Customers → Addresses</span>.

Orders already placed do not change. They keep the details they had at the time of purchase.

### Change the main address

Each customer has only one main address, and the form does not switch it for you.

1. Open the current main address, untick **Is Main** and save.
2. Open the new address, tick **Is Main** and save.

If you do step 2 first, saving fails with a message that only one main address is allowed.

### Export a list of customers

1. Filter the list, for example with **User Status**.
2. Select the rows and choose **Export selected to CSV** or **Export selected to XML**.

An export takes up to ten thousand rows. For more, narrow the filter first.

## Customer sign-in security

Your customers can protect their account from the **Security** page of their account on the store:

| Method | How it works |
|---|---|
| Authenticator app | A six-digit code that changes every 30 seconds. In the customer's app the account shows your store's name. |
| Recovery codes | Ten single-use codes, for when the customer does not have their phone. |
| Passkey | Sign-in without a password, using the device's fingerprint or PIN. It works only on your store's address. |
| Email sign-in code | The customer asks for a six-digit code by email instead of typing a password. The code is valid for 5 minutes. |

With an email address, a new account is made when the customer enters the six-digit code emailed at sign-up. Until then there is no account: whoever closed that page without entering it signs up again. A sign-up through a service that has already checked the address, such as Google, needs no code.

When an email and password are refused, the sign-in page asks whether the customer left a sign-up halfway, and leads to a new sign-up or a password reset. It says the same for every email, so it does not reveal who has an account.

**There is a daily limit on the codes of an email.** After many wrong codes, or many sign-ups with the same email, codes for it stop until the next day, and the page says so. A customer who has an account signs in with their password or another way meanwhile, and "Forgot password?" works. If they cannot wait, see [When to contact support](/admin/help/contact-support).

If an older account never confirmed its email or signed in, and the customer signs in with an emailed code, the password they chose at signup is removed: the code proves only who reads the mailbox. They set a new one with "Forgot password?" on the store's sign-in page.

You change the name customers see in their authenticator app in the **TOTP Issuer** field, under <span class="sidebar-path">Settings → Store Profile</span>. Left blank, the store name is used.

If a customer loses their phone and has no recovery codes, you cannot help them from this screen. See what to send on [When to contact support](/admin/help/contact-support).

## Things to know

- **Only the customer changes their email.** It is how they sign in and reset their password, so it is locked on the customer's page. Ask them to change it from their account.
- **Do not set passwords for customers.** If they forgot theirs, they click "Forgot password?" on the store's sign-in page.
- **The Permissions tab** has switches that grant access to the admin. They are locked for store roles. Add your staff on [Roles & team](/admin/getting-started/roles-and-team).
- **Loyalty points** show on the **Loyalty & Engagement** tab but cannot be changed here. Ask the platform team to add or remove points by hand. See [Loyalty](/admin/customers/loyalty).
- **Customer emails** go out in the language the customer chose on the store. That choice is not shown on this screen.
- **Guest orders** have no customer account. You find them only under [Orders](/admin/sales/orders). Once a customer proves the email address of a guest order, the order moves to their account and shows under that customer. A second address added to an account has one more condition; see [Orders](/admin/sales/orders). An address you only mark as verified yourself in the admin moves nothing.
- **Street and number:** a street typed or filled in with its number at the end, such as "Ermou 12", moves the number to its own field, at checkout, on the invoice and in account addresses. A number written before the street name, such as "12 Ermou", is not moved: the customer enters it in the number field. A number the customer typed is never replaced, and numbers that belong to the name stay. The invoice fields (company, street, postcode and city) can also be filled in by the browser.
- **Deleting an account:** the customer deletes their own account from the store. See [Data export (GDPR)](/admin/customers/data-exports).

## Related

- [Newsletter subscriptions](/admin/customers/subscriptions)
- [Favourites](/admin/customers/favourites)
- [Data export (GDPR)](/admin/customers/data-exports)
- [Loyalty](/admin/customers/loyalty)
- [Orders](/admin/sales/orders)
