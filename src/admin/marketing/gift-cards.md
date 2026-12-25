---
title: Gift cards
description: "Issuing and sending a gift card, correcting a balance, blocking a card, a lost code, how shoppers pay with a card, refunds, withdrawals and expiry."
---

# Gift cards

<span class="sidebar-path">Marketing → Gift Cards → Gift Cards</span>

A gift card is a code with a money balance that the shopper spends at checkout. It is a way to pay, not a discount: the receipt shows the full value and VAT, and the card amount as a payment. Here you issue cards, send them and correct balances.

## What you see

| Column | What it shows |
|---|---|
| **Code** | The card's code. Whoever has it can spend the balance. |
| **Balance** | How much money is left on the card. |
| **Initial Value** | Its value when issued. |
| **Status** | **Active**, **Disabled**, or **Expired**. |
| **Source** | **Issued by admin** or **Purchased in store**. |
| **Recipient Email** | Who it was or will be sent to. |
| **Expires At** | Expiry date. Empty means it never expires. |
| **Delivered At** | When the email with the card went out. |

Search finds a code, a recipient email or the email of the account that holds the card. Below each row the **Ledger** opens: the card's history of movements.

The card page has the tabs **Card** (value, status, expiry, **Issued To**) and **Delivery** (recipient, sender, message, **Deliver At**). The buttons at the top right are **Adjust balance**, **Disable card** and **Resend delivery email**.

### A card's movements

| Kind | What it means |
|---|---|
| **Issue** | The card was created with its initial value. |
| **Redeem** | The shopper paid for an order with the card. |
| **Refund credit** | Money came back to the card from a cancellation or refund. |
| **Adjust** | A correction by staff, with a reason. |
| **Expire** | The card expired and its balance was set to zero. |

Every movement of every card is under <span class="sidebar-path">Marketing → Gift Cards → Transactions</span>. Cards that shoppers bought from the storefront, with their payment status, are under <span class="sidebar-path">Marketing → Gift Cards → Purchases</span>. Both lists are read-only.

## Tasks

### Issue and send a card

1. Click **Add** and enter the **Initial Value**.
2. Leave **Expires At** empty for the default validity (five years), or set a date.
3. If the customer has an account, pick it in **Issued To** so they see the card in their account.
4. On the **Delivery** tab fill in **Recipient Email**, name and message. Save; the code is created for you.
5. To send it now, click **Resend delivery email**. To send it later, set **Deliver At**. Every morning at 06:00 the cards whose time has come go out. The date must be at least one day before the card expires; otherwise the form says the latest date it takes.

Saving alone does not send an email.

**Large amounts need the Owner.** An Admin or Staff member cannot issue a card, or add to a balance, for more than `GIFT_CARD_STAFF_ISSUE_LIMIT` (€500 unless you changed it) in one step: the save is refused with a message that the store's owner can do it. The Owner can. The card's **Issue** or **Adjust** movement then says the amount was above the limit and who authorised it. There is also a daily cap: one Admin or Staff member cannot put more than `GIFT_CARD_STAFF_DAILY_LIMIT` (€1,000 unless you changed it) on gift cards in any 24 hours, all cards together. Taking value off a card has no limit.

### Correct a balance

1. Open the card and click **Adjust balance**.
2. In **Adjustment amount** enter a positive amount to add or a negative one to remove (never more than the balance). Enter a **Reason** and confirm.

The correction is recorded as an **Adjust** movement with your name. Movements are never deleted; a mistake is fixed with another adjustment.

### Block a card

1. Click **Disable card**. From then on the card is refused at checkout; the balance stays.
2. To turn it back on, set **Status** to **Active** on the **Card** tab and save.

### The customer lost the code

1. Search by the recipient's or the account's email.
2. Open the card, check the **Recipient Email** and click **Resend delivery email**.

The email is not sent, and a message says so, when the card is blocked, expired or empty, has no recipient email, or its payment is in dispute.

### An address refuses the card's email

When the recipient's address refuses the email, the card shows as not delivered and is sent again the next morning. After three refusals in a row the store stops trying and your team gets the email **Gift card not delivered**. Do one of the two:

- Correct the **Recipient Email** on the card and save: it goes out the next morning. For a card you issued without a **Deliver At** date, also click **Resend delivery email**.
- Click **Resend delivery email**: it goes out at once.

A card you issued without a **Deliver At** date is not sent again by itself, so you are told at the first refusal.

The email can also come when nothing is wrong with the address: your email provider accepted the card's email three times and could not send it, for example because the month's emails were used up. The store then goes on trying every morning. A card without a **Deliver At** date is not tried again, and you are told at the first failure.

### Close a payment dispute that stayed open

Your payment provider tells the store when a dispute ends, and the card is then released or voided by itself. If the dispute has ended and the purchase still shows it open, close it yourself. Whoever may refund an order can do it.

1. Check the dispute in your Viva Wallet or Stripe account. If it is not over and you release the card, you can lose what is spent from it.
2. Open the purchase in <span class="sidebar-path">Marketing → Gift Cards → Purchases</span> and click **Close the dispute**. The button is there only while a dispute is open.
3. Choose the **Dispute**. Beside it you read what your payment provider says of it now.
4. Under **How it ended** choose **In the store's favour: the card can be used again** or **Against the store: the card is voided for good**, and write a **Reason**. Only your team sees it.

What your payment provider contradicts is refused: a win that it shows as lost, or a loss that it shows as won or has no record of. The **Payment disputes** tab of the purchase keeps every dispute, with who closed it and why. With two disputes at once, the card works again when none is open.

### What a buyer sees before paying

Beside the pay button the purchase page links your terms of use and privacy policy, and says how long the buyer can withdraw, that the card is blocked when they do and the value not used is refunded, and where to do it. If one of the two texts changes while they are on the page, no payment starts: the changed text is linked above the notice, and the next press accepts it. If your store has no text to show for one of them, no card can be bought.

On your withdrawal page, while gift cards are on or once one has been bought, the buyer first chooses between an order and a gift card purchase.

### What the buyer's receipt says

The receipt a buyer gets by email states the purchase number, which the withdrawal form asks for, their right of withdrawal, how to use it online and your business as the seller. It carries the model withdrawal form as a PDF and, when the purchase page showed your terms of use, those terms as they accepted them. A guest withdraws with the purchase number and the receipt's email address. A buyer who was signed in signs in and leaves the email empty.

The receipt is sent even if you have switched gift cards off since the payment.

### A buyer withdraws from a card purchase

Buying a gift card is a distance contract, so the buyer has a right of withdrawal and uses your store's withdrawal form, as for an order. The period is at least 14 days from the day they paid, or your `RETURN_WINDOW_DAYS` if that was longer on that day; a last day on a Saturday, Sunday or Greek public holiday runs to the end of the next working day. Only the buyer can withdraw, never the recipient: a guest with the purchase number and their email, and a purchase made from an account only from that account. Once nothing is left to refund, there is nothing to withdraw.

As soon as the statement is sent, the card is blocked, so it cannot be spent while you refund it. The statement pays nothing back by itself.

1. Open <span class="sidebar-path">Marketing → Gift Cards → Gift card withdrawals</span> and the statement.
2. Read **Still to refund**: the price less what was used on orders, and less what was already refunded or removed by staff.
3. Refund that amount from your Viva Wallet or Stripe account. The statement then changes to **Refunded** by itself.

- **Paid back another way?** Click **Mark as refunded**. It pays nothing and empties the card. Do not use it for a refund made in your provider's account: that one counts twice.
- **The statement does not count?** Click **Reject** and write why. The card can be used again, and its expiry moves on by the time it was blocked. The buyer is not emailed: tell them yourself. You cannot reject once money has been paid back for it.
- **Payment in dispute.** While **Payment dispute** shows an open dispute, do not pay the buyer: their bank may return the same money.
- **The recipient returns goods paid with the card.** The value goes back on the blocked card and is added to what you owe the buyer. A closed statement opens again, and you get the email again.
- While a statement is waiting, the card cannot be switched on again and its balance cannot be adjusted.
- The buyer gets an email that the statement arrived, and your team gets one too. All this works also while gift cards are switched off.

## Things to know

- **Two switches.** Gift cards work only if your plan includes them and `GIFT_CARDS_ENABLED` is on under <span class="sidebar-path">Settings → Store Settings</span> (off by default). While it is off, shoppers cannot buy or use a card, and cards do not expire. That time is added to every active card's expiry when you turn them back on. A paid card that should have been sent meanwhile goes out the first morning after that. One with a later delivery date waits for it, and one that is blocked or whose payment is in dispute is not sent.
- **The code is all anyone needs.** Whoever has it can pay with the card. Be careful who you send exports of this list to.
- **At checkout** a shopper can use up to three cards per order. If the cards cover the whole amount, the order counts as paid at once. Otherwise they pay the rest with one of your payment methods.
- **A gift card combines with any promotion.** It is not a coupon and has no conditions.
- **Refunds.** On a cancellation, the card gets back everything it paid. On a refund, the money the shopper paid with their payment method (a bank card, say) is returned first, and only what is left goes back onto the gift card. If the card expired in the meantime, it gets a new validity so the money can be spent. See [Refunds & disputes](/admin/sales/refunds-and-disputes).
- **A lost payment dispute** (chargeback) does not give value back to the gift card.
- **While the payment of a bought card is in dispute, the card is on hold.** The checkout refuses it and says why, no email carries its code, and it does not expire. Its page and the list show **On hold**. An order already placed with it stands.
  - **You win the dispute,** and no other is open: the card works again, and its expiry moves on by the time it was on hold. If it was not sent yet, it goes out the next morning, or on its delivery date if that is later, as long as gift cards are on.
  - **You lose it:** the card is voided. What was spent before the dispute is your loss: the email about the dispute says how much, and so does **Used on orders** on the purchase's page (<span class="sidebar-path">Marketing → Gift Cards → Purchases</span>).
- **Expiry.** Every night expired cards are set to zero. The recipient gets a reminder email 30 days before, once, if the card was sent to them (a card you issued and never sent gets none); change the number of days with `GIFT_CARD_EXPIRY_REMINDER_DAYS` (0 = no reminder). A new card's default validity is `GIFT_CARD_VALIDITY_DAYS` (1825 days).
- **Buying from the storefront.** A shopper buys a card of €10 to €500 (`GIFT_CARD_MIN_AMOUNT` and `GIFT_CARD_MAX_AMOUNT`) and pays online. It is not an order: no stock, no shipping, and no retail receipt for the tax office. The buyer gets the purchase receipt described above by email, and the recipient gets the card. A delivery date the buyer chooses must also be at least one day before the card expires.
- **Refunding a card purchase.** If you refund the full amount from your Viva Wallet or Stripe account, the card is cancelled automatically. If the shopper had already spent part of it, you get an email; that email can be [switched off](/admin/help/automatic-tasks#stop-an-email-to-the-store).
- **myDATA.** Selling a gift card is not reported. When an order is paid with a card, the payment type reported is set by `MYDATA_GIFT_CARD_PAYMENT_TYPE` (3 = cash, the default; 5 = on credit). Ask your accountant before changing it.

## Related

- [Promotions](/admin/marketing/promotions)
- [Refunds & disputes](/admin/sales/refunds-and-disputes)
- [Receipts](/admin/sales/receipts)
- [Store settings](/admin/settings/store-settings)
