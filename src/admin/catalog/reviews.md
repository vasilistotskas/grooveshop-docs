---
title: Reviews
description: Approving, rejecting and answering product reviews, what customers see, who may write a review and the related settings.
---

# Reviews

Customers write reviews of your products. No review shows in the store until you approve it here.

Once a product has a review, the store tells shoppers under its heading that you check every review before it shows, that the ones marked "Verified purchase" come from a customer who bought and received the product, and that the others are not confirmed. The text cannot be changed.

<span class="sidebar-path">Reviews</span>

## What you see

The list opens on the reviews waiting for approval. The number next to **Reviews** in the sidebar and **Reviews to approve** on the Dashboard count the same reviews.

| Column | Meaning |
|---|---|
| **Product** | The product, with the review's number below it. |
| **Customer** | First name and last initial, or the username if the account has no name. |
| **Rating** | Stars out of 5, e.g. `4.5/5`. |
| **Comment** | The start of the comment. |
| **Status** | **Waiting for approval**, **Approved** or **Rejected**. |
| **Verified purchase** | The customer has an order with this product that is **Completed**, or **Delivered** and paid on delivery (cash to the courier or card at the door). |

Search finds reviews by the customer's email or username. The **Status** filter also has an **All** option.

| Status | Who sees it in the store |
|---|---|
| **Waiting for approval** | Only the customer who wrote it, labelled "In review". |
| **Approved** | Everyone. |
| **Rejected** | Only the customer who wrote it, labelled "Not published". |

## Tasks

### Approve or reject reviews
1. Open <span class="sidebar-path">Reviews</span>. You already see the ones waiting.
2. Read the comment. Open the review if you want to see all of it.
3. Select rows and choose **Approve selected reviews** or **Reject selected reviews**. Inside a review, the **Approve** and **Reject** buttons at the top right do the same.

An approved review gets a publication date, the one customers see. It shows on the product page on its own within about ten seconds, unless you removed the reviews from the [Product page](../content/page-builder.md#the-product-page).

### Hide or correct a review
- Click **Reject**: it leaves the store, and you can approve it again later.
- Or correct the **Comment** and save. Your own correction does not send it back for approval.
- **Delete** erases it for good, and the customer can then write a new review of the same product.

### Answer a review
1. Open an approved review and click **Answer** at the top right. A review waiting for approval has no such button: approve it first.
2. Write the answer and choose its **Language**.
3. Save. It shows under the review at once, with your store's name and the date. Your own name is never shown.

- One answer per review, up to 1000 characters.
- Everybody reads it. An answer with a link, an email address or a phone number is not saved. Leave out anything about the customer's order too: the store cannot check that for you.
- To change it, click **Answer** again. Shoppers then see that it was edited. **Remove the answer** takes it off the store.
- **History of the answer**, on the review's page, keeps each text for a year, with who wrote it and when. If the review is deleted, its history goes with it.

**Is the customer told?** Only if they ticked the box for it in the review form, when they wrote the review or later: then they get one email and one notification in their account, for the first answer. Changes are not announced. You can switch the email off on <span class="sidebar-path">Settings → Emails</span>, **To customers**, **Answer to a review**.

### Choose who may write a review
Open <span class="sidebar-path">Settings → Store Settings</span> and the subject **Products and reviews**.

| Setting | What it does | Starts as |
|---|---|---|
| `PRODUCT_REVIEWS_ENABLED` | Turns reviews on or off for the whole store. Off, it hides reviews and stars from product cards and pages, and **Reviews** from the sidebar when you have none. | on |
| `PRODUCT_REVIEWS_PURCHASE_REQUIRED` | On: only customers who bought the product may review it. Off: every signed-in customer may. | on |
| `ACCOUNT_REVIEWS_ENABLED` | Shows the "My reviews" page in the customer's account. Does not change reviews on product pages. | on |

Turn `PRODUCT_REVIEWS_PURCHASE_REQUIRED` off if you have few purchases and want more reviews. With it off, a review from a buyer still shows the "Verified purchase" badge in the store.

### Ask customers for a review

The delivery email already invites the customer to review what arrived. A few days later the store sends one more email, a reminder, for the products the customer has not reviewed yet. It links straight to each product's review form.

| Setting | What it does | Starts as |
|---|---|---|
| `REVIEW_REQUEST_DELAY_DAYS` | How many days after delivery the reminder is sent. 0 keeps it off, and no reminder goes out until you enter a number; 8 is a good start. A whole number up to 365. | 0 |

- It is sent once per order, never again, even if you change the setting.
- It is not sent when the customer has already reviewed every product of the order, when reviews are off, or for an order that was returned, cancelled or refunded after delivery.
- It counts as a marketing email: a customer who unsubscribed from marketing emails does not get it. You can also switch it off for everyone on <span class="sidebar-path">Settings → Emails</span>, under **To customers**.
- Changing the number does not send a reminder for orders delivered long ago: only orders that reach their day in the last few days are reminded.

## Things to know

- **When a customer changes their review**: if they change the rating or comment of an approved or rejected review, it goes back to **Waiting for approval**. It leaves the store until you approve it again. Your answer is hidden with it and shows again when you approve the review: read both before you do.
- **The email**: each time a review waits for approval, the store's contact and owner emails receive the message "Review waiting for approval", with a link to the review. It is on to start with and can be [switched off](/admin/help/automatic-tasks#stop-an-email-to-the-store). With it off, reviews still show on the Dashboard and in the sidebar.
- **The average counts only approved reviews.** A product's stars are the average of the approved ratings.
- **Rules for every review**: one review per customer per product, rated from half a star to 5 stars. These limits apply here too; only the status is yours to set freely.
- When a customer's account is deleted, their reviews are erased too, with your answers and their history.

## Related

- [Products](/admin/catalog/products)
- [Orders](/admin/sales/orders)
- [Store settings](/admin/settings/store-settings)
- [Dashboard](/admin/getting-started/dashboard)
