---
title: Loyalty
description: "The Loyalty programme: how customers earn and spend points, tiers and levels, what happens on cancellations and refunds, and its settings."
---

# Loyalty

<span class="sidebar-path">Customers → Loyalty → Loyalty Tiers</span> and <span class="sidebar-path">Customers → Loyalty → Points Transactions</span>

With Loyalty, customers with an account earn **points** from their orders and spend them as a discount at checkout. Alongside, they collect **XP** (experience points), which do not go down when they spend and move them up a **level** and a **tier**.

## What you see

### Loyalty Tiers

| Column | What it shows |
|---|---|
| **Name** | The tier's name, with its icon. |
| **Required Level** | From which level up a customer enters this tier. |
| **Points Multiplier** | For example 1.5: customers in the tier earn 50% more points, if `LOYALTY_TIER_MULTIPLIER_ENABLED` is on. |

### Points Transactions

The movement history of all customers, read-only.

| Column | What it shows |
|---|---|
| **User** | The customer. |
| **Points** | Positive when added, negative when taken off. |
| **Transaction Type** | **Earn**, **Bonus**, **Redeem**, **Expire** or **Adjust**. |
| **Reference Order** | The order that caused it. |
| **Created At** | Date and time. |

On the customer's page (<span class="sidebar-path">Customers</span>) the **Loyalty & Engagement** section shows **Points Balance**, **Total XP**, **Level** and **Tier**.

## Tasks

### Turn the programme on

1. Ask the platform team to confirm your plan includes Loyalty.
2. Check the settings in the table below, under <span class="sidebar-path">Settings → Store Settings</span>.
3. Create tiers, for example "Silver" with **Required Level** 3 and "Gold" with 10.
4. Turn on `LOYALTY_ENABLED` (off by default). Points start with the next completed order.

### Explain a balance to a customer

1. Open **Points Transactions** and filter by **User**.
2. Read the rows in order: earnings per product, bonus, redemptions, expiries and corrections from cancellations or refunds.

### Add or remove points by hand

Only the platform team can do this. Send them the customer, the points and the reason.

### Change tier thresholds

Change the tier's **Required Level**. Two tiers cannot share a level. The tier the customer sees, and the one on their page here, changes at once. The tier's **Points Multiplier** and the notification for moving up follow the next time the customer gains or loses XP.

## How it works

**Earning.** When an order becomes **Completed**, the customer earns points for each product. With the defaults, 1 point per euro of the final price, rounded down. Example: a €24.80 product gives 24 points. If you set **Bonus Points** 5 on the product, it gives 29. The same amount is added to XP.

**Redeeming.** At checkout the customer chooses how many points to use. With the default, 100 points = €1 off. The discount covers only the products, not shipping or the payment fee. One redemption per order.

**Level and tier.** With the default, every 1,000 XP is one level: 2,500 XP means level 3. The tier is the highest one the level allows. When a customer moves up a tier they get a notification; when they move down, they do not.

**Cancellation or full refund.** The customer gets back the points they spent on the order, and loses the points and XP they earned from it, plus the new-customer bonus if it came from this order.

**Partial refund.** If the order was partly paid with points, some of them may be given back to the customer. The points they earned are not taken off until all of the order's money has been returned. If part of an order goes back before it becomes **Completed**, that order earns no points. If that refund then fails and no other part went back, the points are given.

**Lost payment dispute (chargeback).** The customer loses the points they earned but does not get back the ones they spent. If you want to give them back, ask the platform team. See [Refunds & disputes](/admin/sales/refunds-and-disputes).

### Negative balance

If the customer already spent the points of an order that was later canceled, the `LOYALTY_REFUND_ALLOWS_NEGATIVE_BALANCE` setting decides what happens:

- **On (default):** all the points are taken off and the balance goes negative. Later purchases pay it off, and the customer cannot redeem until it is positive again. That way nobody keeps points from a canceled order.
- **Off:** the deduction stops at zero and the points already spent stay spent.

Leave it on unless you want to be more lenient with your customers.

## Invite a friend

A customer invites a friend with a link. When the friend's first order is **Completed**, both earn points. It is **off** until you give the friend an amount above 0, and it needs the Loyalty programme on.

### Turn it on

1. Turn Loyalty on (see above).
2. Under <span class="sidebar-path">Settings → Store Settings</span> set `LOYALTY_REFERRAL_REFERRER_POINTS` (what the customer who invites earns) and `LOYALTY_REFERRAL_FRIEND_POINTS` (what the friend earns). Invitations run only while the friend's amount is above 0; the amount for the customer who invites can stay 0.
3. Set `LOYALTY_REFERRAL_MAX_FRIENDS` if 20 is not right for you.
4. Write the rules into your programme terms (see below).

### What customers see

- On their loyalty page, **Invite a friend**: what each side gets, their code and link with copy and share buttons, how many friends earned them points and how many points. They never see who the friends are.
- A friend who opens the link and goes to sign up sees a line saying they were invited. The store remembers the invitation in that browser for 30 days, until anyone signs in there. The first link wins, and a signed-in customer's click counts for nothing.
- The friend must **sign up** through the invitation before ordering. The invitation counts as soon as their account is made: when they enter the code emailed at sign-up, or at once when the sign-up needs no code, as with Google.

### See what happened

Open <span class="sidebar-path">Customers → Loyalty → Friend referrals</span>. It is read-only. Each row shows the **Referrer**, the **Friend**, the **Outcome** (**Waiting for the friend's first order**, **Paid**, **Not paid** or **Taken back after a refund**), **Why it was not paid**, the points on each side and the order. A decision is made once and is final. To pay someone anyway, ask the platform team to add points by hand.

### Why a reward is refused

| Why it was not paid | Because |
|---|---|
| The friend had already ordered from the store | They had an earlier order, also as a guest or under another account with the same email, or their first order was not placed with this account. |
| The friend has no verified email address | Nothing shows who they are. |
| The friend and the referrer use the same email address | One person, not two. |
| The order went to an address the referrer uses | The same country, postcode, street and number as an address the referrer saved or had an order delivered to. |
| The order went to the address of another friend already rewarded | So one household does not become a row of new friends. Neither side is paid. |
| The order was refunded or charged back | The customer's bank took all or part of the money back before the points were given. A refund does not end the invitation (see [After a refund](#after-a-refund)). |
| The order was wholesale and earns no points | While wholesale orders earn no points. |
| The referrer deleted their account | Nobody left to pay. |
| The referrer had already been rewarded for as many friends as the store allows | The friend is still paid; the referrer is not. |

**Addresses are not always compared.** An order collected from a locker or pickup point is never compared, because neighbours share one locker. So two friends collecting from the same locker both count. An address without a house number is not compared either, because it names a street or a village, not a home. The floor and flat do not matter, and Greek and Latin spellings of a street count as the same. Where nothing is compared, the friends limit only caps the customer who invites: every invited friend who completes an order still gets the friend's points. Weigh that when you set how much a friend earns.

### After a refund

When the order that paid the reward has all its money returned (refunds or a lost payment dispute), both rewards are taken back. With `LOYALTY_REFUND_ALLOWS_NEGATIVE_BALANCE` off, only what each account still has. A partial refund after the points were given leaves them.

When the friend's first order is refunded before the reward is given, in part or in full, that order gives no reward and the invitation stays open: their next completed order can give it. A reward that was given and taken back is not given again.

### Write your programme terms

Tell customers on your terms or programme page:

- how many points each side gets, and that they are given when the friend's first order is completed (for cash on delivery, when the courier pays the money over), at the amounts set at that moment;
- that it is for new customers who sign up through the link and confirm their email;
- how many friends one customer is rewarded for;
- that no reward is given for an order sent to an address the referrer or a rewarded friend already uses (pickup points, lockers and addresses without a house number are not compared), or for an order with a refund before the points are given (the friend's next order can still give it);
- that points from invitations are taken back if the order is refunded in full.

Referral points add no XP and do not expire.

## Points for blog quizzes

While the programme is on, a signed-in customer with a verified email address can earn points for finishing the [quiz of a blog post](/admin/content/blog/posts#add-a-quiz-to-a-post), once per post, whatever they answered. The points are a bonus: they do not raise the customer's level or tier and do not expire.

1. Name the quiz in the published terms of your loyalty programme. If you wrote your own privacy policy, add the section its page offers in the admin.
2. In **Store Settings**, set `LOYALTY_QUIZ_POINTS` to the points of a quiz.
3. In `LOYALTY_QUIZ_DAILY_LIMIT`, set how many quizzes a customer is rewarded for in one day.

If either setting is 0, or the programme is off, no points are given and readers see nothing about points. Otherwise, a guest who finishes a quiz is told what a customer earns and can sign in there. A customer who gets no points is told why: they already have them, their email is not verified, or they reached the day's limit. Someone who signs up with a second email address can earn again, so keep the points low.

## Settings

All under <span class="sidebar-path">Settings → Store Settings</span>.

| Setting | What it does | Default |
|---|---|---|
| `LOYALTY_ENABLED` | Turns the whole programme on or off, earning and redeeming together. | Off |
| `LOYALTY_POINTS_FACTOR` | Points per euro. With 2, each euro gives 2 points. | 1 |
| `LOYALTY_PRICE_BASIS` | Which price counts for points: the final price, or the price without VAT or without discount. | Final price |
| `LOYALTY_REDEMPTION_RATIO_EUR` | How many points make €1 off. | 100 |
| `LOYALTY_XP_PER_LEVEL` | How much XP each level takes. | 1000 |
| `LOYALTY_TIER_MULTIPLIER_ENABLED` | Higher tiers earn more points, by their **Points Multiplier**. | Off |
| `LOYALTY_NEW_CUSTOMER_BONUS_ENABLED` / `LOYALTY_NEW_CUSTOMER_BONUS_POINTS` | Bonus points on the first order that earns points. Adds no XP. | Off / 100 |
| `LOYALTY_POINTS_EXPIRATION_DAYS` | After how many days points expire. 0 = never. | 0 |
| `LOYALTY_REFERRAL_REFERRER_POINTS` | Points a customer earns when a friend they invited completes a first order. | 0 |
| `LOYALTY_REFERRAL_FRIEND_POINTS` | Points the invited friend earns. At 0, invitations are off. | 0 |
| `LOYALTY_REFERRAL_MAX_FRIENDS` | How many friends one customer is rewarded for. | 20 |
| `LOYALTY_QUIZ_POINTS` | Points for finishing the quiz of a blog post, once per customer and post. At 0, none. | 0 |
| `LOYALTY_QUIZ_DAILY_LIMIT` | How many quizzes a customer is rewarded for in one day. At 0, none. | 1 |
| `LOYALTY_REFUND_ALLOWS_NEGATIVE_BALANCE` | See "Negative balance" above. | On |
| `B2B_LOYALTY_ENABLED` | Whether wholesale-priced orders earn and redeem points. | Off |

`LOYALTY_XP_PER_LEVEL` and the redemption rate (`LOYALTY_REDEMPTION_RATIO_EUR`) must be greater than zero; a zero or negative value is refused when saved. The three `LOYALTY_REFERRAL_*` and the two `LOYALTY_QUIZ_*` settings take whole numbers from 0 up; a negative number is refused when saved.

On each product's page, the **Points Coefficient** multiplies its points (0 = no points) and **Bonus Points** adds a fixed number. See [Products](/admin/catalog/products).

## Things to know

- **Customers with an account only.** Guest orders earn no points.
- **Points arrive at Completed**, not at payment. For cash on delivery that happens when the courier pays the money over, a few days after delivery.
- **While the programme is off**, customers cannot earn, spend or see their balance, but balances stay. That time does not count towards points expiry. **Loyalty** is then in the last group of the menu, **Rarely used or off**, marked **Off**, so you can prepare the tiers.
- **Expiry.** Every night, points older than `LOYALTY_POINTS_EXPIRATION_DAYS` expire, never more than the customer holds.
- **Deleting a tier** moves its customers at once to the highest remaining tier their level allows, but until their XP changes they earn no tier multiplier. Better to raise its **Required Level** very high.

## Related

- [Users & addresses](/admin/customers/users-and-addresses)
- [Products](/admin/catalog/products)
- [Refunds & disputes](/admin/sales/refunds-and-disputes)
- [Customer groups & price lists](/admin/customers/groups-and-price-lists)
- [Store settings](/admin/settings/store-settings)
