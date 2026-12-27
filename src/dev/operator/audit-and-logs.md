---
title: Audit & logs
description: The eight read-only ledgers under System → Audit & Logs on a store's admin — what writes each one, how to read a row, the store-side view of the same data, and the questions they answer.
---

# Audit & logs

The **System → Audit & Logs** menu of a store's admin holds eight ledgers
that only a platform superuser can open. Every one of their `ModelAdmin`s
mixes in `IsSuperuserOnlyModelAdmin` (`src/admin/mixins.py`), which gates
module, view, add, change and delete on `is_superuser` after the base
admin's own checks, so a store role is refused by URL as well as hidden
from the menu. The **System** group itself is only built when
`is_platform_superuser(user)` holds (`src/admin/navigation.py: store_sidebar`).

Store roles see a narrower slice of the same data on the record it
belongs to; the table below names it. The owner-facing page that tells a
merchant what to ask for is
<a href="/admin/help/contact-support" target="_self">When to contact support</a>.

## The ledgers

| Menu entry | Model | Written by | Store-side view |
|---|---|---|---|
| Stock Logs | `order.StockLog` | `src/order/inventory/reservations.py: StockReservations` (reserve, release, convert, cleanup) and `src/order/inventory/stock.py: StockManager` (decrement, increment); `src/product/signals.py` for a manual stock edit | **Stock activity** tab on the product (`src/product/admin/stock_history.py: StockLogDataset`) |
| Order History | `order.OrderHistory` | `OrderHistory.log_*` helpers (`src/order/models/history.py`), called from the order services, webhooks and tasks | **Order History** tab on the order (`src/order/admin/order_inlines.py: OrderHistoryInline`) |
| Order Item History | `order.OrderItemHistory` | the same module, per line | none |
| BoxNow Events | `shipping_boxnow.BoxNowParcelEvent` | the BoxNow webhook and the tracking poll (`src/shipping_boxnow/services/tracking.py`, `src/shipping_boxnow/tasks.py`) | events tab on the BoxNow shipment (`BoxNowParcelEventInline`) |
| ACS Tracking Events | `shipping_acs.AcsTrackingEvent` | the tracking poll only (`src/shipping_acs/services/tracking.py`); ACS pushes nothing | events tab on the ACS shipment (`AcsTrackingEventInline`) |
| Viva Webhook Events | `order.VivaWebhookEvent` | `src/order/payments/viva_settlement.py`, `src/order/webhooks/viva/disputes.py` and `gift_cards.py`, one row per applied delivery | none |
| Meta CAPI Event Log | `meta_capi.MetaCapiEventLog` | `src/meta_capi/tasks.py` | none |
| User Data Exports | `user.UserDataExport` | `src/user/services/gdpr.py`, `src/user/tasks.py` | none; the customer downloads from the storefront |

The order changelist also carries **Stock Logs** and **Order History** tabs
in its `UNFOLD["TABS"]` group (`src/settings/admin.py`), each with
`"permission": "admin.permissions.is_superuser"`, so they render for
platform staff only.

### Stock Logs

Columns **Product**, **Operation type**, **Stock Change** (before → after,
signed delta), **Order**, **Performed by**, **Created at**. Filters:
operation type, created-at range, product category; date hierarchy on
`created_at`. Search: product name, SKU, order id, reason.

| Operation | Meaning |
|---|---|
| Reserve | Held for a checkout in progress (`StockReservation`). |
| Release | A reservation given back. |
| Decrement | Stock permanently reduced when the order is placed. |
| Increment | Stock added back on cancel or return, or a manual increase. |

Expired reservations stop counting against available stock the moment
they expire (`StockReservations.get_available_stocks` filters
`expires_at__gt=now`); the hourly `cleanup_expired_stock_reservations`
only marks them consumed. "The product shows 3 but I counted 5" is
answered by filtering on the product and reading the sequence.

### Order History and Order Item History

Order History columns **Order**, **Change Type**, **Description**,
**Changed By** ("System" when no user), **IP address**, **Created at**.
Change types: Status Change, Payment Update, Shipping Update, Customer
Info Update, Items Update, Address Update, Note Added, Refund Processed,
Chargeback, Other Change. Each row keeps `previous_value` and `new_value`.
Order Item History has Quantity Change, Price Update, Item Refund, Other
Change.

### BoxNow Events and ACS Tracking Events

BoxNow: **Voucher**, **Event type**, **Parcel State**, **Event time**,
**Display name** (locker or facility), **Received at**; the raw payload is
on the detail page. ACS: **Shipment**, **Event time**, **Checkpoint
action**, **Checkpoint location**, **Received at**. ACS has no push, so
every ACS row comes from the 15-minute poll or a **Re-poll ACS tracking**
click; a lag of up to fifteen minutes is normal. The voucher-state
mapping these events drive is in [Shipping](/flows/shipping).

### Viva Webhook Events

Columns **Transaction ID**, **Event Type ID**, **Outcome**, **Order**,
**Order Code**, **Status ID**, **Received At**. The event type renders as
its choice label: Transaction Payment Created (1796), Transaction Reversal
Created (1797), Transaction Failed (1798), Account Transaction Created
(2054, which is how disputes reach an order). Only identifiers are stored,
no payload.

| Outcome | Meaning |
|---|---|
| Processed | The order was updated. |
| Skipped | Recorded but deliberately not applied: the transaction was not final, did not verify against Viva, or did not belong to the order. The exact rules are in [Checkout & payment](/flows/checkout-and-payment). |
| Failed | A declared choice that no code path writes. A handler exception returns 500 and rolls the row back, so Viva redelivers. |

"The customer says they paid but the order is pending": search the order
id. No row means Viva never delivered the event, or every delivery raised
(check the application log); a Skipped row says why it was not applied.

### Meta CAPI Event Log

Columns **Event name**, **Status** (Pending, Sent, Failed, Skipped),
**Events received**, **Order**, **User**, **fbtrace id**, **Created at**.
Read-only: add and change are refused. `src/meta_capi/tasks.py` writes only
Pending, Sent and Failed; Skipped is a declared choice nothing writes, and
an event that is never dispatched (no consent, `META_CAPI_ENABLED` off)
leaves no row at all. A run of Failed rows usually means the store's CAPI
access token on its profile expired. The dispatch itself is in
[Analytics & consent](/flows/analytics-and-consent).

### User Data Exports

Columns **User**, **Status** (Pending, Processing, Ready, Failed,
Expired), **File size**, **Expires at**, **Created at**. Add is refused:
only the customer creates an export. `expires_at` is set to seven days
after the file is built (`EXPORT_TTL`, `src/user/services/gdpr.py`); the
nightly `cleanup_expired_data_exports` deletes the file and marks the row
Expired.

The bundle is one JSON file, so the profile photo is inside it:
`profile.photo` holds the file name and its content as base64 text
(`src/user/services/gdpr.py: _profile_photo`). A photo whose file is missing is
listed with `content_base64: null` and the rest of the export goes on. Any other
failure to read it, a media volume that is not mounted included, fails the
attempt and the task tries again.

## Invariants

- No store role can open any of the eight, whatever URL is typed
  (`IsSuperuserOnlyModelAdmin`).
- Every ledger is append-only in practice: the admins expose no
  meaningful edit, and only User Data Exports is pruned automatically.
- Who purged the cache is not here: the Cache Purge Log is a
  platform-console screen, see
  [Scheduled work & platform data](/operator/background-jobs#cache-purge-log).

## Source

| File | Role |
|---|---|
| `grooveshop-django-api/src/admin/navigation.py` | `store_sidebar`, the superuser-only **System** group |
| `grooveshop-django-api/src/admin/mixins.py` | `IsSuperuserOnlyModelAdmin` |
| `grooveshop-django-api/src/order/admin/stock_log.py` | `StockLogAdmin` |
| `grooveshop-django-api/src/order/admin/order_history.py` | `OrderHistoryAdmin` |
| `grooveshop-django-api/src/order/admin/order_item_history.py` | `OrderItemHistoryAdmin` |
| `grooveshop-django-api/src/order/admin/viva_webhook_event.py` | `VivaWebhookEventAdmin` |
| `grooveshop-django-api/src/order/admin/order_inlines.py` | `OrderHistoryInline` |
| `grooveshop-django-api/src/order/models/stock_log.py` | `StockLog`, operation choices |
| `grooveshop-django-api/src/order/models/history.py` | `OrderHistory`, `OrderItemHistory`, change types |
| `grooveshop-django-api/src/order/models/viva_webhook_event.py` | `VivaWebhookEvent`, event-type and outcome choices |
| `grooveshop-django-api/src/order/payments/viva_settlement.py` | `apply_event`: the row of a payment or reversal event and its outcome |
| `grooveshop-django-api/src/order/webhooks/viva/disputes.py`, `grooveshop-django-api/src/order/webhooks/viva/gift_cards.py` | The rows of the dispute events and of gift card purchases |
| `grooveshop-django-api/src/order/inventory/reservations.py` | `StockReservations` |
| `grooveshop-django-api/src/order/inventory/stock.py` | `StockManager` |
| `grooveshop-django-api/src/product/admin/stock_history.py` | `StockLogDataset` (store-side stock tab) and the product's stock-history report page |
| `grooveshop-django-api/src/shipping_boxnow/admin/events.py`, `grooveshop-django-api/src/shipping_boxnow/admin/inlines.py` | `BoxNowParcelEventAdmin` (`events.py`), `BoxNowParcelEventInline` (`inlines.py`) |
| `grooveshop-django-api/src/shipping_acs/admin/logs.py`, `grooveshop-django-api/src/shipping_acs/admin/shipment.py` | `AcsTrackingEventAdmin` (`logs.py`), `AcsTrackingEventInline` (`shipment.py`) |
| `grooveshop-django-api/src/shipping_acs/services/tracking.py` | `AcsTracking.poll_shipment_tracking`: the tracking poll that records ACS tracking events |
| `grooveshop-django-api/src/meta_capi/admin.py` | `MetaCapiEventLogAdmin` |
| `grooveshop-django-api/src/meta_capi/models.py` | `MetaCapiEventStatus` |
| `grooveshop-django-api/src/user/admin/data_export.py` | `UserDataExportAdmin` |
| `grooveshop-django-api/src/user/services/gdpr.py` | `EXPORT_TTL` |
| `grooveshop-django-api/src/user/tasks.py` | `cleanup_expired_data_exports` |
| `grooveshop-django-api/src/settings/admin.py` | `UNFOLD["TABS"]` superuser-only order tabs |
