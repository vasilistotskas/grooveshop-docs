---
title: Favourites
description: Which products your customers have saved as favourites, what notification they get when the price drops or stock returns, and how to switch the feature off.
---

# Favourites

Your customers tap the heart on a product to keep it in their favourites. Here you see all those favourites: which customer, which product, when. It helps you see which products draw the most interest.

<span class="sidebar-path">Rarely used or off → Favourites</span>

## What you see

| Column | What it shows |
|---|---|
| **User** | The customer's email. |
| **Product** | The product's name. |
| **Created** | When they added it to their favourites. |

Search finds by customer email, product name or SKU (product code). In the filters you can pick a customer, a product, a product category or a date range.

Only customers with an account have favourites. A visitor who taps the heart is asked to sign in. A signed-in customer sees their favourites as filled hearts on every product card and product page, including the cards in the home page's sections and the suggestions on a product page.

## Tasks

### See how many people want a product

1. Open <span class="sidebar-path">Rarely used or off → Favourites</span>.
2. Type the product's name or code in the search box.

The number of rows is the number of customers who have it in their favourites.

### See one customer's favourites

Type the customer's email in the search box.

### Remove a favourite on request

The customer removes it themselves, by tapping the heart again or from the **Favourites** page of their account. If they ask you to, select the row and delete it.

## Things to know

- **What the customer gets:** when the price of a favourite product drops, or when the product is back in stock after selling out, the customer sees a notification under **Notifications** in their account. They get no email for this. For emails there are [Product alerts](/admin/customers/product-alerts).
- **The price notification** starts when you change the product's own price, discount or VAT rate and the price the customer pays goes down. A promotion that starts or ends sends none.
- **The price it names** is what the customer pays now for the product, with any automatic promotion that applies without conditions. A promotion with a condition, such as a minimum order, is not in it. It names an old price only when the store may show a struck-through one, and it is the same: the product's **Prior Price**, the lowest of the 30 days before the reduction. Otherwise it names the new price alone, under the title "New Price". When a promotion is in the price, it adds that the offer runs now and can end.
- **A product that is not on sale sends nothing.** When you put it back on sale, customers are told then, if you lowered the price below what they last saw or it had sold out and has stock again. A promotion that started meanwhile is not told.
- **To switch the feature off**, turn off the `FAVOURITES_ENABLED` setting under <span class="sidebar-path">Settings → Store Settings</span>. It is on from the start. While it is off, the hearts and the favourites page leave the store and no notifications are sent. Existing favourites are not deleted.
- **When a customer deletes their account**, their favourites are deleted too.

## Related

- [Product alerts](/admin/customers/product-alerts)
- [Customers & addresses](/admin/customers/users-and-addresses)
- [Notifications](/admin/customers/notifications)
- [Products](/admin/catalog/products)
