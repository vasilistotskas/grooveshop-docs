---
title: Celery and background jobs
description: The Celery app, MonitoredTask and TenantTask, the retry policy, every scheduled job and its cadence, tenant fan-out, RabbitMQ and the result backend, Flower, on_commit dispatch and how to add a task.
---

# Celery and background jobs

Every deferred side effect in GrooveShop is a Celery task: transactional
email, invoice PDFs, carrier calls, Meilisearch indexing, backups and the
nightly housekeeping. The one rule that shapes all of it is multi-tenancy:
Celery Beat runs in the `public` schema, so anything that touches store
data is dispatched into each tenant schema by a fan-out wrapper.

## The app (`src/core/celery.py`)

`create_celery_app()` builds `Celery("core")` and loads the `CELERY_*`
namespace from `src/settings/celery.py`, where every Celery option lives. Add options
there, because a `conf.update()` here would not win: `config_from_object` with
`namespace="CELERY"` resolves the prefixed key from every configuration source
before a bare lowercase one, whatever the call order. The task time limits are
`CELERY_TASK_SOFT_TIME_LIMIT` and `CELERY_TASK_TIME_LIMIT`.

Signal handlers in the same function are connected with `weak=False`, because
closures defined inside a function are otherwise garbage-collected before they
ever fire. They: close stale DB connections at worker start, apply the
DB-backed translation overlay so workers see Rosetta edits, refresh it when
another pod bumps the version tick, and propagate the request's correlation id into task headers and back
into the worker's log context.

## Base task classes

`src/tenant/celery.py: TenantTask` propagates the schema. `apply_async()`
stamps a `_schema_name` header from `connection.schema_name` unless the
caller set one; `__call__()` wraps the body in that schema's context. For a
store (not the public schema) it also holds a shared Postgres advisory lock on
that store while the body runs (`holding_store`), which `destroy_tenant` takes
exclusively: a destroy waits for the store's running tasks (30 seconds, then
refuses as `busy`), and a task queued for a destroyed store finds no row and
does not run (`TenantArchive`). Fan-outs that reach suspended stores
(`include_suspended=True`) are what make this matter: a suspended store is the
one that can be destroyed. The lock is held on a database session of its own,
opened for the task and closed when it ends, so a task that closes its own
connection mid-run still holds the store. Inside a transaction the lock is the
transaction's and ends with it.

`src/core/monitored_task.py: MonitoredTask(TenantTask)` adds `on_success` / `on_failure`
logging with redacted arguments. A failure is logged once, at ERROR, with
the traceback (`exc_info=exc`: Celery's `einfo.exception` is a wrapper
with no traceback frames):

```python
class MonitoredTask(TenantTask):
    def on_success(self, retval, task_id, args, kwargs):
        logger.info(f"Task {self.name} completed successfully. Task ID: {task_id}")

    def on_failure(self, exc, task_id, args, kwargs, einfo):
        safe_args = [_safe_repr(a) for a in (args or [])]
        ...
        logger.error("Task %s failed. ...", self.name, ..., exc_info=exc)
```

Domain tasks are declared as `@celery_app.task(base=MonitoredTask, ...)`
or `@shared_task(base=MonitoredTask, ...)`.

## Retry policy

Retry policy is per task, never global: Celery has no setting for
`autoretry_for`, backoff or `max_retries`, so each decorator sets its own.
`autoretry_for` names a transient set from `src/core/retry.py`, never `Exception`,
because a deterministic failure retried only repeats itself, and
`tests/unit/core/test_celery_tasks_do_not_retry_everything.py` fails for a task
that breaks this. The ACS pickup list, for example, retries only
`AcsRetryableError`: an unprinted-voucher refusal returns `blocked_unprinted`
and notes the orders, and any other ACS refusal fails the task without a retry
(`src/shipping_acs/tasks/maintenance.py`).
**A store that cannot be opened has a policy of its own.** `TenantTask` opens the
store before it runs the body: a session for the store's lock, the lock, the
store's row. Celery's own retry wraps only the body, so a task that a missing
database keeps out of its store is published again by `TenantTask`, up to ten times, 30 seconds at most for the first wait, doubling to ten
minutes (`DB_OUTAGE_*` in `src/core/retry.py`): longer than a restart or a planned
move of the database. The body has not run, so nothing can happen twice. This is
for every task that declares `autoretry_for`, whichever errors it names, or its own
`max_retries`. A task that declares neither fails, and its schedule runs it again,
so **a task that nobody repeats declares one of the two**. Two exceptions are not
tried again: a task with `max_retries=0`, and an error its `dont_autoretry_for`
names. These tries are counted in a header of their own (`STORE_ENTRY_TRIES`). The
message's `retries` includes them; the body does not see them, since `TenantTask`
takes them off `request.retries` right before it runs the body.

`task_acks_late=True` plus `CELERY_TASK_REJECT_ON_WORKER_LOST = True` means
a task killed mid-run is redelivered, so a body must be safe to run twice
([Copies of one dispatch](#copies-of-one-dispatch)).

## Broker and result backend

- Broker: RabbitMQ. `CELERY_BROKER_URL` is required in production
  (`ImproperlyConfigured` otherwise); the dev compose default is
  `amqp://guest:guest@rabbitmq:5672//`. In Kubernetes it is assembled from
  the operator-generated `backend-message-broker-default-user` secret
  (`grooveshop-infrastructure/manifests/app-constructs/grooveshop/base/backend.yaml`).
  Workers consume the `celery` and `meilisearch` queues.
- RabbitMQ blocks every publisher during a memory or disk alarm
  (`src/core/broker.py`, `BROKER_BLOCKED_HOLD_SECONDS`, default 60). A process
  that has been told so refuses its own publishes for that hold with
  `BrokerBlocked`, instead of waiting on a broker that will not answer, and a
  task queued with `tenant.celery.dispatch_on_commit` is kept as a
  `DeferredDispatch` row that `redispatch_deferred_tasks` publishes once the
  alarm clears. A task published by a task a worker is running is not refused
  (a refusal would lose it): it waits for the broker, bounded by the task's time
  limit. A worker rides out the alarm without a restart. Its publishing
  connection (`core.broker.PublishingConnection`) never fails for a heartbeat
  it missed: nothing reads it between publishes. Its control queries
  (`core.celery.GrooveShopControl`: `hello`, `ping`, `stats`, ...) answer
  empty during the hold, so a worker started during an alarm goes on "all
  alone" instead of exiting in `Mingle`. Control commands (`revoke`,
  `shutdown`, ...) still raise. Measurements and the full reasoning:
  `grooveshop-django-api/docs/deferred-dispatch.md`. The
  `GrooveShopBrokerAlarm` alert pages for the alarm
  ([Monitoring](/operations/monitoring#alerts)).
- Results: `CELERY_RESULT_BACKEND` is fixed in `src/settings/celery.py` to
  `core.result_backend.TenantDatabaseBackend`, the database backend plus the
  store a failure belongs to. `django_celery_results` is in `SHARED_APPS` **only**, and `TENANT_APPS`
  carries a comment saying it is deliberately absent: task results are
  platform operations rather than one store's data, and
  `celery.backend_cleanup` is dispatched by beat with no tenant header, so
  it runs in `public` and could never prune per-tenant tables.
  `tenant/migrations/0039` drops the ones an earlier `TENANT_APPS` entry
  created.
  **No Deployment overrides the backend** — `grooveshop-infrastructure/manifests/app-constructs/grooveshop/base/backend.yaml` carries an
  explicit comment saying so on all four backend containers, because the
  results used to go to Redis DB 1 and shared one `allkeys-lru` budget
  with the Django cache. `src/settings/celery.py` then narrows what gets
  written: `CELERY_TASK_IGNORE_RESULT` with
  `CELERY_TASK_STORE_ERRORS_EVEN_IF_IGNORED` keeps failures and drops
  successes. A retry stores a `RETRY` row under the task's id; a final
  failure overwrites it, and a later success deletes it
  (`src/core/result_backend.py`: `TenantDatabaseBackend.mark_as_done`), so a
  `RETRY` row is a task retrying now. The one exception is a delete that
  fails with a database error: the success stands, the worker logs a warning
  ("Could not delete the RETRY row"), and that row stays behind.
- Scheduler: `scheduler.beat:CodeOwnedScheduler`. The `CELERY_BEAT_SCHEDULE`
  dict is the whole schedule, plus the `celery.backend_cleanup` entry Celery
  adds itself, and a `scheduler.PeriodicTask` row holds only its state. Beat
  deletes any row neither declares when it starts. The rows
  are in the platform admin under Background Jobs. See the Django repository's
  `docs/scheduler.md`.

Flower runs as its own Deployment (`backend.yaml`, port 5555) and refuses
to start without `FLOWER_BASIC_AUTH`; the admin's site dropdown links to
it, for platform superusers, only when `ADMIN_FLOWER_URL` is set.

## Tenant fan-out

Beat fires in `public`. A task that reads store tables is registered under
a `fanout_*` wrapper in `src/tenant/tasks.py`, or, for a carrier's task, in
the carrier app's own `tasks.py` (`src/shipping_acs/tasks/fanout.py`,
`src/shipping_boxnow/tasks.py`) under the name
`tenant.tasks.fanout_<name>` (`@shared_task(base=TenantTask,
name="tenant.tasks.fanout_<name>")`), so `src/tenant/tasks.py` names no
carrier:

```python
@celery_app.task(base=TenantTask)
def fanout_cleanup_abandoned_carts():
    return run_for_all_tenants("core.tasks.cleanup_abandoned_carts")
```

`run_for_all_tenants()` (`src/tenant/celery.py`) iterates the active,
non-suspended stores (`Tenant.objects.active()`); suspended ones are skipped except for the wrappers
passed `include_suspended=True`: the retention sweeps, the money jobs
`reconcile-pending-refunds` and `allocate-credit-sources`, because a
suspended store's open refunds still hold its customers' money,
`deliver-due-agent-order-events`, which sends nothing for a suspended store
(`agent.outbox._store_is_active` holds its events and the run stops at the
first one, with no attempt spent,
`settle-uncertain-boxnow-creations`, because a canceled order's parcel may
be live at BoxNow whatever the store's status, and `finish-pending-shipment-cancels`,
for the same reason. It calls `send_task` with a
`_schema_name` header per tenant. It returns plain dicts, not
`AsyncResult` objects, because the JSON result serializer cannot encode
those. Calling the underlying task directly from beat would run it against
the empty public schema and report success.

## Scheduled jobs

From `src/settings/schedule.py: get_celery_beat_schedule()`, one row per entry in the
order the settings declare them. Times are Athens local. A cadence marked
† falls back to hourly when `DEBUG` is on; the others run on the same
schedule everywhere. **Runs in** says where the work happens: `public` (beat
calls the task directly), every store (a `tenant.tasks.fanout_*` wrapper,
in `src/tenant/tasks.py` or a carrier's `tasks.py`, re-dispatches the task
named in the notes into each active,
non-suspended store), or every store including suspended ones
(`include_suspended=True`).

| Beat entry | Task | Runs in | Cadence | Notes |
|---|---|---|---|---|
| `monitor-system-health` | `core.tasks.monitor_system_health` (a task name only; the handler is in `src/tenant/tasks.py`) | `public` | every 30 min † | Emails `ADMINS` and raises on any failed check, including Redis persistence status |
| `scheduled-database-backup` | `core.tasks.scheduled_database_backup` (a task name only; the handler is in `src/tenant/tasks.py`) | `public` | daily 03:00 † | `pg_dump` into `backups/scheduled` on the backups PVC, with `tenant.tasks.alert_failed_database_backup` as its errback (mails `ADMINS` when the dump fails for good); see [Backups](/operations/backups). Dropped when `DATABASE_BACKUPS_ENABLED` is off (staging) |
| `cleanup-old-backups` | `core.tasks.cleanup_old_backups` | `public` | daily 02:00 † | Deletes every file under `DATABASE_DUMP_DIR` (`backups/`), in any folder, older than `DATABASE_DUMP_RETENTION_DAYS` (7), before the 01:30 UTC off-site copy in both seasons. Dropped with the entry above |
| `clear-duplicate-history` | `tenant.tasks.fanout_clear_duplicate_history` | every store | daily 05:00 † | `core.tasks.clear_duplicate_history_task`: simple-history pruning |
| `clear-old-history` | `tenant.tasks.fanout_clear_old_history` | every store | Sun 03:00 † | `core.tasks.clear_old_history_task`, 365 days |
| `clear-expired-sessions` | `core.tasks.clear_expired_sessions_task` | `public` | Mon 04:00 † | Platform-staff sessions |
| `clear-expired-sessions-tenants` | `tenant.tasks.fanout_clear_expired_sessions` | every store | Mon 04:00 † | The same task, for each store's customer sessions |
| `update-search-click-scores` | `tenant.tasks.fanout_update_click_scores` | every store | daily 03:00 † | `search.tasks.update_click_scores` |
| `reevaluate-price-episodes` | `tenant.tasks.fanout_reevaluate_price_episodes` | every store | daily 03:00 † | `product.tasks.reevaluate_price_episodes`: reconciles every product with its live price (EU Omnibus price records) |
| `recompute-recommendation-candidates` | `tenant.tasks.fanout_recompute_recommendation_candidates` | every store | daily 04:00 † | `recommendation.tasks.recompute_all_candidates` |
| `learn-recommendation-weights` | `tenant.tasks.fanout_learn_recommendation_weights` | every store | daily 05:00 † | `recommendation.tasks.learn_slot_weights` |
| `reindex-offer-window-changes` | `tenant.tasks.fanout_reindex_offer_window_changes` | every store | every 5 min | `promotion.tasks.reindex_offer_window_changes_task`: reindexes `on_offer` when a promotion window opens or closes; `expires: 240` |
| `anonymize-old-search-queries` | `tenant.tasks.fanout_anonymize_old_search_queries` | every store | Sun 03:00 † | `search.tasks.anonymize_old_search_queries`, 90 days, set in the wrapper |
| `reap-unclaimed-contact-attachments` | `tenant.tasks.fanout_reap_unclaimed_attachments` | every store, suspended too | hourly | `contact.tasks.reap_unclaimed_attachments`: uploads whose enquiry was never sent, and files no row names that were written over 7 days ago |
| `cleanup-catalogue-files` | `tenant.tasks.fanout_cleanup_catalogue_files` | every store, suspended too | daily 03:00 † | `product.tasks.cleanup_catalogue_files`: deletes exported and uploaded catalogue files past their expiry (keeping the job, and dropping an import's rows), and fails an export whose worker died |
| `purge-expired-contact-attachment-files` | `tenant.tasks.fanout_purge_expired_attachment_files` | every store, suspended too | daily 04:00 † | `contact.tasks.purge_expired_attachment_files`: drops bytes, keeps rows |
| `purge-expired-acs-api-calls` | `tenant.tasks.fanout_purge_expired_acs_api_calls` | every store, suspended too | daily 04:00 † | `shipping_acs.tasks.purge_expired_acs_api_calls` |
| `purge-expired-acs-tracking-events` | `tenant.tasks.fanout_purge_expired_acs_tracking_events` | every store, suspended too | daily 04:00 † | `shipping_acs.tasks.purge_expired_acs_tracking_events` |
| `purge-expired-boxnow-parcel-events` | `tenant.tasks.fanout_purge_expired_boxnow_parcel_events` | every store, suspended too | daily 04:00 † | `shipping_boxnow.tasks.purge_expired_boxnow_parcel_events` |
| `purge-expired-recommendation-events` | `tenant.tasks.fanout_purge_expired_recommendation_events` | every store, suspended too | daily 04:00 † | `recommendation.tasks.purge_expired_recommendation_events` |
| `remove-profile-photos` | `tenant.tasks.fanout_remove_profile_photos` | every store, suspended too | daily 04:00 † | `user.tasks.remove_profile_photos`: files of deleted accounts' and replaced profile photos (also queued at once after an account is deleted). While a photo waits, it queues `user.tasks.purge_profile_photo_images` ten and a half minutes later, which purges its images from Cloudflare |
| `remove-platform-profile-photos` | `user.tasks.remove_profile_photos` | `public` | daily 04:00 † | The same task, for the platform's own accounts |
| `purge-expired-pending-payment-fees` | `tenant.tasks.fanout_purge_expired_pending_payment_fees` | every store, suspended too | daily 04:00 † | `order.tasks.purge_expired_pending_payment_fees` |
| `deliver-due-agent-order-events` | `tenant.tasks.fanout_deliver_due_agent_order_events` | every store, suspended too; a suspended store's events wait | every minute | `agent.tasks.deliver_due_agent_order_events`: the order events owed to the agent gateway whose next attempt is due |
| `purge-expired-agent-order-events` | `tenant.tasks.fanout_purge_expired_agent_order_events` | every store, suspended too | daily 04:00 † | `agent.tasks.purge_expired_agent_order_events`: delivered and failed events after `AGENT_ORDER_EVENT_RETENTION_DAYS` |
| `resume-catalogue-imports` | `tenant.tasks.fanout_resume_catalogue_imports` | every store | every 5 min | `product.tasks.resume_catalogue_imports`: queues again an import that stopped moving; `expires: 240` |
| `expire-agent-proposals` | `tenant.tasks.fanout_expire_agent_proposals` | every store | every 5 min | `agent.tasks.expire_agent_proposals`: marks waiting AI-app proposals (`AgentChange`) past `AGENT_PROPOSAL_TTL_MINUTES` as expired and clears their input |
| `purge-expired-agent-changes` | `tenant.tasks.fanout_purge_expired_agent_changes` | every store, suspended too | daily 04:00 † | `agent.tasks.purge_expired_agent_changes`: deletes `AgentChange` records older than the store's `ADMIN_LOG_RETENTION_DAYS` (`0` keeps them) |
| `purge-expired-meta-capi-event-logs` | `tenant.tasks.fanout_purge_expired_meta_capi_event_logs` | every store, suspended too | daily 04:00 † | `meta_capi.tasks.purge_expired_meta_capi_event_logs` |
| `purge-expired-admin-log-entries` | `core.tasks.purge_expired_admin_log_entries` | `public` | daily 04:00 † | Platform staff's admin log, under the public schema's `ADMIN_LOG_RETENTION_DAYS` |
| `purge-expired-email-logs` | `emails.tasks.purge_expired_email_logs` | `public` | daily 04:00 † | The platform email types' `EmailLog` |
| `purge-expired-email-logs-tenants` | `tenant.tasks.fanout_purge_expired_email_logs` | every store, suspended too | daily 04:00 † | The same task, for each store's `EmailLog` |
| `purge-expired-admin-log-entries-tenants` | `tenant.tasks.fanout_purge_expired_admin_log_entries` | every store, suspended too | daily 04:00 † | The same task, for each store's admin log |
| `purge-unreferenced-files` | `tenant.tasks.fanout_purge_unreferenced_files` | every store, suspended too | Sun 05:00 † | `core.tasks.purge_unreferenced_files`: the store's uploaded files no row has named for `UNREFERENCED_FILE_GRACE_DAYS`; reports only, until the store sets `UNREFERENCED_FILES_DELETE_ENABLED` |
| `purge-expired-cache-purge-logs` | `core.tasks.purge_expired_cache_purge_logs` | `public` | daily 04:00 † | `CachePurgeLog` exists only in `public` |
| `redispatch-deferred-tasks` | `tenant.tasks.redispatch_deferred_tasks` | `public` | every minute | Publishes again the tasks whose publish failed after their change committed (`tenant.celery.dispatch_on_commit`) |
| `run-due-builder-publishes` | `tenant.tasks.fanout_run_due_builder_publishes` | every store | every minute | `builder.tasks.run_due_publishes`: a scheduled page-builder publish goes live within its minute |
| `purge-expired-builder-preview-links` | `tenant.tasks.fanout_purge_expired_builder_preview_links` | every store, suspended too | daily 04:00 † | `builder.tasks.purge_expired_preview_links` |
| `rescan-pending-contact-attachments` | `tenant.tasks.fanout_rescan_pending_contact_attachments` | every store | every 30 min | `contact.tasks.rescan_pending_attachments`: a scan whose publish was lost is found by its `PENDING` state |
| `purge-expired-contact-records` | `tenant.tasks.fanout_purge_expired_contact_records` | every store, suspended too | daily 04:00 † | `contact.tasks.purge_expired_contact_records`, the store's `CONTACT_RETENTION_DAYS` |
| `purge-unconfirmed-guest-subscriptions` | `tenant.tasks.fanout_purge_unconfirmed_guest_subscriptions` | every store, suspended too | daily 04:00 † | `user.tasks.purge_unconfirmed_guest_subscriptions`: guest newsletter sign-ups unconfirmed after 30 days |
| `purge-unconfirmed-guest-alerts` | `tenant.tasks.fanout_purge_unconfirmed_guest_alerts` | every store, suspended too | daily 04:00 † | `product.tasks.purge_unconfirmed_guest_alerts` |
| `cleanup-expired-data-exports` | `tenant.tasks.fanout_cleanup_expired_data_exports` | every store | daily 03:00 † | `user.tasks.cleanup_expired_data_exports` |
| `send-inactive-user-notifications` | `tenant.tasks.fanout_send_inactive_user_notifications` | every store | 1st of month 06:00 † | `core.tasks.send_inactive_user_notifications` (a task name only; the handler is in `src/user/tasks.py`) |
| `clear-all-cache` | `core.tasks.clear_all_cache_task` | `public` | 1st of month 04:00 | Deliberately no `DEBUG` override, so development does not clear the whole cache hourly |
| `reset-demo-stores` | `tenant.tasks.fanout_reset_demo_stores` | demo stores only | daily 04:00 | Not `run_for_all_tenants`: dispatches `devtools.tasks.reset_demo_store_task` only to active, non-suspended stores with `is_demo`, because it deletes orders, reviews, comments and carts |
| `cleanup-abandoned-carts` | `tenant.tasks.fanout_cleanup_abandoned_carts` | every store | daily 04:00 † | `core.tasks.cleanup_abandoned_carts` (a task name only; the handler is in `src/cart/tasks.py`) |
| `cleanup-old-guest-carts` | `tenant.tasks.fanout_cleanup_old_guest_carts` | every store | daily 06:00 † | `core.tasks.cleanup_old_guest_carts` (a task name only; the handler is in `src/cart/tasks.py`) |
| `clear-expired-notifications` | `tenant.tasks.fanout_clear_expired_notifications` | every store, suspended too | 1st and 15th 06:00 † | `core.tasks.clear_expired_notifications_task`, 365 days; a retention sweep, so it reaches suspended stores; its command `expire_notifications --all-tenants` does as well |
| `sync-meilisearch-indexes` | `tenant.tasks.fanout_sync_meilisearch_indexes` | every store | daily 02:00 † | `core.tasks.sync_meilisearch_indexes` (a task name only; the handler is in `src/meili/tasks.py`) |
| `cleanup-expired-stock-reservations` | `tenant.tasks.fanout_cleanup_expired_stock_reservations` | every store | hourly | `order.tasks.cleanup_expired_stock_reservations` |
| `purge-expired-tenant-archives` | `tenant.tasks.purge_expired_tenant_archives` | `public` | daily 03:00 | `TenantArchive` rows live in `public` because their schemas were dropped |
| `process-tenant-billing` | `tenant.tasks.process_tenant_billing` | `public` | daily 06:00 † | Billing terms and dunning are public `Tenant` rows |
| `queue-due-campaigns` | `tenant.tasks.fanout_queue_due_campaigns` | every store, suspended too (a run there pauses the campaign and sends nothing) | every minute | `newsletter.tasks.queue_due_campaigns`: queues the run of a campaign whose time has come or whose message or worker was lost. Each run is `newsletter.tasks.send_campaign_batch`, which sends one batch and queues the next. It also queues `newsletter.tasks.start_scheduled_campaign` for each scheduled campaign whose time has come: it asks everything Send asks, waits up to an hour for another campaign being sent (`STARTS_WITHIN`, `src/newsletter/sending.py`), and otherwise puts the campaign back to draft and queues `newsletter.tasks.tell_campaign_not_started` |
| `purge-expired-campaign-recipients` | `tenant.tasks.fanout_purge_expired_campaign_recipients` | every store, suspended too | daily 04:00 † | `newsletter.tasks.purge_expired_campaign_recipients` |
| `process-loyalty-points-expiration` | `tenant.tasks.fanout_process_points_expiration` | every store | daily 03:00 † | `loyalty.tasks.process_points_expiration` |
| `expire-gift-cards` | `tenant.tasks.fanout_expire_gift_cards` | every store | daily 03:00 † | `giftcard.tasks.expire_gift_cards` |
| `deliver-scheduled-gift-cards` | `tenant.tasks.fanout_deliver_scheduled_gift_cards` | every store | daily 06:00 † | `giftcard.tasks.deliver_scheduled_gift_cards`: every card due and not sent (`GiftCardQuerySet.due_for_delivery`) |
| `send-gift-card-expiry-reminders` | `tenant.tasks.fanout_send_gift_card_expiry_reminders` | every store | daily 06:00 † | `giftcard.tasks.send_gift_card_expiry_reminders` |
| `finish-pending-shipment-cancels` | `tenant.tasks.fanout_finish_pending_shipment_cancels` | every store, suspended too | every `ORDER_SHIPMENT_CANCEL_SWEEP_EVERY_MINUTES` (15) min | `order.tasks.finish_pending_shipment_cancels`: asks the courier for every CANCELED order still carrying `metadata.shipment_cancel_pending` older than `ORDER_SHIPMENT_CANCEL_SWEEP_AFTER_SECONDS`, and asks again for a courier that gave no answer until `ORDER_SHIPMENT_CANCEL_RETRY_HOURS` (24) after the cancel (see [Order lifecycle](/flows/order-lifecycle#staff-and-system-cancels-are-best-effort-at-the-courier)) |
| `auto-cancel-stuck-pending-orders` | `tenant.tasks.fanout_auto_cancel_stuck_pending_orders` | every store | every 15 min | `order.tasks.auto_cancel_stuck_pending_orders`: the only place failed-payment stock is released |
| `complete-paid-delivered-orders` | `tenant.tasks.fanout_complete_paid_delivered_orders` | every store | hourly | `order.tasks.complete_paid_delivered_orders`: DELIVERED and paid → COMPLETED for what the carrier poll and the COD reconcile did not advance inline |
| `reconcile-pending-refunds` | `tenant.tasks.fanout_reconcile_pending_refunds` | every store, suspended too | hourly | `order.tasks.reconcile_pending_refunds`: asks the provider about every refund attempt `PENDING` past `REFUND_RECONCILE_AFTER_MINUTES` and settles or declines only on an unambiguous answer (`src/order/refunds/refund_reconciliation.py`; see [Order lifecycle](/flows/order-lifecycle#unknown-outcomes)) |
| `allocate-credit-sources` | `tenant.tasks.fanout_allocate_credit_sources` | every store, suspended too | every 5 min | `order.tasks.allocate_credit_sources`: decides every credit source with no allocation and issues receipts deferred on them (`src/order/accounting/credit_allocation_backfill.py`; see [Order lifecycle](/flows/order-lifecycle#credit-allocation)) |
| `check-low-stock-products` | `tenant.tasks.fanout_check_low_stock_products` | every store | hourly | `product.tasks.check_low_stock_products` |
| `refresh-tenant-stats` | `tenant.tasks.fanout_refresh_stats_snapshots` | every store | every 30 min | `tenant.tasks.refresh_stats_snapshot`: the control plane's per-store figures (`TenantStatsSnapshot`); a suspended store keeps its last snapshot |
| `send-review-request-emails` | `tenant.tasks.fanout_send_review_request_emails` | every store | daily 12:00 † | `order.tasks.send_review_request_emails`: one reminder per order `REVIEW_REQUEST_DELAY_DAYS` days after delivery (`src/order/communications/review_request.py`) |
| `submit-indexnow-urls` | `tenant.tasks.fanout_submit_indexnow_urls` | every store | every 30 min | `indexnow.tasks.submit_pending_urls`: one IndexNow POST per store with the storefront pages that changed: products, posts, categories, page builder pages and redirects (`src/indexnow/`, `docs/indexnow.md` in the Django repository) |
| `send-checkout-abandonment-emails` | `tenant.tasks.fanout_send_checkout_abandonment_emails` | every store | hourly | `order.tasks.send_checkout_abandonment_emails`: the [checkout reminders](/flows/notifications-and-email#checkout-reminders) due now, then the emails that tell guests of their consent |
| `purge-ended-checkout-visits` | `tenant.tasks.fanout_purge_ended_checkout_visits` | every store, suspended too | hourly | `cart.tasks.purge_ended_checkout_visits`: checkout visits no reminder can follow, and consent proofs whose time is over |
| `sync-boxnow-lockers` | `tenant.tasks.fanout_sync_boxnow_lockers` | every store | daily 02:00 † | `shipping_boxnow.tasks.sync_boxnow_lockers` |
| `poll-boxnow-tracking` | `tenant.tasks.fanout_poll_boxnow_tracking_batch` | every store | every 15 min | `shipping_boxnow.tasks.poll_boxnow_tracking_batch`: defence against a missed webhook; `expires: 300` |
| `settle-uncertain-boxnow-creations` | `tenant.tasks.fanout_settle_uncertain_boxnow_creations` | every store, suspended too | every 15 min | `shipping_boxnow.tasks.settle_uncertain_boxnow_creations`: settles BoxNow creations whose outcome stayed uncertain past `BOXNOW_CREATION_SETTLE_SECONDS`; `expires: 300`; see [Shipping](/flows/shipping#creations-whose-answer-was-lost) |
| `sync-acs-stations` | `tenant.tasks.fanout_sync_acs_stations` | every store | daily 03:07 † | `shipping_acs.tasks.sync_acs_stations`: off the poll grid, as the download takes the polls' background slot |
| `issue-acs-pickup-list` | `tenant.tasks.fanout_issue_daily_acs_pickup_list` | every store | Mon-Fri 16:30 | `shipping_acs.tasks.issue_daily_acs_pickup_list`: an unprinted-voucher refusal returns `blocked_unprinted` and notes each held-back order, no email; only other refusals fail |
| `poll-acs-tracking` | `tenant.tasks.fanout_poll_acs_tracking_batch` | every store | every `ACS_TRACKING_POLL_EVERY_MINUTES` (15) min | `shipping_acs.tasks.poll_acs_tracking_batch`: the shipments whose `next_poll_at` falls before the next run, spaced to what the poll slot serves and capped at `batch_capacity`; each poll expires at the next run and is never retried; `expires: 300` |
| `issue-held-acs-vouchers` | `tenant.tasks.fanout_issue_held_acs_vouchers` | every store | every 5 min | `shipping_acs.tasks.issue_held_acs_vouchers`: sends the voucher requests held while the store's voucher hold was in force, one first (after a read ACS answers), the rest once a voucher returns; the only retry of a held request; `expires: 240`; [the hold](/flows/shipping#the-voucher-hold-requests-wait-while-acs-is-failing) |
| `check-stale-acs-shipments` | `tenant.tasks.fanout_check_stale_acs_shipments` | every store | daily 09:00 | `shipping_acs.tasks.check_stale_acs_shipments` |
| `reconcile-acs-cod-payouts` | `tenant.tasks.fanout_reconcile_acs_cod_payouts` | every store | daily 02:30 † | `shipping_acs.tasks.reconcile_acs_cod_payouts`: idempotent on `(voucher_no, cod_payment_date)` |
| `alert-unremitted-acs-cod` | `tenant.tasks.fanout_alert_unremitted_cod_payouts` | every store | daily 03:00 † | `shipping_acs.tasks.alert_unremitted_cod_payouts` |
| `clear-development-logs` | `core.tasks.clear_development_log_files_task` | `public` | daily 04:00 † | Only inside Docker Compose (`/.dockerenv` and no `KUBERNETES_SERVICE_HOST`), never in Kubernetes; `kwargs` 7 days |

The retention periods behind the `purge-*` entries are listed in
[Data retention](/operations/data-retention).

## Task modules by domain

| Module | What lives there |
|---|---|
| `src/core/tasks.py` | the backup dump and cleanup (`backup_database_task`, `cleanup_old_backups`); cache clearing and invalidation (`clear_all_cache_task`, `invalidate_cache_surfaces_task`, `purge_store_pages_task`, `purge_store_locales_task`, `purge_edge_cache_task`); `release_due_publications_task`; session, history, admin-log, cache-purge-log and notification cleanup (`clear_expired_sessions_task`, `clear_duplicate_history_task`, `clear_old_history_task`, `purge_expired_admin_log_entries`, `purge_expired_cache_purge_logs`, `clear_expired_notifications_task`); the unused uploaded files (`purge_unreferenced_files`); `clear_development_log_files_task` |
| `src/tenant/tasks.py` (besides the `fanout_*` wrappers) | the health monitor and the scheduled backup, which alert the operators (named `core.tasks.*`), and the backup's errback `alert_failed_database_backup` |
| `src/core/monitored_task.py` | `MonitoredTask`, the base class of the tasks |
| `src/cart/tasks.py` | abandoned-cart and guest-cart cleanups (named `core.tasks.*`) |
| `src/user/tasks.py` | the inactive-user mail (named `core.tasks.send_inactive_user_notifications`) |
| `src/meili/tasks.py` | the daily index sync (named `core.tasks.sync_meilisearch_indexes`) |
| `src/tenant/tasks.py` | every `fanout_*` wrapper, `process_tenant_billing`, `flush_tenant_media_task`, `purge_expired_tenant_archives` |
| `src/order/tasks/email.py` | confirmation, staff new-order, status, shipping and refund emails (each guarded so a duplicate signal cannot send twice: a flag on the order's metadata, plus a short Redis lock for the confirmation email, and for the refund email a `RefundNotification` row per refund), and `alert_payment_without_order_task`, which no order's flag can guard: it sends nothing once an order carries the payment |
| `src/order/tasks/receipts.py` | the retail receipt: issuing it (for pickup too) and emailing its PDF |
| `src/order/tasks/credit_receipts.py` | what a refund or a cancel does to the documents: settling a canceled order's receipt, issuing and emailing credit documents |
| `src/order/tasks/mydata.py` | sending documents to myDATA and canceling them, and the sweep for what AADE did not answer |
| `src/order/tasks/periodic.py` | the beat sweeps: `auto_cancel_stuck_pending_orders`, `reconcile_pending_refunds`, `allocate_credit_sources`, `finish_pending_shipment_cancels`, delivered-order completion, stock-reservation cleanup, checkout abandonment and review-request emails, pending-fee purge |
| `src/agent/tasks.py` | the agent gateway's order events: `deliver_agent_order_event` (an event's first attempt), `deliver_due_agent_order_events` (the sweep), `purge_expired_agent_order_events` |
| `src/order/communications/notifications.py` | the `notify_*_live` tasks that push order-placed, status-changed, payment-confirmed and refunded events over the WebSocket |
| `src/shipping_acs/tasks/` | `vouchers.py` (voucher creation, held vouchers), `maintenance.py` (station sync, pickup list and the order notes for a refused one, purges), `tracking.py` (tracking polls, stale shipments, arrival notification), `cod.py` (COD reconciliation and alerts), `fanout.py` (the tenant fan-out wrappers) |
| `src/shipping_boxnow/tasks.py` | shipment creation, locker sync, webhook processing, tracking polls, the uncertain-creation sweep, arrival notification |
| `src/product/tasks.py` | back-in-stock, price-drop and low-stock alerts |
| `src/giftcard/tasks.py` | delivery, receipts, expiry, reminders, refund-to-card |
| `src/loyalty/tasks.py` | award, reverse, expire points; tier-up notification |
| `src/notification/tasks.py` | `send_notification_task` (WebSocket push, bounded by `NOTIFICATION_PUSH_TIMEOUT_SECONDS`; its soft and hard time limits are two and three times that deadline) |
| `src/user/tasks.py` | avatar download, subscription confirmation, data export, account deletion, `push_force_logout` (the WebSocket force-logout after tokens are revoked, with the notification push's deadline and limits) |
| `src/contact/tasks.py` | contact and feedback mail, attachment scanning and retention |
| `src/b2b/tasks.py` | business-profile status and admin notification mail |
| `src/meta_capi/tasks.py` | purchase, initiate-checkout, refund and registration events |
| `src/search/tasks.py` | query and click logging, click scores, anonymisation |
| `src/recommendation/tasks.py` | candidate recompute, impression and attach events |
| `src/meili/tasks.py` | `index_document_task`, `delete_document_task`, `reindex_model_task` |
| `src/blog/tasks.py` | comment-liked notification |

## Dispatch on commit

A task that reads a row the request just wrote must be queued after the
transaction commits, and with the schema pinned at registration time,
because a commit hook can run after the request's schema context has
unwound. `src/tenant/celery.py: dispatch_on_commit()` is the one idiom:

```python
def _queue_attempt(event_id: UUID) -> None:
    from agent.tasks import deliver_agent_order_event

    dispatch_on_commit(deliver_agent_order_event, [str(event_id)])
```

(`src/agent/outbox.py`: an order an agent placed records an `AgentOrderEvent`
row in the transaction of the change, and its first attempt is queued for
after the commit). The same handler defers the
`order_shipment_dispatched` signal, and therefore the carrier voucher
creation and the shipping email, with `transaction.on_commit` inside a
`schema_context`. Never call `.delay()` inside the transaction that
creates the order.

### Copies of one dispatch

One dispatch can run more than once: a `retry()`, a message delivered again
after its worker was lost, and the copy `redispatch_deferred_tasks` publishes
for a publish that failed but may still have written its message (a broker
blocking publishers under a memory alarm does both). Every copy carries the
same task id: `dispatch_on_commit` gives each call an id of its own unless
the caller chose one, the `DeferredDispatch` row keeps it in its options, and
a retry keeps it. A dispatch made inside a task, such as a chain's next link,
is a dispatch of its own with an id of its own. Each effect is keyed so that a
copy finds it done:

| Effect | Mechanism | Examples |
|---|---|---|
| A row the task creates | A key from `tenant.celery.dispatch_key(namespace, *parts)`, the task id plus what tells the task's effects apart, in a column unique when set | `Notification.dispatch_key`, `RecommendationEvent.event_key` |
| A state of a row | A compare-and-set on that state | `NotificationUser.pushed_at` |
| A call to another service | An id fixed before the task runs again (the provider's idempotency key, the event id), and the check, the call and the mark under `core.db.locks.held_across_calls`, so a copy that starts while another is calling waits and then finds it done; a mark set before the call would lose it with a worker that dies mid-call. A worker that dies after the call and before the mark leaves the next copy to call again, which repeats nothing only where the service honours the fixed id (Resend's `Idempotency-Key`, kept 24 hours; SMTP has none) | Email delivery (`emails.log.delivering`), Meta CAPI events, gift card delivery, product alerts (`ProductAlert.notified_at`) |

`held_across_calls` holds a PostgreSQL advisory lock on the session, outside
any transaction, because a transaction open across a network call is ended
by `idle_in_transaction_session_timeout`; inside an atomic block, such as a
task applied eagerly, it takes the transaction's lock instead. A worker that
dies takes its session and the lock along: at once when its process ends,
and within about a minute when its node is lost without closing the socket,
because every session sets TCP keepalives (`DB_TCP_KEEPALIVES_*` in
`src/settings/database.py`: 30 seconds idle, then 3 probes 10 seconds apart;
the server's own probes take about half an hour). Django connects to
PostgreSQL directly, with no pooler, so the server's probes reach the
worker's own socket. A wait that runs out (`statement_timeout`, or a
`lock_timeout`) raises `core.db.locks.LockWaitRanOut`, an `OperationalError`
raised only while the lock is taken, and the task retries it: the holder is
still at work, and the next attempt finds the work done. A call made under
the lock is bounded well inside that wait (the Conversions API request by
`META_CAPI_TIMEOUT_SECONDS`).

The reference pages hold the per-app detail:
[Deferred dispatch](/django/reference/deferred-dispatch) and
[Email delivery](/django/reference/emails/delivery).

## Eager mode in tests

`tests/conftest.py` sets `CELERY_TASK_ALWAYS_EAGER = True`, so `.delay()`
runs the body inline, and an autouse fixture runs `transaction.on_commit`
callbacks immediately. A test therefore sees the full signal cascade of an
`OrderFactory` call, which is why files are pinned to one xdist worker
(`--dist loadfile`). See [Testing](/django/testing).

## Adding a task

1. Put it in the owning app's `tasks.py` with
   `@celery_app.task(base=MonitoredTask)` (or `@shared_task(base=...)`),
   keyword arguments only, JSON-serialisable, and safe to run twice for
   one dispatch ([Copies of one dispatch](#copies-of-one-dispatch)).
2. If it reads store tables and should run on a schedule, add a
   `fanout_<name>` wrapper that calls
   `run_for_all_tenants("<app>.tasks.<name>")`, and schedule the wrapper in
   `get_celery_beat_schedule()`, not the task. The wrapper goes in
   `src/tenant/tasks.py`, except a carrier's, which goes in the carrier
   app's own `tasks.py` with `name="tenant.tasks.fanout_<name>"`.
3. If a request triggers it, dispatch with `dispatch_on_commit()` from a
   signal handler or service, never inline.
4. Write the unit test against the task function; eager mode means no
   broker is needed.
5. For anything user-visible, declare the email as an email type in the app's
   `emails.py`, send it through `send_email`, and follow [Notifications & email](/flows/notifications-and-email).

## Failure modes

- **A beat task runs but nothing happens**: it was scheduled directly
  instead of through a fan-out and ran against `public`.
- **Every fan-out shows FAILED**: the wrapper returned `AsyncResult`
  objects; return dicts (`run_for_all_tenants` already does).
- **`DoesNotExist` inside a task fired from a webhook or command**: the
  schema snapped back to `public` before the commit hook ran; use
  `dispatch_on_commit`.
- **Task history thinner than expected**: read `TaskResult` in `public`,
  not in a tenant schema. `tests_mt/test_celery_results_are_public_only.py`
  asserts a newly provisioned tenant never grows its own copy of the
  tables, because a tenant copy would sit ahead of `public` on the search
  path and hide the row from both the control plane and
  `celery.backend_cleanup`.
- **A mail, a toast or an event went out twice for one change**: its
  effect was not keyed on the dispatch, or a dispatch was made with a fresh
  `task_id` for a copy; see [Copies of one dispatch](#copies-of-one-dispatch).
- **Worker stays in English after a Rosetta edit**: the overlay handlers
  were connected without `weak=False`; the AST test
  `tests/unit/core/test_celery_handlers_are_connected.py` guards this.

## Source

| File | Role |
|---|---|
| `grooveshop-django-api/src/core/celery.py` | App factory, signal handlers |
| `grooveshop-django-api/src/scheduler/beat.py` | The beat scheduler |
| `grooveshop-django-api/src/core/retry.py` | The transient error sets `autoretry_for` names |
| `grooveshop-django-api/src/settings/celery.py`, `grooveshop-django-api/src/settings/schedule.py` | `CELERY_*` (celery); `SCHEDULE_PRESETS`, `get_celery_beat_schedule()` (schedule) |
| `grooveshop-django-api/src/tenant/celery.py` | `TenantTask`, `holding_store`, `hold_store_for_destroy`, `run_for_all_tenants`, `dispatch_on_commit` |
| `grooveshop-django-api/src/settings/database.py` | The connection pool of every process, the workers' included, and how it finds the database again |
| `grooveshop-django-api/src/tenant/tasks.py` | Fan-out wrappers |
| `grooveshop-django-api/src/shipping_acs/tasks/fanout.py`, `grooveshop-django-api/src/shipping_boxnow/tasks.py` | The carriers' own fan-out wrappers, under `tenant.tasks.fanout_<name>` |
| `grooveshop-django-api/src/core/monitored_task.py` | `MonitoredTask` |
| `grooveshop-django-api/src/core/tasks.py` | System tasks |
| `grooveshop-django-api/src/cart/tasks.py`, `src/user/tasks.py`, `src/meili/tasks.py` | The cart cleanups, the inactive-user mail and the index sync, which keep their `core.tasks.*` task names |
| `grooveshop-django-api/src/order/signals/handlers.py` | On-commit dispatch of order side effects |
| `grooveshop-django-api/tests/conftest.py` | Eager mode, immediate on_commit |
| `grooveshop-infrastructure/manifests/app-constructs/grooveshop/base/backend.yaml` | Worker, beat and Flower Deployments; broker URL assembly |
