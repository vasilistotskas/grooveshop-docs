---
title: Turnover
description: Read your turnover for any period, by quarter, month, week or day, against last year, broken down by payment method, category, product, channel or VAT rate, and download it as a CSV or Excel file.
---

# Turnover

<span class="sidebar-path">Sales → Turnover</span>

The figure your accountant asks for: what you sold without VAT, shipping and payment fees included, less the money you gave back. Only the **Admin** and **Owner** roles see this page; **Staff** do not (see [Roles & team](/admin/getting-started/roles-and-team)).

## What you see

- A filter bar: **From** and **To** dates, **Group by period** (quarter, month, week or day), **Compare with** (nothing, or the same period last year) and **Break down by** (payment method, category, product, channel or VAT rate). The page opens on this year, by month, against last year.
- A **Year** shortcut for each year since your first sale.
- Eight totals for the range: **Net turnover**, **Returns**, **VAT**, **Gross**, **Orders**, **Average order**, **Units sold** and **Awaiting collection**. When you compare, **Net turnover** also shows the change against the same period last year.
- A bar chart of **Net turnover** for each period, with last year's bar beside it when you compare.
- A table with one row for each period and a **Total** row. A period with no sales shows zeros.
- When you break down, a second table with the biggest groups first.
- **Export CSV** and **Export XLSX**, which download what you see as a file for your spreadsheet.
- When there are receipts of the platform's to compare, a [Receipts and months](#receipts-and-months) section below the tables.

| Column | What it holds |
|---|---|
| **Goods** | What the products sold in the period are worth, without VAT. |
| **Shipping** | The shipping you charged, without VAT. |
| **Fees** | The payment fees you charged (for example cash on delivery), without VAT. |
| **Returns** | What went back to customers for the goods in the period, without VAT. A duplicate payment given back is not a return. |
| **Net turnover** | **Goods** plus **Shipping** plus **Fees**, minus **Returns**. It is negative in a period when more went back than was sold. |
| **VAT** | The VAT on that turnover, after the VAT of returns. |
| **Gross** | **Net turnover** plus **VAT**: what customers paid, after returns. |
| **Orders** | The number of orders sold in the period. |
| **Units** | The number of items sold in the period. |
| **Average order** | What a customer pays on average for an order, VAT and shipping included. |
| **Awaiting collection** | What customers still owe on orders you have already sent, usually cash on delivery on its way to you. |
| **Net turnover last year**, **Change (%)** | Shown when you compare: the same period a year earlier, and the change. |

## Tasks

### Read a month or a quarter
1. Open <span class="sidebar-path">Sales → Turnover</span>.
2. Pick the **Year** shortcut, or set **From** and **To**, and choose **Group by period**.
3. Find the period in the table. **Net turnover** is the figure to report, and **VAT** next to it is the VAT on it.

### Compare with last year
1. Set **Compare with** to **Same period last year** and press **Show**.
2. Read **Net turnover last year** and **Change (%)** in the table, and the paler bars in the chart.

### See what sells through each channel
1. Set **Break down by** to **Payment method**, **Category**, **Product**, **Channel** or **VAT rate** and press **Show**.
2. Read the second table. It shows sales before returns, biggest first. For a product or a category it counts the goods only, because shipping and fees belong to the order, not to one product.

### Send the figures to your accountant
1. Set the range and the periods.
2. Press **Export CSV** or **Export XLSX**. The file is named after the range.
3. Open it in your spreadsheet. Amounts are plain numbers with a decimal point and periods read like `2026-10`, so the file imports cleanly. With a breakdown, the file lists every group, period by period, not only the biggest.

## How the figures are counted

- **When an order counts.** An order is a sale in the period it **left your store**, whatever the payment method. A cash-on-delivery order counts when the parcel is sent, not when the courier pays you. An order that is paid but still being prepared is not a sale yet. An order cancelled before it was sent never is.
- **Past periods stay put.** Because an order counts when it is sent, a period that is over does not grow when a courier pays you late. It changes only when something goes back, in the period that happens. A refund that fails later does not change the month of the refund either: it is added back in the month it failed.
- **Without VAT.** VAT is taken out of each product at the rate it was sold at, so a basket with 24% and 13% products is exact. Shipping and fees are taxed the way your receipt taxes them, in proportion to the products in the order. Changing a VAT rate later changes nothing in past periods.
- **Shipping and fees are turnover.** They appear on your receipt as separate lines and are part of what you invoice, so they are part of the figure, in their own columns.
- **Discounts reduce it.** Coupons, promotions and loyalty points redeemed lower the sale to what the customer was actually charged for the products.
- **Gift cards.** Selling a gift card is not turnover. When a customer pays with it, the order counts in full, because the gift card is only the way they paid.
- **Returns are counted when they happen.** A refund counts in the period you gave the money back, not in the period of the sale. Value returned to a customer's gift card counts too. A card dispute you lost counts only after you have said that the goods came back (see [Refunds and disputes](/admin/sales/refunds-and-disputes)).
- **A duplicate payment given back is not a return.** When a refund gives back money the customer paid twice, that part is not taken off your turnover: the sale stands, and that part gets no credit document either. Only the rest of the refund, the goods, counts as a return. One exception moves a past month: a refund made while another refund of the same order still waits for its answer counts whole at first, and once the waiting refund is settled, any duplicate payment it gave back is taken out of the month it was made. See [How a refund is judged](/admin/sales/refunds-and-disputes#how-a-refund-is-judged).
- **A refund that failed.** When Viva Wallet or Stripe reports a refund failed, its goods part is added back to the turnover in the month it failed. A refund that gave back a duplicate payment loses that part first.
- **A refused parcel.** When a customer refuses cash on delivery and the parcel comes back, the sale is taken out in the period it came back. If it turns out that [the customer had kept the goods](/admin/sales/refunds-and-disputes#the-customer-kept-the-goods), it comes in again in the period you say so.
- **Refunds are split in proportion.** The goods part of a refund is spread over the products, the shipping and the fees in proportion to the receipt, so refunding a whole order takes out the whole sale. This holds for a refund of products too: here it is spread over the whole order, even though its credit document carries only those products' VAT rates.

## Receipts and months

This section appears when the range has a receipt the platform issued for your store, or a list has something to show; a store that issues its receipts outside the platform never sees it. myDATA counts a receipt in the month it was issued; this report counts the sale in the month its parcel left, and a return in the month the money went back. Near the end of a month the two differ, and **Receipts and months** names each document that falls in a different month.

| List | Counted in that month by |
|---|---|
| **Receipts whose parcel had not left by the end of the month** | myDATA only |
| **Parcels that left on a receipt from an earlier month** | This report only |
| **Parcels whose receipt is from a later month, or that have none** | This report only |
| **Receipts issued after the month their parcel left** | myDATA only |
| **Receipts canceled before their parcel left** | Neither |
| **Credit documents for a return of another month** | myDATA only |
| **Returns whose credit document is from another month** | This report only |

At the top, a summary gives each list's **Count**, **Net**, **VAT** and **Gross**. Under it, each list that has something in it has its own table: the **Order** (click it to open the order), the **Receipt or credit document**, its **MARK**, the **Issue Date**, the day it **Left the store** (the two credit and return lists also show **Returned**), the amounts and a total. The two lists of parcels show the sale as this report counts it; the others show the document's own amounts.

### Reconcile a month with myDATA

1. Set the range to the month.
2. Take the month's gross in myDATA: its receipts less its credit documents.
3. Subtract the **Gross** of the receipts marked myDATA only, and add back that of the credit documents marked myDATA only.
4. Add the **Gross** of the parcels marked This report only, and subtract that of the returns marked This report only.

The result is this report's **Gross** for the month, apart from [what the lists leave out](#what-the-lists-leave-out). With a range of several months, each month is compared on its own, so an order can be in the list of one month and in that of the next. Of a month the range cuts, only the days inside the range are compared.

### Export the lists

**Export these lists (CSV)**, in the section, downloads every document of every list. **Export XLSX** has them as its last sheet. **Export CSV** does not include them. The page shows at most 400 documents of a list; its total is of all of them, and the files hold every one.

### What the lists leave out

- A refund made before the receipt was issued: the receipt is issued for what is left, or not at all, so there is no credit document. A sale refunded in full in the month its parcel left is in no list; refunded in a later month, its parcel is listed among those with no receipt.
- An order deleted from your store whose receipt or credit document myDATA still holds: the report leaves such an order out.
- A return whose credit document is not issued yet, or not registered in myDATA yet, and a refund that the payment provider reversed.
- Orders with a business invoice: your store issues those outside the platform.
- [Return receipts](/admin/sales/movement-receipts#when-a-parcel-comes-back-undelivered), which list goods and no money.

A receipt counts once myDATA has registered it and while it is not cancelled there. Parcels without a receipt are listed only from your store's first receipt that myDATA registered, so switching the platform's receipts on during the year does not list the months before. A credit document with no **Returned** date reverses something this report never counted, such as an order that never left the store.

## Things to know

- **Periods follow your store's timezone.** An order sent just after midnight on the 1st belongs to the new period.
- **Awaiting collection is today's picture.** It shows what is still owed now on the orders sent in each period, and it falls as couriers pay you.
- **A breakdown has no returns.** A refund is not split by product, category or VAT rate, so a breakdown shows sales before returns. The first table has the returns.
- **Very long ranges by day.** The page shows at most 400 rows. For more, choose longer periods, or export the file, which has no limit.
- **It is not your tax return.** The figures follow the same VAT split as your receipts, but a refund is spread across the order in proportion. A goodwill refund can differ by a cent from its credit document. A refund of products from an order that mixes VAT rates can differ more, in how its total splits into net and VAT, because its credit document uses those products' own rates. Your accountant's books decide.
- **Nothing here can be edited.** If a figure looks wrong, open the order and check it under [Orders](/admin/sales/orders).

## Related

- [Orders](/admin/sales/orders)
- [Refunds and disputes](/admin/sales/refunds-and-disputes)
- [Receipts and credit documents](/admin/sales/receipts)
- [Receipts for courier and locker orders](/admin/sales/movement-receipts)
- [Dashboard](/admin/getting-started/dashboard)
- [Roles & team](/admin/getting-started/roles-and-team)
