---
title: Orders
description: Find an order, move it forward, cancel it, and read its order and payment status.
---

# Orders

<span class="sidebar-path">Orders</span>

Every purchase is one order, whether a customer, a guest without an account or an AI agent placed it. This is where your team works every day: where is the order, has it been paid, and what comes next.

The number next to **Orders** in the menu counts the orders still **Pending**.

## What you see

### The list

| Column | What it shows |
|---|---|
| **Order** | The order's number. Click it to open the order. |
| **Customer** | The name and email on the order. Clicking it opens the order too. |
| **Created** | Date and time the order was placed. |
| **Status** | Where the order is in fulfilment (see [Order statuses](#order-statuses)). |
| **Follow-up** | A blue **Follow up** badge when the customer has waited too long for the parcel. See [Orders to follow up](#orders-to-follow-up). |
| **Total** | The amount the customer owes after discounts, points and gift cards, with the number of lines and the total quantity under it. |
| **Payment** | The payment status (see [Payment statuses](#payment-statuses)). |
| **Payment Method** | Viva Wallet or Stripe for a card payment, otherwise the method the customer chose, such as cash on delivery. |
| **Shipment** | The courier's own state for the parcel (ACS or BoxNow). |
| **Shipping** | Tracking number, carrier and city. |
| **Order source** and **Cart source** | Where the customer came from. See [Order source](/admin/sales/order-source). |

Each row has two quick buttons: **Download shipping voucher (PDF)**, the courier's label for the parcel, and **Customer's orders**, which lists everything else the same customer bought.

Above the list, tabs lead to **Order Items** (every order line separately, so you can see who bought a product), and, once myDATA is switched on or any exist, **Receipts** and **Credit Documents**.

### Filters and search

The filters panel lets you combine:

- **Status** and **Payment Status** (you may pick several values)
- **Document Type** (receipt or invoice) and **Wholesale**
- **Payment review**: **Charge waiting for a decision** (see [A payment that does not match its order](#a-payment-that-does-not-match-its-order))
- **Refund**: **Closed but still paid** (see [Refunds and disputes](/admin/sales/refunds-and-disputes))
- **Overcharge**: **Paid more than the order is for** (see [A customer paid twice](#a-customer-paid-twice))
- **Refund books**: **Receipt waiting for a refund** and **Beyond or short of the receipt** (see [Receipts and credit documents](/admin/sales/receipts#clear-a-receipt-difference)), and **Sale without a receipt** (see [Issue another receipt after a cancellation](/admin/sales/receipts#issue-another-receipt-after-a-cancellation) and [The customer kept the goods](/admin/sales/refunds-and-disputes#the-customer-kept-the-goods))
- **Chargeback**: **Goods not yet settled** (see [Settle a lost dispute](/admin/sales/refunds-and-disputes#settle-a-lost-dispute))
- **Needs follow-up** and **Recent Orders**
- the order source and cart source filters
- dates, country, region, payment method, shipping provider and shipping kind

Press the apply button once you have chosen. The search box finds an order by number, customer email, name or phone, city, tracking number or BoxNow voucher.

### The order page

The coloured button at the top right is the order's next step, such as **Start processing** or **Ship** (see [Move an order forward by hand](#move-an-order-forward-by-hand)). A warning above the cards tells you when the order is not to be sent, or when its payment is disputed.

Cards at the top show **Status**, **Payment**, **Total**, **Customer**, **Shipment** and **Receipt** (or **Invoice** for an invoice order). Below them are tabs: **Order Information**, **Billing / Invoice** (only when business invoices are switched on, or on an order that asked for an invoice), **Customer Information**, **Shipping Address**, **Payment Information**, **Shipping & Tracking** and **Additional Information**.

A click ID is a code that Google adds to your store's address when somebody clicks your Google ad, so that the sale can be credited to the ad. The order keeps it when the shopper came from an ad and accepted advertising cookies. **Additional Information** then shows **Ad click ID**, **Ad click ID type** (`gclid`, `gbraid` or `wbraid`) and **Ad click ID saved** (when the order stored it; empty on older orders, which did not record the time). On an order without a click ID, none of the three appears.

Further down: the order lines (read-only, see [Things to know](#things-to-know)), **Payment Transactions** (every charge, refund and chargeback), the receipt and credit documents, the order's history, and an ACS or BoxNow tab when a courier is attached.

After the step buttons, the header holds **Return and refund** while money can still be refunded, **Restock returned items** on a **Delivered**, **Completed** or **Returned** order with units not back in stock, **Download shipping voucher (PDF)** once the courier has issued a voucher, [**Send an email again**](#send-an-email-again) and, if the platform issues your receipts, the **Invoicing & myDATA** menu. **Record refund outcome**, **Settle chargeback (goods)** and **Acknowledge receipt differences** appear only on an order that needs them; see [Refunds and disputes](/admin/sales/refunds-and-disputes) and [Receipts and credit documents](/admin/sales/receipts).

## Tasks

### Find an order
1. Type the order number, the customer's email or phone, or a tracking or voucher number in the search box.
2. If there are many results, narrow them with **Status** or **Recent Orders**.
3. Open the order. To see the customer's other purchases, use the **Customer's orders** button on the order's row in the list.

### Move an order forward by hand
ACS and BoxNow move their orders by themselves. For the rest, such as an order you deliver yourself, open the order: its next step is the coloured button at the top. On a phone or a tablet the step buttons are also on the page itself, above the cards.

| The order is | Buttons |
|---|---|
| **Pending** | **Start processing** and **Ship** |
| **Processing** | **Ship** |
| **Shipped** | **Delivered** |
| **Delivered** | **Completed** |

1. Press the button. A window opens and nothing has changed yet.
2. Read what it says: what the customer receives, by email and in their store account, and, when the money is not in yet, what is known of the payment.
3. Confirm. **Start processing** tells the customer nothing.

**Before you go on, the window warns you** when the order is paid on delivery and not collected yet, when its payment is not recorded as received, when part of the money went back to the customer, and when a dispute is open on the payment: the customer's bank may then take the money back. The dispute warning is on the order's page too. These are warnings; you can still go on.

**When there is no step button**, either no step is left (**Completed**, **Canceled**, **Returned** or **Refunded**), or the order is not to be sent. The page then says why: its online payment went back to the customer in full, or it was canceled and nothing was collected. Do not prepare such an order; [cancel it](#cancel-an-order), so that its stock goes back.

**"Nothing was changed"** means the order moved while you had the window open: a colleague pressed first, the courier reported something, a voucher was issued or canceled, the payment changed or a dispute was opened. The message says what the order's status and payment are now. Look at the order again and decide. In the same way, a button on a page you left open for long can answer "This does not fit the order as it is now", with only a **Close** button.

**Status** cannot be typed on the order page. Only these steps and the list's actions change it, because they check that the move is allowed.

### Ship an order
1. Open the order and press **Ship**.
2. In **Courier** choose who takes the parcel. If they are not in the list, choose **Another courier** and write **The courier's name**: the customer then sees the name and the number, without a link to the parcel's page.
3. Write the **Tracking Number**.
4. Press **Ship**. The order becomes **Shipped**, and the customer is emailed the courier and the number, unless you have turned that email off.

- **You deliver it yourself.** Leave **Courier** and **Tracking Number** empty and press **Ship**. No shipping email goes out; a customer with an account gets a message there.
- **One without the other is refused.** A number needs its courier, and a courier needs its number.
- **The courier has already issued a voucher** (ACS or BoxNow). The window shows its number and asks for nothing: just press **Ship**. If the voucher cannot be cancelled any more, for example because it is on ACS's pickup list, its number is filled in for you: press **Ship**, or write another parcel's courier and number if you send that one in its place.
- **The courier was asked for a voucher and has not answered yet.** There is nothing to fill in either. The number is added to the order when it comes, and the email waits for it.
- **It is not known whether the courier issued a voucher.** Do not ship yet: press **Open the shipment** and settle it there first. See [ACS Courier](/admin/shipping/acs#a-voucher-request-that-got-no-answer).
- **The order's voucher was canceled.** Its number is not filled in for you, is refused if you type it again for the same courier, and is never emailed to the customer. Write the number of the parcel you are sending now. If a new voucher was asked for in the meantime, there is nothing to write: its number comes by itself.
- **The voucher has not been made yet.** The window tells you, because once the order is **Shipped** no voucher is requested for it by itself any more. If the parcel goes with that courier, wait for the voucher. If it goes with another one, write that parcel's number: it stays the one you wrote. The shipment's page says why there is no voucher, and so does the order's history if a request was still waiting.
- **You pressed Ship too early and the parcel is still with you.** Open the order's ACS or BoxNow shipment and press **Issue ACS voucher now** or **Create BoxNow parcel now**. The window asks you to confirm **The parcel is still here**. The new voucher's number goes on the order, and the customer is emailed it, unless you have turned that email off. If you had written a wrong number on the order, clear it first on the **Shipping & Tracking** tab. A customer who already had an email with a number gets no second one by itself: [send it again](#send-an-email-again).
- **Receipts issued by the platform.** The window also reminds you that the order's receipt can be issued and sent to myDATA when it ships.

**Has the customer been told?**

- While a **Shipped** order has no courier with a tracking number to send, its page says that the customer has not been told. The notice also stays while the only number is that of a canceled voucher. Fill both in on the **Shipping & Tracking** tab, and the email goes out, unless you have turned it off. If you deliver the order yourself, the notice stays until you press **Delivered**.
- Once the email has left, the order's history says so, with the address and the number. If you do not see it there, look for the email in the [email log](/admin/settings/emails#the-email-log) before you write to the customer yourself.
- **The address was wrong.** Correct it on the **Customer Information** tab: the next emails of the order go to the new one. Correcting it sends nothing by itself: [send the email again](#send-an-email-again). The email with the courier and the number can be sent again only while the order is **Shipped**. If it is already **Delivered** and the customer still needs them, write or call them yourself. What became of each email is in the same log.

### Move many orders at once
1. Tick the orders in the list.
2. From the actions choose, for example, **Mark selected orders as shipped**, and press **Run**. If one of them still waits for its ACS or BoxNow voucher, a page first tells you which: once it is shipped, that voucher is not requested by itself any more.
3. Read the messages at the top. An order that cannot move to that status, or that is not to be sent, is skipped, with the reason.

### Cancel an order
1. Tick the order in the list and run **Cancel selected orders and restore stock**. Only **Pending** and **Processing** orders can be cancelled.
2. The stock goes back, the customer gets an email and the courier is asked to cancel the voucher.
3. Gift cards and points used on the order go back to the customer. If the order was paid by card, the money is refunded in full at the same time.

If the courier does not cancel the parcel (for example, it is already on a pickup list), the order is cancelled anyway. A red message tells you so: arrange the parcel's return with the courier.

If the courier gives no answer at all (its system is down or too slow), the order is cancelled anyway and a yellow message tells you so. The parcel is still live and the courier may still collect it, so call the courier if it must not ship. Meanwhile a check that runs every 15 minutes sends the cancel again, for up to 24 hours after you cancelled (both are the platform's defaults). If the courier still never answers, a note in the order's history says so, and the parcel's return is yours to arrange.

If the refund does not go through, the order stays cancelled and the money stays with you. See [Refunds and disputes](/admin/sales/refunds-and-disputes#a-closed-order-is-still-paid).

### Refund a customer
Use **Return and refund** on the order page: choose the products that came back and put their units back in stock in the same step, or give a goodwill amount. A goodwill amount cannot restock: put the units back with **Restock returned items**. The whole process, including cash on delivery and card disputes, is on [Refunds and disputes](/admin/sales/refunds-and-disputes).

### A bank transfer has arrived
When the money for a bank-transfer order is in your account:

1. Open the order and press **Confirm payment received**. A bank-transfer order has the button only while it is still waiting for its payment.
2. **Amount received** must be exactly what the order costs.
3. In **Bank transaction reference**, enter the bank's id for the transfer. One transfer cannot pay two orders, so a reference that is already recorded is refused.
4. Confirm. The order is marked paid, and a **Pending** order moves to **Processing**.

- **The window says that the courier collects cash for the order.** Its ACS or BoxNow parcel is paid on delivery, so the money would be counted twice: ACS pays you by bank transfer too. If the customer really paid by transfer:
  - **The parcel has not left yet.** Cancel the voucher, then press **Confirm payment received**. The new voucher collects nothing, because the order's payment method is a bank transfer.
  - **An ACS parcel has left.** Call ACS so that it does not ask for the cash. Once it is delivered, press **Record COD received outside ACS** on the shipment: the order is marked paid.
  - **A BoxNow parcel has left.** The locker opens only after the customer pays there, and that marks the order paid. Give the transfer back to them yourself.

The order's history keeps who confirmed it, when, and how much. Card payments are never confirmed by hand: the payment provider records them. If you later refund this order, you pay the money back yourself, as for cash on delivery; see [Refunds and disputes](/admin/sales/refunds-and-disputes).

### Another courier company collected the cash
You sent an order that is paid on delivery with a company other than ACS and BoxNow, or with your own driver, and you now have the money:

1. Open the order and mark it **Delivered**, if it is not yet. Its page then shows **Confirm payment received** as its next step.
2. **Amount received** must be exactly what the order costs.
3. In **Courier company**, write who collected the cash. If the order has a courier, its name is already there. For your own driver, write their name.
4. In **Payout reference**, write the number on the company's payout. One payout often covers many orders: write the same number on each. For your own driver, write the date or your receipt's number.
5. Confirm. The order is marked paid and becomes **Completed**, with the customer's loyalty points as for any completed order. The customer gets no message about the payment.

You had already pressed **Completed**? The button is there too, as long as the payment is pending. The order stays **Completed** and is marked paid; its points were given when you completed it.

- **There is no such button** while the order follows an ACS or BoxNow parcel that is paid on delivery: that courier reports the cash itself.
- **You sent this parcel in place of one of ACS or BoxNow.** The window names that parcel if its cash may still come. If it does, the order shows as paid twice: see [A customer paid twice](#a-customer-paid-twice).
- **The window names another order.** Cash for the same tracking number is already recorded there, and the window says which company collected it. If that was another parcel, or both orders went in one, go on. If not, one of the two tracking numbers is wrong: check that this order's cash came too, and correct the wrong number.
- **ACS or BoxNow has paid the order already, and the other company collected too.** The payment is recorded once, so the button is no longer there. The customer paid twice: give the second amount back to them yourself.

The cash you have not received yet, from any courier, is on the [Dashboard](/admin/getting-started/dashboard#needs-attention), in **Cash on delivery not received**.

### Print the voucher or the receipt
- **Download shipping voucher (PDF)**, on the row or on the order page, fetches the label from the courier. The order page shows the button only once the courier has issued a voucher; the one on the row tells you if there is none yet.
- The receipt is the **Download PDF** link in the order's receipts tab. See [Receipts and credit documents](/admin/sales/receipts).

### Send an email again

A customer says that an email about their order never came, or you see that its address was wrong.

1. Open the order. If the address is wrong, correct it on the **Customer Information** tab and save.
2. Press **Send an email again** at the top of the page. On a phone it is in the **···** menu.
3. Check the address at the top of the window. The email goes there, and nowhere else.
4. Under **Which email?**, choose one. Under each you read when it last went, to which address and how it ended.
5. Press **Send again**. A message says that the email is on its way. Open the window again in a while to see how it went.

Anyone who can change orders can do this.

**What the line under each email means**

| It says | What to do |
|---|---|
| "Sent on … to …, and delivered." | The email arrived. Ask the customer to look in their spam folder before you send it again. |
| "Sent on … to …, and delivered. The customer marked it as spam." | It arrived. Speak to them in another way. |
| "Sent on … to …." | It left. If the customer does not have it, check the address and send it again. |
| "Left on … for …." | It has just gone out and there is no news of it yet. Wait a little and open the window again. |
| "Sent on … to …, but not delivered yet." | The customer's mailbox has not taken it yet. Wait: the provider keeps trying. |
| "Sent on … to …, and came back: it did not arrive." | The address is wrong or closed. Correct it, then send again. |
| "Could not be sent on … to …." | Check the address and send it again. |
| "Not sent on …: … does not take email." | An earlier email to this address came back. See [an address that does not take email](#an-address-that-does-not-take-email). |
| "Not sent on …: the order had no address then." | Write the address on the order, then send. |
| "Not sent on …: the order's address changed after it was asked for. If the address is right now, send it again." | Somebody corrected the address after the press. Look at it, and press again. |
| "Not sent on …: your store had this email turned off." | It is on again now, or it would not be in the list. Send it if the customer still needs it. |
| "Not sent on …: the order had changed and no longer called for it." | Look at the order as it is now, and send only if the email is still true. |
| "On its way out now." | Do not press. It is leaving. |
| "There is no record that it went out." | The sending stopped half way and nobody knows whether it left. Send it: at worst the customer gets it twice. |
| "It was sent earlier, or your store had it turned off then: there is no record here of when and where to." | An older order. Look in the [email log](/admin/settings/emails#the-email-log), or ask the customer. |
| "Not sent yet." | It has not gone out. You can send it now. |

**Which emails are in the list.** Only those that are true for the order as it is now: the confirmation, the email of its current status (for a **Shipped** order, the one with the courier and the number), one for each refund, the receipt and each credit document. These are not in it:

- an email your store has turned off in [Emails](/admin/settings/emails);
- any email of a card order that nobody has paid: the customer was never told about it;
- the confirmation, once all the money has gone back;
- the courier's "out for delivery" and "at the locker", the reply to a withdrawal and the reminder to write a review.

When there is nothing to send, the window says why.

**What the customer reads.** The email starts by saying that you are sending it again. It shows the order as it is today; the confirmation keeps the products and prices of the day it was placed. A refund email says that it is about the same refund, not a second one. A receipt or a credit receipt is the one already issued, with the same number: no new one is made and nothing goes to myDATA.

**If the address changed.** The email goes only to the address you saw when you pressed. If a colleague changes it at that moment, nothing is sent and the order's history says so. If the list changed while you had it open, you read "Nothing was sent: this changed since you opened it." and choose again.

The order's history keeps who asked, for which email, to which address, and how it ended.

#### An address that does not take email

If an earlier email came back from this address, the store sends nothing more there, and instead of the list you read why. If the address is wrong, correct it on the order and try again. If it is right, ask the platform's support to unblock it. The addresses are in the [suppression list](/admin/settings/emails#the-suppression-list).

### Export ad click IDs for Google Ads

This is for a store that uploads its own sales to Google Ads. If your store already reports purchases to Google Ads by itself (see [Server-side purchase reporting](/admin/marketing/server-side-purchases)), you do not need to upload them as well.

1. Tick the orders in the list. The date filters help you pick a period.
2. From the actions choose **Export ad click IDs (CSV)**. A file called `ad-clicks.csv` downloads.
3. Read the messages at the top. They say how many of the ticked orders were left out, because they have no ad click ID or because their online payment has not been completed. If no order is left to write, no file downloads.

The file has one row per order, oldest purchase first, with these columns: **Order Number**, **Purchase time**, **Amount Due**, **Currency**, **Status**, **Ad click ID**, **Ad click ID type** and **Ad click ID saved**. It holds no customer details.

- **Purchase time** is when the payment arrived for an order placed to be paid online, and when the order was placed for every other order (for example cash on delivery, bank transfer or payment in store), or when discounts and gift cards covered it in full. It is in your store's time zone.
- Canceled and refunded orders stay in the file, and **Status** shows it. Delete the rows you do not want to report.
- Google Ads does not accept the file as it is. Copy the columns into the upload template you download from Google Ads, and add the name of your own conversion action, exactly as it is written in Google Ads.
- One export takes up to 10,000 orders. With more ticked, nothing downloads: narrow the list with the filters.

### Add a tracking number by hand
1. Open the order, tab **Shipping & Tracking**.
2. Fill in **Tracking Number** and **Shipping Carrier**, and save.
3. The "your order has shipped" email goes out once the order is also **Shipped**, whichever of the two happens second. The number of a voucher that was canceled does not count: no email leaves with it.

While the order has a voucher of ACS or BoxNow that can still be cancelled, or one was asked for and has not come yet, another number is refused, and the message says what to do: cancel the voucher, wait a few minutes for the answer, or settle it on the shipment's page.

**You send another parcel in place of one that was lost or came back.** Its voucher cannot be cancelled any more, so write the new parcel's number and courier over it. From then on the order follows the new parcel: wherever the first one ends up, the order's status does not follow it, and a note in the order's history tells you. If the courier collected cash on delivery with the first parcel, the order counts as paid once the collection is reported (with ACS, at its payout) and the note says so: the new parcel must collect nothing, and an order that is already **Delivered** becomes **Completed**. An order that had already closed unpaid stays closed and owes that money back. If you find that the customer kept the first parcel after all, write its number back on the order: the order then takes the status its courier last reported, if it can still move to it. Correct the stock yourself when two parcels left and only one came back, because the order counts one. A customer who already had an email with the first number gets no second one by itself: [send it again](#send-an-email-again) while the order is **Shipped**. If it is already **Returned**, write or call them yourself.

If the order has not left yet, use **Ship** instead: it takes the number and moves the order in one step. See [Ship an order](#ship-an-order).

## Order statuses

| Status | Meaning | Can move to |
|---|---|---|
| **Pending** | Placed, nothing has happened yet. A card order waits for its payment. | Processing, Canceled |
| **Processing** | Confirmed and being prepared. Set automatically when a card payment succeeds or the courier voucher is created, or by you with **Start processing**. | Shipped, Canceled |
| **Shipped** | The courier reports the parcel on its way. Set automatically by ACS or BoxNow, or by you with **Ship**. | Delivered, Returned |
| **Delivered** | The courier reports delivery, or you press **Delivered**. | Completed, Returned |
| **Completed** | Delivered and paid. Set automatically once a delivered order is paid, also when you had given part of it back, or by you with **Completed**. Final. | — |
| **Canceled** | Closed before shipping; the stock went back. Final, unless [the customer had kept the goods](/admin/sales/refunds-and-disputes#the-customer-kept-the-goods). | Delivered or Completed, only then |
| **Returned** | The parcel is on its way back to you, or came back. Stock does not go back by itself. | Refunded, or Delivered or Completed when [the customer had kept the goods](/admin/sales/refunds-and-disputes#the-customer-kept-the-goods) |
| **Refunded** | A returned order whose money has all gone back. Final. | — |

A **Completed** order cannot be marked **Returned**. A card order usually becomes **Completed** as soon as it is delivered, so for a return you simply refund it with **Return and refund** and switch on **Put the returned units back in stock**.

## Payment statuses

| Payment status | Meaning |
|---|---|
| **Pending** | Nothing collected yet. Normal for cash on delivery until the courier pays you, and for a bank transfer until you confirm it. |
| **Processing** | Viva Wallet or Stripe is still working on the charge. |
| **Completed** | Paid in full, including an order covered entirely by gift cards or points. |
| **Failed** | The card payment was declined. An order still to be paid online is cancelled automatically after a while. |
| **Partially Refunded** | Part of the money went back; more can follow. |
| **Refunded** | Everything went back to the customer. |
| **Canceled** | Nothing was collected and nothing is owed, for example a cash-on-delivery parcel the customer refused. |

A late or repeated message from Viva Wallet or Stripe never moves a paid, refunded or cancelled payment back to **Pending** or **Failed**.

## A customer paid twice

Sometimes a customer pays the same order twice, for example from two browser tabs, or by paying an older payment link after opening a new one. Both payments stay on the order and the order is flagged:

- on the [Dashboard](/admin/getting-started/dashboard) as **Orders paid twice**;
- in the order list filter **Overcharge → Paid more than the order is for**;
- on the order's **Payment Information** tab, as **Overcharged at**;
- in the order's history, and by an email to your team (**Customer charged more than the order is for**, under **To your team** in [Emails](/admin/settings/emails)).

Nothing is refunded automatically, because which payment to give back is your call. The customer does not get a second confirmation email.

### Refund the extra payment

1. Open the order from the **Orders paid twice** row or the filter.
2. Work out the extra amount on **Payment Transactions**: everything charged, less what was already refunded or charged back, minus the order's **Total**. If goods already came back on this order (refunded, or a lost dispute you settled as returned), take their value off the **Total** too: the order is no longer for those goods.
3. Press **Return and refund**, enter the extra amount in **Goodwill amount**, choose the reason **Charged twice** and confirm.

A goodwill refund always gives back the extra payment first. A refund of products never does: the extra stays, to be refunded as a goodwill amount. That part does not undo the sale, so it gets no credit document and does not reduce the receipt; only what you refund beyond it counts as goods returned. See [How a refund is judged](/admin/sales/refunds-and-disputes#how-a-refund-is-judged).

The refund goes back against the order's payments oldest first; you cannot choose which payment it goes to. To give back one particular payment, refund it in your Viva Wallet or Stripe account instead: such a refund reaches the order on its own (see [Refunds and disputes](/admin/sales/refunds-and-disputes)).

Once the refunds bring what you hold back to the order's total, the flag clears by itself and the order leaves the dashboard row. There is nothing to tick off.

### The first payment went back, and then a courier collected cash

You refunded an order that was paid by card, sent it all the same for cash on delivery, and the courier collected the money. The cash is recorded on the order, and the order is flagged, because after the full refund it is for nothing any more.

**Ask the customer before you refund it.** If they kept the products, this cash is what they paid for them: press **The customer kept the goods** on the order's page. The sale counts again, in this month's turnover, and the order leaves the list. The window says what follows with its receipt (see [The customer kept the goods](/admin/sales/refunds-and-disputes#the-customer-kept-the-goods)). If they did not keep them, give the money back to them first, and then record it as above: no money leaves from here for cash, and the refund asks how you paid it back. See [Refund a cash-on-delivery order](/admin/sales/refunds-and-disputes#refund-a-cash-on-delivery-order).

For the next sale, place a new order instead of sending one you have refunded. The shop asks the courier for no voucher for an order whose money went back.

## A payment that does not match its order

When Viva Wallet or Stripe takes an amount that is not the order's total (most often a customer paying on an old checkout tab after the total changed), the order is not marked paid and is never cancelled automatically: a charged customer must not lose their order without a refund. Two more cases land here, both with Viva Wallet, before the payment's confirmation reached the order: a payment you refund in part in your Viva Wallet account, and a payment the platform finds already refunded or disputed at Viva Wallet when it checks before cancelling (see [What happens automatically](#what-happens-automatically)). The order shows:

- on the [Dashboard](/admin/getting-started/dashboard) as **Payments to review**;
- in the order list filter **Payment review → Charge waiting for a decision**;
- in the order's history, with what was collected against what the order is for, and by an email to your team.

The order keeps its stock until you decide it. Agree with the customer, then:

- **Keep the order**: settle the difference with the customer, then move the order forward by hand (see [Move an order forward by hand](#move-an-order-forward-by-hand)).
- **Give the money back**: refund the payment in your Viva Wallet or Stripe account. The refund reaches the order on its own (see [Refunds and disputes](/admin/sales/refunds-and-disputes)), and the order stays on the list: then cancel it (see [Cancel an order](#cancel-an-order)), which frees its stock. The customer places a new order. Until you cancel it, its payment reads **Pending**, because nobody has paid the order. If you send it for cash on delivery instead, the cash pays the whole order.

The order leaves the list once it is no longer **Pending**, or its payment is **Completed**. There is nothing to tick off.

## Orders to follow up

A customer who ordered a week ago and still has no parcel is about to contact you. The platform flags those orders so you can contact them first.

An order is flagged when it was placed at least 7 days ago and is still **Pending**, **Processing** or **Shipped**. The number of days is `ORDER_FOLLOW_UP_DAYS` under <span class="sidebar-path">Settings → Store Settings</span>. A card order still waiting for its payment is never flagged: it is an abandoned checkout.

An order is also flagged at once, however recent, when its BoxNow parcel was canceled and the order is still **Pending** or **Processing**, unless it is a card order still waiting for its payment: that one is not flagged until it is paid. The parcel is then marked **Canceled**, but the order keeps its status, its stock and its payment: nothing is cancelled or refunded for you. The reason reads "Needs follow-up: the parcel was canceled while the order is still open. Create a new parcel or cancel the order." See [Cancel a parcel](/admin/shipping/boxnow#cancel-a-parcel).

An order that is **Pending**, **Processing** or **Shipped** is flagged at once also when its BoxNow parcel is late and may still arrive:

- **It was not collected in time.** The reason reads "Needs follow-up: the parcel was not collected in time. The customer may still collect it for a short while." If the customer still wants it, tell them to collect it now. If they do not, it comes back to you and the order becomes **Returned** by itself.
- **BoxNow cannot find it.** The reason reads "Needs follow-up: the carrier cannot find the parcel and is looking for it." Check that it left your store. If it is not found, send another parcel. Otherwise, mark the order as **Returned** if it is **Shipped**, or cancel it if it is not **Shipped** yet, and give back what was paid.

If you sent another parcel and wrote its number on the order, the flag is about that one.

You see the flag in the **Follow-up** column, in the **Needs follow-up** filter, on the **Order Information** tab with the reason and the courier's last update, and on the [Dashboard](/admin/getting-started/dashboard) as **Orders to follow up**.

The flag disappears by itself once the order is delivered, completed, returned, cancelled or refunded. The late-parcel reason also goes when BoxNow finds the parcel. The canceled-parcel reason also goes when you click **Create BoxNow parcel now** on the shipment. That happens at the click, before BoxNow has accepted the new parcel, so open the shipment afterwards and check that it has a new parcel; if BoxNow refuses it (for example because the order number was already used), you get an alert and the parcel is not created. An order placed longer ago than the follow-up period stays flagged for its age even then. There is nothing to tick off.

### Change the follow-up period
1. Open <span class="sidebar-path">Settings → Store Settings</span> and search for `ORDER_FOLLOW_UP_DAYS`.
2. Enter the number of days and save. The list, the filter and the dashboard follow at once.
3. Enter `0` to stop flagging orders for their days. An order whose BoxNow parcel was canceled, or is late, is still flagged.

## A customer could not pay

A customer who placed a card order and left the payment page, or whose card was declined, does not have to order again. While the order is **Pending** and its payment window is open:

- On their account's order page, and on the order page they landed on after checkout, they see **Payment pending** with the amount due, the time until which they can pay, and a **Pay now** button. It opens a new payment page for the same order.
- On their cart and checkout, in the browser they ordered from, they see **Order #N is waiting for your payment** with **Pay now** and **View order**, so they do not order the same items again.

The button is not shown while Viva Wallet or Stripe is still working on a charge (**Processing**), or when the provider took an amount that did not match the total, so nobody is charged twice. Once the order is paid, or the time has run out, it gives way to a message: **This order can no longer be paid** or **The time to pay has run out**. If time runs out while the order still awaits online payment, the shop checks it for automatic cancellation (see [What happens automatically](#what-happens-automatically)).

What to tell a customer who says they could not pay:

1. Open the order and check **Payment** and **Status**. **Pending** with payment **Pending** or **Failed** can still be paid; **Processing** means wait; **Completed** means it was paid.
2. If it can be paid, ask them to open the order from their account, or to return to their cart in the browser they ordered from, and press **Pay now** before the time shown there.
3. If the time has run out, check whether the unpaid order has been cancelled and its stock freed. Once it has, they place a new order from their cart. The time to pay can be extended only by a new payment link, and never beyond the limit in [What happens automatically](#what-happens-automatically).
4. If they say they were charged once but the order still shows unpaid, do not ask them to pay again until you know why:
   - Read the order's history. A note such as "Viva Wallet payment … collected 40.00 but the order is for 45.00. It was not marked paid: reconcile it with the customer." means the provider took an amount that did not match the total. The platform does not mark the order paid and never cancels it automatically, your team gets an email, and **Pay now** is not offered. See [A payment that does not match its order](#a-payment-that-does-not-match-its-order).
   - With no such note and the payment **Processing**, the provider is still confirming. Wait a few minutes and look the payment up in your Viva Wallet or Stripe account. If the money was taken there and the order stays unpaid, [contact support](/admin/help/contact-support) with the order number.
   - A customer who was charged twice is a different case: see [A customer paid twice](#a-customer-paid-twice).

### Change the payment method

If the customer prefers cash on delivery or a bank transfer instead of a card, the order total stays the same.

1. Open the order. For cash on delivery, cancel any voucher already issued or requested first.
2. Press **Change payment method**.
3. In **Change how this order is paid**, choose cash on delivery or bank transfer under **New payment method** and press **Change payment method**.

The shop ends the online payment first so the customer cannot pay twice. If the check finds that the customer has paid or is paying, the payment method stays the same and you see why. If the customer has already paid the full amount, the shop records the payment and asks the courier for the voucher. If the change is refused for another reason after you cancelled a voucher, and you still send the order as it was, issue a new one from its shipment (**Issue ACS voucher now** or **Create BoxNow parcel now**).

Once you make the change, the order is confirmed and the customer and your team get their emails. If the order was already confirmed, no new email goes out. Tell the customer yourself in that case. For an unshipped order with a courier, the shop requests a voucher.

## Cancellations by the customer

A customer can cancel an order from their account while it is **Pending** or **Processing** and the courier can still take the parcel back. The courier is asked first:

- **The courier agrees**, or there is no voucher yet: the order is cancelled and refunded, as if you had cancelled it.
- **The courier refuses**, because it already has the parcel: nothing changes, and the customer is told it is too late. Expect them to ask for a return.
- **The courier cannot be reached**: nothing changes, and the customer is asked to try again.

## What happens automatically

- **Stock.** Checkout holds the stock for `STOCK_RESERVATION_TTL_MINUTES` minutes (30 by default). A failed card payment does not free it; the automatic cancellation below does, or a new order from the same cart that replaces it.
- **Unpaid card orders are cancelled.** Every 15 minutes the platform cancels a **Pending** order whose card payment failed more than `ORDER_AUTO_CANCEL_FAILED_PAYMENT_MINUTES` minutes ago (30). It also cancels a card order still unpaid once its payment window has passed: the payment link stays payable for `ORDER_ONLINE_PAYMENT_HOLD_MINUTES` (30), plus `ORDER_ONLINE_PAYMENT_GRACE_MINUTES` (5) for a confirmation still on its way. A new payment link can extend the window, but never past `ORDER_ONLINE_PAYMENT_MAX_HOLD_MINUTES` (60) from when the order was placed; after that the customer places a new order from their cart. Cash on delivery and bank transfer orders are never cancelled this way, even if you switched them from card payment.
- **One unpaid card order per cart.** When a customer goes back, changes something and orders again before paying, the earlier unpaid card order is cancelled on its own: its stock, coupon, gift card money and points go to the new order, its payment link stops working, the customer gets no email, and a note in its history names the new order. This happens whatever the new order is paid with, cash on delivery included. Orders that an AI app placed are left alone.
- **When the earlier order may already be paid.** If it was paid, is being paid, or Viva Wallet or Stripe cannot confirm that it can no longer be paid, no new order is placed: the customer is told to wait for the confirmation or to try again in a few minutes, and the checkout offers a **Try again** button after a short wait. This lasts until the automatic cancellation should have dealt with the order. After that, and at once for a payment waiting in **Payments to review** or one that takes days (a bank debit), the earlier order is left as it is, the new one is placed beside it, and a note on each asks you to check that the customer does not pay for both. One exception: if the store no longer has that provider's login details, it cannot ask it, so once the payment window has passed the new order replaces the earlier one.
- **A payment that arrives after the cancellation.** In rare cases a payment the bank was still deciding arrives after the order was cancelled. Your team gets an email and a note is added to the cancelled order, which appears under **Refund → Closed but still paid**: [refund it](/admin/sales/refunds-and-disputes#a-closed-order-is-still-paid).
- **A payment whose confirmation never arrived is not lost.** Before it cancels an unpaid card order, the platform asks Viva Wallet or Stripe whether the customer paid. A payment of the order's total marks the order paid, as the confirmation would have, and the confirmation that arrives later changes nothing. A payment of another amount is not marked paid: the order goes to **Payments to review**. So does an order whose Viva Wallet payment the check finds already refunded or disputed there (only Viva Wallet is checked for that). None of these is cancelled; see [A payment that does not match its order](#a-payment-that-does-not-match-its-order). If the provider cannot be reached, the order waits for the next check.
- **A refund made before the order was confirmed.** When Viva Wallet reports a refund you made in your account before the payment's confirmation reached the order, the payment is recorded with its refund. Refunded in full, so that you hold none of the customer's money, the order is cancelled, its stock freed and any gift card or points it used given back; refunded in part, it goes to **Payments to review**. An order already in **Payments to review** is never cancelled this way: the refund is recorded and the order stays on the list for you to close (see [A payment that does not match its order](#a-payment-that-does-not-match-its-order)).
- **A limit on unpaid card orders.** Checkout refuses a new card order from a customer who already has `ORDER_MAX_UNPAID_ONLINE_ORDERS` card orders waiting for payment (5 by default), with a message saying why. After a card payment fails, the order counts while it is pending and still awaits online payment. It stops counting if you switch it to cash on delivery or bank transfer. An unpaid order of the same cart does not count when the new one replaces it; one that is left as it is (see above) counts. The customer pays for or cancels one first. The check is made when the order is placed, so a card payment taken before the order exists (as some Stripe checkouts do) is not checked, and checkouts at the very same moment can each get through and go over the limit. Raise it if genuine customers hit the limit; `0` switches it off.
- **Courier voucher.** The shop requests a voucher right after checkout for cash on delivery, after payment for card orders, or when you switch a card order to cash on delivery or bank transfer. Once the courier issues the voucher, a **Pending** order moves to **Processing**.
- **With ACS, cash on delivery stays payment-Pending until ACS pays you.** ACS pays out days later. A nightly check matches the payout to the order and marks it **Completed**, without emailing the customer. With BoxNow, the payment is marked **Completed** as soon as the parcel is delivered.
- **An order is announced once.** The customer's "order received" or "payment confirmed" email, your team's new-order email and the customer's notification go out when the card payment goes through. An order for cash on delivery, BoxNow pay-on-the-go or bank transfer is announced as soon as it is placed or as soon as you switch a card order to one of these methods. A failed card payment sends nothing, and if an unannounced card order is cancelled for nonpayment, the customer gets no cancellation notice.
- **Emails to the customer**: order received or payment confirmed, shipped, out for delivery (ACS) or at the locker (BoxNow), delivered, cancelled, returned, one per refund, and the receipt when the platform issues it. A **Completed** set automatically sends nothing: the customer has just had the "delivered" email.

## Things to know

- **Guest orders** work like any other: the customer gets every email. A guest can open their order from the page they reach at the end of checkout for 14 days after ordering, and after that only you can: send a guest their invoice yourself if they ask for it later. Guests get no notifications inside the store. When a customer proves the email address of a guest order with a link or code sent to their mailbox (or signs up with Google or Facebook with that verified address), the guest orders placed with that address become their account's: nothing is sent and no loyalty points are given for an order already placed. If the account already had another verified address, this happens only when the customer adds and verifies the new one within the same sign-in (same browser, without signing out in between). From then on the order opens only after a sign-in: the guest link in its emails and the lookup by order number and email ask for it. The order's **User** field is read-only on the order page.
- **There is no Add order.** Every order is placed by checkout on the store, which prices it, holds the stock and applies the discounts.
- **A placed order's lines and amounts cannot be changed.** The products, quantities and prices of its lines, **Amount Due** and **Shipping Price** are read-only, on the order page and under **Order Items**: they are what the customer was charged and what the receipt shows. To give money back and put returned goods back in stock, use **Return and refund**; see [Refunds and disputes](/admin/sales/refunds-and-disputes). Each line also keeps the product name and SKU it was sold under, so renaming a product later does not change old orders, emails or receipts.
- **Payment Method and Payment Gateway are different.** **Payment Method** is what the customer chose. **Payment Gateway** is filled in by the platform to match the provider's messages: leave it alone.
- **Wholesale orders** keep the customer group and discount they were priced with. Changing the customer's group later does not change old orders.
- **An empty Shipment column** means no voucher has been created yet. The voucher button on the row will say so.
- The store-wide **Order History** and **Stock Logs** lists are open to the platform team only. Each order's own history is on its page. For anything older, [contact support](/admin/help/contact-support).

## Related

- [Refunds and disputes](/admin/sales/refunds-and-disputes)
- [Order source](/admin/sales/order-source)
- [Receipts and credit documents](/admin/sales/receipts)
- [Payment methods](/admin/settings/payment-methods)
- [Daily shipping routine](/admin/shipping/daily-routine)
- [Dashboard](/admin/getting-started/dashboard)
