---
title: Export and import
description: Download your products to an Excel or CSV file, and change many at once by importing a file.
---

# Export and import

Take your products out to a file: to check prices and stock in a spreadsheet, to send your catalogue to a partner, or to keep a copy. You can also [import a file](#import-from-a-file) to change many products at once.

<span class="sidebar-path">Products</span> starts an export. <span class="sidebar-path">Catalog → Catalogue files</span> lists the files made so far.

Everyone on your team who can see the products can export them.

## Tasks

### Export everything, or what a filter shows

1. Open <span class="sidebar-path">Products</span>.
2. Search or filter if you want only some products. Without a filter, the file has them all.
3. Click **Export the list** at the top.
4. Choose the **Format** and click **Export**.

### Export the products you select

1. In the list, tick the products.
2. From the actions choose **Export the selected products** and run it.
3. Choose the **Format** and click **Export**.

### Download the file

A page opens and shows how far the file is. You can leave it: an email tells you when the file is ready. Click **Download**. The file stays for 7 days, then it is deleted and you can export again.

### Excel or CSV

| Format | When |
|---|---|
| **Excel (XLSX)** | To open it in a spreadsheet. It keeps every code as it is, and has a sheet that explains every column and one with your VAT rates, categories, brands, attributes and tags. |
| **CSV** | For another program. A spreadsheet that opens it can shorten codes or turn them into dates. |

An Excel cell holds up to 32,767 characters. A longer description is left empty in the Excel file, and the file's page tells you how many. A CSV has them whole, for programs other than Excel.

## What the file has

One row per product: codes, names and descriptions in each language, the address of its page, price without and with VAT (both before the discount), discount, VAT rate, stock and low stock threshold, whether it is active, category, brand, attributes, variant group, tags, pictures with their texts, highlights, Google Shopping titles, search engine texts, GTIN and MPN, weight and size, and the net quantity with its unit.

It does not have related products, Loyalty points, views, likes and reviews, wholesale prices, the manufacturer and the safety information, or price-drop alerts.

## Things to know

- **The cost price is for owners.** An owner can tick **With the cost price**. Then only an owner can download that file.
- The file shows your products as they were when it was made. **Stock at the export** (`stock_exported`) repeats the stock of that moment.
- Do not change the first row: it names the columns.
- If a file could not be made, its page says so. Export the products again.

## Import from a file

Change many products at once: a supplier's price list, a stock count, texts you wrote in a spreadsheet. A shop that ran on WooCommerce can [bring its products](/admin/catalog/woocommerce) with the file WooCommerce exports. Owners and Admins import; Staff cannot.

**Nothing changes until you apply it.** You first see every change the file would make.

### Import

1. Export the products, or make a file whose first row has the names of the columns (`sku`, `price`, `stock` and so on). Keep only the columns you want to change, and `sku` or `external_reference`. **Keep `stock` and `stock_exported` together, or leave out both**: with both, a stock you leave as it was keeps the sales made since the export.
2. In <span class="sidebar-path">Products</span> click **Import from file**, choose the file and click **Check the file**.
3. Look at the page that opens: the errors come first, then each change as before → after.
4. Click **Change N products**. If some rows have errors, correct the file and upload it again, or tick **Skip the N rows with errors**.

You can leave the page while the import runs. **Stop** ends it after the product it is at; what was changed stays changed.

### Create new products

A code your store does not have is a new product. Its row needs a name in your store's language, a price and a VAT rate you have. Without a `sku` it needs an `external_reference`, so that the same file finds it again.

New products and new categories stay **hidden**, unless you turn on **Show new products in the store** when you upload the file. Even then, a product with `0` in `active` stays hidden. The button that applies the import counts the new and the changed products, for example **Create 3 products · Change 12 products**.

### Categories, brands, attributes and tags

| Column | What to write |
|---|---|
| `category` | The whole path: `Home > Kitchen`. |
| `brand` | The brand's name, in capitals or not. |
| `tags` | All the product's tags: `new \| gift`. A tag you leave out is removed. |
| `attributes` | `Colour: Red \| Blue; Size: M`. Attributes you do not name stay as they are. |
| `variant_group` | The same name in the row of each variation, or the number of a group you have: `#12`. |
| `variant_group_name_en` | The title of the group that shoppers see. |

When you upload the file you choose what it may create: brands, tags and attribute values (on), categories and attributes (off). Before you apply it, the page lists **every new name once**, with how many rows use it and whether it is close to one you have. Look there for typing errors.

**Two with the same name?** The row is an error that gives their numbers. Write the number in place of the name, for example `#12`.

Write new names in your store's language. One file creates up to 10,000 brands, tags, categories, attributes and values.

### Quantities for the price per unit

| Column | What to write |
|---|---|
| `net_quantity` | What the pack holds, a number above zero: `750`. A number such as `1.500` is an error, because it can be 1500 or 1.5. |
| `net_quantity_unit` | `g`, `kg`, `ml`, `l`, `m`, `m2`, `m3`, `wash` for washes, `dose` for doses or `piece` for pieces. |

A product has both or neither. To take them off, write `#CLEAR` in both. Which goods need them is under [Show the price per kilogram or litre](/admin/catalog/products#show-the-price-per-kilogram-or-litre).

### Bring pictures from a file

Write the web addresses of the pictures in the column `images`, with `|` between them. **The first is the main picture.** What each picture shows goes in `image_alt_en` and `image_alt_el`, in the same order: it is what a screen reader reads.

| images | image_alt_en |
|---|---|
| `https://supplier.example/mug-front.jpg \| https://supplier.example/mug-side.jpg` | `Red mug \| Red mug from the side` |

The preview shows the pictures each product has now and those it will have, and the sites they come from. Nothing is fetched before you apply the import. The products change first and their pictures come after them. You can leave the page. One store fetches pictures at a time, so yours can wait for their turn.

At the upload you choose:

- **Replace the pictures of a product.** Off: the pictures of the file are added to those the product has, and the first of the file becomes the main one. On: the old ones go, but only once all the new ones of the product are stored.
- **Fetch the pictures again.** Turn it on when a picture was changed at the same address. Otherwise a picture the product already has from that address is not fetched.

Leave the cell empty to change nothing.

### A picture that did not come

One picture that fails stops nothing else. The tab **Pictures that failed** says why, beside each product:

| Message | What to do |
|---|---|
| The address answered 404. | There is nothing at the address. Open it in your browser and correct it. |
| There is no picture at this address. | It is a page, not a picture. Copy the address of the picture itself. |
| This address cannot be opened. | The site does not exist, or is not open to everyone. |
| The address did not answer. Try again later. | The site was down or busy. Try the picture again. |
| The address took too long to answer. | The same. |

**Try the missing pictures again** fetches only those. It is there for 7 days, also when you stopped the import while its pictures were coming, unless you undo it. If you stopped it before all its products were done, it is not there: import the file again.

Good to know:

- A row takes up to 10 new pictures, and a file up to 20,000. An import downloads up to 2 GB of pictures; bring the rest with another file.
- JPEG, PNG, WebP and AVIF. A very large photo is made smaller. The place where a photo was taken is removed from it.
- Pictures of your own store that you exported are not fetched again.
- Use only pictures you have the right to show.

### Correct the errors

**Download the rows with errors** gives you only those rows, with a first column that says what is wrong in each. The other rows are not in it, so apply them first (**Skip the N rows with errors**). Then correct the file and import it: the first column is ignored.

### Undo an import

Something went wrong with a file? For **7 days** after you apply an import, also one you stopped half way, its page has the button **See what an undo would change**. Nothing changes yet: you first see every product, with its value now and the one it gets back. **Change ... products** or **Remove ... products** at the bottom does it.

| What the import did | What the undo does |
|---|---|
| Changed a value | It goes back, unless someone changed it after the import. |
| Changed the stock | The stock goes back by what the import added or took away. **Sales since then stay counted.** If someone set the stock again in the meantime, it stays. |
| Created a product | It is removed. If it was ordered, or has a review, a picture or anything else, or someone changed it, it is hidden instead. If one of your pages shows it, it stays as it is, and the warning names the page. |
| Created a category, brand, tag, attribute or variant group | It is removed, if nothing uses it any more and nobody changed it. |
| Added or replaced pictures | The new ones go and the old ones come back. A picture that someone worked on since, for example its text, stays. |
| Gave a variant group a new title | The old title comes back, unless someone changed it since. |

Example: you had 8 mugs, the file set the stock to 20 and you sold 3, so you have 17. After the undo you have 5.

What stays as it is has a warning with the reason. Good to know:

- Prices go back from now on. The days with the wrong price stay in the price history, so the earlier price beside a discount can differ from what it was.
- Customers get no email about prices or stock that go back.
- An undo cannot be undone. Correct the file and import it again.
- You can stop an undo. Start a new one from the import's page for the rest.
- If the import changed cost prices, only an owner can undo it.

Want back only some of it? **Download the values from before**, keep the rows you want and import the file. It has only what the import changed on products you already had. A name that was empty before stays, and so do a few codes that look like a spreadsheet mistake; the file names them.

### Go on with an import that stopped

If the import was stopped or some products failed, **Download what was not applied** gives you a file to go on with. It also has the new products the import did not get to: import it, and variations join the group that was made.

### What a cell means

| In the cell | What happens |
|---|---|
| Nothing | Nothing changes. |
| `#CLEAR` | The field is emptied, if it may be empty. |
| `12,50` or `12.50` | The same price. |
| `1.234,50` or `1.250` | An error in a price: write 1234,50 or 1250. |
| `2.000` in a stock | An error: write 2000 or 2. |
| `1` or `0` in `active` | In the store, or hidden. |

- **`price`** is without VAT, **`price_gross`** with VAT. Change one of them. The page shows both for each product.
- **`stock_exported`** is the stock when you exported. A `stock` you leave as it was is not touched, so the sales since then stay counted. One you change is set to your number, whatever was sold since: export 10, sell 3, write 15, and the stock becomes 15. A file without this column, such as a stock count, sets every stock to its own number, and the page tells you for how many products. Before you apply, each stock that changes has the stock of today beside it.
- A price drop or a product back in stock sends the same alerts as when you change it by hand. The page says how many products can send one.

### Things to know

- Up to 20,000 products and 20 MB in a file. One import at a time.
- **The file waits for its turn.** One file is checked at a time. You have nothing to do: the check starts by itself, usually within a few minutes.
- The page names the columns it does not know and leaves out.
- If someone changes a product after the check, their change stays and the row says **Changed meanwhile**.
- The codes in a file from another store of yours can match products here. The page warns you when an Excel file was exported from another store.
- Cost prices are read only when an owner uploads the file.
- Excel can damage codes: it drops zeros at the start, shortens long numbers and turns some values into dates. The check tells you, also when you have both `123` and `00123`. Formatting the column as text avoids it.

## Related

- [Products](/admin/catalog/products)
- [Categories](/admin/catalog/categories)
- [Move from WooCommerce](/admin/catalog/woocommerce)
