---
title: Products
description: Create products, set price and discount, manage stock and images, copy a product and take one off the store.
---

# Products

This is where you create and maintain what you sell: name, price, stock, images and publishing. Every store role can open it (Staff, Admin, Owner).

<span class="sidebar-path">Products</span>

## What you see

The list shows the newest products first. Each row has the name with a thumbnail and the start of the SKU (product code), what the customer pays, the stock, whether it is active, the category and the variant group.

**The customer pays** is the price with VAT, after the discount and any promotion that runs now without conditions. Under it is the price without VAT and, if there is one, the discount.

| Label in the **Stock** column | When |
|---|---|
| **Out of stock** | The stock is 0. |
| **Low stock** | The stock is above 0 and at or below the product's own **Low Stock Threshold**. |
| **In stock** | The stock is above the threshold. |

Each label shows the number of units after it. The same three states are in the **Stock Status** filter. The threshold is set per product (10 to start with), so a product with a threshold of 20 shows **Low stock** from 20 units down, and one with a threshold of 3 only from 3 units down. A threshold of 0 switches the alert off for that product: it is **Out of stock** at 0 and **In stock** above it, never **Low stock**.

The number next to **Products** in the sidebar counts active products that are **Low stock**, each by its own threshold. The Dashboard shows the same number as **Running low on stock**. Products that are **Out of stock** are not part of it.

Search finds products by SKU, name, description, category or brand. The filters (stock, price, discount, category, brand and more) open in a side panel.

## Tasks

### Add a product
1. Click **Add**.
2. The first tab, **Product**, has what every product needs. Write the **Name**, then the **Price without VAT**. The box starts empty, so a product cannot be saved without a price by mistake.
3. Choose the **VAT**. It is required, and cannot be cleared later; see [VAT rates](/admin/settings/vat-rates). **The customer pays** then shows the final price at once. Check it before you go on. If it says **Not shown: something filled in here cannot be saved as it is.**, correct the price, the VAT or the discount.
4. Pick a **Category** and fill in the **Stock**.
5. If the product is not ready to be seen, turn **Active** off. A new product is active by default.
6. Write the **Description**.
7. Below, under **Product Images**, the box of the first photo is already open and marked **Is Main**. Choose the file. For more photos click **Add another Product Image**.
8. Save. The product and its photos are saved together.

The rest is optional and sits on the other tabs: the brand, the barcode and the variant group on **Brand, codes and variants**, the discount, the weight and the size on **Discount, stock alert and size**, and filters or specifications (colour, size) on **Product Attributes**. For a name and description in another language, pick the language at the top of the page.

### Put a product on sale
1. Open the product and enter the **Discount Percent** on the **Discount, stock alert and size** tab.
2. Go back to the **Product** tab: **The customer pays** already shows the new price and says that the discount is taken off.
3. Save.

For many products at once, select them in the list and choose **Apply custom discount to selected products**. The next page asks for the percentage and whether to include inactive products. **Clear discount from selected products** ends the sale.

Example: price without VAT €100, VAT 24%, discount 10%. The discount comes off before VAT: €90 + €21.60 VAT = **€111.60** final price.

### Show the price per kilogram or litre
For goods sold by weight, volume, length or area, the law asks for the price per kilogram, litre or metre beside the price. You write what the pack holds, and the store works it out.

1. Open the product and go to the **Price per unit** tab.
2. In **Net quantity** write the quantity printed on the pack, without the packaging: 750 for a bottle of 750 ml. For food in liquid, write the drained weight. This is not the weight used for shipping.
3. In **Unit of the net quantity** choose its unit. Both boxes are filled in, or neither.
4. Go back to the **Product** tab. Under the price, **The customer pays** now shows the price per unit too. A bottle of 750 ml that costs €6.00 comes to €8.00 per litre.
5. Save.

You do not choose the unit the price is shown for. It follows from the pack's:

| What you sell | Unit of the pack | The price shows |
|---|---|---|
| Solids and thick liquids, such as honey; kitchen and toilet paper, napkins and tissues | Gram or kilogram | per kilogram |
| Liquids; potting soil | Millilitre or litre | per litre |
| Goods sold by length | Metre | per metre |
| Goods sold by area; foil and baking paper | Square metre | per square metre |
| Goods sold by cubic metre | Cubic metre | per cubic metre |
| Laundry detergents, when the pack says how many washes it gives | Wash | per wash |
| Fabric softeners, when the pack says how many doses it gives | Dose | per dose |
| Nappies and wet wipes | Piece | per piece |

**Leave both boxes empty** for cosmetics, perfumes and jewellery, for packs up to 50 g or 50 ml that are usually sold by the piece, and for everything sold one by one, such as a mug. The store cannot tell these goods apart, so it is up to you. This is a summary, not legal advice: if you are not sure about your goods, ask your legal adviser.

**Writing the number.** Up to three decimals are accepted. A number such as `1.500` is refused, because it can be 1500 or 1.5: the message says how to write each.

**Where it shows.** In your store, the price per unit stands beside the price in lists, on the product page and its offer rows, in search, in the cart and in the summary of the order at checkout. So it does in the price-drop email, in the **Products** block of a newsletter and in the price notification for favourites. When a message names an earlier price, it gives the price per unit of that one as well. Order emails and receipts do not show it.

For many products at once, use the columns `net_quantity` and `net_quantity_unit` of a [file](/admin/catalog/export#quantities-for-the-price-per-unit).

### Correct the stock
1. Change the **Stock** on the product and save.
2. The change is recorded on the **Stock activity** tab with your name. Sales show there too, separately, with their order.

The very first save of a new product is not recorded there; later changes are.

**The product sold while you had it open.** If you did not touch **Stock**, save as usual: the sales made meanwhile stay counted. If you did change it, nothing is saved yet: a message shows what you typed and what the stock is now, and the box shows the stock of now. Correct it if it is not right and save again. The same holds for every field of the product, such as a price that a colleague changed: see [When a colleague changes the same page](/admin/getting-started/roles-and-team#when-a-colleague-changes-the-same-page).

### Make a similar product
1. In the list, click **Duplicate as draft** on the product's row and confirm in the window that opens.
2. An inactive copy opens with stock 0. It has no name, description, images, attributes or tags.
3. The price, discount, VAT, weight, category, brand, manufacturer and variant group **are copied**. Check them.
4. Fill in the copy and activate it when it is ready.

### Take a product off the store
- **For now**: untick **Active**, or select it in the list and choose **Deactivate selected products**. The product keeps its reviews, history and links, and comes back when you activate it. A shopper who already has it in their cart sees there that it is no longer sold (see [Carts](/admin/sales/carts#things-to-know)).
- **For good**: the **Delete** button on the product's page removes it from the store but keeps the record and everything linked to it.

### Fill in the product's barcode number for Google
Google Merchant Center recognises a product by its barcode number or by its manufacturer's part number. Both are on the **Brand, codes and variants** tab.

1. In **GTIN** enter the number printed under the product's barcode (EAN, UPC or ISBN). It has 8, 12, 13 or 14 digits and nothing else: no spaces or dashes. The store checks the last digit and refuses a number that was mistyped.
2. In **MPN** enter the manufacturer's part number, as the manufacturer prints it. It is most useful for a product without a barcode.
3. Save.

Leave a field empty when the product has none. Do not copy the SKU into either: the SKU is your own code, and Google disapproves products whose numbers do not belong to the manufacturer. A product you make yourself is the exception: you are the manufacturer, so give it your own brand and, if you like, your own number as **MPN**.

### Say that a product has no barcode or manufacturer number
Some products have neither, such as some handmade goods. You can say so, and the store then tells Google, so it does not wait for a number that will never come.

1. Open the product and go to the **Brand, codes and variants** tab.
2. Tick **This product has no barcode or manufacturer part number**. It is refused while **GTIN** or **MPN** is filled in, so clear them first.
3. Save.

For many products at once, select them in the list and choose **Mark products as having no barcode or manufacturer part number**. Products that have a **GTIN** or **MPN** are skipped, and a message says how many were marked and how many were skipped. To take the mark off, untick the box on the product.

Leave the box unticked when you simply do not know the numbers yet. Do not tick it for clothing that has a brand: Google wants "no identifiers" on clothing only when the brand is unavailable. If you make a product yourself and nobody else sells it, Google recommends giving it your brand and a number of your own in **MPN** instead of ticking the box. The mark changes only the Google product feed; the store and the Meta and TikTok feeds do not show it.

### Give the product a different title in Google and other feeds
By default the product feeds use the product's name. To use another title there, write it in **Feed title** (up to 150 characters), on the **Brand, codes and variants** tab, in each language, then save. This changes only the feeds; the store keeps showing the name. Leave it empty to use the name.

### Add the product's highlights for Google
Highlights are the short selling points Google Shopping can show under a product. They are optional, and they reach Google through the product feed.

1. Open the product and go to the **Product Highlights** tab.
2. Click **Add another Product Highlight** and write one benefit in **Highlight**. Pick the language tab first: write each highlight in every language your feed uses.
3. Add 4 to 6 highlights. Drag a row to change the order.
4. Save.

Google's rules:
- Add at least 2 highlights. Google ignores a product that has only one.
- Each highlight is at most 150 characters. Short is better.
- Write what the product gives the customer, for example "Washable at 40 degrees" or "Fits phones up to 6.7 inches".
- Do not put in the price, shipping, a date, your store's name or a link.
- Do not write in capital letters, do not stuff in search words, and do not repeat the product's title or description.

A highlight is sent in the language it is written in. A highlight that has no text in a language is left out of that language's feed; it is never replaced by another language's text.

### Download a product list
Select products and choose **Export selected to CSV** (for Excel) or **Export selected to XML**.

## The form's tabs

| Tab | What it holds |
|---|---|
| **Product** | **Name**, **Price without VAT**, **The customer pays**, **VAT**, **Category**, **Stock**, **Active** and **Description**. The **Owner** also sees **Cost price** here (see below). |
| **Discount, stock alert and size** | **Discount Percent**, **Low Stock Threshold**, weight, length, width and height. Also, read-only, **Prior Price** and **Reduction Started At** (see below). |
| **Price per unit** | **Net quantity** and **Unit of the net quantity**: what the pack holds. See [Show the price per kilogram or litre](#show-the-price-per-kilogram-or-litre). |
| **Brand, codes and variants** | Brand, **External reference** (the product's id in another system, used when you [import a file](/admin/catalog/export)), **GTIN**, **MPN**, the no-identifiers box, **Feed title** and variant group. The SKU is filled in automatically. |
| **Product Safety** | **Manufacturer** (empty uses the brand's) and **Warnings and safety information** per language. See [Manufacturers and product safety](/admin/catalog/manufacturers). |
| **Loyalty Points** | **Points Coefficient** (multiplies the points the product earns; 0 = none) and **Bonus Points** (fixed points per purchase). |
| **Customer Alerts** | **Price-drop Alerts Enabled**: tick it so customers can ask for an email when the price drops. Off by default. |
| **Stock Audit** | How many units customers are holding at checkout right now, how many remain available, and the **Open full stock history chart** link. |
| **SEO** | **Slug** (the last part of the page's web address), **Seo Title**, **Seo Description**, **Seo Keywords**. |
| **Performance** | **View Count** and how many customers have the product in their favourites. |
| **System Information** | **Created At**, **Updated At** and **Changed By** (who saved last). |

The photos (**Product Images**) are below these fields, not on a tab of their own.

A second row of tabs, at the top of the page, starts with **General**, which is this form. Next to it are **Product Attributes**, **Product Highlights**, **Active Stock Reservations**, **Product price spells** (the price history, read-only), **Tags**, **Related products** and **Stock activity**.

A new product shows only what you can fill in. **Stock Audit**, **Performance**, **System Information**, **Active Stock Reservations** and **Product price spells** appear once it is saved.

## Cost price

Only the **Owner** role sees **Cost price**, on the **Product** tab, right under **The customer pays**. It is what one unit costs you, before VAT, in euro. It is optional and it is never shown to customers, Admin or Staff, and it is left out of the exported product files.

- The [Profit](/admin/sales/profit) page uses it. When a product is sold, its current cost price is copied onto the order line. Changing it later does not change past sales, and sales made before you entered one have no cost.
- Leave it empty when you do not know it: such sales are reported as having no cost, they are not counted as free. Enter **0** only for a product that really costs you nothing.
- The cost price is not kept in the product's change history.

## Things to know

- **The customer pays** is worked out for you and cannot be typed. It follows the boxes as you fill them, before you save, and says which **VAT** is in it and whether the discount or a promotion that runs now is taken off. For a product with a net quantity it also shows the price per unit. It is the retail price: when wholesale is on, it reminds you that approved wholesale customers pay the price of their group.
- **Prior Price** is the lowest price of the 30 days before the current reduction began. A public code's lower price counts too. The store shows it struck through, labelled "Lowest price in the 30 days before the reduction". When it is empty, no struck-through price is shown.
- **The box under the buy button** lists up to three lines: delivery, how the customer can pay (the active [payment methods](/admin/settings/payment-methods), worded by how the money is collected, for example "Card or cash on delivery") and the return period (`RETURN_WINDOW_DAYS`). The delivery line gives the delivery time (the **Delivery Days** of your rates in [Shipping zones](/admin/settings/shipping-zones)) and what shipping this product costs, for example "Shipping from €1.99 · free over €39.90". When you have entered no delivery days, the line gives the shipping cost alone. A line shows only when the store has that information, and the box follows `PRODUCT_ASSURANCES_ENABLED`. When the box is on, it states the shipping cost instead of the separate free-shipping message on the product page; the cart keeps that message.

  The shipping cost is worked out for each product, the way checkout would charge a customer who buys that product alone, delivered to the first country you ship to:

  - It is the cheapest delivery you offer that can take the product. A product too big for a locker, or heavier than a rate's **Max Weight (grams)**, is priced by a delivery that can take it.
  - A product that costs at least a rate's **Free Shipping Threshold**, after the automatic promotions that apply to it, shows "Free shipping". So does a product covered by an automatic free-shipping [promotion](/admin/marketing/promotions). Promotion codes do not count, since the customer has not entered one yet.
  - "Free over" is the lowest **Free Shipping Threshold** among the deliveries that can take the product. It is left out when none of them ever ships free.
  - The line is not shown when no delivery you offer can take the product. It is also hidden once the customer's cart is on its way to free shipping: the message under the buy button then says how much more the cart needs.
  - A change to a shipping rate, to the product's price, weight or size, or to a promotion updates the line within a few minutes.
- **What hides a product from customers**: only **Active** turned off, or deletion. An out-of-stock product still shows.
- **Languages**: where the name or description is missing in a language, the store shows the store's default language instead.
- **Videos in the description**: a YouTube video plays as described under [Add a video](/admin/content/blog/posts#add-a-video).
- **Search**: customers find a product in the store's search by its codes (**SKU**, **GTIN**, **MPN**), its name, brand, category, description and attributes. A code matches only when typed exactly, so a barcode with one wrong digit never matches another product's code; the search may still find products whose name or description contains similar words. Saving a product updates the search shortly after. So do the bulk activate and deactivate actions, and renaming the product's brand, category or attributes.
- **Cache**: a change you save to text, price, stock, images or attributes reaches the store on its own within seconds. Stock that moves with orders (sales, cancellations) can take a few minutes to show on the page; checkout always checks the real stock.
- **Stock reservations**: while a customer completes a purchase, their units are held for a while. The length is the setting **Stock kept during checkout** (`STOCK_RESERVATION_TTL_MINUTES`) under <span class="sidebar-path">Settings → Store Settings</span>, 30 minutes to start with.
- **Low-stock email**: once an hour, the store's contact email receives one message listing the active products that are **Low stock** or **Out of stock**, that is, at or below their **Low Stock Threshold** (10 to start with). Each product is listed once, until it rises above the threshold again. Set 0 to stop alerts for a product.
- **The two deletes differ.** **Delete** on the product's page keeps the record. Bulk delete from the list erases the product for good, with its reviews and images. Prefer deactivating.
- The **History** button at the top right of the form shows who changed what and when.

## The legal guarantee on the product page and at checkout

On every product page, under the buy button, and on the payment step, above the order button, the shopper sees the line "Your legal guarantee: at least 2 years". One click opens the official notice of the European Union in the page's language, with its text and the link to Your Europe.

The law asks for it since 27 September 2026 (Directive 2011/83/EU, Regulation (EU) 2025/1960). It cannot be turned off and its texts cannot be changed. Only a store without a cart, which takes no orders, does not show it.

**In the order confirmation email.** The "order received" or "payment confirmed" email also says that the goods are covered by the legal guarantee for at least two years, and has the official notice of the European Union attached as a PDF, in the email's language.

**If you give a guarantee of your own**, take care how you word it in a product's text or specifications. A bare "Guarantee: 1 year" reads as if one year were all, while the legal guarantee is at least 2 years. Write, for example, "Manufacturer's guarantee of 1 year, on top of the 2-year legal guarantee", where that is true.

## Related

- [Categories](/admin/catalog/categories)
- [Brands](/admin/catalog/brands)
- [Manufacturers and product safety](/admin/catalog/manufacturers)
- [Attributes & values](/admin/catalog/attributes-and-values)
- [Variant groups](/admin/catalog/variant-groups)
- [Images](/admin/catalog/images)
- [Reviews](/admin/catalog/reviews)
- [Product alerts](/admin/customers/product-alerts)
- [VAT rates](/admin/settings/vat-rates)
