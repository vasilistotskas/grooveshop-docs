---
title: Receipts and credit documents
description: The retail receipts and credit documents the platform can issue through AADE's myDATA, how to download, correct or cancel one, and how to issue an invoice for a business customer in timologio.
---

# Receipts and credit documents

<span class="sidebar-path">Sales → Receipts</span> · <span class="sidebar-path">Sales → Credit Documents</span>

By default you issue your retail receipts in your own fiscal device (ΦΗΜ) or e-invoicing provider. Then these two entries are not in the sidebar, and an order has no receipt or credit document tab, because there is nothing to show. In that case this page concerns you only for [invoices to business customers](#issue-an-invoice-for-a-business-customer). For what the law asks of you when a courier takes a parcel, see [If you issue your own receipts](/admin/sales/movement-receipts#if-you-issue-your-own-receipts). For the goods you receive, see [Goods you receive from suppliers](/admin/sales/movement-receipts#goods-you-receive-from-suppliers).

The entries appear when myDATA is switched on in Store Settings, even before the platform is ready to issue, so you can see where receipts will land. A receipt or credit document that already exists keeps its entry after myDATA is switched off, marked **Off**, in the last group of the menu, **Rarely used or off**.

The platform issues receipts itself, through AADE's myDATA, only for a business exempt from the fiscal device. Then it issues:

- the **receipt** when an order ships, or, for a courier or locker order, before the courier collects the parcel (see [Receipts for courier and locker orders](/admin/sales/movement-receipts));
- a **credit document** (the retail credit note) for every refund of goods made after the receipt.

Both lists are archives: you can browse, search and download, never edit or add.

## What you see

### The receipts list

| Column | What it shows |
|---|---|
| **Invoice Number** | The receipt number, in sequence within the year, with no gaps. The legal identifier is the MARK AADE assigns. |
| **Order** | A link to the order. |
| **Issue Date** | The date of the receipt. |
| **Total** | The total with VAT. |
| **Document** | **Download** for the PDF, or **Pending** while it is being prepared. |
| **myDATA** | Where the receipt stands with AADE, with the MARK once assigned. |

Filters: issue date, **Has PDF**, **myDATA Status**. The search box finds a receipt by number, order number, customer email or name, or MARK.

The receipt page shows the totals with a **VAT Breakdown** per rate (shipping and the payment fee included), the seller and buyer details as they were on the day, and the **myDATA (AADE)** block.

### The credit documents list

The same columns, with **Credit Number** and **Reason**. The reason is **Refund** for a document issued for one refund. It is **Order closed without a sale** for the single document that credits what is left of the receipt, for example when a cash-on-delivery parcel comes back.

### myDATA statuses

| Status | Meaning |
|---|---|
| **Not sent** | Not submitted yet. |
| **Pending submission** | Waiting to be sent. |
| **Submitted** | Sent, waiting for AADE's answer. |
| **Confirmed (MARK assigned)** | Registered. The PDF carries the MARK and the QR code. |
| **Rejected** | AADE refused it. Fix the cause and resend it from the order. Rejected receipts are counted on the [Dashboard](/admin/getting-started/dashboard) as **Receipts rejected by myDATA**. |
| **Canceled in myDATA** | Cancelled as issued in error. |

The customer is emailed a receipt or credit document only once AADE has registered it. A receipt for a courier or locker order is also held back until the parcel leaves.

## Tasks

### Download a receipt or credit document
1. Find it here by number, order number or customer, or open the order: its **Receipts** and **Retail Credit Documents** tabs list them.
2. Click **Download** (list) or **Download PDF** (order page). There is no public link to the file.

Customers receive their copy by email, and can download the receipt from their account once AADE has registered it.

### Issue an invoice for a business customer
At checkout the customer chooses **Receipt** or **Invoice**. For an invoice they give a Greek VAT number (ΑΦΜ), company name, tax office and business activity. The platform does not issue invoices: you issue it in AADE's free timologio app.

1. Open the order, tab **Billing / Invoice**. **To issue in timologio** lists the buyer's details and one line per VAT rate with net, VAT and total.
2. Issue the invoice in timologio with those details.
3. Back on the tab, fill in **Invoice number (timologio)** and **Invoice MARK (timologio)**, and save. The order's **Invoice** card then shows the number.
4. If you later issue a credit invoice, record **Credit invoice number (timologio)** and **Credit invoice MARK (timologio)** the same way.

The invoice option at checkout can be switched off with `B2B_INVOICING_ENABLED` under <span class="sidebar-path">Settings → Store Settings</span> (on by default).

### Fix a wrong receipt PDF
1. Correct the cause: the seller details under **Store Settings** (the keys that start with `INVOICE_SELLER_`), or the VAT rate of an order line (next task).
2. On the order, choose **Invoicing & myDATA → Regenerate receipt (same number)**. The number and date stay; the PDF is made again.
3. If AADE has already registered the receipt, its figures cannot change. A wrong registered receipt is corrected by a credit document, or cancelled only if it never reached the customer (see below).

### Correct the VAT rate of an order line
1. Open the order and, in its products, open the line.
2. Under **Order Item Information**, correct **VAT Rate** and save.
3. Back on the order, choose **Invoicing & myDATA → Regenerate receipt (same number)**.

Once the receipt has a MARK, **VAT Rate** is read-only.

### Resend to myDATA
1. On the order, open **Invoicing & myDATA**.
2. **Send receipt to myDATA** resends a receipt that was rejected or never answered. **Issue credit documents (myDATA)** does the same for the credit documents.
3. Refresh the list to see the new status and the MARK.

You rarely need it for a document AADE never answered: the platform sends a receipt or a credit document whose send got no answer again by itself, about every 15 minutes, until AADE registers it. A send still waiting for AADE's answer is never sent over: it is sent again only once its time to answer has passed. A rejected document waits for you, because AADE refused its content or the store's credentials.

### Cancel a document issued in error
A receipt is cancelled from its order, a credit document from its own page, one document at a time:

- **Receipt:** open the order and press **Cancel receipt in myDATA (issued in error)**.
- **Credit document:** open it from <span class="sidebar-path">Sales → Credit Documents</span> and press **Cancel in myDATA (issued in error)**. There is no button on the list, so a filter or a selection can never cancel several documents at once.

Both buttons first show a confirmation: it cancels the document at AADE, it cannot be undone, and it is only for a document issued in error and never used. Nothing is sent to AADE until you confirm. For a receipt, the window also names which one: if the order has got another receipt since you opened it, nothing is cancelled and a message says so.

A credit document that AADE has not registered yet (it has no MARK), or one already cancelled in myDATA, is refused with a message, and nothing is sent.

If myDATA does not answer a cancellation, it may have made it all the same. The platform asks by itself and writes in the order's history whether the document was cancelled or still stands. If it is a receipt, nothing else is done with it until then: a refund gets no credit document yet, no return receipt is issued, and the customer is neither emailed the receipt nor offered it for download. A credit document is only not emailed until then. If it turns out that the document stands, all of that goes on by itself. If your store issues its documents by hand, press **Issue credit documents (myDATA)** or **Record returned parcel (myDATA)** on the order. While myDATA just does not answer, the platform goes on asking. If for a day myDATA does not show the document to your store, or refuses its credentials, it stops asking and leaves it to you: a note in the order's history says what to check and which button to press.

**What you cancel first.** A receipt is not cancelled while another document of it is in force in myDATA: a credit document, or the return receipt of a parcel that came back (see [When a parcel comes back undelivered](/admin/sales/movement-receipts#when-a-parcel-comes-back-undelivered)). A message names each one. Cancel it from its own page, then cancel the receipt. If AADE has not said yet whether it registered such a document, the message says whether the platform asks again by itself or the order's history tells you what to do. A document that AADE never registered does not stop you: it is withdrawn together with the receipt.

If the customer was given the receipt or its credit document, cancel neither. The credit document already corrects the receipt, and your books are right as they stand.

AADE allows it only for a document that never reached the customer. The platform emails each document as soon as AADE registers it, except a receipt for a courier or locker order, which waits until the parcel leaves. Before that, such a receipt has not reached the customer yet. In practice the right tool is almost always a credit document.

### Issue another receipt after a cancellation
Once the receipt is cancelled in myDATA, the sale has none. The order's history says whether it can have another. If it can and the parcel has left, the order waits under **Sales without a receipt** on the Dashboard, and under the order list's filter **Refund books → Sale without a receipt**, until you issue it.

1. Open the order and press **Invoicing & myDATA → Issue receipt (myDATA)**.
2. Read the message. If a receipt is on its way, it says that it is scheduled. If not, it says why.

The new receipt has today's date and a new number, and the customer gets it by email. It is for the money you keep: what you had paid back is taken off it, and needs no credit document. The cancelled receipt stays in the list, as **Canceled in myDATA**.

You get no new receipt when:

- the order was refunded in full, was cancelled, or closed unpaid: there is no sale to put on a receipt;
- a credit document of the cancelled receipt is still in force: cancel it first, or the refund would count twice.

Only you can have another receipt issued. The platform never replaces one that you cancelled, not even when the order ships. If the parcel has left already, the new receipt does not declare its movement, and the order's history says so. If it left in an earlier month, the history also says in which VAT return the sale belongs. Show that note to your accountant.

### A receipt is waiting for a refund
A receipt is due when the order ships. A refund still waiting for the provider's answer does not hold the receipt back on its own: its place on the receipt was fixed when you made it. The receipt waits only when another refund reached the order meanwhile, for example one made in your Viva Wallet or Stripe account, whose share depends on that answer: until the first refund is settled, the receipt cannot know how much to show. The [Dashboard](/admin/getting-started/dashboard#alerts) lists these orders as **Receipts waiting for a refund**, each with the refund it waits for.

1. Open the order from that alert, or filter the order list with **Refund books → Receipt waiting for a refund**.
2. Settle the refund it waits for: record its outcome with **Record refund outcome**, or finish a gift card and points refund that stopped (see [Refunds and disputes](/admin/sales/refunds-and-disputes#finish-a-gift-card-and-points-refund-that-stopped)).
3. Within five minutes the receipt is issued on its own and the order leaves the alert.

On such an order, **Issue receipt (myDATA)** does not schedule anything: it tells you the receipt is deferred and which refund it waits for.

### Clear a receipt difference
Two Dashboard alerts point at orders whose receipt and refunds do not match, so your accountant has to look at them:

- **Refunded money beyond the receipt**: the order was refunded more for goods than its receipt holds. No credit document can be issued for the part past the receipt.
- **Receipts short of goods the customer kept**: a refund the receipt was issued without later failed at the provider, so the customer kept goods the receipt does not show. The receipt needs correcting.

1. Open the order from the alert, or filter the order list with **Refund books → Beyond or short of the receipt**.
2. Read the order's history: it says how much is past the receipt, or how much the receipt is short.
3. Settle it with your accountant.
4. On the order, press **Acknowledge receipt differences**. The order leaves both alerts, and its history notes who acknowledged it and the amount.

A new difference on the same order, from a later refund, shows up again.

### A refund failed after its credit document
Stripe can report a refund failed days after it went through. If its credit document was already issued, the document stays, because it is the record of what was sent to AADE. The Dashboard shows **A refunded credit document was reversed**, with a link to each document, and the order's history explains it. Ask your accountant how to correct it. If the document is cancelled in myDATA, the alert goes away.

## When documents are issued

- **The receipt**, once a receipt order **ships**, cash on delivery included. It is issued once per order and emailed to the customer in their language. A courier or locker order is the exception once you have set the dispatch point: its receipt is issued earlier, as [described here](/admin/sales/movement-receipts).
- **Net of earlier refunds.** If money went back before the receipt (to the card, or onto gift cards), the receipt shows only what was finally paid. Giving back a duplicate payment does not reduce it, and points were never on it. If everything went back, no receipt is issued.
- **Not while another refund's share depends on an unanswered one.** A refund still waiting for the provider's answer does not delay the receipt by itself. The receipt waits only when another refund reached the order meanwhile and its share depends on that answer; once the first refund is settled, the receipt is issued on its own. See [A receipt is waiting for a refund](#a-receipt-is-waiting-for-a-refund).
- **A credit document for each refund after the receipt**, once the receipt is registered. It covers what went back for the goods: money to the card, cash you paid back, or value returned onto gift cards. The part of a refund that gives back a duplicate payment gets none, and neither do points given back (see [How a refund is judged](/admin/sales/refunds-and-disputes#how-a-refund-is-judged)).
- **Its VAT split is fixed when you make the refund.** A refund of products carries exactly the VAT rates of those products, and of the shipping when it goes back too: returning one 13% item from an order of 24% and 13% products credits 13% only. A goodwill amount is split over the receipt's VAT rates in proportion to what each rate still holds at that moment. Either way the split stays however the other refunds of the order turn out, and together the credit documents never exceed the receipt.
- **Only for what really went back.** A refund the provider reported failed before its credit document was issued is credited only for the part that stands.
- **A lost card dispute is credited only if the goods came back**, once you say so with **Settle chargeback (goods)** on the order (see [Card disputes](/admin/sales/refunds-and-disputes#card-disputes)). If the customer kept the goods, the bank took the money back but you did not undo the sale, so no credit document is issued.
- **Never past the receipt.** If the refunds for goods add up to more than the receipt holds, the part past it gets no credit document, and the order is listed on the [Dashboard](/admin/getting-started/dashboard#alerts) for you to check (see [Clear a receipt difference](#clear-a-receipt-difference)).
- **One closing credit document** when an order ends without a sale after its receipt, such as a cash-on-delivery parcel that came back.
- **Orders that came back with nothing paid** get no receipt if they had none: no sale took place. If the courier's cash comes later and the customer did keep the goods, see [The customer kept the goods](/admin/sales/refunds-and-disputes#the-customer-kept-the-goods).
- **Orders cancelled before shipping** never get a receipt that reaches the customer. For a courier or locker order whose receipt was already issued, it is cancelled in myDATA (see [Receipts for courier and locker orders](/admin/sales/movement-receipts)).

With `MYDATA_AUTO_SUBMIT` off, nothing is issued on its own: use **Issue receipt (myDATA)** and **Issue credit documents (myDATA)** on the order. Pressing them twice never issues twice: if the order has its receipt already, a message says which one.

## Receipts for courier and locker orders

When an order goes by courier (ACS) or to a locker (BOX NOW), the law asks for a receipt that declares the movement of the goods, and AADE must receive it before the courier collects the parcel. So the receipt is issued earlier than for other orders, as soon as the voucher or the locker parcel exists, once you have set your dispatch point. The customer gets it when the parcel leaves.

The [Receipts for courier and locker orders](/admin/sales/movement-receipts) page covers the dispatch point, what the receipt shows, resends when myDATA does not answer, refusals, and what a cancellation does to it.

## Set up issuing through myDATA

Only for a business exempt from the fiscal device. Ask your accountant first: selling online does not exempt a business on its own.

1. Fill in the seller details under **Store Settings**: the keys that start with `INVOICE_SELLER_` (legal name, VAT number, tax office, address).
2. Enter your myDATA user ID and subscription key on <span class="sidebar-path">Settings → Store Profile</span>, tab **Invoicing & myDATA**.
3. In **Store Settings**, write the legal ground of your exemption in `MYDATA_FHM_EXEMPTION_GROUND`, as your accountant confirms it.
4. Switch on `MYDATA_ENABLED`, and `MYDATA_AUTO_SUBMIT` if you want documents issued without pressing a button.
5. `MYDATA_ENVIRONMENT` is **Test** (AADE's test system) by default. Choose **Real** when you are ready to issue real tax documents.
6. If you ship with ACS or BOX NOW, set your [dispatch point](/admin/sales/movement-receipts#set-your-dispatch-point).

Until myDATA is switched on, with the legal ground and the user ID and key in place, the order page shows no **Invoicing & myDATA** menu. Its **Receipt** card then reads **Issued by the store outside the platform**.

## Things to know

- **Each order line keeps the VAT rate it was sold at.** Changing a rate under [VAT rates](/admin/settings/vat-rates), or a product's rate, never changes an existing order or its documents.
- **Shipping and the payment fee follow the products' VAT rate.** When the order mixes rates, they are split over the rates in proportion to the products.
- **Gift cards are a way of paying, not a discount.** They do not reduce the receipt. The sale of a gift card itself is never sent to myDATA.
- **Discounts from promotions and points** are spread over the lines before VAT, so the receipt shows VAT on what the customer actually paid.
- **Receipt and credit numbers** run in their own yearly sequences. To reserve numbers, [contact support](/admin/help/contact-support).

## Related

- [Orders](/admin/sales/orders)
- [Refunds and disputes](/admin/sales/refunds-and-disputes)
- [VAT rates](/admin/settings/vat-rates)
- [Business customers](/admin/customers/business-customers)
- [Store settings](/admin/settings/store-settings)
- [Store profile](/admin/settings/store-profile)
