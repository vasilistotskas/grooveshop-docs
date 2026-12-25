---
title: Newsletter campaigns
description: Write a newsletter in every language, see it and test it, send it to your confirmed subscribers, and pause, continue or cancel it.
---

# Newsletter campaigns

A campaign is one newsletter: its text in each language, the products it shows, and the topic whose subscribers get it.

<span class="sidebar-path">Customers → Newsletter → Campaigns</span>

## Who gets it

Only people who are subscribed to the campaign's topic now, and who clicked the confirmation link where the topic asks for one. Someone who stopped all marketing emails, or whose address does not accept mail, gets nothing. One email address gets one message, even when a customer signed up both as a visitor and with an account.

This is checked again right before each group of emails leaves, so whoever unsubscribes before their turn does not get it. People who subscribe after you press Send are not in that campaign.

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

### Pause, continue or cancel

- **Pause** stops it before the next group. Emails that have left cannot be called back.
- **Continue** goes on with those who have not got it. Nobody gets it twice.
- **Cancel** ends it for good.
- **Duplicate** makes a new draft with the same texts and products. When you send it, it goes to everybody who is subscribed then, whoever got the first one included.

One campaign is sent at a time.

## What the campaign's page shows

| Recipients | What it means |
|---|---|
| **Waiting** | Their turn has not come, or the email provider has not answered yet. |
| **Sent** | The email provider took it. |
| **Skipped** | They unsubscribed, stopped marketing emails or cannot get mail, or you cancelled. |
| **Failed** | The email provider refused this message. |
| **Outcome unknown** | The provider never answered. It is not sent again, so that nobody gets it twice. |
| **Bounced** | The address does not exist. The subscription becomes **Bounced**. |
| **Marked as spam** | The subscription ends, and no marketing email goes to them again. |

## Things to know

- **You need a sending domain of your own, and complete legal details.** Without them you can write and test, not send. Ask us to set up the domain. The page names the details that are missing: every newsletter must say who sends it.
- **The daily limit.** The setting `NEWSLETTER_DAILY_LIMIT` is 50 emails a day from the start, so that a newsletter never uses up the emails your orders need. A larger campaign goes on each morning after 10:00. Set 0 for no limit only if your email plan has none.
- **Sender address.** In your store profile, **Newsletter From Email** gives newsletters an address of their own, for example `news@your-shop.gr`, on the same domain as **From Email**.
- **It can pause itself.** Too many addresses that do not exist, or a second spam complaint in a campaign of ordinary size, pauses it, because the email provider can close an account over them. So do the provider refusing your sending setup or many of your messages, a month's emails being used up at the provider, the newsletter being switched off, the topic being closed, or a legal detail of your store being emptied. The campaign's page says why, and so do your dashboard and an email to your team, with what to do. It never starts again by itself.
- **We do not measure opens and clicks.** That would need each reader's separate consent.
- The list of who got a campaign is deleted together with the email log (`EMAIL_LOG_RETENTION_DAYS`, counted from the end of the sending).

## Related

- [Newsletter subscriptions](/admin/customers/subscriptions)
- [Store profile](/admin/settings/store-profile)
- [Store settings](/admin/settings/store-settings)
