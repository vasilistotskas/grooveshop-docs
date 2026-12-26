---
title: Redirects
description: Send an old address of your store to a new page, one at a time or many at once, and see why an address is refused.
---

# Redirects

A redirect sends an old address of your store to a new one. Old links, printed QR codes and search results of a previous site then open the right page instead of "not found".

<span class="sidebar-path">Rarely used or off → Redirects</span>

Owners and Admins add, change, switch off and delete redirects. Staff can look but not change.

A redirect answers **only where your store would show "not found"**. It never hides a page that exists, so to redirect a page you still have, first unpublish or delete it.

## Tasks

### Add a redirect

1. Open <span class="sidebar-path">Rarely used or off → Redirects</span> and click **Add**.
2. In **Old address** write the path, for example `/product/blue-shoes`. You can also paste the full address, if it is on one of your store's domains. Capital letters and a closing slash make no difference.
3. In **New address** write where it leads, for example `/products/12/blue-shoes`.
4. Leave **Permanent** on, or switch it off for a temporary move (see below).
5. Save, then open the old address in your browser to check it.

An old address without a language also works in your store's other languages: `/old` answers `/en/old` too, and leads to the English page. Write `/en/old` to redirect the English address alone. If you have both `/old` and `/en/old`, the English address follows its own redirect.

### Permanent (301) or temporary (302)

| | When | What happens |
|---|---|---|
| **Permanent** on (301) | The page moved for good. This is the usual choice. | Search engines normally come to show the new address in their results. |
| **Permanent** off (302) | The move is for a while, for example an offer page during a sale. | Search engines normally keep showing the old address. |

Which address a search engine shows is its own decision: the redirect is a strong hint, not an order.

With either kind a browser remembers the answer for up to an hour, so a later change can take that long to reach someone who has just followed the redirect.

### Add many at once

1. In the list click **Paste many**.
2. Write one redirect per line: the old address, a space, the new one.
3. Choose whether they are all **Permanent**, and submit.

Nothing is saved while any line is wrong. The message says which line and why. Fix it and submit again.

### Switch off or delete

Select the redirects in the list and choose **Switch off** or **Switch on**. A redirect that is off stays in the list and answers nothing. Delete the ones you no longer need.

## What is refused, and why

| Refused | Why |
|---|---|
| An address on another site | A redirect stays on your store, so nobody can use it to send your visitors elsewhere. |
| The home page as an old address | It always exists, so the redirect would never answer. |
| An old address with `?` or `#` | An old address is matched without that part. Leave it out. The new address may have it. |
| Spaces or backslashes | They are not valid in an address. |
| The same old address twice | An address leads to one place. Edit the redirect you have. |
| A new address that is itself permanently redirected | The visitor would take an extra step. The message names the final address: lead there. |
| A loop, for example `/a` to `/b` and `/b` to `/a` | The browser would go round and show an error. |
| Switching off or deleting a redirect, when another would then loop | The message names the redirect to change first. |

When you add a permanent redirect from an address that others already lead to, those others move to the new address by themselves, and a message says how many.

## Things to know

- A store can have up to 5,000 redirects, counting the ones that are switched off.
- **Anyone can see the list of your active redirects.** Do not lead one to a page that should stay private.
- There are no wildcards: each old address is one line. An old address that differs only after the `?`, such as `/?p=123`, cannot be redirected.
- When your store's languages change, redirects that were fine can start to loop. Whoever saves the change gets a message that says how many and names up to five of them. Change those or switch them off, and check the rest of the list too if there are more.
