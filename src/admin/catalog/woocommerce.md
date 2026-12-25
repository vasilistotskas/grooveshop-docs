---
title: Move from WooCommerce
description: "Bring your products from a WooCommerce shop with the file it exports itself: what to export, what you are asked, what comes over and what needs your attention."
---

# Move from WooCommerce

Bring your products from WooCommerce with the file it exports itself. You see every product before anything changes.

<span class="sidebar-path">Catalog → Products</span>, **Import from file**. Owners and Admins import; Staff cannot.

## Tasks

### Export from WooCommerce

1. In WordPress, set the language of your profile to **English** or **Greek**: the headings of the file follow it, and your store reads only these two.
2. Open **Products → All Products** and press **Export**.
3. Leave all columns, all product types and all categories chosen. A variation whose product is not in the file loses what they share.
4. Press **Generate CSV**. Do not open the file in Excel: it can change codes and dates.

### Upload the file

1. Open <span class="sidebar-path">Catalog → Products</span> and click **Import from file**.
2. Choose the file as it is, up to 20 MB and 20,000 products. For more, export a few categories at a time.
3. Choose what the import may do, as for [any other file](/admin/catalog/export#import-from-a-file), and click **Check the file**.

### Answer what the file does not say

The page asks a few questions. Nothing is chosen for you, because a wrong VAT rate would be on every product.

- **The prices in the file**: with or without VAT. In WooCommerce you see it under **Settings → Tax → Prices entered with tax**.
- **The VAT of each tax class.** The file has only the names of the classes, not the rates.
- **The language of the texts.** A new product needs a name in your store's main language.
- **The attribute that is the brand**, when the file has no brands of its own.
- **Create new categories and attributes.** Turn it on for a first move: otherwise every row that names a new one is an error.

Click **Check the file** again.

### Look, then apply

The tab **Not imported** has the products that do not come over, each with its reason. The tab **Warnings** says what a product loses. New products stay hidden, unless you turned on **Show new products in the store** when you uploaded the file.

After you apply it, you can [undo the import](/admin/catalog/export#undo-an-import) for 7 days.

### Export again later

Upload a newer export whenever you like: the products are found again, and you see only what changed. The stock of the file replaces the one here, so do it before you start selling here.

## What comes over

| In WooCommerce | In your store |
|---|---|
| Simple product | A product |
| Variable product | A group of variations. Each variation is a product with its own price, stock and pictures. |
| Regular price and sale price | The price and a discount, while the sale is on |
| Categories | One: the most specific. The others are named in a warning. |
| Tags, brand, attributes, GTIN, MPN, weight, size | The same |
| Cost of goods | The cost price, when an owner uploads the file |
| Description | The short one first, then the long one |
| Pictures | The first 10 of each product |
| Not published | Hidden |

**What does not come over:** grouped products, products that link to another site, virtual and downloadable products, upsells, cross-sells, purchase notes, shipping classes, reviews, customers and orders. The page names the columns it leaves out.

## Things to know

- **Stock.** Your store always counts it. A product that WooCommerce did not count starts with 0. If the variations of a product shared one stock, each gets the whole number: share it among them.
- **Sales.** A discount here has no dates. Take it off yourself on the day the sale ends. A sale that has not started yet is not taken over. The earlier price beside a discount shows only once your own store has 30 days of prices.
- **Pictures inside descriptions** stay on your old site. Upload them again before you close it.
- **Buttons, galleries and forms** that WordPress makes inside a description are left out.
- **The addresses of your products change**, and the old ones are not in the file. Make [redirects](/admin/content/redirects) from them, so that visitors and search engines find the new ones.

## Related

- [Export and import](/admin/catalog/export)
- [Products](/admin/catalog/products)
- [Variant groups](/admin/catalog/variant-groups)
- [Redirects](/admin/content/redirects)
