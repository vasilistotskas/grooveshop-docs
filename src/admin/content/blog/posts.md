---
title: Posts
description: Writing, translating, scheduling and publishing blog posts, with a category, tags, an author and an image.
---

# Posts

This is where you write and publish your store's blog posts. If you do not see the **Blog** menu, the blog is not part of your plan; ask the platform team for it.

<span class="sidebar-path">Content → Blog → Blog Posts</span>

## What you see

One row per post, with its title, category, author, **Featured**, **Status**, **Engagement** (likes, comments, views) and **Published At**.

| Status | Meaning |
|---|---|
| **Draft** | Not published. Readers cannot see it. |
| **Scheduled** | Published with a future date. It appears on its own at that moment. |
| **Published** | Readers can see it. |

The number next to the **Blog** menu counts comments waiting for approval, not drafts.

## Tasks

### Write and publish a post
1. Make sure there is an author for whoever signs the post; see [Categories, authors & tags](/admin/content/blog/categories-authors-tags).
2. Click **Add**.
3. On the **Content** tab write the **Title**, **Subtitle** and **Body** in every language tab, and upload the post's **Image**.
4. On the **Publishing** tab pick the **Category**, **Tags** and **Author**. A post can be published (or scheduled) only when it has both an **Author** and a **Category**.
5. Tick **Is Published** and save. If you leave **Published At** empty, it takes the current date and time.

For a draft, save without ticking **Is Published**.

### Schedule a post
1. Tick **Is Published** and set **Published At** to a future date and time.
2. Save. The list shows **Scheduled**.
3. **Publish selected posts** leaves a scheduled post alone and keeps its date. To publish it now, open it and change its **Published At** date.

Within about a minute of the date you set, the post appears on its own: on the blog, in the store's search and in its feeds. If `INDEXNOW_ENABLED` is on (see [Store settings](/admin/settings/store-settings)), the search engines hear of it in the store's next message to them, sent every half hour. You do not need to save it again or clear any cache.

### Make a link open in a new tab
In the **Body**, when you add or edit a link, choose in the editor's link window that it opens in a new window. The store keeps that choice. To open every link that leads to another site in a new tab, without choosing it link by link, switch on `EXTERNAL_LINKS_NEW_TAB_ENABLED` in [Store settings](/admin/settings/store-settings). That setting leaves alone the links to the addresses your store serves its images and files from, even though they look like another site: for those, choose the new window in the link window.

### Feature a post
Tick **Featured**, in the list (then click **Save**) or inside the post. A featured post on the blog's first page is shown first, as a large card.

### Put posts in a series
A series is a set of posts meant to be read in order. In the store each of its posts says which part it is and of what, with links to the parts before and after it, and a card after the text leads to the next part.

1. Under <span class="sidebar-path">Content → Blog → Blog Series</span> click **Add**, write the **Name** in every language tab and save.
2. Open a post, on the **Publishing** tab choose its **Series** and save. A post new to a series goes last.
3. To change the order, open the series, drag the posts and save. **Order in the series** in the post shows its place and cannot be typed.

A post belongs to one series at most. Drafts and scheduled posts are not counted until readers can see them, so no gap shows. While only one part of a series can be read, the store shows nothing about the series. To take a post out, empty its **Series**. Deleting a series keeps its posts.

### Say how hard a post is
On the **Publishing** tab choose the **Level**: **Easy**, **Medium** or **Advanced**. The store shows it in the post's header and on its cards, for example "Level 2 · Medium". A post with no level shows nothing. To set many at once, select them in the list and choose **Set level: Easy**, **Set level: Medium**, **Set level: Advanced** or **Remove the level**.

### Add a quiz to a post
A quiz is one to five questions at the end of the article. Readers answer them together and see at once how many they got, each right answer and why. Everyone can take it, with or without an account.

1. Open the post, go to the **Quiz** tab and add a question.
2. Write the **Question** and two to four options, in order, without leaving one empty.
3. In **Right answer**, give the number of the right option. It must be an option of every language you wrote.
4. In **Explanation**, say why it is right. It is optional.
5. Drag the questions into the order you want and save.

A question not written in the reader's language is shown in your store's main language or, failing that, in one it has, as the store's other texts are. A post without questions shows nothing. The readers' answers are not sent to the store, so you cannot see them. If your store uses Microsoft Clarity, the page of a post with a quiz is not recorded; the rest of the visit is. To reward readers with Loyalty points, see [Points for blog quizzes](/admin/customers/loyalty#points-for-blog-quizzes).

### Add questions and answers
1. In the **Body**, put the cursor where the questions should go and choose **Insert → Accordion**.
2. Write the question in place of the title and the answer below it.
3. Add one item per question.

In the store each question is a bar; the answer opens when the reader taps it.

### Add a video
Choose **Insert → Media** in the **Body** and paste a YouTube or Vimeo link. Video files and other platforms are not accepted. On the store a video shows as a play button, with the video's picture for YouTube: nothing from YouTube or Vimeo loads before the visitor clicks it, so the page opens fast and the visitor's browser contacts them only then.

A YouTube video follows YouTube's rules, wherever it is in your texts (articles, products, pages, page builder sections):

- A video that YouTube says is **made for children** is not played in the page: clicking it opens it on YouTube in a new tab, and a line under it says so. The same happens to one YouTube has told the store nothing about (a video you have just added, until the store has asked about it, or a private or removed one) and to a playlist. The page builder's editor, and only the editor, also says why a video opens on YouTube.
- Every other video plays in the page, with a line under it linking YouTube's Terms of Service and Google's Privacy Policy.
- The list of recipients that your privacy policy fills in by itself names **Google (YouTube)** while any of your texts has a YouTube video, and the platform's terms of use have a paragraph on YouTube videos. If your policy or terms are your own text without these, add them yourself: see [Review a legal text update](/admin/content/pages#review-a-legal-text-update-from-the-platform).

An article with a YouTube video tells search engines the video's title, length and picture by itself, shortly after you save (not for a private video, a live broadcast or premiere that has not ended, or a video that may not be played on other sites). It helps them understand the page and does not secure a place in video results. A video without a description on YouTube is described by its title and the article's description.

### Take a post down
Untick **Is Published** and save, or select posts and choose **Unpublish selected posts**. The post's page then shows "Not found".

## The form's tabs

| Tab | What it holds |
|---|---|
| **Content** | **Title**, **Subtitle**, **Body** per language and the post's **Image**. |
| **Publishing** | **Slug** (the last part of the page's web address), **Category**, **Tags**, **Author**, **Featured**, **Level**, **Series**, **Order in the series**, **Is Published**, **Published At**. |
| **Quiz** | **Question**, **Option 1** to **Option 4**, **Right answer**, **Explanation**. |
| **SEO** | **Seo Title**, **Seo Description**, **Seo Keywords** and the **SEO Score**. |
| **Statistics** | Views, likes, comments, **Created At** and **Updated At**. |
| **Blog Comments** | The post's comments; see [Comments](/admin/content/blog/comments). |

## Things to know

- **The post's image**: the store cuts it to the shape each place needs: the cover over the post, in the shape your store's design draws it, and 16:9, 4:3 and square for search engines, plus the picture a shared link shows. Every cut, here and on the lists and cards that show the post, follows the same rule: by default it keeps the part that draws the eye most, found separately for each shape, so a wide and a square cut can show different parts. `BLOG_COVER_CROP_POSITION` in [Store settings](/admin/settings/store-settings) changes the rule to the middle of the photo, which is the same in every shape, or to its most detailed part, for all posts at once. The store never enlarges an image, so upload it at least 1200 pixels wide; a narrower image is shown at its own size.
- **SEO Score**: it gets 25% for each of: a title of 11 to 59 characters, a subtitle, an image and at least one tag. It does not read the body or the SEO fields.
- **Text that is refused**: if you paste something the store cannot show, e.g. code from **Source code**, saving stops with a message saying what is wrong.
- **Fonts and text size come from the store**: when you save, the font and the text size are removed from the text, so every post uses the typography of your store's theme. This also goes for text pasted from Word or from a web page (Roboto, Calibri, 14pt, ...), and Word's hidden formatting and comment marks go with it. Bold, italics, colours, alignment and spacing stay as you set them. The editor does not offer a font or a text size for the same reason; use a heading for larger text.
- **Search**: a scheduled post stays out of the store's search until its time, as it does on the blog pages.
- **Bulk actions**: **Publish selected posts** publishes only drafts that have both an **Author** and a **Category**, with today's date. Any draft missing an author or a category is left as a draft and a warning tells you how many were left. A post already live keeps the date it went live on, and a scheduled post keeps its scheduled date; a warning tells you how many were left scheduled. Changes made by bulk actions reach the store on their own.
- **Comments**: they cannot be closed per post. The `BLOG_COMMENTS_ENABLED` setting under <span class="sidebar-path">Settings → Store Settings</span> closes them for the whole blog; see [Comments](/admin/content/blog/comments).
- **Deleting**: deleting a post does not erase its comments. Erase them first from [Comments](/admin/content/blog/comments) if they should go.
- **A list for Excel**: select posts and choose **Export selected to CSV** or **Export selected to XML**.

## Feeds for your readers

Readers can follow your store in a feed reader (RSS). Each feed lists your published posts, newest first, with their full text:

| Address | What it holds |
|---|---|
| `/rss.xml` | Your blog posts and, when your store shows products, your products too. |
| `/blog/rss.xml` | Your blog posts only. |

If your store is also in English, the English feeds are `/en/rss.xml` and `/en/blog/rss.xml`. Add the address to your store's domain, for example `https://your-domain/blog/rss.xml`. The feeds follow your changes by themselves: a new, changed or scheduled post appears in them without any clearing. Without the blog, there are no feeds.

## Related

- [Categories, authors & tags](/admin/content/blog/categories-authors-tags)
- [Comments](/admin/content/blog/comments)
- [Page builder](/admin/content/page-builder)
- [Cache](/admin/settings/cache)
