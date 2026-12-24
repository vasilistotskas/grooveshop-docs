---
title: Shipping zones
description: Where you deliver and at what price, per country and per region. Charge the islands more, stop delivering to a region, and set each courier's rates.
---

# Shipping zones

A shipping zone is a place you deliver to: a whole country, or some regions of a country. Its rates say which couriers deliver there, how, and at what price. Every price, free-shipping threshold, weight limit and delivery time a customer sees at checkout comes from the rates of a zone.

<span class="sidebar-path">Settings → Shipping Zones</span>

## What you see

One row per zone:

| Column | Meaning |
|---|---|
| **Name** | A name for you and your team, for example "Greece" or "Greek islands". Customers never see it. |
| **Country** | The country the zone is in. |
| **Covers** | **Whole country**, or how many regions the zone covers. |
| **Rates** | How many rate lines the zone has. |

A zone's form has the **Name**, the **Country** and the **Regions**, and a **Rates** tab with one line per courier and shipping kind:

| Field | Meaning |
|---|---|
| **Shipping Provider** | The courier that delivers. Switch couriers on and off in [Shipping providers](/admin/settings/shipping-providers). |
| **Shipping Kind** | **Home delivery** or **Pickup point / locker**. The courier must support that kind. |
| **Price** | What the customer pays for shipping. |
| **Free Shipping Threshold** | From this amount up, shipping is free. Empty means never free. |
| **Max Weight (grams)** | The heaviest cart it accepts. Empty means no limit. |
| **Delivery Days (min)** / **Delivery Days (max)** | Delivery time in working days after dispatch. Fill in both or neither. Customers see it on the product page and at checkout. |
| **Is Active** | Untick to stop offering this option without losing the price. |

### Whole country and regions

- A zone with **Regions** left empty covers the **whole country**. Each country you deliver to has one.
- A zone with **Regions** covers only those regions, and **its rates replace the whole-country zone's there**. For every other region of the country, the whole-country zone still applies.

Example: the zone "Greece" (whole country) delivers home for €3.50, and the zone "Crete" (region Crete) delivers home for €6.00 in 3 to 5 days. A customer in Athens pays €3.50, and a customer in Heraklion pays €6.00.

## Tasks

### Change a shipping price

1. Open the zone and go to the **Rates** tab.
2. On the courier's line, change **Price**, **Free Shipping Threshold** or **Max Weight (grams)**.
3. Save. Checkout uses the new values straight away.

Example: **Price** €3.50 and **Free Shipping Threshold** €50. A cart with €42 of products pays €3.50 shipping. If the customer adds another product and reaches €55, shipping becomes free. The threshold is measured on the products after discounts, without shipping. While the cart is short of it, the cart's free-shipping notice shows a progress bar toward the threshold.

### Set a delivery time

1. On the courier's line, fill in **Delivery Days (min)** and **Delivery Days (max)**, for example 1 and 3.
2. Save. Checkout shows the customer the delivery time, and every new order gets an estimated delivery date.

The date counts from the day the parcel leaves, working days only (no weekends or Greek public holidays). The latest time an order still leaves the same day is the `DISPATCH_CUTOFF` setting under <span class="sidebar-path">Settings → Store Settings</span>.

**The date on the product page.** Under the price, the product page shows an "estimated delivery by" line with the date of the cheapest delivery that can carry the product, counted for an order placed now. It appears only when that courier line has **Delivery Days (max)** filled in: a line with no days shows no date, and the store never makes one up. The date is the day the parcel leaves plus those working days. It is an estimate, not a promise, and it changes when the day the parcel would leave ends: at the `DISPATCH_CUTOFF` time of that day or, when the setting is empty, at its midnight. If the stored `DISPATCH_CUTOFF` is not a valid HH:MM time, no date is shown.

### Charge more for some regions (the islands)

1. Click **Add Shipping Zone**.
2. Give it a **Name** (for example "Greek islands"), choose the **Country**, and choose the islands' regions in **Regions**.
3. On the **Rates** tab, add a **Home delivery** line for each courier that delivers there, with its own price, free-shipping threshold and delivery days.
4. Save, then try a cart at checkout with an address in one of those regions.

### Stop delivering to a region

1. Create a zone for that region as above, or open the zone that already covers it. If that zone covers other regions too, take this one out of its **Regions**, save, and then create a zone for this region alone.
2. Give it no **Home delivery** line, or untick **Is Active** on its lines.
3. Save. Customers can no longer choose that region for a delivery address, and checkout offers them no home delivery there. Pickup points in that country are still offered.

To deliver there again, add or re-activate a home-delivery line. To go back to the whole-country zone's prices, delete the region's zone, or, if it covers other regions too, take only this region out of it. A zone whose last region is taken out would cover the whole country, so the form refuses that while the country has a whole-country zone.

### Ship to a new country

Every country and its regions already exist. You do not need the platform team.

1. Click **Add Shipping Zone**, give it a **Name**, choose the **Country**, and leave **Regions** empty.
2. On the **Rates** tab, add a line for each courier and kind that delivers there.
3. Save, then try it at checkout. The country now appears in the country list.

To stop shipping to a country, untick **Is Active** on the rate lines of its zones. Once no active line is left, the country leaves checkout.

### ACS Smartpoint lockers and BoxNow lockers

1. Check that the courier has **Supports Pickup Point** ticked in [Shipping providers](/admin/settings/shipping-providers).
2. In the country's **whole-country** zone, add a line with **Shipping Kind** **Pickup point / locker**.
3. ACS lockers appear at checkout for a country once its ACS stations have been fetched, every night, for the countries that have an active ACS rate.

## Things to know

- **Your existing rates were moved into zones.** Each country you had rates for got one whole-country zone named after the country, holding those rates. Nothing your customers pay changed.
- **Pickup-point rates go on the whole-country zone only.** A locker or pickup shop belongs to a country, not to a region, so the form refuses a pickup-point line on a zone that has regions.
- **One whole-country zone per country, and a region in one zone only.** The form says so when you try a second one.
- **A zone's regions belong to its country.** The form refuses a region of another country.
- **No rate, no option.** A courier appears for a destination only when the zone of that destination has an active line for it and that kind.
- **Customers see only the regions you deliver to at home**, at checkout and in the addresses of their account. A region a zone covers with no home-delivery rate is not offered. The addresses of their account also offer only the countries you deliver to at home: a country you serve only with lockers is offered at checkout, for a locker, but not for a saved address.
- **A saved address you no longer deliver to** stays in the customer's account, marked "We no longer deliver to this address". At checkout it is listed but cannot be chosen. The customer can still rename it, or change it to a region you deliver to.
- **Before the customer chooses a region**, checkout shows the whole-country zone's prices. Once they choose one, the prices are those of the region's zone.
- **What shoppers are told before they order.** Shoppers see on the cart page and on the first step of an order which countries you deliver to, any limit (pickup points only, only some regions, or up to a weight) and how you take payment. Regions a delivery to the address does not reach, or takes lighter parcels to, are named, and so is a country that accepts fewer ways to pay than the rest. The lines come from your shipping rates, zones, payment methods and their exclusions: change those, and the lines follow. You cannot edit the text. A weight limit shows for home delivery only when every home-delivery rate of the whole-country zone has a maximum weight (in a country served only by region zones, every one of their home-delivery rates), and for pickup points only when every pickup-point rate has one; when the two limits differ, each is said.
- **The cart shows "Shipping from" the cheapest delivery** for the cart as it is, until it ships free: the lowest price among the couriers that can carry it, after the free-shipping threshold and your offers. At checkout the customer picks the courier.
- **The product page, the cart's free-shipping line and its "Shipping from" price** are judged for the first country in the list, the one checkout picks first, by its whole-country zone. If that zone has no active home delivery, the home-delivery lines of that country's region zones count too. A delivery time that rests on region zones alone names the regions it holds for.
- **Live prices from ACS.** With the `ACS_DYNAMIC_PRICING_ENABLED` setting on, checkout asks ACS for a price for the region's zone line. If ACS does not answer, the line's **Price** is charged.
- **Deleting a zone deletes its rates.** To stop for a while, untick **Is Active** on its lines instead.
- **AI shopping assistants** that buy from your store are offered the same regions and prices.

## Related

- [Shipping providers](/admin/settings/shipping-providers)
- [Daily shipping routine](/admin/shipping/daily-routine)
- [ACS Courier](/admin/shipping/acs)
- [BoxNow](/admin/shipping/boxnow)
- [Payment methods](/admin/settings/payment-methods)
