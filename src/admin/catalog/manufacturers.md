---
title: Manufacturers and product safety
description: Who makes each product and how to reach them, the responsible person in the European Union, and the product's warnings, which EU product safety law asks product pages to show.
---

# Manufacturers and product safety

EU product safety law (Regulation (EU) 2023/988, article 19) asks an online store to show, on the page of each product it covers, who makes it, how to reach them and its warnings. It does not cover, among others, food, feed, medicines, living plants and animals, plant protection products and antiques: leave these fields empty for them. You record each manufacturer once, here, and set it on a brand or on a product.

<span class="sidebar-path">Rarely used or off → Manufacturers</span>

## Who is the manufacturer

- **The company that makes the product**, or has it made, and sells it under its own name or trade mark. Its details are on the product or its packaging.
- **Your store**, for goods sold under your store's own name, also when another company makes them for you. You type no details: the product pages show your business details from the store settings.

## The responsible person in the European Union

When the manufacturer is outside the European Union, the law also asks for a **responsible person in the European Union**: the company inside the Union that answers for the product, usually the importer or the manufacturer's representative. It is printed on the product or its packaging. A manufacturer established in the Union needs none.

## What you see

One row per manufacturer, with its **Name**, the **Name of the responsible person** and when it was created. Your store's own entry is listed as **This store**. Search looks in both names, and finds your store's entry by **This store** or by your company name.

## Tasks

### Add a manufacturer
1. Click **Add**.
2. Fill in **Name**, **Postal address** (street and number, postcode, city and country), and **Email**, **Web address** or both. The law asks for an address where they can be contacted, so a **Web address** should lead to a way of writing to them.
3. If the manufacturer is established in the European Union, tick **The manufacturer is established in the European Union**. If not, leave it unticked and fill in, under **Responsible person in the European Union**, their **Name of the responsible person**, **Postal address of the responsible person**, and **Email of the responsible person**, **Web address of the responsible person** or both, again an address where they can be contacted.
4. Save. The form does not save while something the law asks for is missing, and says what.

### When your store is the manufacturer
1. Click **Add**, tick **This store is the manufacturer**, leave the other fields empty and save. A store has one such entry: use it for all your own goods.
2. Open the entry again. Under **Shown on the product pages** you see **Your business details** as the product pages show them, and what is still missing from the store settings.

The details come from <span class="sidebar-path">Settings → Store Settings</span> (search for `INVOICE_SELLER_`): the company name (`INVOICE_SELLER_NAME`), the address (`INVOICE_SELLER_ADDRESS_LINE_1`, `INVOICE_SELLER_ADDRESS_LINE_2`, `INVOICE_SELLER_CITY`, `INVOICE_SELLER_POSTAL_CODE`, `INVOICE_SELLER_COUNTRY`) and the email (`INVOICE_SELLER_EMAIL`). The address shows only once street, city, postcode and country are all filled in.

### Set the manufacturer on a brand
1. Open the brand under [Brands](/admin/catalog/brands).
2. Choose its **Manufacturer** and save.

Every product of the brand shows it, unless the product names another.

### Set it on one product
Open the product, go to the **Product Safety** tab, choose the **Manufacturer** and save. Leave it empty to use the brand's.

### Write the product's warnings
1. On the product's **Product Safety** tab, write **Warnings and safety information** as printed on the product, its packaging or its leaflet, in each language your store shows. Leave it empty if the product has none.
2. Also fill in the **GTIN** or **MPN** on the **Brand, codes and variants** tab, if the product has one: they say exactly which product it is.

### Find the products with no manufacturer
Once you have recorded a manufacturer, while products on sale have none, the [Dashboard](/admin/getting-started/dashboard) shows **Products without a manufacturer**, with **Open the products**. A store whose goods the law does not cover records none and is not reminded. In [Products](/admin/catalog/products) you can also filter **Manufacturer** by **No manufacturer**. A product whose brand has a manufacturer is not listed.

## What customers see

The product page has a **Product safety** section, below the description, with the **Manufacturer**, the **Responsible person in the EU** when there is one, and the **Warnings and safety information**. It is on the page as it opens, not behind a tab. What you have not filled in is left out, and a product with none of it has no section. Warnings are shown in the language of the page, or else in your store's default language, or else in another language you wrote them in.

## Things to know

- **Names and addresses are written once**, not per language. Only the warnings are per language.
- **A change shows on the product pages shortly after you save**, a change to your business details included.
- **A manufacturer in use cannot be deleted.** Take it off its brands and products first.
- **Duplicate as draft** copies the manufacturer to the new product, but not its warnings.

## Related

- [Products](/admin/catalog/products)
- [Brands](/admin/catalog/brands)
- [Store settings](/admin/settings/store-settings)
