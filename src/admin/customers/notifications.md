---
title: Notifications
description: "The messages in the storefront's bell: which are sent automatically, how to send an announcement to customers, how to see whether they read it, how to withdraw it, and the notices a customer can get on their own device."
---

# Notifications

<span class="sidebar-path">Rarely used or off → Notifications → Notifications</span>

A notification is a short message in the storefront's bell. A signed-in customer sees it at once as a pop-up message and can find it again later. Notifications are separate from emails.

## What you see

| Column | What it shows |
|---|---|
| **Notification** | The title and the start of the message. |
| **Kind** | **Info**, **Success**, **Warning**, **Error** or **Danger**: the message's colour. |
| **Category** | For example **Order**, **Payment**, **Shipping**, **Product**, **Account**, **System**, **Promotion**. |
| **Priority** | From **Low Priority** to **Critical Priority**. |
| **Status** | **Active** or **Expired**, depending on the **Expiry Date**. |
| **Engagement** | How many recipients saw it, for example "3/10". |
| **Timing** | When it was created and when it expires. |

The **Notification Status** filter has ready-made choices, such as **Recent (Last 7 days)** or **Order Related**.

A notification reaches someone only through a **Notification User** row. You find them under <span class="sidebar-path">Rarely used or off → Notifications → Recipients</span>: which customer, which notification and whether they read it.

### What the store sends automatically

Only to customers with an account. Guests get email only.

| When | What it says |
|---|---|
| The customer places an order paid on delivery or by bank transfer | We received your order. |
| The customer's card payment goes through (Viva Wallet or Stripe) | Payment confirmed. A card order sends nothing before that, and nothing when a payment fails. |
| The order becomes **Shipped**, **Delivered** or **Canceled**, or you set it to **Completed** yourself | The new status. Not sent when a card order nobody paid is cancelled: the customer was never told about that order. |
| Money is refunded, in full or in part | The refund. |
| The ACS parcel goes out for delivery | The parcel arrives today. |
| The BoxNow parcel reaches the locker or is collected | The parcel is at the locker / delivered. |
| A favourite product drops in price or is back in stock | Price drop or new price / back in stock. |
| The customer moves up a Loyalty tier | Congratulations on the new tier. |
| Someone likes their blog comment | Your comment was liked. |

The **Pending** and **Processing** statuses send no notification. Neither does **Completed** when the order completes on its own, for example when a paid order is delivered.

## Tasks

### An announcement to specific customers

1. Click **Add**. Enter a **Title** and **Message** in each of the store's languages.
2. Pick a **Kind** (for example **Info**), a **Category** (for example **Promotion**) and a **Priority**. Add a **Link** if it should open a page.
3. Leave **Notification Type** empty. Save.
4. Open <span class="sidebar-path">Rarely used or off → Notifications → Recipients</span> and click **Add**. Pick a customer and the notification you created. Save.
5. Repeat step 4 for each customer.

The customer sees it at once if signed in, otherwise the next time they visit. There is no "send to everyone": you need one recipient row per customer.

### Did the customer read it?

1. Open **Recipients** and search by the customer's email.
2. The column shows **Seen** or **Unseen**.

### Withdraw a notification

Delete the notification. It disappears from every recipient's bell at once.

## Notices on the customer's own device

A signed-in customer who asks for it also gets news on their phone or computer while the store is closed. It is off until you switch it on, and it needs customer accounts.

### Switch it on

1. Open <span class="sidebar-path">Settings → Store Settings</span> and open `WEB_PUSH_ENABLED` (**Web push notifications**).
2. Turn **Value** on and click **Save**.

### What the customer sees

- On the **Notifications** page of their account: **Notifications on your device**, with the switch **Notifications on this device** and the list of their devices, where they can remove any of them.
- After an order, on the thank-you page: one offer, **Know when your order arrives**, if that device does not have the notices on. It can be closed.
- When they switch it on, the browser asks for their permission. Each device is switched on separately. An account keeps ten devices by default; one more takes the place of the one that has gone longest without a notice.

### What is sent

- **Sent:** news about their orders (placed, paid, shipped, delivered, cancelled, refunded), their ACS or BoxNow parcels, and a favourite that is back in stock.
- **Never sent:** offers or news of the store, price drops, Loyalty tiers, comment likes, or the announcements you write yourself.

The notice is a short title in the language the customer was using when they switched it on. It carries no name, address or amount. Pressing it opens the matching page of the store.

### When the notices stop

They belong to the sign-in on that device. They stop when the customer signs out there or ends that sign-in from their account, changes or resets their password (every device), or when the account is deactivated or deleted. After a change of email, the other devices stop. A sign-in also runs out when the customer does not come back for about two weeks, and even a regular visitor has to sign in again from time to time. The customer then switches the notices on again on that device.

### iPhone and iPad

They work only once the store has been added to the home screen: in the browser, **Share** → **Add to Home Screen**, then open the store from the new icon, sign in and return to the **Notifications** page. In a normal tab that page shows these steps instead of the switch.

### A customer says no notices arrive

1. Is the setting on, and is the customer signed in on that device?
2. Do they see the switch on? If they see the steps for the home screen, follow them.
3. If the page says notifications are blocked, they allow them in the site's permissions, from the icon beside the address (on iPhone and iPad: **Settings**, **Notifications**), and reload the page. Their device's own settings must also let the browser show notices.
4. Is it one of the kinds above? Price drops and your announcements stay in the bell.
5. Look under <span class="sidebar-path">Rarely used or off → Notifications → Push subscriptions</span>: each device with its **Account**, **Browser**, **Language**, **Created** and **Last delivered**. If theirs is missing, they switch it on again. You cannot add or remove a device here.

A device that stays offline for more than a day may miss a notice. The bell still has it.

### Your privacy policy

While this is on, the recipients table in the platform's privacy text names the browsers' notification services (Google, Mozilla, Apple, Microsoft) by itself. If you wrote your own privacy policy, add them yourself.

## Things to know

- **Expiry hides nothing from the customer.** The **Expiry Date** (180 days after creation by default) only changes the **Status** in this list. The customer keeps seeing the message. To take it back, delete it.
- **Old notifications are removed.** On the 1st and 15th of each month, notifications created more than a year ago are deleted.
- **Languages.** Fill in every language of the store. If one is missing, the customer sees the text in another language you filled in.
- **Editing does not resend.** If you change a notification already sent, the customer sees the new text when they open the bell, with no new pop-up.
- **Emails are set elsewhere**, under [Emails](/admin/settings/emails).

## Related

- [Users & addresses](/admin/customers/users-and-addresses)
- [Favourites](/admin/customers/favourites)
- [Emails](/admin/settings/emails)
