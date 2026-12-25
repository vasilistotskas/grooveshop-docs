---
title: Newsletter campaigns
description: Write a newsletter in every language, see it and test it, send it to your confirmed subscribers now or at a time you pick, and see what it brought.
---

# Newsletter campaigns

A campaign is one newsletter: its text in each language, the products it shows, and the topic whose subscribers get it.

<span class="sidebar-path">Customers → Newsletter → Campaigns</span>

## Who gets it

Only people who are subscribed to the campaign's topic now, and who clicked the confirmation link where the topic asks for one. Someone who stopped all marketing emails, or whose address does not accept mail, gets nothing. One email address gets one message, even when a customer signed up both as a visitor and with an account.

This is checked again right before each group of emails leaves, so whoever unsubscribes before their turn does not get it. People who subscribe after its sending starts are not in that campaign.

## Tasks

### Write a campaign

1. Click **Add** and give it a **Name**. Only your team sees it.
2. Choose the **Topic**. You can choose an active topic of the categories **Newsletter**, **Marketing Campaigns**, **Promotional** or **Product Updates**.
3. Write the **Subject**, the **Preview text** (the line a mail program shows after the subject) and the **Body**, in every language tab. To send, the campaign needs a subject and body in your store's main language. A subscriber who reads a language you did not write gets the main one.
4. If you want a button, fill in **Button text** and **Button link**.
5. Under **Campaign products** add up to 12 products. The email shows each one's photo, name and price at the moment it is sent.
6. Save.

An image needs alternative text, and a video cannot go into an email: link to it instead.

### See it and test it

Open **Preview and test**, choose a language and click **Show**. **Send test** sends it to the email address of your own account, and to nobody else.

### Send it

The owner and administrators can send. Staff can write, preview and test.

1. Open the campaign and click **Send**.
2. Read how many people get it in each language and over how many days. If something is missing, the page says what, and there is no button until it is put right.
3. Click **Send to … subscribers**.

A campaign that is being sent can no longer be edited. If a colleague changes it while you have the page open, you are asked to look at it again.

### Schedule it

1. Open the campaign and click **Send**.
2. Under **Or schedule it** pick the date and the time, and click **Schedule the sending**.

The time is your store's time, shown on the page, at least 5 minutes from now. The page also lists other campaigns that are being sent or planned, and on how many days each goes out, because one campaign is sent at a time.

- The campaign goes to whoever is subscribed when it starts, with the prices of that moment.
- Until then it cannot be edited. To change it, or to call it off, press **Back to draft**.
- The daily limit holds here too. A large campaign that starts in the evening goes on the next morning after 10:00.
- It starts within a minute or two of its time.

**When it cannot start.** Everything the Send page checks is checked again at that moment. If something is missing (your legal details, your sending domain, subscribers), or if the newsletter is switched off, nobody gets it: the campaign becomes a draft again, and you get an email and a note on the dashboard with the reason and what to do. If another campaign is still being sent, it waits up to an hour for it. It is never sent later than that, because a message such as "only today" may no longer be true.

### Pause, continue or cancel

- **Pause** stops it before the next group. Emails that have left cannot be called back.
- **Continue** goes on with those who have not got it. Nobody gets it twice.
- **Cancel** ends it for good.
- **Duplicate** makes a new draft with the same texts and products. When you send it, it goes to everybody who is subscribed then, whoever got the first one included.

One campaign is sent at a time.

## What it brought

The campaign's page counts what happened, and the campaign list shows the date, **Sent**, **Delivered** and **Orders** of each one.

| Line | What it means |
|---|---|
| **Recipients** | Everybody it was meant for when it started. |
| **Waiting for their turn** | It has not been sent to them yet, or the email provider has not answered. |
| **Sent** | The email provider took it. |
| **Delivered** | The recipient's mail server took it. It can still have landed in spam. |
| **Bounced** | The address does not exist. The subscription becomes **Bounced**. |
| **Marked as spam** | The subscription ends. |
| **Unsubscribed** | They used the unsubscribe link of this campaign. |
| **Skipped** | They were not written to, and why: unsubscribed meanwhile, stopped marketing emails, or you cancelled. |
| **Failed** | The email provider refused this message. |
| **Outcome unknown** | The provider never answered. We do not send it again, so that nobody gets it twice. |
| **Orders** | Orders placed in a visit that began from a link of this newsletter, once they are paid or delivered. An order that is cancelled or returned leaves the count. |
| **Value of their products** | With VAT, after discounts, without shipping. A refund of part of an order is not taken off. |

**Waiting for their turn**, **Skipped**, **Failed** and **Outcome unknown** show only when there is something to count. The two lines about orders show to whoever may see orders.

**Show the orders** opens the order list for this campaign. It also shows the unpaid and cancelled ones, so it can hold more than the count.

The real number of orders is probably higher: somebody who reads the newsletter and comes back the next day on their own is not counted.

### Why there is no open rate and no click rate

To know who opened an email, or who clicked, each message must carry something that reports back from the reader's own device. Greek and European law asks for each reader's separate consent for that, and a subscription to a newsletter is not that consent. The links of your newsletter carry the campaign's name, the same for everybody, and are read only when an order is placed.

## Things to know

- **You need a sending domain of your own, and complete legal details.** Without them you can write and test, not send. Ask us to set up the domain. The page names the details that are missing: every newsletter must say who sends it.
- **The daily limit.** The setting `NEWSLETTER_DAILY_LIMIT` is 50 emails a day from the start, so that a newsletter never uses up the emails your orders need. A larger campaign goes on each morning after 10:00. Set 0 for no limit only if your email plan has none.
- **Sender address.** In your store profile, **Newsletter From Email** gives newsletters an address of their own, for example `news@your-shop.gr`, on the same domain as **From Email**.
- **It can pause itself.** Too many addresses that do not exist, or a second spam complaint in a campaign of ordinary size, pauses it, because the email provider can close an account over them. So do the provider refusing your sending setup or many of your messages, a month's emails being used up at the provider, the newsletter being switched off, the topic being closed, or a legal detail of your store being emptied. The campaign's page says why, and so do your dashboard and an email to your team, with what to do. It never starts again by itself.
- **We do not measure opens and clicks**: [why](#why-there-is-no-open-rate-and-no-click-rate).
- **Pause** is for a campaign that has started. To stop a scheduled one, press **Back to draft**.
- The list of who got a campaign is deleted together with the email log (`EMAIL_LOG_RETENTION_DAYS`, counted from the end of the sending).

## Related

- [Newsletter subscriptions](/admin/customers/subscriptions)
- [Store profile](/admin/settings/store-profile)
- [Store settings](/admin/settings/store-settings)
