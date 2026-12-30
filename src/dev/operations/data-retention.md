---
title: Data retention
description: What the platform deletes on a schedule, when, from which setting, and the records it never deletes.
---

# Data retention

Every table that grows without a business reason to keep its history has a
periodic sweep. Each sweep deletes by primary-key batch through
`src/core/retention.py:delete_in_batches`, so a first run on a large backlog
holds no long lock and loads no table into memory, and it goes through the
ORM so cascades and file-removal signals still run. The code wins over this
page.

Source: `src/core/retention.py`, `src/core/tasks.py`, `src/core/history.py`,
`src/agent/tasks.py`, `src/tenant/tasks.py` (the `fanout_purge_*` wrappers; a carrier's are in its
own `tasks.py`), `src/settings/schedule.py`
(`CELERY_BEAT_SCHEDULE`), `src/settings/domain.py` and `src/settings/integrations.py` (the retention constants), `src/settings/store_settings.py` (`EXTRA_SETTINGS_DEFAULTS`),
`src/shipping_acs/tasks/maintenance.py` (the purges) and `src/shipping_acs/tasks/fanout.py` (their `fanout_purge_*` wrappers), `src/shipping_acs/models/voucher_hold.py`,
`src/shipping_acs/voucher_hold.py`, `src/shipping_boxnow/tasks.py`,
`src/recommendation/tasks.py`, `src/order/tasks/periodic.py`, `src/meta_capi/tasks.py`, `src/contact/tasks.py`,
`src/emails/tasks.py`, `src/builder/tasks.py`,
`src/notification/tasks.py`, `src/notification/models/push.py`, `src/core/api/tokens.py`, `src/user/models/login_token.py`,
`src/search/tasks.py`, `src/search/middleware.py`, `src/videos/youtube.py`, `src/videos/tasks.py`, `src/blog/tasks.py`, `src/loyalty/tasks.py`.

## What is deleted

All sweeps run daily at 04:00 Athens unless the table says otherwise. A
per-store sweep fans out to every active store, suspended ones included: a
store's billing state does not pause a deletion the platform promised. A sweep
holds its store's task lock while it runs, so destroying a store waits for it
(and the other way round) instead of letting a sweep's next batch fall through
to the public schema; see [Suspend, export & destroy](/operator/lifecycle#destroy).

| What is deleted | Scope | Kept for | Setting |
|---|---|---|---|
| Contact enquiries and feedback, with their files | per store | 365 days | store setting `CONTACT_RETENTION_DAYS` (0 keeps) |
| Page builder share-preview links (`BuilderPreviewLink`), with the drafts frozen in them | per store | until the link's own expiry | env `BUILDER_PREVIEW_LINK_TTL_SECONDS` (7 days); an expired link already opens nothing, the sweep (`purge_expired_preview_links`) frees the stored drafts |
| Bytes of contact attachments | per store | 90 days | store setting `CONTACT_ATTACHMENTS_RETENTION_DAYS` |
| Answers to the forms of a store's pages (`forms.FormAnswer`) | per store, suspended stores included | 365 days | store setting `FORM_ANSWERS_RETENTION_DAYS` (0 keeps) |
| Suspected spam among them, not handled | per store, suspended stores included | 30 days, or the store's own period above when it is shorter (its 0 does not keep them) | env `FORM_ANSWERS_SPAM_RETENTION_DAYS` |
| Email log (`EmailLog`), with its provider events | per store and public | 90 days | store setting `EMAIL_LOG_RETENTION_DAYS` (0 keeps); the public schema reads its own row of the same setting. The suppression list is kept until removed. The platform's privacy text states the number of days through the `email-log` block (`src/page_config/legal_disclosures.py`); a store's own text states it once that marker is added to it. The limits of the [checkout reminder consent email](/flows/notifications-and-email#checkout-reminders) are counted from this log (`src/cart/consent_notice.py`), and before a guest's first reminder it is asked what became of that email (`src/cart/notice_log.py`) |
| Newsletter campaign recipients (`CampaignRecipient`: an address hash, a language, what became of the message, when it was delivered and when its unsubscribe link was used) | per store, suspended stores included | the store's email log days after the campaign ended; its numbers are written on the campaign first | store setting `EMAIL_LOG_RETENTION_DAYS` (0 keeps); `fanout_purge_expired_campaign_recipients` |
| Admin history (`django_admin_log`) | per store and public | 730 days | store setting `ADMIN_LOG_RETENTION_DAYS` (0 keeps); the public schema reads its own row of the same setting |
| AI app changes (`AgentChange`: the record of each action a staff member's AI app ran or proposed, approved or not) | per store | 730 days | store setting `ADMIN_LOG_RETENTION_DAYS` (0 keeps), the admin history's own setting; `agent.tasks.purge_expired_agent_changes` |
| Search queries: personal columns blanked | per store | 90 days | none (weekly, `anonymize-old-search-queries`) |
| Recommendation events | per store | 90 days | env `RECOMMENDATION_EVENT_RETENTION_DAYS`; startup fails when it is shorter than the learning window or an attribution window |
| Pending payment fees (`PendingPaymentFee`) | per store | 90 days | env `PENDING_PAYMENT_FEE_RETENTION_DAYS`; a Viva commission reported before its payment was booked is deleted when the payment is recorded, so only the fee of a payment that never settled is swept; keep it well past Viva's 24 hour webhook retry window |
| Checkout visits (`CheckoutVisit`: a reminder's cart, a guest's address and consent, and when the email about that consent left and which steps it counted) | per store, suspended stores included | until the last step's catch-up time has passed since the last checkout visit, or the store's list of steps is empty; the hourly purge then deletes the whole row, tick included. Where none may follow earlier (an opt-out, an order), a guest's address goes at once and only the tick and its time stay until that purge; a guest told of fewer steps than the store has now loses the address after the last step they were told of | store setting `CHECKOUT_ABANDONMENT_REMINDER_HOURS` sets the steps; see [Checkout reminders](/flows/notifications-and-email#checkout-reminders) |
| Proofs of a guest's reminder consent (`ReminderConsent`: an address hash, no address) | per store, suspended stores included | 30 days after the last reminder sent under it | code (`GUEST_SEQUENCE_REST` in `src/cart/reminder_switch.py`) |
| Ended offer periods (`OfferPeriod`: what a promotion offered from one change to the next) | per store | until a run over every product has recorded the prices they made | code (`forget_unread_periods` in `src/promotion/offer_periods.py`), at the end of that run, one a night at the least |
| Catalogue files a staff member exported (the file of a `CatalogueJob`; its row stays) | per store, suspended stores included | 7 days after the file was ready | code (`FILE_TTL` in `src/product/catalogue/jobs.py`); `fanout_cleanup_catalogue_files`, daily 03:00 Athens |
| Catalogue files a staff member uploaded to import, with their report and rows (`CatalogueImport`; the job and its counts stay) | per store, suspended stores included | 7 days after the upload, and again 7 days after Apply | code (`KEPT_FOR` in `src/product/catalogue/imports.py`); `product.tasks.cleanup_catalogue_files`, daily 03:00 Athens |
| Rows of the undo of an import (a `CatalogueImport` with `undoes`) | per store, suspended stores included | 7 days after Apply; one never applied goes with its import's rows | code (`purge` in `src/product/catalogue/purging.py`); it has no file |
| Names an import created (`CatalogueImportName`) | per store, suspended stores included | a name still waiting to be made goes with the import's rows after 7 days; the others stay with the job | code (`purge` in `src/product/catalogue/purging.py`) |
| What an import did with each picture (`CatalogueImportPicture`: its address, what became of it) | per store, suspended stores included | with the import's rows, 7 days after Apply | the same `purge`. A replaced picture's file is left to the sweep of unused files (next row) |
| Uploaded public files nothing names any more (`core.UnreferencedFile` records since when; `src/core/unreferenced_files.py`) | per store, suspended stores included | 60 days unnamed (`UNREFERENCED_FILE_GRACE_DAYS`), checked weekly | store setting `UNREFERENCED_FILES_DELETE_ENABLED`, off by default: such files are counted, not deleted. Private files (invoices, attachments, exports) are never touched |
| What YouTube says about the videos a store's texts embed (`videos.YouTubeVideo`: title, description, thumbnail address, publish date, length; `videos.EmbeddedVideo`: whether it is Made For Kids; a public video's details, no personal data) | per store, suspended stores included | 28 days after the last fetch (YouTube allows 30): the details are deleted and the Made For Kids answer is emptied. The daily 03:00 run fetches them again for the active stores and drops the videos no text embeds any more (`src/videos/youtube.py`, the Django repo's `docs/youtube-videos.md`). Database dumps leave these rows out (`DATABASE_DUMP_EXCLUDED_DATA`); a dump made before that rule, and its off-site copy, still holds them until it is pruned | code (`YOUTUBE_DETAILS_MAX_AGE_DAYS`) |
| Reading records of the daily reading reward (`loyalty.ReadingStreak`: the last read's date, the run, the badge's choice) | per store, suspended stores included | 90 days after the last read or the last change of the badge, whichever is later | env `LOYALTY_STREAK_RETENTION_DAYS`; startup fails when it is not longer than the longest run a store may set |
| Meta Conversions API delivery log | per store | 90 days | env `META_CAPI_EVENT_LOG_RETENTION_DAYS` |
| Cache purge log (`CachePurgeLog`) | public, every store's purges | 90 days | env `CACHE_PURGE_LOG_RETENTION_DAYS` |
| ACS API calls, successful tracking reads | per store | 14 days | env `ACS_API_CALL_POLL_RETENTION_DAYS` |
| ACS API calls, everything else (writes, failed polls) | per store | 90 days | env `ACS_API_CALL_RETENTION_DAYS` |
| ACS tracking events and BoxNow parcel events | per store | 730 days, only for a shipment in a terminal state | env `CARRIER_TRACKING_EVENT_RETENTION_DAYS` |
| Expired Django sessions | public and per store | session expiry | none (weekly Monday 04:00) |
| allauth user-session rows whose Django session is gone | public and per store | by state | none (same task as above) |
| Customers' API tokens (knox), and the `user.LoginToken` rows that tie each to its session | per store | the token's own expiry, or until its session is gone (the token is refused from that moment) | none (same task as above, weekly) |
| Push devices (`notification.PushSubscription`) | per store, suspended stores included | while the login that added it exists; and until 180 days with neither a delivery nor a new registration | env `PUSH_SUBSCRIPTION_RETENTION_DAYS`; `fanout_purge_stale_push_subscriptions`, daily 04:00. A sign-out, password change, deactivation and account deletion remove the rows at once, see [Web push](/flows/notifications-and-email#web-push) |
| Expired OAuth tokens and authorization codes (`allauth_idp_oidc.Token`) | public and per store | the token's own expiry | none (same task as above) |
| Notifications | per store, suspended stores included | 365 days | code (`fanout_clear_expired_notifications`, `include_suspended=True`) |
| Simple-history rows (every audited model) | per store | 365 days, plus a nightly sweep of identical consecutive rows | code (`fanout_clear_old_history`, `fanout_clear_duplicate_history`); the history of a store's answer to a review goes earlier, with the review or its customer's account (`forget_answers_of_deleted_review` in `src/product/signals.py`) |
| Celery task failures | public | 30 days | `CELERY_RESULT_EXPIRES` |
| Database dumps on the backups volume (files, not rows: every file under `backups/`, a hand-run dump in any folder included) | platform | 7 days, daily at 02:00; the off-site copy keeps 4 weekly restore points of the volume on top, about five weeks in all, which the privacy policy states | `DATABASE_DUMP_RETENTION_DAYS` in `src/settings/schedule.py`; see [Backups](/operations/backups) |

`RETENTION_PURGE_BATCH_SIZE` (env, 1000) sets the rows per delete statement
for every sweep above.

A contact attachment's file goes right after the deletion of its row commits
(`src/contact/signals.py: delete_attachment_file`), whatever removed the row:
the retention sweep, an account erasure, a deleted enquiry or a staff delete.
A deletion that rolls back keeps both the row and the file. What a crash or a
storage failure leaves behind goes with the hourly
`contact.tasks.reap_unclaimed_attachments`, which also removes every file in the
store's attachment folder that no row names and that was written more than
7 days ago (`UPLOAD_GRACE` in `src/contact/tasks.py`). The 90-day purge of
attachment bytes is separate: it keeps the row.

The ACS poll runs every 15 minutes and was 85% of the `AcsApiCall` table, so
its successful calls have the short period: nothing was written to ACS by
them, and a failed poll keeps the 90-day period like every other call.

A carrier checkpoint is deleted when it is older than the period **and** its
shipment is in a terminal state (`shipping_acs.enum.shipment_state.TERMINAL_STATES`,
`shipping_boxnow.models.shipment.TERMINAL_STATES`). A BoxNow webhook event row
is also the replay guard for that webhook, so replay protection does not rest
on the rows alone: `BoxNowTracking.apply_webhook_event` ignores an event whose
HMAC-signed `data.time` is older than `BOXNOW_WEBHOOK_MAX_EVENT_AGE_DAYS`
(env, 90 days), and `src/settings/integrations.py` refuses a window that is not shorter than
`CARRIER_TRACKING_EVENT_RETENTION_DAYS`. Every event the window admits still
meets its row, because a row lives at least that period from the event.

## Sessions and tokens are swept by state

The sessions task (`core.tasks.clear_expired_sessions_task`) runs
`clearsessions`, then deletes allauth `UserSession` rows with no
`django_session` row (allauth purges them only when the same user signs in
again), then tokens (`core.retention.purge_expired_auth_tokens`): the expired
ones of the identity provider, which allauth never deletes (an authorization
code is a row of the same table), and in each store the customers' knox tokens
that expired or lost their session, with the `LoginToken` rows of sessions that
are gone. A customer token works only while its session signs the customer in
(`core.api.tokens.BoundedTokenAuthentication`), so the sweep only removes rows
that are refused already. It runs weekly (Monday 04:00). Knox exists in the store schemas only, so the public pass
skips it.

## What is never deleted

Orders and their items, payments and refunds (and refund attempts), invoices,
`OrderHistory`, `StockLog`, COD payouts, gift-card and loyalty ledgers, the
Viva and Stripe webhook events tied to a payment, and the Omnibus price
records. A destroyed store's invoices are kept `TENANT_INVOICE_RETENTION_YEARS`
by the platform. The simple-history sweep above does reach
`HistoricalProduct`; the legal price record is `ProductPriceSpell` with
`ProductOfferSpell`, not that table.

AI usage (`AIUsage`, `grooveshop-django-api/src/tenant/models/ai_usage.py`):
one row per store, day, feature and model with token counts only, no prompt
text. Kept while the store exists: it is the record a store's monthly budget
is held to, and the basis for billing later. Destroying the store deletes its
rows with it (`on_delete=CASCADE` on `AIUsage.tenant`).

ACS voucher holds (`AcsVoucherHold`): one row per span in which a store's
voucher requests waited for ACS, holding times, a counter and the text of the
last failure. No personal data and a handful of rows a year, so no sweep; they
are the record of each outage.

Page builder rewrite backups (`BuilderRewriteBackup`, under their
`BuilderRewriteRun`, `grooveshop-django-api/src/builder/models.py`): what each
draft and version held before a command such as `persist_block_upgrades`
rewrote it, the only way back from that run. No schedule deletes them: a backup
goes with its document or version, when its run is restored, or when an
operator deletes the run
(`builder_rewrite_backups --tenant <store> --delete <run> --yes`). A store's latest run is kept unless `--latest-too` is given
(`grooveshop-django-api/src/builder/management/commands/builder_rewrite_backups.py`).

## What is not recorded in the first place

- A request to the product search endpoint with no query text is a listing
  load, not a search, and `SearchAnalyticsMiddleware` does not record it. The
  storefront's category pages and its cache warm-up read that endpoint.
- A save that writes only excluded fields of `AcsShipment` or `BoxNowShipment`
  (the tracking poll) writes no history row: `core.history.ChangeOnlyHistoricalRecords`
  skips it. Any new model with `excluded_fields` and a bookkeeping-only save
  should use it.

## Adding a sweep

1. A task in the owning app, a batched delete through `delete_in_batches`,
   `MonitoredTask` or `TenantTask` as its neighbours.
2. A `fanout_purge_*` wrapper in `src/tenant/tasks.py` (a carrier's in its
   own `tasks.py`, named `tenant.tasks.fanout_purge_<name>`) with
   `include_suspended=True` when the table is per store; a public-schema table
   gets its own beat entry and an entry in
   `PUBLIC_SCHEMA_TASKS` (`tests/unit/tenant/test_celery_fanout.py`).
3. A beat entry in `src/settings/schedule.py`, a platform env constant in
   `src/settings/domain.py` (or `integrations.py`) or a store setting in
   `EXTRA_SETTINGS_DEFAULTS` (`src/settings/store_settings.py`), and a row in the table above (and in the
   admin guide's *Automatic tasks* page when a store owner can see the data).
4. A test for the batch, the boundary and, for a store setting, one store's
   period never reaching another store's rows (`tests_mt/`).
