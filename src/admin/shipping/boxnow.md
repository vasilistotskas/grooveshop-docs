---
title: BoxNow
description: BoxNow locker deliveries in Greece and Cyprus, the locker list, parcel states, printing the voucher, cancelling and PAY ON THE GO.
---

# BoxNow

BoxNow delivers to automated lockers. The customer picks a locker on the checkout map, the platform sends the order to BoxNow, and BoxNow updates the store automatically about every movement of the parcel. You print the voucher (the BoxNow shipping label) and hand the parcel over.

At checkout, the map and the list show only the lockers that have a compartment the order fits in, and mark the ones BoxNow expects to be nearly full (**Few free compartments**). A store still on BoxNow's test network has no compartment sizes, so there every locker is listed. If a locker can no longer take the order when it is placed, the customer is told why and asked to choose another.

<span class="sidebar-path">Shipping → BoxNow Shipments</span>

The BoxNow screens appear only while BoxNow is active under [Shipping providers](/admin/settings/shipping-providers). The detailed history of every parcel is visible to the platform team only; one parcel's history is on its own page.

## What you see

| Column | Meaning |
|---|---|
| **Voucher** | BoxNow's 10-digit parcel number. A dash until BoxNow accepts the shipment. |
| **State** | Where the parcel is (table below). |
| **Locker External ID** | The destination locker. |
| **Order** | Link to the order. |
| **Compartment Size** | Small, medium or large (shown as Μικρό, Μεσαίο, Μεγάλο). The platform picks it from the order's products: the smallest compartment they all fit in, from each product's dimensions. A product without dimensions counts as the size in the store setting `BOXNOW_DEFAULT_COMPARTMENT_SIZE` (Small unless you change it). The customer does not choose a size. |
| **Created At** | When the shipment was created. |

Filters: **Parcel State Group**, **Parcel State**, **Payment Mode**, **Compartment Size** and **Created At**. Search finds a parcel number, a locker, an order number or a customer email.

The parcel states:

| State | Meaning | The order becomes |
|---|---|---|
| **Pending creation** | BoxNow has not accepted the shipment yet. | (unchanged) |
| **New** | BoxNow accepted the shipment. The parcel is still with you. | **Processing** |
| **In depot** | The parcel is in BoxNow's network. After **Expired** or **Accepted for return** it is on its way back to you. | (unchanged), or **Returned** when it is on its way back |
| **Accepted to locker** | The parcel was placed in the locker. | **Shipped** |
| **At locker** | The parcel is waiting for the customer, who is notified. | **Shipped** |
| **Delivered** | The customer opened the compartment. | **Delivered**, then **Completed** once paid |
| **Accepted for return** | The parcel is on its way back to you. | **Returned** |
| **Returned** | The parcel came back to you. | **Returned** |
| **Expired** | The customer did not collect it in time. They may still collect it for a short while. | Unchanged, and flagged **Needs follow-up** |
| **Missing**, **Lost** | BoxNow cannot find the parcel and is looking for it. | Unchanged, and flagged **Needs follow-up** |
| **Canceled** | Cancelled before pickup. | Unchanged. A **Pending** or **Processing** order is flagged **Needs follow-up** (not a card order still waiting for its payment). |

An older BoxNow update that arrives late never moves the parcel back to an earlier state.

**A parcel that is late does not return its order.** After **Expired**, **Missing** or **Lost** the customer may still get the parcel, so the order and its payment stay as they are, and a note in the order's history says what to do. The order moves when BoxNow says what happened: to **Delivered**, or to **Returned** once the parcel is on its way back. The customer hears nothing from your store while the parcel is late. When it goes back, they get an email that says it was not delivered. If you give up on it and mark the order as **Returned** yourself, the email says what BoxNow says: that the parcel was not collected in time, or that it cannot be found. See [Orders to follow up](/admin/sales/orders#orders-to-follow-up).

A shipment's page has the tabs **BoxNow Identifiers**, **Order & Locker**, **Shipment Configuration**, **Timestamps** and **Diagnostics**, plus one listing every movement of the parcel.

The buttons:

| Where | Button | What it does |
|---|---|---|
| Bulk action | **Download voucher PDFs (zip)** | One zip file with a PDF for each selected parcel. |
| Bulk action | **Cancel parcels via BoxNow API** | Cancels the selected parcels that are **New** or **Pending creation**, and reports a parcel that is already **Canceled** as cancelled. It skips the others. |
| Bulk action | **Re-fetch label URL from BoxNow** | Fetches the label from BoxNow again, if downloading it does not work. |
| Shipment page | **Download BoxNow voucher (PDF)** | This parcel's voucher. |
| Shipment page | **Cancel parcel via BoxNow API** | Cancels the parcel, if it is **New** or **Pending creation**. |
| Shipment page | **Create BoxNow parcel now** | Sends the shipment to BoxNow again, after you fix the details. |

## Tasks

### Ship an order to a locker

1. The customer orders with a locker. The shipment appears as **Pending creation**.
2. A few seconds later the shipment goes to BoxNow. For card payments, as soon as the payment is confirmed. The parcel becomes **New** and the order **Processing**.
3. Print the voucher: **Download BoxNow voucher (PDF)** for one parcel, or select the day's parcels and run **Download voucher PDFs (zip)**. The voucher is also on the order, with **Download shipping voucher (PDF)**.
4. Attach the voucher and hand the parcel to BoxNow. From there on, the states come from BoxNow.

### A shipment that failed

The shipment stays **Pending creation**, you receive an email with the cause, and the same note is written in the order's history.

If BoxNow created the parcel but its answer never reached your shop (for example, BoxNow was slow to reply), the next try finds the parcel at BoxNow by the order number and, while it is still new there and matches the order's locker and payment, keeps it: the parcel becomes **New** and no email is sent. Otherwise you get the usual email. If BoxNow still lists no parcel for the order later on, you get the usual email. When BoxNow answers that the order number was already used, the email says which parcels BoxNow holds for the order.

- **Unknown locker:** click **Sync lockers from BoxNow API** on the locker list and check that the locker is active.
- **BoxNow login details missing:** an Owner or Admin fills them in on the [Store profile](/admin/settings/store-profile). Nothing is retried until then.
- Once the details are fixed, open the shipment and click **Create BoxNow parcel now**. For a card order that is not paid yet, the button does nothing: the shipment is sent by itself when the payment arrives. If the order is already **Shipped** and has no tracking number, the window asks you to confirm that **The parcel is still here**. With a number of another parcel on the order, no parcel is created.

The email can be [switched off](/admin/help/automatic-tasks#stop-an-email-to-the-store); the note is always written.

### A delivered BoxNow order is still unpaid
This is about orders paid on delivery (PAY ON THE GO). For one paid by bank transfer, press **Confirm payment received** once the money is in your account.

BoxNow takes the money before the locker opens, so the payment is recorded when BoxNow reports the parcel as **Delivered**. If you marked the order as delivered yourself and that report has not come, the order stays unpaid, and after 10 days it is in **Cash on delivery not received** on the [Dashboard](/admin/getting-started/dashboard#needs-attention). It has no **Confirm payment received** button while it follows the BoxNow parcel.

1. Look up the parcel number at BoxNow.
2. **It was delivered there:** the platform missed the report. [Send the parcel number](/admin/help/contact-support) to the platform team.
3. **It is still on its way:** you have nothing to do. The platform keeps asking BoxNow, and records the payment once the parcel is delivered.
4. **The goods went another way:** write the number and the courier of the parcel you sent on the order. Then [record the cash](/admin/sales/orders#another-courier-company-collected-the-cash) that company collected.

### Cancel a parcel

1. A parcel in state **New** can be cancelled. So can a shipment that is still **Pending creation**. If your shop never sent it to BoxNow (for example, a card order that is not paid yet), it is cancelled in your shop only. If it did send it, the shop first asks BoxNow whether a parcel exists for the order: it cancels a **New** parcel it finds there, and cancels in your shop only when BoxNow holds none. The cancel is refused with a message, and the shipment stays as it is, when BoxNow does not answer, when the parcel is still being created or its creation has not settled yet (cancel again in a few minutes), or when BoxNow holds a parcel that can no longer be cancelled. For anything later, contact BoxNow.
2. Open the shipment and click **Cancel parcel via BoxNow API**, or select rows and run **Cancel parcels via BoxNow API**.

Cancelling a parcel does not cancel the order. The order keeps its status, its stock and its payment, and, if it is **Pending** or **Processing** and not a card order still waiting for its payment, it is flagged **Needs follow-up** at once, with the line "Needs follow-up: the parcel was canceled while the order is still open. Create a new parcel or cancel the order." The same happens when BoxNow reports the parcel as **Canceled**. To go on, click **Create BoxNow parcel now** on the shipment, or cancel the order. The flag for the canceled parcel goes at the click, before BoxNow has accepted the new parcel, so open the shipment afterwards and check that it has a new parcel. If BoxNow refuses it (for example because the order number was already used), you get an alert and no parcel is created: contact BoxNow or the [platform team](/admin/help/contact-support). Cancelling a parcel that is already **Canceled** changes nothing.

When you cancel the order, the parcel is cancelled too, if it is still **New**. A customer can cancel the order from their account only while the parcel is **New**. If you need a cancelled parcel after all, open the shipment and click **Create BoxNow parcel now**: a new parcel is created and the old one is kept in its history. This is refused while the order itself is cancelled.

### Refresh the locker list

<span class="sidebar-path">Rarely used or off → Pickup Points → BoxNow Lockers</span>

The list refreshes by itself every night at 02:00 and holds the Greek and Cypriot lockers together. The **Country Code** filter tells them apart. To refresh it now, click **Sync lockers from BoxNow API** above the list. It always fetches the whole list: it adds new lockers and makes inactive the ones BoxNow removed. Customers never see inactive lockers.

When BoxNow is the only active courier with lockers, the menu shows **BoxNow Lockers** directly under **Rarely used or off**.

### Shipping to Cyprus

BoxNow also delivers to lockers in Cyprus, with the same account and the same login details.

1. In [Shipping zones](/admin/settings/shipping-zones), open the whole-country zone of Cyprus (add one if it has none) and add a line under **Rates**: **Shipping Provider** BoxNow, **Shipping Kind** **Pickup point / locker**, a price, and in **Max Weight (grams)** the weight limit BoxNow gave you for Cyprus.
2. Save. Cyprus appears at checkout, with only the couriers that have a rate for it.
3. Check that there are Cypriot lockers: filter **Country Code** CY. If there are none, click **Sync lockers from BoxNow API**.
4. Place a test order to a Cypriot locker.

At checkout, the customer sees the Cyprus map once they choose Cyprus. The phone field has a country picker, so it accepts both a Cypriot and a Greek number. A Greek locker is refused when the customer chose Cyprus as the country, and the other way round. A locker order needs no street address from the customer: it is delivered to the locker's address, which you see in the order's **Shipping Address** tab.

## Things to know

- **What the customer gets:** the order's tracking number is the BoxNow parcel number. When the parcel reaches **At locker**, the customer receives an email with the locker's address, and a notification in their account if they have one.
- **PAY ON THE GO** (pay before pickup): BoxNow sends the customer a payment link, and the compartment opens only after they pay. That is why the order becomes paid as soon as the parcel is **Delivered**. There is no payout to wait for, unlike ACS cash on delivery.
- **Payment Mode** on the shipment: PAY ON THE GO shows as **Cash on delivery**, card and bank-transfer orders as **Prepaid**, with nothing to collect. **Amount to be Collected** is what the customer owes.
- **Test or live login details:** BoxNow gives separate details for testing and for real shipping. The **BoxNow Live Mode** switch on the [Store profile](/admin/settings/store-profile) must match them: on for live details, off for test ones. Otherwise BoxNow refuses every shipment.
- **A lost update:** if you receive an email that a BoxNow update could not be applied, compare the parcel with the BoxNow program. The email can be [switched off](/admin/help/automatic-tasks#stop-an-email-to-the-store), but then nothing else warns you.
- **One parcel per order.** The platform sends every order as one parcel.
- **Do not change the Locker External ID** on a shipment. It is there only for testing with BoxNow.

## Related

- [Daily shipping routine](/admin/shipping/daily-routine)
- [Shipping providers](/admin/settings/shipping-providers)
- [ACS Courier](/admin/shipping/acs)
- [Orders](/admin/sales/orders)
