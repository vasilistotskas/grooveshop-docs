---
title: Receipts for courier and locker orders
description: How the platform issues a receipt that declares the movement of the goods for ACS and BOX NOW orders, what it shows, when the customer gets it, what happens when myDATA does not answer or refuses it, what a cancellation does to it, what happens when a parcel comes back undelivered, and what the law asks of a store that issues its own receipts.
---

# Receipts for courier and locker orders

<span class="sidebar-path">Orders</span> · <span class="sidebar-path">Settings → Store Settings</span>

When an order is delivered to the customer by a courier (ACS) or to a locker (BOX NOW), the law asks for a receipt that declares the movement of the goods: where the parcel leaves from, where it goes, and when. The one exception is a receipt that travels on the outside of the parcel, where it can be seen and reached at once, and that the courier can show at once. The platform cannot know how you pack, so once your dispatch point is set it declares the movement for every ACS and BOX NOW order. AADE must receive such a receipt before the courier collects the parcel, so it is issued earlier than for the other orders, as soon as the courier voucher or the locker parcel exists. By itself, that happens only with `MYDATA_AUTO_SUBMIT` on; with it off you issue it before the handover, and a tracking number you typed by hand does not count ([When the receipt is issued](#when-the-receipt-is-issued)).

This page describes what the platform does when it issues your receipts through myDATA. If you issue them in your own fiscal device or with your provider, the platform does none of it, but the law still asks things of you: see [If you issue your own receipts](#if-you-issue-your-own-receipts). Whoever issues them, the platform also does nothing for [the goods you receive from suppliers](#goods-you-receive-from-suppliers). See [Receipts and credit documents](/admin/sales/receipts) for the rest of the receipt flow.

## If you issue your own receipts

The platform sends nothing to myDATA for these receipts, so what follows is yours to do, with your fiscal device, your provider or your accountant. It comes from law 4308/2014 and from AADE's decisions Α.1122/2024 and Α.1123/2024, as amended.

### A courier or locker parcel

This applies today.

- The receipt is enough on its own only when it is on the outside of the parcel, in a place where it can be seen and reached at once, and the courier can show it at once. Put it there before the courier takes the parcel.
- Otherwise the law asks for the movement to be declared: a receipt with the movement indication, sent to myDATA before the parcel leaves. If you issue from a fiscal device, the movement document can be separate from the receipt.
- Cash on delivery is no exception. For a parcel you send yourself, issue the receipt when you hand it to the courier at the latest, not when the money reaches you. If the parcel is not delivered and comes back, issue a credit document for it.

### A parcel that comes back undelivered

From 1 April 2027, if you declared the movement of a parcel and it comes back without having been delivered, issue a quantity receipt (document type 10.2) for the goods that came back, linked to the first document, and send it to myDATA. Then mark the movement as completed in myDATA.

## Goods you receive from suppliers

This is for every store, whoever issues its receipts: the platform does none of it. It is compulsory from 1 April 2027. Until then you may send these to myDATA, but you do not have to.

- **From a supplier in Greece**, confirm that you received the goods by scanning the QR code on the supplier's movement document, when you finish taking them in.
- **If you find more or fewer** than the document lists, send a quantity receipt to myDATA within 15 days of receiving the goods.
- **Goods from abroad**, inside or outside the EU: send a quantity receipt to myDATA within 5 days of receiving them, for every delivery.

## Set your dispatch point

Tell the platform the place your parcels leave from. Under <span class="sidebar-path">Settings → Store Settings</span> there are four dispatch point settings, one for each part of that place's address:

| Setting | What to enter |
|---|---|
| `MYDATA_LOADING_STREET` | The street. |
| `MYDATA_LOADING_NUMBER` | The street number. |
| `MYDATA_LOADING_POSTAL_CODE` | The postcode, a Greek one. |
| `MYDATA_LOADING_CITY` | The city. |

If you cannot see the Dashboard alert below, open <span class="sidebar-path">Settings → Store Settings</span> directly: only platform staff see the myDATA alerts on this page.

All four are needed. The place is also the address the receipt gives for your store, and AADE requires the street number of it. Until all four are filled in, nothing changes: every receipt, courier orders included, is issued when the order ships and carries no movement.

Until you do, the Dashboard of platform staff shows **Set the dispatch point for courier receipts**, as long as ACS or BOX NOW is switched on for the store, with an **Open the dispatch point settings** link. It is not shown to store owners, so do not wait for it.

## When the receipt is issued

- It is issued as soon as the courier voucher or the locker parcel exists, before the courier collects it. With `MYDATA_AUTO_SUBMIT` on, you do nothing. With it off, press **Issue receipt (myDATA)** on the order before you hand the parcel over.
- A voucher you only typed in by hand does not count: the receipt waits for the voucher or parcel made through ACS or BOX NOW.
- Shipping never waits for myDATA. The voucher, the pickup list and the handover go ahead whatever AADE answers.

## What the receipt shows

- The buyer's name and address. AADE requires them on a receipt that carries a movement, and the receipt uses them for nothing else. The courier gets the buyer's details too, because it needs them to deliver the parcel: ACS gets the name and the delivery address when the voucher is made, and BOX NOW gets the name, email and phone to notify the buyer (the locker is the destination, so no street address).
- A **Movement of goods** box on the printed receipt: the purpose (a sale), **Start of movement**, the loading place (your dispatch point), the delivery place and the unit.
- The delivery place is the ACS station or the BOX NOW locker for a pickup order, and the customer's shipping address otherwise.
- The start of the movement is the day the voucher or parcel was created, with no time.
- Every product that moves is listed with the quantity actually sent. A free gift is listed too, at zero value, so it does not change any total. Products refunded before the receipt are left out of the quantity.
- AADE's QR code is on the receipt once it is registered, so you can print it with the parcel. The courier's own label is not changed.

## When the customer gets it

The customer does not receive the receipt, and cannot download it, until the parcel leaves. At that moment it is emailed, as for any receipt. Until then it is issued but not used, which is what lets a cancellation before the pickup cancel it (see below).

## If a voucher is made again

If a new voucher is made after the receipt was issued (a new locker, station or address), or the parcel leaves more than 5 days after the receipt, the receipt is left as AADE has it. When the parcel ships, a note on the order says what differs. Check with your accountant how that movement is documented.

## If myDATA does not answer

The receipt is issued anyway and the parcel ships as usual. The receipt is sent again by itself, about every 15 minutes, until AADE registers it. Plain receipts and credit documents are sent again the same way, not only these.

- A send that is still waiting for AADE's answer is never sent over. It is sent again only once the time it had to answer has passed, which can be a little longer than 15 minutes.
- While the parcel is still at the store, it is sent again exactly as it was issued. If the day has changed and AADE, asked first, holds no receipt under that number, only the date of the movement moves to today, because AADE refuses an earlier one. A receipt AADE already registered keeps AADE's date, and so does one whose parcel left while myDATA was unreachable.
- Before each new send, the platform asks AADE whether it already holds the receipt, so it is never registered twice.
- If the parcel leaves while a send of the receipt has no answer, the movement started while myDATA was unreachable. The receipt is then built again and sent with AADE's lost-connection indication, and every later send carries it until the receipt is registered. A receipt AADE refused is not marked this way: that is no loss of connection.
- If AADE refuses the store's credentials while a receipt whose earlier send got no answer is being checked, it keeps being tried about every 15 minutes until they work, with one note on the order. A first send that AADE refuses for the credentials is not retried: it waits for you to fix them and press **Send receipt to myDATA**.

You do nothing. Platform staff see one Dashboard warning, **Parcels that left while myDATA was unreachable**, with the count of such parcels, and it goes away once their receipts are registered.

## If myDATA refuses the receipt

The receipt is marked **Rejected** with AADE's reason on the order, and counted on the Dashboard as **Receipts rejected by myDATA**. The parcel ships all the same. Fix the data, then press **Send receipt to myDATA** on the order.

Missing data is caught before anything is sent: a store name that is blank, or a buyer without a name, a country or a full address, is refused at once with the reason on the order.

A locker or station whose address the platform does not know yet is also marked **Rejected**, before anything is sent. The order's history gets one note, "myDATA rejected …: PICKUP …", and the code shown on the receipt is `PICKUP`. The receipt is then built again by itself about every 15 minutes, and goes out once the next sync of the carrier's list has added that address, so you normally do nothing. If the address never appears, check the pickup point with the carrier.

## If the order is cancelled before the courier collects the parcel

The receipt never reached the customer, so it is **cancelled in myDATA**, and no credit document is issued for it. This happens once the courier's answer is known: the parcel was stopped, or there was none to stop.

- If the courier could not stop the parcel, or did not answer, the goods may be on their way. The receipt then stands, reaches the customer, and any refund is credited as usual.
- If myDATA does not answer, or refuses the store's credentials, the cancellation is tried again by itself.
- If myDATA had refused the receipt before, a note on the order asks you to correct it and press **Send receipt to myDATA**. Once it is registered it is cancelled in myDATA, with no credit document.
- A receipt that is still waiting to be cancelled more than 15 minutes after the order was cancelled shows on the platform staff's Dashboard as **Receipts of canceled orders not canceled in myDATA**, and the order's notes say why.

The cancel and the refund never wait for any of this.

### A receipt that myDATA cannot see

Sometimes myDATA does not find the receipt at all with the store's current myDATA credentials. It may be registered, or already cancelled, under other credentials, for example after a change of VAT number or of credentials, or between the test and the real system. Cancelling it again changes nothing, and a credit document could count the same tax document twice, so the platform does not decide for you.

- The receipt is held for you: at once when myDATA answers that it does not find it, or after a day when myDATA keeps refusing the store's credentials. One note on the order says so, and nothing is done automatically after that. The note starts with "It is not known whether … is canceled in myDATA", says why, and names the two buttons below.
- It stays on the platform staff's Dashboard as **Receipts of canceled orders not canceled in myDATA**. Store owners find it from the order's notes.
- Check with your accountant whether it was registered or cancelled under other credentials. Then on the order press **Cancel receipt in myDATA (issued in error)** once myDATA sees it, or **Issue credit documents (myDATA)** to release it to the normal credit path: the receipt stands, reaches the customer, and its credit document is issued.

## When a parcel comes back undelivered

From 1 April 2027 the law asks the store to declare that the goods came back, when a parcel whose receipt carried a movement returns without having been delivered. The platform sends myDATA a **return receipt** (document type 10.2) that lists the goods of the original receipt, and then closes the movement. It moves no money: the refund and its credit document are separate, and neither waits for the other. The return receipt is for your books; the customer does not get it.

It needs a receipt with movement of goods that myDATA has registered. Before 1 April 2027, the button below only tells you the date. A parcel that came back before that day gets no return receipt by itself, though you can still issue one.

### What happens by itself

With `MYDATA_AUTO_SUBMIT` on, the return receipt is sent when the parcel is recorded as back:

- **BOX NOW** says the parcel was returned.
- **ACS** says the returned parcel was delivered back to you. ACS first says "returned" when the parcel turns around, and the order becomes **Returned** then; the return receipt waits for the delivery back. ACS may never send that second confirmation: if a parcel is in your hands and no return receipt exists, record it yourself.
- **You mark the order as returned**, for another carrier.

A parcel that was delivered, and returned later, needs none: the refund's credit document is enough. Nor does a BOX NOW parcel cancelled before it was collected.

Then the platform asks myDATA to close the movement. myDATA accepts this only after the courier has declared the failed delivery; until then it is asked again every 6 hours, and you do nothing.

### What the order's notes ask you to do

Some parcels need your decision. The order gets a note, and you record the parcel once you have it in the store:

- an ACS or BOX NOW parcel that is still on its way back to you. The order is already **Returned**, but the return receipt waits until the courier reports the parcel back, or you have it and record it;
- a BOX NOW parcel that was not collected in time or that BOX NOW is looking for, when you marked its order as **Returned** yourself. BOX NOW may still deliver it, so wait until you have it;
- an ACS voucher that was cancelled, which can happen before the pickup or on the road: decide whether the parcel ever left.

### Record the returned parcel yourself

Use this when you issue by hand (`MYDATA_AUTO_SUBMIT` off), when the courier did not report the parcel back, after a return receipt was cancelled, or after myDATA refused one and you fixed the reason.

1. Open the order, once the parcel is in your store. If the courier does not report the parcel back, or its voucher was cancelled, mark the order as **Returned** first: until then the button answers that the parcel has not come back.
2. Press **Record returned parcel (myDATA)** and confirm.
3. See it under <span class="sidebar-path">Sales → Return Receipts</span>: the myDATA status and whether the **Movement** is **Open** or **Closed**. Pressing the button again sends or asks again.

### Find what is left to do

- The Dashboard counts **Returned parcels not recorded in myDATA** (record each from its order). It includes a parcel sent back that the courier has not reported as arrived 10 days after its last update: see whether you have it, and record it. It also counts **Returned parcels to check in myDATA** (refused by myDATA, or still unregistered or with the movement open a day later).
- In the order list, filter **Return receipt** by **Owed to myDATA**.
- In <span class="sidebar-path">Sales → Return Receipts</span>, filter **Movement in myDATA** by **To check**.

### Cancel one issued in error

Open the return receipt and press **Cancel in myDATA (issued in error)**. After that nothing issues another by itself; you record the parcel again from the order. While myDATA holds a return receipt, or may hold it because it has not answered clearly, the original receipt cannot be cancelled there: cancel the return receipt first. One that myDATA refused does not stand in the way.

## Things to know

- **Turnover** still counts the sale when the parcel leaves, not on the receipt's date. A voucher made in the last days of a month whose parcel leaves in the next one puts the receipt in myDATA's earlier month and the sale in the Turnover report's later one. [Turnover](/admin/sales/turnover#receipts-and-months) names every such order under **Receipts and months**.
- An order no carrier takes keeps the plain receipt, issued when the order ships.
- An order cancelled after its parcel left, or whose goods come back, goes through the refund and credit documents as usual. From 1 April 2027 a parcel that comes back undelivered also gets a return receipt (above).

## Related

- [Receipts and credit documents](/admin/sales/receipts)
- [Orders](/admin/sales/orders)
- [Refunds and disputes](/admin/sales/refunds-and-disputes)
- [Store settings](/admin/settings/store-settings)
- [Dashboard](/admin/getting-started/dashboard)
