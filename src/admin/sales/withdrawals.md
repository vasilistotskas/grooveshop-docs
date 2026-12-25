---
title: Withdrawals
description: Read customer withdrawal statements, accept or reject them, and refund them.
---

# Withdrawals

<span class="sidebar-path">Sales → Withdrawals</span>

A withdrawal statement is a customer's formal notice that they withdraw from a purchase, sent through the withdrawal form on your store under EU consumer law (Directive 2011/83/EU; in Greece, ν. 2251/1994). A statement moves no money and changes no stock: staff review it here, and refund the order afterwards once the goods are back.

## What you see

Each row is a statement a customer sent, newest first. Statements are read-only and cannot be added or deleted in the admin.

| Column | What it shows |
|---|---|
| **ID** | The statement's number. |
| **Order** | Link to the order the statement is for. |
| **Full name** | The name the customer entered on the form. |
| **Status** | Where your team is with the statement (see below). |
| **Submitted at** | The exact date and time the customer confirmed the statement. |

On the right, you can filter by **Status**, **Submitted at** and **Order**. The search box matches an exact order number, the customer's **Full name** or their **Email**.

You can also see an order's statements on the **Order withdrawals** tab of the order page (<span class="sidebar-path">Sales → Orders</span>), read-only, with a link to open each statement.

### Statement details

Opening a statement shows **Order**, **Full name**, **Email**, **Reason** (optional — the law does not allow requiring one), **Submitted at**, **Status**, **Refunded by** (**Settled refunds** or **Staff**, once the statement is **Refunded**), **Staff note** (visible to your team only, never shown to the customer) and **Order withdrawal lines** (each **Product** and **Quantity** the customer withdrew from).

### Statuses

| Status | Meaning |
|---|---|
| **Submitted** | The customer sent the statement and it is waiting for your team. |
| **Accepted** | Your team accepted the statement; waiting for the goods and the refund. |
| **Rejected** | Your team rejected the statement (with a note). Its units are freed back onto the order. |
| **Refunded** | The customer was paid back: the refunds made for the statement settled for all of it, or your team marked it refunded for money paid back elsewhere. |

## Tasks

### Accept a statement

1. Open the statement from <span class="sidebar-path">Sales → Withdrawals</span>.
2. Check the products, quantities and dates.
3. Click **Accept** at the top of the page and confirm.

Accepting moves no money and changes no stock, and sends no email to the customer. Wait for the goods to come back, then refund them with **Refund this statement** (below).

### Reject a statement

Use this when a statement does not apply, for example for goods that cannot be returned.

1. Open the statement (while it is **Submitted** or **Accepted**).
2. Click **Reject** at the top of the page.
3. Fill in **Why it is rejected** (required). It is kept in **Staff note** for your team and replaces any earlier note there.
4. Confirm.

Rejecting sends **no email** to the customer: contact them yourself to explain why. The units in the rejected statement become available on the order again if the withdrawal period is still open.

### Refund a statement

1. Once the returned goods arrive, open the statement and click **Refund this statement**. It is offered while the statement is **Accepted**, has units left to pay back, and the order can still be refunded.
2. Each product of the statement is filled in with the units still to pay back. Change them if only some came back.
3. Switch on **Put the returned units back in stock** if they can be sold again, and **Refund the shipping too** if the shipping goes back as well (off by default).
4. Choose a **Reason** and, if you like, write a **Note**.
5. Confirm. Each unit is refunded for what it was sold for, as in **Return and refund** on the order (see [Refunds and disputes](/admin/sales/refunds-and-disputes#refund-products-that-came-back)), and the customer gets the usual refund email.

The refund is kept with the statement. Once the statement's refunds have paid for all of it, the statement becomes **Refunded** by itself, with **Refunded by** showing **Settled refunds**, also when the payment provider's answer arrives later. Refunding from the order with **Return and refund** works too: when the order has a statement, the dialog asks **For withdrawal statement**. Choose the statement when those units are the ones it asked for, or **Not for a withdrawal statement**.

### Money paid back elsewhere

**Mark as refunded** is for money paid back outside **Refund this statement**, for example a refund made in your Viva Wallet or Stripe account. It sends no money: check that the money went back first. The statement must be **Accepted**, and **Refunded by** then shows **Staff**.

## Who can withdraw, until when, and from which units

- **Withdrawal period.** At least 14 days from the first time the order reached **Delivered**, counted in Greek time with the last day counting whole. If `RETURN_WINDOW_DAYS` under <span class="sidebar-path">Settings → Store Settings</span> was above 14 when the order was placed, the order keeps that longer window; it can never be shorter than 14 days. Changing the setting later changes the period of new orders only. Orders placed before 15 December 2026, when the period started being kept on each order, took the value the setting had on that day. If the last day falls on a Saturday, Sunday or Greek public holiday, the period runs to the end of the next working day. Before an order is delivered, the period has not started yet and a customer can already send a statement. A statement is judged by the moment the customer confirmed it.
- **Who can send a statement.** For an order placed as a guest, or any order on a store with customer accounts turned off, anyone with the order number and the email address the order was placed with can use the store's withdrawal form while the period is open (the guest order-tracking time limit does not apply). For an order placed with a customer account, only the signed-in account holder can withdraw, from their order page; entering an email on the public form never opens an account holder's order.
- **Orders that cannot take a statement.** Orders in status **Canceled**, **Returned** (including a parcel refused at the door) or **Refunded**, orders whose payment is already fully refunded, orders whose buyer's personal data was erased, orders past their withdrawal deadline, and orders with no units left.
- **Which units are open.** Each order line is open for the units ordered minus any units already refunded or restocked and any units covered by a statement your team has not rejected. Refunding a unit that a statement already covers does not count that unit twice. A goodwill refund (a bare amount) names no units and does not reduce what can be withdrawn.

## Emails

- **To the customer — Withdrawal received:** sent automatically to the order's email address in the order's language, with the contents of the statement and the date and time it was sent. This confirmation is required by law and cannot be switched off.
- **To your team — Withdrawal statement:** sent to the store's contact email and the owner's email (with neither set, no one is alerted). You can manage it under <span class="sidebar-path">Settings → Emails</span>.
- **Status changes send no email.** Clicking **Accept**, **Reject** or **Mark as refunded** never emails the customer. **Refund this statement** sends the usual refund email, as every refund of money does.

## Things to know

- **Gift card purchases** are withdrawn from on the same form. Their statements are listed separately, see [Gift cards](/admin/marketing/gift-cards#a-buyer-withdraws-from-a-card-purchase).
- **Always on.** The withdrawal form has no feature switch and does not depend on your store's plan or on customer accounts being turned on.
- **Rejected and Refunded are final, with one exception.** Once a statement is **Rejected** or **Refunded**, you cannot change its status. If the payment provider reports a refund failed after it completed (Stripe can, days later), a statement that refund paid goes back to **Accepted**, so you can refund it again. A statement your team marked as refunded stays **Refunded**.
- **Statements cannot be edited or deleted.** They are the legal record of what the customer sent and when. Every status change is noted in the order's history, and the statement's **History** records which staff member made it.
- **Orders that never passed through Delivered.** If an order was moved straight to **Completed** without passing through **Delivered**, it has no delivery date and stays open for withdrawal until it is refunded, returned or canceled.
- **Erased buyer data.** Once a buyer's personal data on an order has been erased, the statement's name, email and reason are anonymised, and the statement can no longer be rejected, because a rejection needs a note. It can still be accepted or marked as refunded.

## Related

- [Refunds and disputes](/admin/sales/refunds-and-disputes)
- [Orders](/admin/sales/orders)
- [Emails](/admin/settings/emails)
- [Store settings](/admin/settings/store-settings)
