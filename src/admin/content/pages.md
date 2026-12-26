---
title: Pages
description: Write and publish your store's text pages (terms, privacy, cookies, returns, FAQ, shipping) and see where they appear.
---

# Pages

Here you write the store's plain text pages: the terms of use, the privacy and cookie policies, the return policy, the FAQ, shipping information. Each page has a title and a text in every language. For pages built from sections, like the home page, see [Page builder](/admin/content/page-builder).

<span class="sidebar-path">Content → Pages</span>

## What you see

| Column | What it shows |
|---|---|
| **Title** | The page's title. |
| **Slug** | The last part of the page's address, e.g. `faq`. |
| **Is Published** | Whether the page shows on the store. You can change it straight in the list and click **Save**. |
| **Updated At** | The last change. |

A page's form has:

- **Content**: the **Title** and the **Body**, with one tab per language.
- **Organization**: the **Slug** and **Is Published**.
- **SEO** (collapsed): **Seo Title**, **Seo Description** and **Seo Keywords**, for search engines. On the terms, privacy, cookies and returns pages an empty **Seo Description** shows the line under the page's title. If you change a rule in the text, for example the days to return, change the description you wrote too.

### The pages you start with

Every store starts with seven pages:

| Slug | Title | At the start | Address on the store |
|---|---|---|---|
| `terms` | Όροι Χρήσης (Terms of use) | Published, with the platform's text | `/terms-of-use` |
| `privacy` | Πολιτική Απορρήτου (Privacy policy) | Published, with the platform's text | `/privacy-policy` |
| `cookies` | Πολιτική Cookies (Cookie policy) | Published, with the platform's text | `/cookies-policy` |
| `return-policy` | Πολιτική Επιστροφών (Return policy) | Not published, with a prompt | `/return-policy` |
| `faq` | Συχνές Ερωτήσεις (FAQ) | Not published, with a prompt | `/info/faq` |
| `about` | Σχετικά με εμάς (About us) | Not published, with a prompt | `/info/about` |
| `shipping-info` | Πληροφορίες Αποστολής (Shipping information) | Not published, with a prompt | `/info/shipping-info` |

The titles and texts are in Greek. The three legal texts are published from the start, so the store never runs without them. From the moment they are created they are yours: read them and adapt them to your business. The other four hold a short prompt in place of the text.

## Tasks

### Write and publish a page

Example: the return policy.

1. Open the `return-policy` page.
2. In the **Body**, delete the prompt and write your own policy in Greek. If the store has other languages, fill in their tabs.
3. Tick **Is Published** and click **Save**.

Within about ten seconds the page shows at `/return-policy` and at the bottom of the footer.

### Add a new page

1. Click **Add**.
2. Enter a **Title** and a **Body**.
3. Give a short **Slug** in lowercase Latin letters and hyphens, e.g. `payment-methods`. The page will be at `/info/payment-methods`.
4. Tick **Is Published** when it is ready and save.

The page is added to the footer automatically. To put it in a menu as well, see [Page builder](/admin/content/page-builder).

To put sections above or below all your texts, open **Text page** in the page editor: see [Offers, gift cards, your texts and the messages](/admin/content/page-builder#offers-gift-cards-your-texts-and-the-messages).

### Take a page down

Untick **Is Published** and save. Visitors see the "not found" page, and links to it leave the footer and the menus.

The terms of use, the privacy policy and the cookie policy cannot be taken down. The admin refuses to unpublish them, to schedule them for a later date, to empty their text in a language the store serves, to change their slug or to delete them. Without them the store would show "not found" in their place, and checkout refuses every order, card payments included, while the terms of use or the privacy policy cannot be shown. Change their text instead: that is always allowed.

### See what each order accepted

Every order records the exact terms of use and privacy policy its customer accepted. Open the order and find them under **Legal acceptances**, each with the language and the time. The text there stays as it was, even after you edit the page. **Rarely used or off → Accepted legal texts** lists every version that orders have accepted.

### Review a legal text update from the platform

When the platform changes a legal text:

- A language whose text is still the platform's is updated for you.
- A language whose text is yours (you changed it, or wrote it yourself) stays as it is. The Dashboard then shows **Your legal pages need an update**.

To review it:

1. Open the page from the Dashboard or from <span class="sidebar-path">Content → Pages</span>.
2. In the **Platform update to review** section, read the **Platform text**. The help above it says whether the platform added or corrected a part or rewrote the whole document, and names the languages that still lack the new text. Where a language already has it, you see the language's name and **your page already has this text** instead of the text. Only text that shoppers can see counts: text hidden on the page does not.
3. Update your page in every language that still lacks the new text, and save:
   - **A whole rewrite:** replace your text with the new one, or change yours to match it. Keep the boxes it marks as filled in automatically: the store's details and the lists of services appear in them when the page is shown. Copy the whole platform text into your page and change it there; a box copied or retyped on its own loses what marks it, and shoppers would then read its note.
   - **An added or corrected part:** add it to your text, or put it in place of yours on the same matter, adjusted if your store works differently. If the platform shows code under the part, it is a box the store fills in: copy the code, open **View → Source code** in the editor and paste it where you want the section to appear.
4. In the list, select the page and run **Mark platform legal update as reviewed**. When every language already has the new text, the help says so, and this is all you need to do. If the platform changed a legal text again after you opened the list, nothing is marked: open the page and check whether there is a new text to review. If there is, update your page with it and save, as in step 3. Then mark it again.

Marking it only clears the notice; it does not change the text. In December 2026 the platform rewrote all three documents: the terms of use, the privacy policy and the cookie policy. It later added to the terms of use a paragraph on [YouTube videos](/admin/content/blog/posts#add-a-video). A privacy policy still waiting for the earlier server-log section is shown the rewrite only, which already has that section. The legal pages are your responsibility, so it is worth having your legal adviser look at them.

The platform's privacy policy now also describes your [cart reminders](/admin/sales/carts), by itself and only while your store sends them: who gets them, what is kept, for how long and how to stop them. The days it states follow your settings. It also says why the log of your store's emails is kept and for how long. It says that every cart and order keeps where the shopper came from (the channel, such as a search engine or an ad, the medium and the campaign, the website that brought them and the page they arrived at), whether or not they accepted cookies, and that this stays when their personal details are erased from an order. What comes from the link they opened, such as the campaign, may identify them. For a shopper who accepted statistics or advertising cookies, the order keeps more, such as the click ID of an ad. The same update corrected the address of the Data Protection Authority and the condition for messages to customers.

## Things to know

- **If the page changes while you have it open** (a colleague saved it, or the platform updated its legal text), your save is refused with **Your changes were not saved: the page has changed, or the platform was updated, since you opened it.** What you wrote is still on the screen: copy it, open the page again from the list and add it to the text you find there. Saving the old screen again is refused again. A change someone made to another language's tab does not stop your save.
- **A page without a translation** shows in the store's main language, with a note for the visitor. Still, fill in every language you serve.
- **The `/info/` address of the four pages with their own address** (terms, privacy, cookies, returns) redirects to their own address.
- **Two "About" pages.** The `about` page here is at `/info/about`. The `/about` address is a different page, made in the [page builder](/admin/content/page-builder).
- **Do not change the slug** of a page already published. Its address changes, and links that were shared stop working. Links in your menus follow on their own. The legal pages keep theirs: the admin refuses the change.
- **A starting page you do not need**: leave it unpublished rather than deleting it.
- **If a change does not show** after a minute, clear the **Content pages** cache on the [Cache](/admin/settings/cache) page.

## Related

- [Page builder](/admin/content/page-builder)
- [Cache](/admin/settings/cache)
