---
title: Order lifecycle
description: "The order and payment state machines, the payment ledger and every refund path: who moves each transition, what it triggers, and the invariants the code enforces."
---

# Order lifecycle

An order carries two independent states. `Order.status` is fulfilment and
is guarded by a transition table; `Order.payment_status` is money and has
no table at all — it is assigned directly by whoever learns the truth,
except after a refund, when it is derived from the payment ledger (see
Refunds below). Decoupling them is what lets a cash-on-delivery parcel be
SHIPPED while payment is still PENDING, and it is why nothing should ever
derive one from the other.

The exhaustive reference, including the audit history behind each rule,
is [Order system](/django/reference/order/). This page is the
operational view: who moves what, and what each move sets off.

## Diagram

```mermaid
stateDiagram-v2
  direction LR
  [*] --> PENDING
  PENDING --> PROCESSING
  PENDING --> CANCELED
  PROCESSING --> SHIPPED
  PROCESSING --> CANCELED
  SHIPPED --> DELIVERED
  SHIPPED --> RETURNED
  DELIVERED --> COMPLETED
  DELIVERED --> RETURNED
  RETURNED --> REFUNDED
  COMPLETED --> [*]
  CANCELED --> [*]
  REFUNDED --> [*]
```

Payment moves on its own:

```mermaid
stateDiagram-v2
  direction LR
  [*] --> PENDING
  PENDING --> PROCESSING
  PENDING --> COMPLETED
  PENDING --> FAILED
  PENDING --> CANCELED
  PROCESSING --> COMPLETED
  PROCESSING --> FAILED
  PROCESSING --> PENDING
  FAILED --> PENDING
  CANCELED --> PENDING
  COMPLETED --> REFUNDED
  COMPLETED --> PARTIALLY_REFUNDED
  PARTIALLY_REFUNDED --> REFUNDED
  REFUNDED --> [*]
  PARTIALLY_REFUNDED --> [*]
```

The edge back into PENDING is real: `payment_intent.requires_action`
relaxes PROCESSING or PENDING back to PENDING. Changing the pay way resets
a FAILED payment to PENDING. The shopper can also retry with the same
pay way by opening a new hosted link for the
same order (`POST /api/v1/order/{id}/create_checkout_session`, Pay now), and
its webhook moves the payment on. Nothing leaves COMPLETED except a
refund, and PARTIALLY_REFUNDED leaves only through further refunds, any
number of them, until nothing is left to refund.

## How it works

### The fulfilment table is the only writer

`OrderLifecycleService.update_order_status` (`src/order/lifecycle/service.py`) takes a row
lock, re-reads the committed status, validates the pair against
`ALLOWED_TRANSITIONS` (the table in the same module), then writes `status` and `status_updated_at`. No
other code should assign `order.status` — the exception is the Viva
webhook, which flips PENDING to PROCESSING inline because it already
holds the row lock and knows the prior state.

Terminal states are COMPLETED, CANCELED and REFUNDED; they have no exit.
RETURNED reaches REFUNDED and nothing else — and only when money moved.
CANCELED and RETURNED are the two statuses after which nothing will ever
be collected (`PAYMENT_CLOSING_STATUSES`, `src/order/enum/status.py`), so
`Order.save()` settles a still-unpaid `payment_status` to CANCELED on
either transition (`Order.settle_unpaid_payment`) and the order is closed
for good; a paid return keeps COMPLETED until the refund. Before this
rule reached RETURNED, 34 refused cash-on-delivery parcels on tenant #1
read payment "Pending" forever (`0058_settle_returned_unpaid_orders`).

### Who moves each transition

| From → To | Moved by | Code path |
|---|---|---|
| PENDING → PROCESSING | Online payment webhook | `PaymentSettlementService.handle_payment_succeeded`, `viva_settlement.handle_payment_created`, `handle_stripe_checkout_completed`, all through `PaymentSettlementService.settle_paid` |
| PENDING → PROCESSING | Carrier voucher mint (collected-on-delivery) | `start_processing` (`src/shipping/parcel_reports.py`), from both carriers |
| PENDING/PROCESSING → SHIPPED | Carrier event (`in_transit`, `at_destination`, `out_for_delivery`, `attempted`; or a `new` shipment whose tracking history holds a non-print checkpoint) | `AcsOrderStatus._apply_order_status_transition`, `_has_left_sender` (a function in `src/shipping_acs/services/tracking.py`), `BoxNowTracking._apply_order_status_transition` |
| PENDING/PROCESSING → SHIPPED | Admin attaching tracking, or the order page's **Ship** button | `add_tracking_info`, `advance_to_shipped` (`src/order/lifecycle/tracking.py`), `POST /api/v1/order/{id}/add_tracking`, `src/order/admin/order_next_step.py: OrderNextStepMixin` |
| Any step forward | The order page's step buttons. `staff_steps` decides which are offered: none for an order whose online payment went back in full or was canceled (`why_not_sent`). The answer is judged again under the row lock and changes nothing if the order moved since the dialog opened | `src/order/lifecycle/next_steps.py`, `src/order/admin/order_next_step.py: OrderNextStepMixin` |
| SHIPPED → DELIVERED | Carrier event | Both carriers, through `move_order` (`src/shipping/parcel_reports.py`): only while the order follows that parcel. A parcel whose number was replaced on the order leaves a note and moves nothing, until its number is written on the order again: then its last report counts (`catch_up_with_the_parcel`) |
| DELIVERED → COMPLETED | Automatic, when paid (`confirmation.payment_went_through`, so also when part of it was given back): inline on the carrier DELIVERED and the COD reconcile, and hourly for anything paid outside those two moments | `OrderLifecycleService.maybe_advance_to_completed`, `order.tasks.complete_paid_delivered_orders` |
| SHIPPED/DELIVERED → RETURNED | The parcel is on its way back, or back (`ParcelOutcome.COMING_BACK`, `RETURNED`); never one that is late and may still arrive | `src/shipping/parcel_reports.py: ORDER_STATUS_OF_OUTCOME` |
| → CANCELED | Customer, staff, the cleanup task, a changed checkout of the same cart (`order.checkout.supersede`), or the ACS status sync for a voucher retired before dispatch (a BoxNow `canceled` parcel does not cancel the order). Only `cancel_order` does it | `OrderCancellation.cancel_order`, `OrderCancellation.cancel_for_dead_shipment` |
| RETURNED → REFUNDED | Staff, manually; refused with `RefundOutstandingError` while `PaymentLedger.refund_open` holds. The admin action reports the refusal; `update_status` answers `409 refund_outstanding` naming what is left | `POST /api/v1/order/{id}/update_status`, the `mark_as_refunded` admin action |
| Any pair the table allows | Staff, manually. A CANCELED request is refused: `update_status` answers 400 `cancel_through_cancel_action` (`update_order_status` raises `InvalidStatusTransitionError` for it). SHIPPED while the order's courier voucher is still to be requested answers 409 `voucher_request_waiting` until it is sent `dropVoucherRequest` | `OrderViewSet.update_status` (`src/order/views/order/fulfilment.py`), admin bulk actions in `src/order/admin/order_status_actions.py` |

Carriers can skip steps. A parcel that goes from PROCESSING straight to
DELIVERED or RETURNED between two polls is bridged through SHIPPED first,
and on the RETURNED path that hop is customer-silent — "your order is on
its way" seconds before "your order was returned" is worse than nothing.

### Side effects per transition

`handle_order_post_save` (`src/order/signals/handlers.py`) is the single
fan-out point. It defers every dispatch to `transaction.on_commit` and
re-enters the owning tenant's schema first, because a save made inside a
webhook's `schema_context` commits after that context has already
unwound.

| Event | Side effects |
|---|---|
| Order created | `order_created` → history note, cart clear unless `awaits_online_payment`, and, for an order with nothing left to pay online (offline, or already paid), `OrderLifecycleService.confirm` (`src/order/lifecycle/service.py`). A card order still to pay is announced to no one yet. An order the agent gateway places stores its checkout's id (`Order.agent_checkout`, `agentCheckout` on the request, unique when set), and a repeat of that creation is answered with the first order without running any of this again |
| Payment succeeded | `PaymentSettlementService.settle_paid`, the one rule behind a Stripe intent, a paid Checkout Session and a Viva 1796: first the currency (a charge in another currency than the order's is flagged and booked nowhere, its id kept in the order's `unbooked_payment_ids`: the ledger holds one currency per order), then a CHARGE row on the payment ledger (written before the other guards, so a stale or repeated event, a charge on a CANCELED order and a charge of another amount still leave theirs), then the guards (already settled by this payment, a charge on a CANCELED order, a second payment, a refunded or canceled status, an amount that is not the order's total), then `mark_as_paid`, the cart's lines cleared, one payment history row, the PROCESSING advance with the customer notification suppressed, carrier dispatch on commit while the order is PENDING or PROCESSING, Redis payment-status publish, and `OrderLifecycleService.confirm` by the caller |
| Order confirmed | `order_confirmed`, once per order (`Order.confirmed_at`, never for a CANCELED order) → confirmation email, merchant new-order email, one toast (`notify_payment_confirmed_live` for an order paid online, `notify_order_created_live` otherwise), recommendation attach (`src/order/signals/handlers.py: handle_order_confirmed`, `src/recommendation/signals.py`) |
| Payment failed | `payment_status=FAILED` and a history row. No email, no toast, no stock movement |
| → PROCESSING | `order_paid` when already paid → cart clear, Meta CAPI Purchase. No customer email, no toast |
| → SHIPPED | `order_shipped`, history row, `send_shipping_notification_email` (self-gates), SHIPPED toast, and the retail receipt: `generate_order_invoice` once for a RECEIPT order while `MYDATA_ENABLED` and `MYDATA_AUTO_SUBMIT` are on (`src/order/accounting/receipt_rules.py: receipt_issuable`; ΕΛΠ art. 13(a): issued at the start of the shipment), registered with myDATA (11.1) and only then emailed. That is the path of an order no carrier takes. A courier or locker order's receipt carries the movement of goods and was issued earlier, when its voucher or parcel was recorded (`order_shipment_dispatched` → `issue_receipt_for_pickup`, only once the store has set its dispatch point, `MYDATA_LOADING_*`; `src/order/accounting/movement.py`), so SHIPPED issues nothing new for it and instead emails the receipt it holds. Until the store sets the dispatch point, every receipt is issued here |
| Tracking first set | `order_shipment_dispatched` → the same shipping email, which sends whichever condition completes second |
| → DELIVERED | `order_delivered`, status email, DELIVERED toast, then the COMPLETED auto-advance for paid orders |
| → COMPLETED | `order_completed` → loyalty points earned (none for an order part of which went back before, unless that refund fails: [Earning](./loyalty.md#earning)), status email, COMPLETED toast. Nothing is issued for an `INVOICE` order: invoices are issued by hand in timologio |
| → CANCELED | Written by `cancel_order`, which also runs the carrier voucher cascade itself (skipped when the cancel already asked the courier). `order_canceled` → credit of whatever gift-card value has not come back yet, loyalty reversal, status email, CANCELED toast, and for a courier or locker order whose receipt was issued before the pickup: the receipt is set aside in the cancel's transaction (no credit meanwhile) and, once the courier's answer is recorded, canceled in myDATA (`order.tasks.settle_canceled_receipt`) or released to the credit path |
| Refund recorded | `order_refunded`, once per REFUND ledger row, carrying that refund's `amount` and the `refund` row → a refund email queued for that row, `notify_order_refunded_live`, Meta CAPI Refund, history row, and the loyalty reversal once `payment_status` is REFUNDED. With auto-issuing on, one retail credit document (myDATA 11.4) per refund recorded after the receipt row was created, once the receipt has a MARK, for the goods part of the refund at the VAT split stored when its money was claimed (`src/order/accounting/credit_documents.py: create_pending_credits`, task `issue_pending_credits`; see [Credit allocation](#credit-allocation)); a returned COD parcel whose payment settles to CANCELED gets one settlement credit |
| Stored value returned | `order_stored_value_returned`, once per settled `STORED_VALUE` refund attempt → a staff history NOTE, the credit reconciliation (the same `create_pending_credits`), and the loyalty reversal once `payment_status` is REFUNDED. No email, no toast |
| Status, payment status or tracking changed | An `AgentOrderEvent` for the agent gateway, for an order an agent placed, when `AGENT_GATEWAY_INTERNAL_URL` is set (`record_order_changed`; order creation records `created`) |

The event is a row in Django's outbox (`src/agent/outbox.py`), written in the
transaction of the change, so it is never lost with a failed call. Each
attempt is one `POST /internal/events/order-status` carrying `eventId`,
`eventType`, `occurredAt`, `schemaName`, `orderUuid`, `status`,
`paymentStatus`, `trackingNumber` and `agentCheckoutId` (the agent checkout that
placed the order; empty whenever the order stores none: an agent order whose creation named no checkout, and every older order),
authenticated with `X-Internal-Token`.
The gateway delivers the platform's webhook within the call and answers the
outcome: a 2xx is delivered, a 503 is tried again later, a 422 failed for good.
An order's events go out in the order they happened. See
[Agent order events](/django/reference/agent-order-events) and
[Agentic commerce](/flows/agentic-commerce).

### Notification suppression on chained transitions

Three paths move the order twice in a row, and without help the customer
would get two near-identical messages milliseconds apart:

1. Carrier DELIVERED then the COMPLETED auto-advance.
2. Payment succeeded moving PENDING to PROCESSING immediately before the
   confirmation email.
3. An admin attaching tracking, which walks PENDING to PROCESSING to
   SHIPPED.

`OrderLifecycleService.suppress_customer_status_notifications(order, status)`
pre-stamps two metadata keys: the email task's own reservation key, and
`suppress_status_ws_<status>` which `handle_order_status_changed` reads.
Internal state still flows — the signal fires, history is written, the
post-save chain runs. Only the customer-visible dispatches are skipped.

PENDING and PROCESSING are categorically silent for customers anyway
(`handle_order_status_changed` skips them, and `_ORDER_STATUS_COPY` in
`src/order/communications/notifications.py` has no entry for either), so the load-bearing
case is the COMPLETED suppression on the DELIVERED auto-advance.

### Timestamps

`Order.save()` owns three columns and will not let a partial save drop
them. Django writes an `auto_now` column only when it appears in
`update_fields`, so every `save(update_fields=[...])` used to leave
`updated_at` at the creation time. `Order.save()` now adds `updated_at`
to any explicit `update_fields`, adds `status_updated_at` when the status
changed, and adds `pay_way_key` when the snapshot moved.

That is not cosmetic. `updated_at` is an exposed API filter
(`src/order/filters.py`), so "orders changed since X" silently omitted every
status change; and `auto_cancel_stuck_pending_orders` selects its
failed-payment bucket on `updated_at`, so a grace window meant to run
from the failure was measured from creation instead.

Do **not** add a `payment_status_updated_at` column. The requirement it
would serve is already met by `updated_at` plus the `OrderHistory` rows
that `log_payment_update` writes on every payment transition.

### Cancellation

`OrderCancellation.cancel_order` is the only way an order is cancelled:
`update_order_status` refuses CANCELED and the staff `update_status`
endpoint answers 400 `cancel_through_cancel_action`. Its
keyword-only `customer_initiated` decides who has the last word on the
parcel: a customer cancel is held to the courier's answer, a staff or
system cancel is not. It defaults to `True`, so a new caller that forgets
to choose gets the strict behaviour.

The locked part (`_cancel_order_locked`) is the same for everyone. It
locks the row, refuses anything outside PENDING and PROCESSING
(`Order.can_be_canceled`), releases outstanding reservations, then
restores stock by **netting the order's own `StockLog` movements** rather
than by its line quantities — an `OrderItem` created outside checkout
never decremented anything, so restoring per listed item invented stock.
Cancelling twice is a no-op because the first restore's INCREMENT rows
net out. It then writes `metadata["cancellation"]` and saves CANCELED. Only after
that has committed does `cancel_order` refund, when `refund_payment` is
true (`_refund_canceled_order`, see Refunds below), so no transaction is
open across the provider call.

Entry points:

| Caller | Route | `customer_initiated` |
|---|---|---|
| Customer or guest | `POST /api/v1/order/{id}/cancel` (`OrderViewSet.cancel`; guests authorise with `?uuid=`, for `GUEST_ORDER_ACCESS_DAYS` after the order) | `True` |
| Store staff | The same action (the view passes `not is_store_staff(user)`), or the `mark_as_canceled` bulk action in `src/order/admin/order_status_actions.py` | `False` |
| Automatic | `auto_cancel_stuck_pending_orders`, always with `refund_payment=False` | `False` |
| Carrier-driven | `OrderCancellation.cancel_for_dead_shipment`, called only by the ACS status sync for a retired voucher. BoxNow never calls it: a `canceled` parcel event leaves the order as it is, and `src/order/lifecycle/follow_up.py` flags it only while it is PENDING or PROCESSING and not awaiting its online payment (see [Shipping](/flows/shipping)). Always `refund_payment=False` | `False` |

#### A customer cancel asks the courier first

An order keeps PENDING or PROCESSING from the moment its voucher exists
until a tracking poll sees the parcel move, so in that window the courier
may already hold it. `ShipmentCancellation._ask_courier_to_cancel` runs before the
row is locked and outside any transaction, because it is a carrier HTTP
call: it re-reads the status (an order that will not cancel gets the usual
status error and the courier is not asked), then calls
`ShippingService.cancel_shipment`, the same carrier path a staff cancel
uses. An order with no shipment has nothing to ask and goes on.

| Courier's answer | Exception | Response from the cancel endpoint |
|---|---|---|
| Confirmed, or no shipment | — | 200; the outcome is written to `metadata["cancellation"]["shipment_cancel"]` up front |
| Refused (an ACS voucher on an issued pickup list, a BoxNow parcel past `NEW`, any other carrier business error) | `ParcelWithCourierError` | 400, `error.type` `parcel_with_courier` |
| No answer (unreachable, timeout, 5xx, an auth-layer rejection such as ACS's sporadic 406, missing credentials, the same cancel already in flight) | `CourierUnreachableError` | 503, `error.type` `courier_unreachable` |
| Anything else raised while asking (a fault of ours) | propagates as itself | 500, logged at ERROR |

On a refusal or no answer nothing changes: no status, no refund, no
shipment change, no history row. The body is
`{"detail": <translated message>, "error": {"type": ...}}`
(`src/order/enum/cancel_error.py: OrderCancelErrorType`); clients branch on
`error.type`, never on `detail`. The split rides the carrier exception
hierarchy in `src/shipping/exceptions.py` (see
[Shipping](/flows/shipping)), so order code never imports a carrier.

Because the courier is asked before the lock, the order can move on while
it answers (most likely a staff status edit). The locked re-check then
refuses the cancel with the usual status error, but the shipment is
already canceled. `_note_shipment_canceled_without_order` logs an ERROR,
which fires the logged-errors alert, and leaves a staff-only NOTE saying
the order needs a new voucher. An order that another request canceled in
the meantime needs neither.

The storefront route `server/api/orders/[id]/cancel.post.ts` returns
Django's body for any 4xx and for the documented 503 only
(`server/utils/error.ts: forwardUpstreamDocumentedError`, validated with
the generated `zOrderCancelError`), because a thrown error's body is
stripped in production. `app/components/Storefront/Account/OrderDetail.vue`
maps each `error.type` to its own message (`CANCEL_REFUSAL_KEYS`): the
parcel is with the courier, so contact the store about a return; or the
courier could not be reached, so try again in a few minutes.

#### Staff and system cancels are best-effort at the courier

These cancel first and ask the courier afterwards, through
`ShipmentCancellation.cancel_attached_shipment`, which `cancel_order` registers with
`transaction.on_commit`: `cancel_order` is the only path that produces CANCELED,
so every cancel of an order whose shipment is still alive reaches the courier.
The ask follows the commit, so no order, product or shipment row is locked
while the courier answers (the carrier's HTTP calls used to run inside the
cancel's transaction). A caller with no transaction open (the cancel endpoint,
the admin action) has the ask run before `cancel_order` returns and reads the
answer on the order it gets back; `auto_cancel_stuck_pending_orders`, which
cancels inside its own transaction and row lock, gets it when that transaction
commits.

The cancel writes `metadata["shipment_cancel_pending"]`
(`SHIPMENT_CANCEL_PENDING_FLAG`, `src/order/lifecycle/shipment_cancel.py`) in the same save, and
the courier's answer is merged into the order's metadata under its row lock,
with the flag removed in the same write. A worker that stops between the commit
and the courier leaves the flag, and the beat task
`order.tasks.finish_pending_shipment_cancels` (every
`ORDER_SHIPMENT_CANCEL_SWEEP_EVERY_MINUTES`, suspended stores included) asks the
courier for every canceled order whose flag is older than
`ORDER_SHIPMENT_CANCEL_SWEEP_AFTER_SECONDS`. A carrier already working on the
shipment (`CarrierBusyError`: a cancel in flight, a creation still settling) has
given no answer, so nothing is recorded and the flag stays for a later run. The
admin cancel action says how long that can take (`shipment_cancel_wait_minutes`).
A courier that gives no answer (`CarrierUnavailableError`: unreachable, timed
out, HTTP 5xx, an auth-layer rejection, missing credentials) has not answered
either. The flag stays, the attempt is counted in
`metadata["shipment_cancel_unanswered"]` (`since`, `attempts`, `last_error`),
and later sweep runs ask again until `ORDER_SHIPMENT_CANCEL_RETRY_HOURS`
(env, default 24; 0 asks once) after the cancel. After that, the last failure
is recorded like a refusal, below. Staff are told at once, in one history note
and the admin action's warning, that the parcel is still live and can be
collected meanwhile, so they call the courier if it must not ship. In a run, a
courier that gave no answer is not asked about its other orders (they wait for
a later run), so an outage costs one timeout per courier per run. The run's limit counts courier calls, not
orders looked at, so one courier's backlog never holds up another's cancels.
The customer cancel is unchanged: it asks first, as above. A
dead-shipment cancel does not ask: the shipment is already canceled
([Shipping](/flows/shipping)). A customer cancel, which already asked, writes the
`shipment_cancel` breadcrumb on the metadata before the save so the
cascade skips. A carrier refusal (a plain `CarrierError`) is the answer at
once and never stops the cancel: it is logged, kept in `metadata["cancellation"]["shipment_cancel"]["error"]`,
left as a staff-only `OrderHistory` NOTE (the order is canceled but the
parcel may still be delivered), and the admin **Cancel selected orders and
restore stock** action shows it as an error message.

#### `canBeCanceled`

The order list and detail serialize `can_be_canceled` from
`Order.can_be_canceled_by_customer`: the status rule AND
`ShippingService.can_cancel_shipment(order)`. The second half reads local
rows only, never the carrier: `AcsVoucherRepairs.can_cancel_voucher` (false once
the voucher is on a pickup list) and `BoxNowCancellation.can_cancel_shipment`
(false once a parcel with a `parcel_id` is past `NEW`), the same guards the
carriers apply before they call the courier. A `True` is not a promise;
the cancel still asks the courier. Staff and system cancels keep
`Order.can_be_canceled`, the status rule alone. `OrderQuerySet.for_list()`
includes `with_shipments()`, so the list reads the flag without a query
per order. There is no `canBeCanceled` list filter: a status-only filter
beside a carrier-aware field listed orders whose own flag said no.

### Refunds

Every refund, made in the admin, by a cancel or in a provider's dashboard,
ends the same way: a REFUND row on the payment ledger, or value written
back onto the order's gift cards and points, and `payment_status` derived
from both. The exhaustive reference is §7.2 in [refunds](/django/reference/order/refunds)
and §7.3 in [the payment ledger](/django/reference/order/payment-ledger).

#### The payment ledger

`PaymentTransaction` (`src/order/models/payment_transaction.py`) is the only
record of money a provider or a courier moved for an order. It is
append-only, like `GiftCardTransaction`: a row is never updated, and the
foreign key to the order is `PROTECT`. Rows are written only through
`src/order/payments/ledger_entries.py: LedgerEntries`, and every writer holds the order
row lock.

| Column | Meaning |
|---|---|
| `kind` | From `src/order/enum/payment_transaction.py: PaymentTransactionKind`: `CHARGE` (a provider captured money), `COD_COLLECTION` (a courier collected cash), `OFFLINE_COLLECTION` (stored as `OFFLINE`: a staff member confirmed a bank transfer arrived), `REFUND` (a provider paid it back, or the merchant paid cash or a transfer back), `CHARGEBACK` (a lost dispute took it back, written when the dispute closes) and `REFUND_REVERSAL` (a refund the ledger counted that the provider later reported failed) |
| `amount` | Always positive; the kind gives the direction |
| `provider` | `stripe`, `viva_wallet`, `acs_cod`, `boxnow_cod`, `bank_transfer` on an OFFLINE_COLLECTION (keyed on the bank's reference, so one transfer cannot pay two orders), or `manual` on a REFUND the merchant paid back |
| `provider_reference` | The provider's own id for the movement: PaymentIntent, Viva transaction, refund id, voucher or parcel. A Stripe refund, whoever made it, is keyed on its refund id (`re_...`) |
| `charge` | On a REFUND, CHARGEBACK or REFUND_REVERSAL, the payment it acts on; null otherwise. A check constraint enforces both |
| `description` | The reason given for a refund |

`UNIQUE (provider, provider_reference, kind)`
(`unique_payment_transaction_reference`) is every writer's idempotency: a
delivery the provider repeats records nothing the second time, and the
`record_*` methods say so by returning `created=False`.

| Kind | Writers |
|---|---|
| CHARGE | `PaymentSettlementService.handle_payment_succeeded` (the event's `amount_received`), `handle_stripe_checkout_completed` (`amount_total`), `viva_settlement.handle_payment_created` (the verified amount); each books it through `settle_paid`, and `LedgerEntries.ensure_charge`, which reads a capture the ledger lacks from the provider once, when a refund first needs it |
| COD_COLLECTION | `OfflineSettlementService.settle_cod_payment` (`src/order/payments/offline_settlement.py`), in the same atomic step as the payment status (see [Shipping](/flows/shipping)); a courier's own proof reaches it through `record_collected_cash`, and staff's word for a courier company the platform does not talk to through `confirm_offline_payment` (provider `other_courier`, keyed on the order and its parcel's number, only on a DELIVERED or COMPLETED order that `why_not_confirmed` lets through) |
| OFFLINE_COLLECTION | `OfflineSettlementService.confirm_offline_payment`, the admin's **Confirm payment received** detail action (`src/order/admin/order_payment_actions.py`, offered by `has_confirm_payment_permission`) of a PENDING `PaySettlement.OFFLINE_TRANSFER` order, through `LedgerEntries.record_offline_collection`. Under the order lock it refuses an online order, a payment not PENDING, an empty reference and an amount other than `amount_due`; it writes the row, marks the order paid, adds an `OrderHistory` entry and an admin log entry, and moves PENDING to PROCESSING |
| REFUND | `RefundService.refund_order` (step 3 through `RefundBooking.book_share`, which the reconciliation and the admin's **Record refund outcome** also use), `handle_stripe_refund_made` and `viva._handle_reversal_created`, through `LedgerEntries.record_refund`; cash or a confirmed transfer the merchant paid back through `LedgerEntries.record_cod_refund` (`is_cash_collection` covers both) |
| REFUND_REVERSAL | `handle_stripe_refund_failed` (`refund.failed`, `refund.updated`, `charge.refund.updated`), through `LedgerEntries.record_refund_reversal` |
| CHARGEBACK | `LedgerEntries.record_chargeback`, from `handle_stripe_dispute_closed` (a lost dispute) and `viva._record_viva_chargeback` (a 1797 of a Refund Claimed type, or a lost-dispute status) |

What the order paid with gift cards and loyalty points is not on this
ledger. `StoredValues.stored_value` reads it from the gift-card ledger
(the order's REDEEM total less its REFUND_CREDIT total; `GiftCardService.credit_refund` splits a credit between the cards) and the points ledger (REDEEM less
positive ADJUST rows, valued in proportion to the order's loyalty
discount), never from a counter.

**One function decides the payment status after a refund.**
`PaymentLedger.refund_status`: COMPLETED when nothing is refunded (net of
reversals) and no stored value went back; REFUNDED once refunds plus
chargebacks cover what was received **and** the stored value is back;
PARTIALLY_REFUNDED between. `record_refund`, `record_refund_reversal` and
`RefundPayout._return_stored_value` write it in the same step as their
rows, so no path decides it for itself. What can still be refunded through
a provider (`PaymentLedger.refundable`) is computed payment by payment,
from the receipt rows (CHARGE, COD_COLLECTION and OFFLINE_COLLECTION, `_RECEIPT_KINDS`), less what refunds and chargebacks took
and what live refund attempts hold; `stored_value_refundable` is what can
still go back onto gift cards and points; `refundable_value` is both.
`refund_open` adds the order paid through a registered provider whose
capture the ledger never recorded, and any order with a live (`PENDING`)
refund attempt of either kind, even one that holds everything that was
left, without a provider call, so it is cheap enough to decide whether the
admin draws the **Return and refund** button (where such an attempt is
retried or pointed to **Record refund outcome**) and whether the order may
be closed as REFUNDED; `RefundOutstandingError` then reports the refundable
value plus what the live attempts hold.
`Order.amount_due` is what the customer owes and is never consulted for a
refund; `Order.remaining_amount` is 0 once the payment is settled, so a
refund never creates an amount owed (`src/order/models/order.py`).

Orders paid before the ledger existed were backfilled from what their rows
prove (`src/order/migrations/0067_backfill_payment_transactions.py`); §7.3 in
[the payment ledger page](/django/reference/order/payment-ledger) lists what the backfill
could not reconstruct.

#### Refund paths

| Path | Effect |
|---|---|
| The staff **Return and refund** detail action (`src/order/admin/order_payment_actions.py: OrderPaymentActionsMixin.refund_payment`, form `ReturnOrderForm`) | Offered wherever `PaymentLedger.refund_open` holds, whatever the order's status, to staff with the order's change permission (`has_refund_permission`); a CANCELED order whose automatic refund was declined is refunded here too. The staff member picks units per order line and the shipping (a [refund by lines](#refund-by-lines)), or a **Goodwill amount** instead (a bare `amount`, never both), a `RefundReason` and a note; the amount help text says how the remaining value splits between the provider and the gift cards and points. A **How it was paid back** field appears only while collected cash is left, and is required when the plan reaches it and the request does not resume a claim (`RefundResume.resumes_a_refund`). It reports one of three outcomes (all of it, part and the rest declined, nothing) and writes an admin log entry whenever value moved, because a staff identity lives in the platform schema and cannot be a foreign key on the tenant's rows. It never changes the order status, and changes the stock only through its restock switch, after a complete refund (`src/order/admin/order_helpers.py: OrderAdminHelpers._restock`) |
| A cancel (`cancel_order` → `_refund_canceled_order`) | After the cancel has committed, `refund_order(amount=None)`: everything still refundable, for an order with a `payment_id` and a pay way that is paid or still holds refundable money. A refusal before any provider call (a dispute open, nothing left, no credentials) is written to the order's history in plain words and returned as `refund_info["refunded"] = False`; `refund_info["dispute_open"]` says the refund waits for the dispute |
| The admin's `mark_as_canceled` bulk action | The same path. It calls `cancel_order(order, customer_initiated=False)` with no `refund_payment` argument, and the parameter **defaults to `True`**, so bulk-cancelling a paid order does refund it |
| `POST /api/v1/order-items/{id}/restock` (`src/order/views/item.py: restock`) and the **Restock returned items** detail action (`src/order/admin/order_status_actions.py: OrderStatusActionsMixin.restock_returned`, `RestockReturnedForm`) | Staff only, on a DELIVERED, COMPLETED or RETURNED order (`RETURN_HANDLING_STATUSES`). Puts returned units back in stock and records them on the line (`refunded_quantity`, `is_refunded`), both through `OrderItem.refund` (`src/order/models/item.py`), which the return dialog's restock switch calls too; when a reason is given, it is appended to `OrderItem.notes` (`Restock reason: <reason>`) under the line's row lock on every path. A refused restock answers 400 (logged at INFO) and an unexpected failure is a logged 500. It **moves no money**: a line's snapshot price is not what the customer paid for it (tax, shared discounts, shipping), so money is decided at order level |
| Stripe `refund.created` / `refund.updated` (`src/order/webhooks/stripe/refunds.py: handle_stripe_refund_made`) | One REFUND per Stripe refund id (`re_...`), the key the in-app refund, the reconciliation lookup and `refund.failed` all use, so a refund is one row however it arrives. Whether it counts is read from Stripe's current state (`StripePaymentProvider.retrieve_refund`), never from the event: `succeeded` and `pending` book (`_ACCEPTED_REFUND_STATUSES`), anything else books nothing. A refund carrying our attempt key in `metadata.refund_attempt` settles exactly that attempt (`RefundAttempt.objects.with_provider_key`); one without it (a dashboard refund) settles the PENDING attempt of the same charge and amount, whatever its age, or is booked as a refund nobody claimed. A refund of a payment the ledger does not hold yet raises, so Stripe redelivers it. A Stripe error on the read propagates for the same reason |
| Stripe `charge.refunded` (`handle_stripe_charge_refunded`) | Books no order refund: its cumulative `amount_refunded` names no refund. It only voids a purchased gift card once the refunds reach the purchase amount |
| Stripe `refund.failed` and its siblings (`handle_stripe_refund_failed`) | Acts only on a refund Stripe NOW reports `failed` or `canceled` (`retrieve_refund`). One REFUND_REVERSAL keyed on the refund id, capped at what the ledger holds as refunded on that charge; `payment_status` derived again; a staff NOTE and the `ops.refund_failed` operational email (the store's switch). The refund's allocation is scaled down by everything reversed (`credit_allocation.reversals.free_reversed`): a credit not issued yet is issued for what stands, one already issued stays and is listed by the store dashboard until an accountant cancels it, and a refund the receipt was netted by leaves the receipt understated (see [Credit allocation](#credit-allocation)). The customer email, the gift-card credit and the points released stand |
| Viva event 1797 (`src/order/webhooks/viva/reversals.py: _handle_reversal_created`) | A refund made anywhere, the Viva dashboard included; see below |

**`refund_order(order, amount=None, reason="", *, repayment_reference="", lines=(), include_shipping=False, reason_code="", retry_request_id=None)`**
(`src/order/refunds/service.py: RefundService.refund_order`) runs in three steps, so that **no transaction is
open while a provider answers**: every connection kills a session idle in
a transaction after ten seconds (`idle_in_transaction_session_timeout`), and
a refund made at the provider and rolled back here is money lost to the
books.

1. **Claim** (`src/order/refunds/claim.py: RefundClaim._claim_refund`, under the order row lock, committed). It
   refuses, as a `PaymentError` and before any provider call, an amount
   that is not positive or exceeds `refundable_value`, an order with
   nothing left, a dispute that is open (`DisputeOpenError`), cash shares
   without a `repayment_reference` or with one already booked. A request
   that repeats a live attempt (the same amount, or everything once the
   live attempts hold everything) resumes it instead (`RefundResume._attempts_to_resume`)
   under the attempt's key, which both Stripe and Viva honour; the repeat of
   an **overdue** attempt (`RefundAttempt.is_overdue`, below) is refused,
   because the provider may have forgotten its key. A resumed call that never
   left (`not_sent`) keeps the attempt pending (`_unsent_on_resume`). Otherwise the value is split: **the provider is
   paid back first**, payment by payment, oldest first
   (`PaymentLedger.plan_refund`), one `RefundAttempt` of kind `PROVIDER`
   per share, and only the excess becomes one `RefundAttempt` of kind
   `STORED_VALUE` (`src/order/models/refund_attempt.py`). A `PENDING` attempt,
   whatever its age, holds its amount back (`RefundAttempt.objects.live()`),
   so a second refund cannot take the same money; only a settled or declined
   attempt lets go. Before any attempt is written, `credit_allocation.allocation.allocate_order`
   decides the order's older unallocated sources, and the claim is refused
   while one stays undecided. The new attempts are then allocated over the
   receipt's VAT rates (`RefundClaimAllocation._allocate_claim`): for a bare amount,
   the duplicate-payment excess first, which owes no credit, the rest pro rata
   over the headroom; for a refund by lines, the lines' own pieces
   (`RefundClaimAllocation._allocate_lines_claim`, see [Refund by lines](#refund-by-lines)). A claim
   that would take excess a still-PENDING claim holds, or that the headroom
   cannot hold, is refused before any provider call (see
   [Credit allocation](#credit-allocation)).
2. **Call** the provider for each provider share with
   `idempotency_key=f"refund-{attempt.idempotency_key}"` and no
   transaction open (`src/order/refunds/payout.py: RefundPayout._make_refund`). A refusal marks the attempt
   `DECLINED` and frees its amount; an unknown outcome (a timeout, a
   dropped connection, a 5xx, Viva accepting without a `TransactionId`)
   keeps it `PENDING` and writes a staff NOTE saying the refund may have
   been made; see [Unknown outcomes](#unknown-outcomes) for what resolves
   it. Stripe's `refund_payment` writes the attempt's key into the refund's
   `metadata` (`refund_attempt`), which is how the webhook and the lookup
   find the attempt a refund was made for. The shares after a declined one are never called and are
   released, and the stored-value share runs only when every provider share
   was made.
3. **Record**, under the lock again: `record_refund` (or `record_cod_refund`
   for cash) writes the REFUND row and settles the attempt; `_make_refund`
   then signals `order_refunded` for a row it created. This step is `src/order/refunds/booking.py: RefundBooking.book_share`, which re-reads the
   attempt under the lock and books only for one still `PENDING`. A webhook
   that booked the refund while the call was in flight has already settled
   the attempt (the attempt its metadata key names, or for a refund without
   one the `PENDING` attempt of the same charge and amount, whatever its
   age), so step 3 books and signals nothing; a refund the provider made
   for an attempt staff declined meanwhile is booked as a refund nobody
   claimed and never revives the attempt. The stored-value share is
   `_return_stored_value`, one transaction under the order lock: it reads
   what is still owed from the gift-card and points ledgers, splits the
   amount between cards and points in proportion to what each has not got
   back (`GiftCardService.credit_refund(order, amount, refund_attempt=...)`,
   `LoyaltyService.restore_spent_points`), settles the attempt, derives
   `payment_status` and sends `order_stored_value_returned`. The last
   refund returns exactly what is left, so nothing is lost to rounding.

It returns a `RefundResult`: `refunded` (the provider money that moved),
`stored` (the value put back onto gift cards and points), `refund_ids` and
`declined` (the provider's answer for the share it did not make, `None`
when every share was), with `complete`, `value_returned` and
`paid_something` as the questions callers ask. `declined["error"]` can
carry raw provider text, so it goes to logs and staff screens, never to a
customer. An order whose capture the ledger never recorded is read from the
provider once (`LedgerEntries.ensure_charge`); a capture the provider
cannot confirm refuses the refund with a staff NOTE.

Stripe answers `succeeded` for a partial refund as for a full one, so a
provider's refund status never decides the payment status; the ledger's
sums do. `succeeded` and `pending` are recorded
(`StripePaymentProvider._ACCEPTED_REFUND_STATUSES`); any other status is a
refusal, which records nothing and leaves Stripe's refund id and status in
the NOTE (`Refund via <provider> was not processed: …`). Stripe amounts
are integers in the currency's own smallest unit and go through
`src/order/payments/provider.py: money_from_minor_units`.

**Viva 1797.** The event's `TransactionId` is the refund, a transaction
of its own; `ParentId` names the payment it reverses.
`_verify_viva_reversal` reads everything from Retrieve Transaction, never
from the unauthenticated body: the transaction must carry one of the
order's issued order codes, have status `F`, a refund or void type
(`VIVA_REFUND_TRANSACTION_TYPE_IDS`) or a Refund Claimed type
(`VIVA_REFUND_CLAIMED_TRANSACTION_TYPE_IDS`), and a negative amount, whose
absolute value is the amount. A Refund Claimed type is the cardholder's
bank taking the money back, so it is booked as a CHARGEBACK
(`_record_viva_chargeback`), not a REFUND. An unreadable answer raises, so Viva retries and the
multi-tenant candidate loop moves on. The refund is attached to the
order's own CHARGE row whose reference is `ParentId`: `ParentId` can only
refuse, never grant. `record_refund` keys the REFUND on the refund
transaction id, so the 1797 Viva sends for a refund `refund_order` made,
and every redelivery, changes nothing, and it settles the live attempt
that made it. `VivaWebhookEvent.outcome` records `skipped` for every
refusal and `processed` for a booked refund. The tenant's Viva account
must have the *Transaction Reversal Created* webhook subscribed, or no
dashboard refund reaches the order (see [Onboarding](/operator/onboarding)).

**The `order_refunded` contract** (`src/order/signals/__init__.py`): it is sent
once per REFUND row the ledger took and always carries `amount`, a `Money`
holding what this refund paid back, and `refund`, that row. The receivers
that use them declare them as required arguments, so a sender that leaves
one out raises. The history row, the toast, the Meta `Refund` event and the
retail credit reconciliation fire on every refund. The email is one per
refund: `handle_order_refunded` queues `send_refund_confirmation_email(refund.pk)`
on commit, and the task claims the refund before it sends by inserting a
`RefundNotification` (`src/order/models/refund_notification.py`, one-to-one
with the REFUND row). It states the amount refunded and, for a partial
refund, what remains. A value that went back onto gift cards and points has
no REFUND row: it sends `order_stored_value_returned`, whose receivers write
a staff history NOTE, dispatch the credit reconciliation and, on REFUNDED,
the loyalty reversal; no email and no toast.

**Loyalty.** The points the order **earned** are reversed once, all or
nothing, when the order is canceled, reaches REFUNDED (through either
signal), is marked REFUNDED, or a lost dispute completes the return
(`order_charged_back`, once `PaymentLedger.fully_returned` holds;
`src/loyalty/signals.py`). The spent points are not restored on a
charged-back order. A partial refund
reverses none of them. `LoyaltyService.reverse_order_points` restores the
spent points a refund has not restored yet, then takes the earning back:
with `LOYALTY_REFUND_ALLOWS_NEGATIVE_BALANCE` on (the default) the whole
earning, even below zero, and a negative balance refuses every redemption
until later earnings pay it off; off, clamped at zero. See
[Loyalty](/flows/loyalty).

`Order.status` is never moved by a refund. The table only reaches REFUNDED
from RETURNED, and that move is refused with `RefundOutstandingError`
while `PaymentLedger.refund_open` holds (`update_order_status`): the status
drives the loyalty reversal and a "refund processed" status email, which
must not go out with money still held.

**Closed but still paid.** A cancel whose refund was refused or
declined leaves the order CANCELED with its payment COMPLETED, or
PARTIALLY_REFUNDED part-way, and the reason in a staff NOTE. Money that comes
after an order closed unpaid is owed back too: a late online payment, and the
cash of a courier's payout, for which the payment stays CANCELED and
`Order.overcharged_at` is set. The order list's **Refund** filter, value "Closed
but still paid" (`src/order/admin/order_filters.py: RefundOwedFilter`, `OrderQuerySet.refund_owed`), lists
exactly those orders, and the staff **Return and refund** action refunds them.

**The customer kept the goods.** When the cash came because the sale did happen,
staff put it back instead (`src/order/lifecycle/kept_goods.py:
customer_kept_the_goods`): in one transaction the order is DELIVERED and paid,
a receipt that was credited or canceled gives way to a new one
(`Invoice.superseded_at`), the turnover takes the sale in again at
`Order.sale_restored_at`, and restocked units that the customer kept leave the
stock (staff say how many came back where no refund by lines names them). A store that
issues by hand finds the order through `receipt_rules.sales_without_receipt`.
The step waits while a cancel in myDATA has no answer
(`mydata_cancel_unanswered_at`), which `order.tasks.decide_unanswered_cancel` finds
out, or leaves to staff once AADE did not list the
document, or refused the store's credentials, for `MYDATA_CANCEL_ASK_HOURS`
(`cancel_held_for_staff_at`). So does everything else that credits, sends or hands
over that document: one question goes before each
(`src/order/accounting/open_cancel.py: why_wait`), and what waited goes on once the
document stands. The step is the one way back from RETURNED or CANCELED. The cases
and the law's words are in
[the reference's "kept goods"](/django/reference/order/kept-goods).

#### Refund by lines

A refund names either order lines (and the shipping) or a bare amount, never
both. A refund by lines derives its amount from the figures the order froze
and stores where it sits on the VAT rates as its own allocation rows, so its
retail credit carries exactly the lines' rates: returning one 13% item of a
24%/13% order credits 13% only. A bare amount is a **goodwill refund**,
allocated pro rata over the headroom as before. The full rule set is "Refund
by lines" and "The Return and refund dialog" in §7.2 of
[the refunds page](/django/reference/order/refunds); this is the map.

```mermaid
flowchart TD
  D[Return and refund dialog] -->|lines and<br/>shipping| P[plan_pieces]
  D -->|goodwill<br/>amount| G[pro rata allocation]
  D -->|Retry the<br/>pending refund| R[retry_request_id]
  P --> C[claim under the order lock]
  G --> C
  C -->|a rate short| F["refused, nothing sent<br/>(a waiting refusal while<br/>a PENDING claim holds it)"]
  C -->|fits| S[pieces stored<br/>per share]
  S --> K[provider call, record]
  R --> K
  K -->|complete and<br/>restock ticked| X[restock the same units]
```

1. **Pieces** (`src/order/refunds/refund_lines.py: plan_pieces`). A goods line is worth
   `price` x `quantity` less its `discount_allocation`
   (`src/order/checkout/discounts.py: discounted_line_gross`) at its own `vat_rate`.
   Units are priced cumulatively (`_units_value`: the first *k* units are
   worth `gross * k / n`, half-up to the cent, the last taking the
   remainder), so a line refunded in steps adds up to exactly its value.
   Shipping is split per rate the way `src/order/accounting/taxation.py: order_vat_lines`
   splits it, one piece per rate, and is refundable once. The payment fee is
   not a line option. Each piece is a `credit_allocation.pieces.Piece` (kind, rate,
   gross, line, units).
2. **What a line has had back is value, not units**
   (`refund_lines.held_values`): the sum of its allocation rows of every
   source that holds its value (`CreditAllocation.objects.holding()`:
   settled, or PENDING however old, never declined; no timer), against its
   discounted gross. `covered_units` turns that into the units no longer on
   offer, and the next units are priced from what is left. A declined share
   frees its units at once. `OrderItem.refunded_quantity` is a different
   count: units put back on the shelf. A goodwill refund holds no line.
3. **Points** (`CreditAllocation.points`). A stored-value share keeps only
   its gift-card part as room (`credit_allocation.pieces.scale_pieces`, with
   `StoredValues.split_stored_value`) and the points part in `points`: never
   room, never credit, never read by `headroom`, `counting()` or the credit
   documents, but counted by `holding()`, so a line refunded in full partly
   in points is never offered again. Settling the share scales the points to
   what came back (`credit_allocation.records.scale_points`).
4. **The claim** (`RefundClaim._claim_refund` → `RefundClaimAllocation._allocate_lines_claim`).
   Under the order lock the lines are locked in pk order and the pieces are
   laid over the refund's shares in order, the provider's charges first, then
   gift cards and points (`credit_allocation.pieces.split_over_shares`), and stored
   with each share (`credit_allocation.records.store`) before any provider is called.
   Every share of the request carries the same `RefundAttempt.request_id`.
5. **Per-rate room.** Every rate of the pieces must fit its own headroom
   (`credit_allocation.pieces.by_rate`, `first_short_rate`). A short rate is refused
   with "The receipt of this order holds only … at …% VAT" (a goodwill
   amount can still be made). When only a claim still PENDING keeps the rate
   short (`credit_allocation.blockers.room_blockers`: it would fit with that claim
   released), the refusal is the waiting one instead
   (`RefundClaimAllocation._waiting_error`, "Another refund of this order is waiting
   for … to be settled"), naming only the claims that block; a goodwill
   amount gets the same waiting refusal.
6. **No duplicate payment out of lines.** The lines are goods, owed in full
   at their own rates, so the share is all goods (`goods_claimed` equals its
   amount), `Overcharge.refundable_excess` is left where it was, and the
   duplicate stays refundable as a bare amount.
7. **Retry** (`retry_request_id`). A request by lines is always planned
   fresh; it never matches a live attempt by amount (`_resumable` excludes
   shares with a `request_id`). The dialog offers **Retry the pending
   refund** for the newest request with a live PENDING share
   (`refund_lines.pending_request`); the retry calls only those shares again
   under their own idempotency keys (`_pending_request_shares`) and claims
   nothing else. `RefundResume.unresumable_reason` is the one rule for both
   the locked path (`_require_resumable`) and the dialog, which disables the
   switch and shows the reason: a PENDING cash share or an overdue attempt. A settled or declined share of the request never
   blocks it. `RefundResume.resumes_a_refund` answers the same question
   without the lock, so the dialog asks a retry for no cash reference.
8. **Reasons** (`src/order/models/refund_attempt.py: RefundReason`, stored in
   `RefundAttempt.reason_code`; `reason` is the note). The ledger and the
   history show `"<label>: <note>"` in the staff member's language
   (`RefundService.reason_text`). Older refunds keep their free text and an
   empty `reason_code`.
9. **Restock** (`OrderAdminHelpers._restock`, `OrderItem.refund`). The dialog's
   switch restocks the same units only when the refund was complete
   (`RefundResult.complete` and `paid_something`); otherwise it warns. A line
   worth nothing (a free gift) refunds no money and can be returned for the
   shelf alone with the switch on; without it the form refuses. A retry
   cannot restock.

The dialog (`ReturnOrderForm`) quotes the lines once, at submit
(`requested_amount`); a refund that lands meanwhile changes their value, and
the service then refuses with a `PaymentError`, never a server error. The
line help text shows units left, the value left on the whole line and its
rate, not a per-unit price.

`RefundAttempt.reason_code`, `request_id` and `CreditAllocation.points` were
added by `src/order/migrations/0105_refund_reason_request_and_points.py`, additive
only.

#### Unknown outcomes

A provider attempt still `PENDING` after `REFUND_RECONCILE_AFTER_MINUTES`
(`src/settings/domain.py`, an env setting, default 60; it must stay under the 24 hours
Stripe remembers an idempotency key) is **overdue**
(`src/order/models/refund_attempt.py: reconcile_after`,
`RefundAttempt.objects.overdue()`, `RefundAttempt.is_overdue`). The window
only decides when the answer is looked for: it never frees the money, and an
overdue attempt is never sent to the provider again. Three things resolve a
`PENDING` attempt, each through the paths a refund made in one go takes
(`RefundBooking.book_share` settles; a `DECLINED` status frees the amount and
the allocation):

1. **The provider's webhook**: `refund.created` / `refund.updated` or Viva
   1797, through `LedgerEntries.record_refund`.
2. **The hourly lookup**: beat entry `reconcile-pending-refunds` →
   `tenant.tasks.fanout_reconcile_pending_refunds` (suspended stores
   included) → `order.tasks.reconcile_pending_refunds` →
   `src/order/refunds/refund_reconciliation.py: reconcile_overdue`, which asks
   `PaymentProvider.find_refunds` for each overdue attempt (`src/order/payments/provider.py`, implemented in `stripe_provider.py` and `viva_provider.py`).
   **Stripe** lists the PaymentIntent's refunds (the list call filters by
   `payment_intent`, not by metadata) and keeps the one whose
   `metadata.refund_attempt` is the attempt's `provider_key`: `succeeded`
   and `pending` settle, `failed` and `canceled` decline, `requires_action`
   decides nothing. **Viva** lists `GET /api/transactions/?ordercode=`
   (Basic auth) for each of the order's codes (`order_viva_codes` in `src/order/payments/viva_provider.py`)
   and keeps the children of the payment (`ParentId`) of a refund or void
   `TransactionTypeId` (`VIVA_REFUND_TRANSACTION_TYPE_IDS`) for exactly the
   attempt's amount: `StatusId` `F` settles, `E` declines. A Viva refund
   names no attempt (`refunds_carry_attempt` is False), so one the ledger
   already holds is not given to a second attempt. Only one candidate for
   exactly the amount decides; none, several, an unreadable provider, a
   missing credential or a cash share (no provider) leave the attempt
   `PENDING`. An attempt that raises is logged and counted unresolved, and
   the rest go on.
3. **Staff**: the order's **Record refund outcome** detail action
   (`src/order/admin/order_payment_actions.py: OrderPaymentActionsMixin.record_refund_outcome`,
   `RecordRefundOutcomeForm`), offered only while an attempt of the order is
   overdue (`has_record_refund_outcome_permission`), calls
   `refund_reconciliation.record_outcome`. It refuses an attempt that is not
   overdue. "Made" needs a reference: on a provider charge the provider must
   confirm it (`PaymentProvider.confirm_refund`: Stripe retrieves the refund
   and checks its PaymentIntent, amount and status; Viva finds it among the
   payment's refunds, ignoring case) and it is booked under the provider's
   spelling; a refund the provider cannot find or reports failed is refused,
   and so is a reference already on the ledger (compared ignoring case). On
   a cash share the reference is the repayment reference. "Not made"
   declines the attempt. Both write an `OrderHistory` note with the user;
   the admin also writes a `LogEntry`.

A `STORED_VALUE` attempt is never overdue: no provider is involved, and
repeating the refund of the same amount resumes it (`_attempts_to_resume`);
the stored-value share of a refund by lines is resumed by the retry of its
request instead (`retry_request_id`, see [Refund by lines](#refund-by-lines)).
One older than the window is **stalled** (`RefundAttempt.objects.stalled()`).
The store dashboard lists both kinds (`src/admin/dashboard/store/alerts.py:
StoreAlerts._unknown_refunds`, "Refunds with an unknown outcome", and
`_unfinished_returns`, "Gift card and points refunds left unfinished"; both
need `order.change_order`).

#### Credit allocation

A retail credit (myDATA 11.4) must credit exactly the VAT rates its refund
belongs to, and AADE cannot check it against the receipt, so the split is
**stored when the money is claimed, booked or decided**, under the order
lock, and the credit is issued from it alone
(`src/order/accounting/credit_documents.py: credit_breakdown(..., allocation)`). The order
in which credits are issued can no longer change one. The full rule set, with
every edge case, is the "VAT split" part of the credit documents section in
[the VAT split page](/django/reference/order/fiscal-credit-vat-split); the invariants are
replayed by `tests/integration/order/credit_allocation/test_invariants.py`.

- **The rows.** `CreditAllocation` (`src/order/models/credit_allocation.py`,
  migration `0102_credit_allocation`): one row per VAT rate per source, gross.
  Exactly one source column is set (a check constraint): `refund_attempt` (a
  share of `refund_order`, allocated in `_claim_refund`), `refund` (a booked
  refund no attempt claimed, allocated in `LedgerEntries.record_refund`) or
  `decision` (a goods-returned `ChargebackDecision`, allocated in
  `decide_chargebacks`). `moved_at` is when the money moved, empty while in
  flight. The source's first row also carries `goods_claimed`, `uncovered`,
  `understated` and the two `*_acknowledged_at` stamps. A refund by lines
  writes one row per piece instead (`item`, `kind` goods or shipping,
  `rate`, `quantity`, and `points` for the part that went back as points;
  see [Refund by lines](#refund-by-lines)). `counting()` is the rows that
  hold room; `holding()` adds the points-only rows of a refund by lines,
  which hold a line's value but no room.
- **Decided or undecided.** A source with no row is undecided: it owes
  nothing yet and is never credited. A row of amount zero says it owes
  nothing (a duplicate payment given back, a share reversed in full, nothing
  taxable, no room left).
- **Headroom is a plain sum** (`credit_allocation.room.headroom`): the receipt's
  gross per rate (the order's VAT lines before a receipt exists), less the
  allocations of every source not declined whose money moves at or after the
  receipt row (an in-flight claim counts), less the credits issued, each
  counted by its own `vat_breakdown`.
- **The duplicate-payment excess goes first and owes no credit**
  (`Overcharge.refundable_excess`, `excess_held`): what the ledger holds
  above what the order is still for (`calculate_order_total_amount()` less
  `Overcharge.goods_returned`), capped at what the provider still holds
  (captures less refunds less every dispute). It is read at the source's own
  moment: a claimed refund when it was made, a refund nobody claimed at its
  ledger row.
- **A PENDING claim holds.** When releasing every `PENDING` claim would give
  a source more room or more excess than it gets now, the source stays
  undecided (`allocate_source` returns `False`). `credit_allocation.allocation.allocate_order`
  decides oldest first and stops at the first undecided source. While one
  remains, the receipt is deferred (`src/order/accounting/receipt_rules.py: ReceiptDeferred`,
  `metadata["receipt_deferred"]`, the dashboard's "Receipts waiting for a
  refund"), the settlement credit of a closed order waits, and a new claim
  is refused naming the claims that block (`blocking_claims`,
  `excess_holders`, `describe_blockers`). The admin's **Issue receipt
  (myDATA)** says the receipt is deferred instead of scheduling it.
- **Chargebacks.** A lost dispute never moves the excess: `held` does not take
  it off and `goods_returned` ignores decisions, so a goods-kept chargeback
  is a loss, never credited, and never eats a duplicate payment. A
  goods-returned one is a credit source at its decision, capped to the
  headroom. The settlement credit waits until every chargeback of the order
  is decided. `Overcharge.overcharge_held`, behind `Order.overcharged_at`,
  is a different figure: it counts what disputes took and the goods of a
  returned chargeback.
- **Points owe no credit** (they are a discount the receipt never held;
  `StoredValues.split_stored_value`); value returned onto a gift card does.
- **Money past the receipt** is kept as `uncovered`, noted on the order and
  listed on the store dashboard ("Refunded money beyond the receipt",
  `credit_allocation.blockers.beyond_receipt_orders`), and the order list's
  **Refund books** filter (`BooksFilter`, `books=beyond_receipt`) finds it.
- **Reversals.** `credit_allocation.reversals.free_reversed` scales the refund's
  allocation by everything reversed (the duplicate part first, then the
  uncovered part, then room), so a credit not issued yet is for what stands.
  A credit already issued stands and is listed ("A refunded credit document
  was reversed", `reversed_credits`, needs `order.view_retailcredit`) until
  it is cancelled in myDATA. A refund the receipt was netted by leaves the
  receipt short (`understated`, "Receipts short of goods the customer
  kept", `understated_orders`).
- **Acknowledging.** The order action **Acknowledge receipt differences**
  (`OrderPaymentActionsMixin.acknowledge_uncovered` → `credit_allocation.blockers.acknowledge_uncovered`)
  stamps `uncovered_acknowledged_at` and `understated_acknowledged_at`, each
  on its own, and writes who to the order's history.
- **The backfill.** Beat entry `allocate-credit-sources`, every five minutes
  → `tenant.tasks.fanout_allocate_credit_sources` (suspended stores included)
  → `order.tasks.allocate_credit_sources` →
  `src/order/accounting/credit_allocation_backfill.py: backfill_credit_allocations`, which
  runs `allocate_order` for every order with a source that owes a credit and
  has no allocation, requests the credit documents of orders with a receipt,
  and issues the receipt of a deferred order once nothing is undecided. So a
  source that waited for a claim is decided within five minutes of the claim
  resolving, whichever path resolved it.

### VAT on an order

Every order line stores the VAT rate it was sold at
(`src/order/models/item.py: OrderItem.vat_rate`). Both checkout paths pass the
rate the cart priced the line with, and `OrderItem.save()` snapshots the
product's current rate for any other writer; lines older than the column
were backfilled from their product (`src/order/migrations/0065_backfill_orderitem_vat_rate.py`).
Every product has a rate: `Product.vat` is NOT NULL in the database and
`on_delete=PROTECT` (`src/product/models/product.py`), so no line is ever
snapshotted from a missing rate and there is no 0% fallback anywhere on the
path. Nothing reads `product.vat` for an order again, so editing, re-pointing or
deleting a `Vat` row leaves existing orders' documents alone.

Every line also stores the part of the order's discount it carries
(`src/order/models/item.py: OrderItem.discount_allocation`). A promotion lands
on the lines it covers, not on every line: the engine decides which
promotions hold each cart line and what each takes off it
(`src/promotion/engine/stacking.py: settle`, reported as
`CartDiscountResult.line_discounts`), both checkout paths freeze that on the
order lines (`src/order/checkout/order_fields.py: CheckoutOrderFields._snapshot_line_discounts`), and
the loyalty redemption, being order-wide, is spread over the value left on
every line (`src/order/checkout/discounts.py: spread_by_remaining_value`). One rule
(`src/order/checkout/discounts.py: allocate_capped`, largest remainder to the cent)
serves the cart preview, the checkout quote and order creation. Orders that
predate the column, or were created by the previous release during its
rollout, get the proportional allocation from `heal_discount_allocation`
(`src/order/discount_snapshot.py`, migration `src/order/migrations/0073_backfill_orderitem_discount_allocation.py`
and the `heal_discount_allocation` command); until then the tax documents
refuse the order instead of billing a total the customer never owed.

`src/order/accounting/taxation.py: order_vat_lines` is the one rule. It yields the goods
lines at their snapshotted rates (less the line's discount allocation, read
by `src/order/checkout/discounts.py: discounted_line_gross`), then shipping, then the
payment-method fee. Shipping and the fee take the goods' rate; a basket that
mixes rates splits each charge over the rates in proportion to the value of
the goods charged at each, after their discounts (`_rate_weights`, largest
remainder to the cent; AADE circular Εγκ. 10/1987). Each line is split
into a net rounded half-up and the VAT left of its gross
(`split_gross`), then summed. The invoice (`src/order/accounting/invoicing.py`), its
persisted totals and the myDATA payload (`src/order/accounting/mydata/builder.py`) all
consume those lines, so they agree to the cent, and the cart's VAT figure
rounds the same way. A charge on an order with no goods raises
`ValueError`, which the invoice task, the admin actions and the myDATA
submit each report.

A receipt row, once created, keeps the breakdown and totals it was issued
with, MARK or not: a retry after a failed render and a forced regeneration
reuse them (`src/order/accounting/invoicing.py: _persist_invoice_row`), because a new
receipt is computed net of everything returned before it, at each source's
stored allocation (`refunded_before_receipt`, `_net_of`: provider and cash
refunds net of reversals, value returned onto gift cards, and chargebacks
staff decided came with the goods back; never a duplicate payment given back,
never points) and what is refunded later is credited,
so recomputing would count a later refund twice. Correcting a line's
`vat_rate` therefore changes only a receipt not yet issued. For the same reason the order item
admin offers `vat_rate` for correction only until the order's invoice
carries a MARK; a correction rewrites the order's `OrderVatLine` rows
(`src/order/vat_snapshot.py: write_vat_lines`), which the turnover report reads.
The admin cannot add a line (see below). The full rationale, with the legal references, is in
[section 3.5 of the order records page](/django/reference/order/creation-records#_3-5-vat-on-an-order-orderitem-vat-rate-src-order-accounting-taxation-py).

### A placed order's lines are a record

A line's product, quantity and price decide `amount_due`, the VAT lines
(`OrderVatLine`, written once at checkout by `src/order/vat_snapshot.py`), the
invoice and the stock taken, and nothing recomputes those when a line is
edited. So no surface edits one:

- **The admin.** `OrderItemInline` is read-only with no add or delete;
  `OrderItemAdmin` shows the product, quantity, price and restock counters
  read-only and offers neither add nor delete (staff can still annotate a
  line and correct its `vat_rate`, above). `OrderAdmin.has_add_permission` is
  false, so there is no "Add order": an order is placed by checkout, which
  prices it, takes the stock, reserves the discounts and writes the VAT
  lines. `shipping_price` and `amount_due` are read-only on the order form,
  like the discounts and the gift-card amount (`src/order/admin/order.py`).
- **Nothing deletes an order.** The API has no `DELETE /order/{id}` (405 for
  everyone), the admin no delete, and erasure keeps the row: it clears the
  personal data on it, except the billing details of an order whose invoice was
  issued or is still owed (`src/order/privacy.py`; for the store owner,
  <a href="/admin/customers/data-exports" target="_self">what deletion does</a>).
  An order that is not to go on is canceled.
- **The API.** The staff write routes of `order-items` (`POST`, `PUT`,
  `PATCH`, `DELETE`) were removed; `src/order/urls.py` mounts only `GET` list and
  detail and `POST order-items/{id}/restock`. The one change made to a line
  after checkout is a restock.
- **The snapshot.** `OrderItem.product_name` (the product's name in the
  order's `language_code`, then its parler fallback chain, then any language:
  `src/order/models/item.py: product_name_for`) and `OrderItem.sku` are written
  when the line is created, like `vat_rate`; `save()` fills them for any
  writer that does not, and `bulk_create` callers pass them. The invoice, the
  order emails (the `item.product_name` template variable), the admin, the order-item API
  (`productName`, `sku`) and its `product__name` / `product__sku` filters read
  the snapshot, so renaming or re-coding a product cannot rewrite a receipt,
  an email or a history already issued. The nested `product` object of the
  order API is still the live product (the storefront links to it); a
  consumer that prints a placed line's name reads `productName`. The
  storefront's order detail and checkout success pages do, in every design
  (`app/components/Storefront/Account/OrderDetail.vue`,
  `app/components/Storefront/CheckoutSuccess.vue` and their copies under
  `app/components/variants/webside/`).
- **The rollout.** Both columns are NOT NULL with `db_default=''`
  (`src/order/migrations/0100_order_overcharged_at_and_line_snapshot.py`);
  migration 0101 copies the current product into every existing line. The
  previous release keeps inserting lines with `''` while it still serves, so
  run `manage.py backfill_line_snapshots --all-tenants`
  (`src/order/line_snapshot.py`, idempotent) immediately after the rollout of a
  deploy that ships the columns. Until it has run, such a line prints a blank
  name in its emails and a blank name and SKU on its invoice; nothing falls
  back to the live product.

### An order paid twice

`src/order/payments/overcharge.py: Overcharge.sync_overcharge` runs for every new
ledger row, under the order lock. It sets `Order.overcharged_at` while
`Overcharge.overcharge_held` is positive: what the ledger holds (captured,
less refunded, less charged back) above what the order is still for
(`calculate_order_total_amount()` less the goods already returned, by refunds
and by chargebacks staff decided came back), by more than
`PAYMENT_AMOUNT_TOLERANCE`. It clears it when a refund, a reversal or a
chargeback brings the sums back. The refund that gives the extra back is
judged against a related but different figure, `excess_held`, which owes no
credit document (see [Credit allocation](#credit-allocation)). On
the change from clear to set it logs ERROR, writes a note on the order and
sends the `ops.overcharged` operational email once (`src/order/emails/ops.py`); a
redelivered provider row is not new and never reaches it. Both CHARGE rows
stay, the order keeps its first `payment_id` (`settle_paid`, for
Viva and both Stripe events, stops after booking the second
payment, so there is no second confirmation email), and nothing is refunded
automatically: which payment to give back is a person's call. Staff see the
"Orders paid twice" dashboard row (`src/admin/dashboard/store/widgets.py`), the
order list's **Overcharge** filter (`?overcharged=yes`,
`OrderQuerySet.overcharged`) and the read-only **Overcharged at** field, and
clear the flag by refunding the excess as a goodwill amount with the order's
**Return and refund** action (a refund by lines never takes the excess).

A second Stripe intent is booked through its order binding:
`payment_intent.succeeded` finds the order by `payment_id`, and an intent the
order does not name (a second payment, made through a link the order no
longer records) is found by the binding metadata the server wrote on it
(`PaymentSettlementService._bound_order_uuid`: purpose `order`, this order's uuid, this
tenant), so it is booked and flagged like any second payment. The staff **Return and refund** action plans a refund against the order's payments oldest
first (`PaymentLedger.plan_refund`), so it cannot target the second payment
by itself. The refund and
dispute events find the order through the ledger's CHARGE row for the intent
(`src/order/webhooks/stripe/lookup.py: _locked_order_for_stripe_intent`), so an event on
the second intent reaches the ledger and moves the flag. The full rule is §7.3
of [the payment ledger page](/django/reference/order/payment-ledger).

### Auto-cancel of stuck pending orders

`src/order/tasks/periodic.py: auto_cancel_stuck_pending_orders` runs every 15 minutes
through the tenant fanout (`src/settings/schedule.py`, beat entry
`auto-cancel-stuck-pending-orders`). Both buckets select orders with an
online pay way. The failed-payment bucket also includes orders whose pay
way was deleted.

| Bucket | Selector | Window |
|---|---|---|
| Failed payment | `status=PENDING`, `payment_status=FAILED`, `updated_at` older than the cutoff, and either `pay_way__settlement=online` or no pay way (`src/order/payments/payment_hold.py: expired_failed_payment_orders`) | `ORDER_AUTO_CANCEL_FAILED_PAYMENT_MINUTES`, default 30 |
| Never completed | `status=PENDING`, `payment_status=PENDING`, `pay_way__settlement=online`, and the payment hold over (`src/order/payments/payment_hold.py: expired_unpaid_online_orders`) | `Order.payment_hold_expires_at` (else `created_at` plus `ORDER_ONLINE_PAYMENT_HOLD_MINUTES`, default 30) plus `ORDER_ONLINE_PAYMENT_GRACE_MINUTES`, default 5 |

Staff change the pay way through `src/order/lifecycle/pay_way_change.py`.
Before cancelling, the sweep compares the current payment and pay way under
the order row lock with the `OpenPayment` it read before contacting the
provider (`src/order/payments/provider.py`). If either changed, it skips
the order.

The failed bucket measures the
grace window from `updated_at`, so it runs from the failure, while the
never-completed bucket reads the payment's own expiry. Every path that
opens a payment (the hosted Viva payment order or Stripe Checkout Session,
`OrderViewSet.create_checkout_session`) hands the provider the hold as its
expiry and stores the expiry the provider reports in `Order.payment_hold_expires_at`, so the
stock is released only once the payment can no longer succeed. A new link
can move the hold later, never past `created_at` plus
`ORDER_ONLINE_PAYMENT_MAX_HOLD_MINUTES` (default 60). A Stripe
PaymentIntent the order holds has no expiry of its own, so the sweep cancels
it at Stripe first; one Stripe will not cancel (processing, succeeded) keeps
the order open for its webhook. After each sweep, `ORDER_UNPAID_ONLINE_ALERT_THRESHOLD`
(default 25, `0` off) or more still-unpaid online orders log
`orders:unpaid_online_spike` at WARNING.

Both windows are `EXTRA_SETTINGS_DEFAULTS` rows (`src/settings/store_settings.py`), read
through `Setting.get`, so a merchant can change them without a deploy.

Both buckets exclude offline pay ways, including orders staff switched
from a card to collection on delivery or bank transfer. Payment can stay
PENDING until the carrier remits the money or the transfer arrives.

Orders carrying `AMOUNT_MISMATCH_FLAG` that are still undecided
(`payment_review_orders`: PENDING, and the charge not accepted, payment not
COMPLETED, a refund in full or in part included) are excluded from both
buckets and listed in a warning — a charged customer must not be
auto-cancelled without a refund. The same set is the store's worklist: the
admin's `payment_review=yes` filter (`src/order/admin/order_filters.py:
PaymentReviewFilter`) and the dashboard's `payments_to_review` count
(`src/admin/dashboard/store/queries.py: attention_counts`). The flag is
never cleared, so a flagged order the store has since accepted, fulfilled
or canceled is no longer excluded or listed.

When a provider is configured, both buckets check it for a payment
whose webhook never landed (`src/order/payments/settlement.py:
settle_landed_payment`). Viva lists the payment order's transactions
(`VivaWalletPaymentProvider.landed_charges`): a finished one is applied as
its 1796 (`viva_settlement.apply_event`), and one refunded or disputed since
(`StatusId` `R` or `M…`) flags the order once for the store's review
(`viva_settlement._flag_for_review`), never a cancel. Stripe reads the
PaymentIntent, then the recorded Checkout Session
(`src/order/payments/stripe_settlement.py: settle_landed_payment`). A paid
order is settled through its webhook's code and counted `settled`; a
provider that cannot be read keeps the order for the next run. The sweep
selects through `payment_hold.swept_orders`, the definition
`paymentDecidedBy` on the order detail is computed from, so the two cannot
drift. `paymentDecidedBy` is null when nothing will decide the order: it is
not PENDING, the sweep never selects it (a flagged order, a
collect-on-delivery order) or the sweep is switched off. The order detail
also serves `paymentAwaitsReview` (`OrderDetailSerializer`), true exactly
for a flagged, still undecided order, so a client tells a mismatched charge
that waits for the store from an order whose sweep is off.

Each cancel re-fetches under `select_for_update(skip_locked=True)`, so
two beat workers cannot both close the same order, and delegates to
`cancel_order` with `refund_payment=False`.

An online payment failure leaves the stock held
until this task cancels the order, a changed checkout of the same cart
replaces it (`src/order/checkout/supersede.py`), or a person cancels it.

Because an unpaid online order holds stock for the whole never-completed
window, how many one customer can have waiting is bounded per store:
`AgentCheckout._enforce_unpaid_order_limit`
(`src/order/checkout/agent_checkout.py`), step 2.3 of
`create_order_from_cart`, refuses a new order with an online
settlement when the account (or, for a guest, the email, compared
case-insensitively among guest orders) already has
`ORDER_MAX_UNPAID_ONLINE_ORDERS` orders holding stock for an online
payment (default 5, `0` turns it off). That set is
`Order.objects.holding_stock_for_online_payment()`
(`src/order/managers/order.py`): `status=PENDING`, an online settlement,
and a payment that is not financially final, so a PENDING order whose
payment is pending, processing or failed counts. The pile-up alert at the
end of `auto_cancel_stuck_pending_orders` counts the same set. The
refusal is `UnpaidOrderLimitError`, a 400 with the code
`unpaid_order_limit` on `pay_way_id`. It is counted under the cart row
lock, so two carts of one customer racing can overshoot by the number in
flight. The cart's unpaid orders that a changed checkout replaces are not counted
(`src/order/checkout/supersede.py`). See
[Checkout & payment](/flows/checkout-and-payment).

## Invariants

- **Never assign `order.status` to cancel.** Going through
  `OrderCancellation.cancel_order` is what releases stock, cascades to the
  carrier, writes history and sends the email.
- **A customer cancel changes nothing the courier did not agree to.**
  Only `CarrierError` subclasses are the courier's answer
  (`_ask_courier_to_cancel`); any other exception is ours and propagates.
  `customer_initiated` is decided by the caller from what it already knows
  (`is_store_staff` in the view), never inferred inside the service.
- **`canBeCanceled` never calls a carrier.** It reads the same local
  guards the carriers apply before they call out, so it stays cheap on
  every order read.
- **Money moved for an order is recorded once, on the append-only
  ledger,** keyed on the provider's own id
  (`unique_payment_transaction_reference`). What can still be refunded is
  read from it under the order row lock, never from `Order.amount_due`
  or a provider's refund status.
- **`PaymentLedger.refund_status` is the one place that decides REFUNDED
  versus PARTIALLY_REFUNDED.** No path writes either for itself; a refund
  is as many `refund_order` calls as it takes, never past the remainder.
- **`refund_order` reports what moved, never a yes/no.** A split refund
  declined part-way keeps and reports the shares already made, and every
  caller (the staff action, `cancel_order`) says so.
- **No transaction is open while a provider answers a refund.** The
  claim commits a `RefundAttempt` first; its UUID is the provider's
  idempotency key, and a provider without idempotent refunds is never
  asked twice for one attempt. An overdue attempt is never asked again.
- **A PENDING attempt holds its money and its allocation until it is
  settled or declined**; time frees nothing, and nothing is decided on a
  guess (`RefundAttempt.objects.live()`, `credit_allocation.allocation.allocate_source`).
- **A credit's VAT split is fixed when its money is claimed, booked or
  decided**, and the credit is issued from that allocation only; the
  duplicate-payment excess owes no credit, a lost dispute never moves it,
  and credits are net of provider reversals (`src/order/accounting/credit_allocation/__init__.py`).
- **A refund is in the value of what came back, the provider first.**
  Gift cards and points get only the excess, in proportion to what each
  has not got back, read from their own ledgers under their row locks.
- **`order_refunded` fires once per REFUND row and always carries `amount`
  and `refund`; the earned loyalty points are reversed once, with the
  refund that makes the payment REFUNDED.**
- **REFUNDED cannot be set while money is refundable**
  (`RefundOutstandingError`).
- **One refund email per REFUND row,** claimed by inserting its
  `RefundNotification` before the send, never decided by comparing counts.
- **Restocking moves no money.** `restock` is stock only; money is decided
  at order level. The return dialog restocks only after a complete refund.
- **A refund by lines credits exactly its lines' rates.** Its pieces are
  stored as its allocation when it is claimed, each rate must fit its own
  headroom, it never takes the duplicate-payment excess, and no line is held
  past its value: what a line has had back is value (points included),
  never a unit count (`src/order/refunds/refund_lines.py`, `_allocate_lines_claim`).
- **A refund by lines is resumed only by name.** Only `retry_request_id`
  calls its shares again, under their own keys, and only where
  `unresumable_reason` allows it.
- **A placed order's lines and amounts are a record.** No admin surface or
  API route edits a line's product, quantity or price, or the order's
  `amount_due`; the name and SKU printed for a line are its own snapshot.
- **A net overpayment is flagged, never silently booked or refunded.**
  `Order.overcharged_at` is set only while captured, less refunded, less
  charged back exceeds what the order is still for by more than
  `PAYMENT_AMOUNT_TOLERANCE` (`Overcharge.overcharge_held`), and follows
  the ledger in both directions.
- **An order's tax documents never re-read the catalogue's VAT.** The
  invoice and myDATA split each line at `OrderItem.vat_rate` and tax
  shipping and the fee at the goods' rates (`src/order/accounting/taxation.py`).
- **Read status with `values()`, not `refresh_from_db(fields=...)`.**
  The latter leaves other columns deferred and `Order.__init__` lazy-loads
  them while snapshotting `_original_tracking_number`, which recurses
  through the manager. Every hot path in `src/order/checkout/service.py`,
  `src/order/payments/service.py`,
  `src/shipping_acs/services/order_status.py` and the modules of `src/order/tasks/` follows this.
- **A settled payment state is final.** `SETTLED_PAYMENT_STATUSES` is
  enforced in `PaymentSettlementService.handle_payment_failed`,
  `PaymentPollService._apply_polled_payment_status`, `PayWayService.check_payment_status`,
  the Viva handlers and `handle_stripe_checkout_completed`. Providers do
  not guarantee event order, and a refunded Stripe intent still reports
  `succeeded` forever.
- **Chained transitions suppress the intermediate customer
  notification**, never the internal state.
- **`Order.pay_way_key` is the customer-facing label,
  `Order.payment_method` is the gateway that took the money.** Never
  render `payment_method` — real customers saw "acs_cod".
- **Shipment dispatch is deferred to `transaction.on_commit`** inside
  `ShippingService.dispatch_create_shipment_task`, with the tenant schema
  captured before the callback is registered.
- **Payment landing on a CANCELED order is recorded and alerted, never
  fulfilled.**
- **Guests get emails, not toasts.** Live notifications are account-bound
  and `_load_order` drops guest orders silently; the email goes to
  `order.email` regardless.

## A guest's orders join the account that verifies the address

A guest order has `Order.user` empty and the email it was placed with. When an
account proves it owns that address, `order.guest_claim.claim_guest_orders`
attaches the guest orders placed with it to the account, through
`user.services.mailbox_proof` (allauth's `email_confirmed`, and for a provider
signup `SocialAccountAdapter.save_user`), as guest newsletter subscriptions are
(`claim_guest_subscriptions`).

- **Only a verified address**, only orders with no account (an owned order never
  moves), the store's own table, the address compared ASCII case aside. Staff
  marking an address verified in the admin attaches nothing.
- **An address added to an account that already has a verified one** brings its
  guest orders only when that account's own signed-in session added it and now
  verifies it. Until then it opens no account (`mailbox_proof.opens_account`: no
  reset link, no sign-in code, no provider sign-in). The first verified address
  of an account always brings them; unless the session that verifies it also
  created the account, the account then belongs to the mailbox owner (every earlier
  way in ends). The sign-in that is proving the address goes on, though the
  password it started with is removed.
- **A first sign-in by emailed code** on an account that never signed in and whose
  address is unverified removes its password, the signup's own session included.
  This is allauth's rule, apart from the handover above.
- **A link, nothing else**: one `UPDATE` of `user` and `updated_at`, no `save()`,
  so no email, notification, loyalty points or redemption.
- **From then on it is an account holder's order**: `Order.served_as_guest` is
  false on a store with customer accounts, so the uuid link in its emails
  (`/checkout/success/{uuid}`), `POST /order/lookup` by number and email and the
  withdrawal by number and email stop opening it and ask for a sign-in; later
  events (status, refund, completion) treat it as the account's.
- **Orders placed as a guest later stay guest orders** when the address is
  already verified on an account.
- The order admin shows `user` read-only, so a form opened before a claim cannot
  write the empty owner back.

The storefront's thank-you page offers a signed-out buyer an account with the
order's email prefilled, and checkout an unticked newsletter box (double opt-in,
shown while the store's newsletter feature is on).

## Failure modes

- **Order stuck at PROCESSING with a voucher.** The carrier reported a
  state the table rejected. Both carriers log the rejected pair at
  WARNING with the order id; `manage.py reconcile_acs_order_status`
  reports ACS drift and repairs it only when passed `--apply`. For a
  retired voucher that replay runs the real cancel, stock included.
- **Order stuck at DELIVERED although paid.** The inline auto-advance
  runs at two moments only; `complete_paid_delivered_orders` sweeps the
  rest every hour, silently for the customer.
- **Returned cash-on-delivery order reads payment "Pending".** Only
  possible for rows older than `0058_settle_returned_unpaid_orders`; the
  RETURNED transition now settles the payment itself.
- **Order stuck at PENDING with no voucher.** The carrier permanently
  rejected the shipment. The shipment row sits at `pending_creation` and
  `src/shipping/alerts.py: alert_admins_shipment_creation_failed` emails the
  tenant's operators immediately; `check_stale_acs_shipments` catches
  what that missed after 24 hours.
- **Customer reports two near-identical emails.** A new chained
  transition was added without `silent_for_customer` or
  `_suppress_customer_status_notifications`.
- **Customer reports a wrong subject line.** Check the database
  translation overlay before the template: every non-empty
  `core.Translation` row overrides the compiled catalogue in every pod
  (`src/core/rosetta_storage.py: apply_db_overlay`), and a fresh
  `manage.py shell` does not apply it. `manage.py translation_overlay_audit -l el`
  lists the overrides side by side.
- **`updated_at` filters miss status changes.** Fixed in `Order.save()`;
  if it reappears, something is writing the row with `.update()` or
  bypassing `save()`.
- **An order was repaired by hand in a shell.** Signals were bypassed.
  Roll the status back to PENDING and drive it through
  `OrderCancellation.cancel_order` so the canonical path fires.
- **A customer says the cancel button was refused.** A 400
  `parcel_with_courier` means the courier refused (the voucher is on a
  pickup list, or the BoxNow parcel is past `NEW`): the order is untouched
  and the return is arranged by the store. A 503 `courier_unreachable`
  means the courier gave no answer; the customer retries, and the WARNING
  logged by `_ask_courier_to_cancel` carries the carrier error.
- **Staff note "its shipment was canceled, but the order itself was not
  canceled".** The order moved on while the courier answered a customer
  cancel. The order is live with no voucher: create a new one if it is
  still to ship.
- **A refund made in the Viva dashboard never reached the order.** Check
  that the tenant's Viva account subscribes *Transaction Reversal
  Created*, then the `VivaWebhookEvent` row for the refund's transaction
  id: `skipped` names a refusal in `_handle_reversal_created`, and the
  WARNING or ERROR beside it says which. A `ParentId` that is none of the
  order's own payments is logged at ERROR and skipped.
- **Return and refund says "cannot exceed the refundable amount".** The
  ledger holds less than staff expected: an earlier refund (in-app or a
  dashboard refund the webhook recorded) already took part of it. The
  order page's **Payment Transactions** tab lists every row.
- **"N of M refunded; the rest was declined".** A refund split across two
  payments (an order paid twice under two Viva codes) was declined on the
  second. The first share is recorded and emailed, the provider's reason
  is in the order's history, and the rest stays refundable: run the action
  again once the cause is fixed, or refund it in the Viva dashboard.
- **A Stripe refund left the order COMPLETED.** Stripe answered a status
  other than `succeeded` or `pending`; the NOTE on the order carries
  Stripe's refund id and status. The attempt is DECLINED, so a retry from
  the admin is a new attempt under a new key.
- **"Refund via … has an unknown outcome".** The provider timed out or
  failed with a 5xx; the attempt stays PENDING and holds its amount and its
  allocation until something resolves it. The provider's webhook books the
  refund if it was made; a Stripe retry before the attempt is overdue
  resumes it and Stripe or Viva returns the refund it made (both get the
  attempt's key; Viva as `idempotencyKey`); a retry of an overdue attempt
  (`REFUND_RECONCILE_AFTER_MINUTES`, one hour by default) is refused. Once overdue, the hourly
  `reconcile_pending_refunds` asks the provider; what it cannot decide is on
  the store dashboard ("Refunds with an unknown outcome") for staff to
  resolve with **Record refund outcome**. See [Unknown outcomes](#unknown-outcomes).
- **"Another refund of this order is waiting for … to be settled".** A
  source of the order is undecided because a `PENDING` claim holds room or
  excess it needs, the new refund would take excess a `PENDING` claim
  holds, or a rate the new claim needs is short only because of a `PENDING`
  claim (`room_blockers`). The message names the blocking claims; resolve
  them (record the outcome, repeat a stalled gift card and points refund, or
  retry a refund by lines) and refund again.
- **"The receipt of this order holds only … more across its VAT rates".**
  The claim's goods part does not fit the headroom; nothing was sent to a
  provider. Check the order's credits and allocations before refunding more.
- **"The receipt of this order holds only … more at …% VAT, less than these
  lines are worth".** A refund by lines needs room at a rate the earlier
  credits and claims have taken (`first_short_rate`); nothing was sent. A
  goodwill amount, allocated pro rata, can still be refunded.
- **Retry the pending refund is disabled.** `unresumable_reason` refused it:
  an overdue attempt (past `REFUND_RECONCILE_AFTER_MINUTES`, one hour by
  default; the dialog shows the reason) or a PENDING cash share.
  The webhook, `reconcile_pending_refunds` or **Record refund outcome**
  resolves it. The dialog stays offered while the request is PENDING, even
  when it holds everything that was left (`refund_open`).
- **A line is still offered after its refund.** One of the refund's shares
  was declined (a second charge, or the stored-value share), so the value
  that share held is free again; `held_values` shows what each line holds.
- **A shipped order has no receipt and `metadata["receipt_deferred"]`.** The
  receipt waits for an undecided source. `allocate_credit_sources` issues it
  within five minutes of the blocking claim resolving; the dashboard's
  "Receipts waiting for a refund" names the claim.
- **A Stripe refund was reported failed days later.** A REFUND_REVERSAL
  row, a staff NOTE and the `refund_failed` email; the money is
  refundable again and the customer must be paid another way. A credit
  already issued for it stays and is listed on the dashboard until an
  accountant cancels it in myDATA.
- **A cancelled order is still paid.** The provider declined the cancel's
  refund, or a dispute is open. The **Refund** filter's "Cancelled but
  still paid" lists every such order; refund it with the staff action.
- **A part refund left the gift card and the points alone.** By design
  when the provider's money covered it: stored value gets only what is
  refunded beyond the provider's share.
- **"Mark selected orders as refunded" skipped an order.** Money paid for
  it is still refundable (`RefundOutstandingError`); refund it first.
- **An invoice registered with myDATA before the VAT snapshot shipped is
  re-rendered.** Its stored figures predate the shipping and fee VAT
  split, so the PDF prints those figures beside the new reference rows.
  A registered document cannot be corrected retroactively; leave it.

## Source

| File | Role |
|---|---|
| `grooveshop-django-api/src/order/enum/status.py` | `OrderStatus`, `PaymentStatus`, `SETTLED_PAYMENT_STATUSES`, `RETURN_HANDLING_STATUSES` |
| `grooveshop-django-api/src/shipping_acs/services/order_status.py` | `AcsOrderStatus`: `order_status_for_shipment_state`, `_apply_order_status_transition`, the carrier-driven order transitions |
| `grooveshop-django-api/src/shipping_acs/services/tracking.py` | `_has_left_sender`: whether a `new` shipment's tracking history shows it has left the sender |
| `grooveshop-django-api/src/shipping_acs/services/voucher_repairs.py` | `AcsVoucherRepairs.can_cancel_voucher`, the cancellation guard |
| `grooveshop-django-api/src/shipping_boxnow/services/tracking.py` | `BoxNowTracking`: `_apply_order_status_transition`, the carrier-driven order transitions |
| `grooveshop-django-api/src/shipping_boxnow/services/cancellation.py` | `BoxNowCancellation.can_cancel_shipment`, the cancellation guard |
| `grooveshop-django-api/src/order/payments/payment_ledger.py` | `PaymentLedger` (reads): `captured`, `refunded`, `refundable`, `refundable_value`, `refund_open`, `refund_status`, `plan_refund`, `fully_returned` |
| `grooveshop-django-api/src/order/payments/stored_value.py` | `StoredValues`: `stored_value`, `stored_value_refundable`, `split_stored_value` |
| `grooveshop-django-api/src/order/payments/overcharge.py` | `Overcharge`: `held`, `excess_held`, `refundable_excess`, `overcharge_held`, `sync_overcharge` |
| `grooveshop-django-api/src/order/payments/ledger_entries.py` | `LedgerEntries` (writes): `record_charge`, `record_cod_collection`, `record_refund`, `record_refund_reversal`, `record_chargeback`, `settle_attempt`, `ensure_charge`, `cod_refund_reference`, `has_cod_refund` |
| `grooveshop-django-api/src/order/models/refund_attempt.py` | `RefundAttempt` (kinds `PROVIDER`, `STORED_VALUE`; `PENDING`, `SETTLED`, `DECLINED`; `reason_code`, `request_id`), `RefundReason`, `reconcile_after`, `live`, `overdue`, `stalled`, `with_provider_key`, `provider_key` |
| `grooveshop-django-api/src/order/refunds/refund_lines.py` | `plan_pieces`, `held_values`, `covered_units`, `request_of`, `pending_request`: a refund by lines |
| `grooveshop-django-api/src/order/migrations/0105_refund_reason_request_and_points.py` | `RefundAttempt.reason_code`, `request_id`, `CreditAllocation.points` |
| `grooveshop-django-api/src/order/refunds/refund_reconciliation.py` | `reconcile`, `reconcile_overdue`, `record_outcome`: resolving an attempt whose outcome is unknown |
| `grooveshop-django-api/src/order/models/credit_allocation.py` | `CreditAllocation`: per-rate allocation of a credit source, `item`, `kind`, `quantity` and `points` of a refund by lines, `goods_claimed`, `uncovered`, `understated` and their acknowledgements; `counting()`, `holding()` |
| `grooveshop-django-api/src/order/migrations/0102_credit_allocation.py` | The `CreditAllocation` table, created empty |
| `grooveshop-django-api/src/order/accounting/credit_allocation/room.py` | What is left on the receipt per rate: `headroom`, `allocate_pro_rata`, `first_short_rate` |
| `grooveshop-django-api/src/order/accounting/credit_allocation/pieces.py` | `Piece`, `split_over_shares`, `scale_pieces`, `by_rate` |
| `grooveshop-django-api/src/order/accounting/credit_allocation/records.py` | The rows of one source: `store`, `scale`, `scale_points`, `link_attempt` |
| `grooveshop-django-api/src/order/accounting/credit_allocation/allocation.py` | `allocate_source`, `allocate_order`, `owing_sources`, `undecided` |
| `grooveshop-django-api/src/order/accounting/credit_allocation/blockers.py` | `room_blockers`, `blocking_claims`, `excess_holders`, `describe_blockers`, `uncovered_orders`, `beyond_receipt_orders`, `understated_orders`, `acknowledge_uncovered` |
| `grooveshop-django-api/src/order/accounting/credit_allocation/reversals.py` | `free_reversed`, `reversed_credits` |
| `grooveshop-django-api/src/order/payments/overcharge.py` | `Overcharge`: the duplicate-payment excess, `excess_held`, `refundable_excess`, `goods_returned` |
| `grooveshop-django-api/src/order/accounting/credit_allocation_backfill.py` | `backfill_credit_allocations`, behind the five-minute `allocate_credit_sources` task |
| `grooveshop-django-api/src/tenant/tasks.py` | `fanout_reconcile_pending_refunds`, `fanout_allocate_credit_sources` (both `include_suspended=True`) |
| `grooveshop-django-api/src/order/models/payment_transaction.py` | `PaymentTransaction`, its unique and check constraints |
| `grooveshop-django-api/src/order/enum/payment_transaction.py` | `PaymentTransactionKind` |
| `grooveshop-django-api/src/agent/outbox.py` | `record_order_created`, `record_order_changed`: the agent gateway's order events |
| `grooveshop-django-api/src/order/models/refund_notification.py` | `RefundNotification`, the claim on one refund's email |
| `grooveshop-django-api/src/order/migrations/0067_backfill_payment_transactions.py` | Ledger backfill for orders paid before it existed |
| `grooveshop-django-api/src/order/enum/cancel_error.py` | `OrderCancelErrorType`: `parcel_with_courier`, `courier_unreachable` |
| `grooveshop-django-api/src/order/exceptions.py` | `OrderCancellationError`, `ParcelWithCourierError`, `CourierUnreachableError`, `DisputeOpenError`, `RefundOutstandingError`, `UnpaidOrderLimitError` |
| `grooveshop-django-api/src/order/models/order.py` | `Order.save()` timestamp rules, `mark_as_paid`, `can_be_canceled`, `can_be_canceled_by_customer`, `awaits_online_payment`, `calculate_order_total_amount`, `AMOUNT_MISMATCH_FLAG` |
| `grooveshop-django-api/src/order/managers/order.py` | `with_shipments`, `for_list`, `refund_owed`, `holding_stock_for_online_payment` |
| `grooveshop-django-api/src/order/lifecycle/service.py` | `OrderLifecycleService`: `update_order_status` and `ALLOWED_TRANSITIONS`, `confirm`, `suppress_customer_status_notifications`, `maybe_advance_to_completed` and the order lookups |
| `grooveshop-django-api/src/order/lifecycle/cancel.py` | `OrderCancellation`: `cancel_order`, `cancel_for_dead_shipment`, `_refund_canceled_order` |
| `grooveshop-django-api/src/order/lifecycle/shipment_cancel.py` | `ShipmentCancellation`: `_ask_courier_to_cancel`, `_note_shipment_canceled_without_order`, `cancel_attached_shipment` |
| `grooveshop-django-api/src/order/lifecycle/pay_way_change.py` | `change_pay_way`: staff change how an unpaid order will be paid |
| `grooveshop-django-api/src/order/lifecycle/reorder.py` | `OrderReorder.reorder_to_cart` |
| `grooveshop-django-api/src/order/payments/service.py` | `PaymentSettlementService`: `settle_paid`, `handle_payment_succeeded`, `handle_payment_failed`, `_bound_order_uuid` |
| `grooveshop-django-api/src/order/payments/offline_settlement.py` | `OfflineSettlementService`: `why_not_confirmed`, `confirm_offline_payment`, `settle_cod_payment`, `follow_collection` |
| `grooveshop-django-api/src/order/payments/payment_poll.py` | `PaymentPollService._apply_polled_payment_status` |
| `grooveshop-django-api/src/order/lifecycle/tracking.py` | `add_tracking_info` |
| `grooveshop-django-api/src/order/checkout/order_fields.py` | `CheckoutOrderFields._snapshot_line_discounts`, the line discounts frozen at creation |
| `grooveshop-django-api/src/order/refunds/service.py` | `RefundService`: `refund_order`, `reason_text`; `RefundResult` |
| `grooveshop-django-api/src/order/refunds/claim.py` | `RefundClaim._claim_refund` |
| `grooveshop-django-api/src/order/refunds/claim_allocation.py` | `RefundClaimAllocation`: `_allocate_claim`, `_allocate_lines_claim`, `_waiting_error` |
| `grooveshop-django-api/src/order/refunds/resume.py` | `RefundResume`: `resumes_a_refund`, `_attempts_to_resume`, `_pending_request_shares`, `unresumable_reason`, `_require_resumable` |
| `grooveshop-django-api/src/order/refunds/payout.py` | `RefundPayout`: `_make_refund`, `_return_stored_value` |
| `grooveshop-django-api/src/order/refunds/booking.py` | `RefundBooking`: `book_share`, `_note_refund_declined` |
| `grooveshop-django-api/src/order/payments/provider.py` | `refund_payment`, `find_refunds` and `confirm_refund` (the contract), `money_from_minor_units` |
| `grooveshop-django-api/src/order/payments/stripe_provider.py` | Stripe's `refund_payment` (writes `metadata.refund_attempt`), `find_refunds`, `confirm_refund`, `StripePaymentProvider.retrieve_refund`, `refund_attempt_key`, `_ACCEPTED_REFUND_STATUSES` |
| `grooveshop-django-api/src/order/payments/viva_provider.py` | Viva's `refund_payment`, `find_refunds`, `confirm_refund`, `end_payment`, `order_viva_codes` |
| `grooveshop-django-api/src/order/payments/viva_status_ids.py` | Viva's status and transaction type ids, `VIVA_REFUND_TRANSACTION_TYPE_IDS` among them |
| `grooveshop-django-api/src/order/webhooks/viva/verification.py`, `grooveshop-django-api/src/order/webhooks/viva/reversals.py` | `_verify_viva_reversal` (`verification.py`), `_handle_reversal_created`, `_record_viva_chargeback` (`reversals.py`) |
| `grooveshop-django-api/src/order/signals/handlers.py` | `handle_order_post_save` fan-out, `handle_order_refunded`, `handle_order_stored_value_returned` and every other domain receiver |
| `grooveshop-django-api/src/order/webhooks/stripe/refunds.py` | `handle_stripe_refund_made`, `handle_stripe_charge_refunded` (gift card purchases only), `handle_stripe_refund_failed` |
| `grooveshop-django-api/src/order/webhooks/stripe/payments.py`, `grooveshop-django-api/src/order/webhooks/stripe/checkout.py`, `grooveshop-django-api/src/order/webhooks/stripe/disputes.py` | The other Stripe receivers, beside `refunds.py` |
| `grooveshop-django-api/src/order/webhooks/stripe/lookup.py` | `_locked_order_for_stripe_intent` |
| `grooveshop-django-api/src/order/signals/__init__.py` | The twelve order signals and the `order_refunded` contract |
| `grooveshop-django-api/src/order/guest_claim.py`, `grooveshop-django-api/src/user/services/mailbox_proof.py` | `claim_guest_orders`; what a proven address hands over, `opens_account` |
| `grooveshop-django-api/src/order/tasks/periodic.py` | `auto_cancel_stuck_pending_orders`, `reconcile_pending_refunds`, `allocate_credit_sources`, `finish_pending_shipment_cancels` |
| `grooveshop-django-api/src/order/tasks/email.py` | The order email tasks but the receipt and credit ones (in `receipts.py` and `credit_receipts.py`), `send_refund_confirmation_email` and `_claim_refund_email` |
| `grooveshop-django-api/src/order/tasks/receipts.py` | `generate_order_invoice`, `set_receipt_deferred`, `issue_receipt_for_pickup`, `send_invoice_email` |
| `grooveshop-django-api/src/order/tasks/credit_receipts.py` | `settle_canceled_receipt`, `issue_pending_credits`, `send_credit_email` |
| `grooveshop-django-api/src/order/tasks/mydata.py` | `send_invoice_to_mydata`, `send_credit_to_mydata`, `cancel_mydata_invoice`, `cancel_mydata_credit`, `retry_receipts_with_mydata` |
| `grooveshop-django-api/src/order/views/order/viewset.py`, `grooveshop-django-api/src/order/views/order/fulfilment.py` | `cancel` and its 400/503 refusals (`viewset.py`), `update_status`, `add_tracking` (`fulfilment.py`), permission map (`viewset.py`) |
| `grooveshop-django-api/src/order/serializers/order.py`, `grooveshop-django-api/src/order/serializers/order_detail.py` | `can_be_canceled` sourced from `can_be_canceled_by_customer` (`order.py`); `OrderDetailSerializer.payment_awaits_review` and `payment_decided_by` (`order_detail.py`) |
| `grooveshop-django-api/src/order/views/item.py`, `src/order/urls.py` | `OrderItemViewSet`: read-only list and detail, and `restock` |
| `grooveshop-django-api/src/product/models/product.py` | `Product.vat`: NOT NULL, `on_delete=PROTECT` |
| `grooveshop-django-api/src/order/line_snapshot.py`, `src/order/management/commands/backfill_line_snapshots.py` | The line name and SKU backfill |
| `grooveshop-django-api/src/admin/dashboard/store/widgets.py` | The "Orders paid twice" row |
| `grooveshop-django-api/src/admin/dashboard/store/alerts.py` | `StoreAlerts`: `_unknown_refunds`, `_unfinished_returns`, `_deferred_receipts`, `_reversed_credits`, `_uncovered_refunds`, `_understated_receipts` |
| `grooveshop-django-api/src/order/admin/order_payment_actions.py`, `grooveshop-django-api/src/order/admin/order_helpers.py`, `grooveshop-django-api/src/order/admin/order_status_actions.py`, `grooveshop-django-api/src/order/admin/order_filters.py`, `grooveshop-django-api/src/order/admin/order_inlines.py`, `grooveshop-django-api/src/order/admin/order_fiscal_actions.py`, `grooveshop-django-api/src/order/admin/order.py` | `refund_payment`, `has_refund_permission`, `record_refund_outcome`, `acknowledge_uncovered`, `decide_chargeback` (`order_payment_actions.py`); `_restock` (`order_helpers.py`); `restock_returned`, `mark_as_canceled` and its courier and refund error messages (`order_status_actions.py`); `RefundOwedFilter`, `OverchargedFilter`, `BooksFilter`, `ChargebackDecisionFilter` (`order_filters.py`); `PaymentTransactionInline`, read-only `OrderItemInline` (`order_inlines.py`); `issue_receipt_now` and its deferral message (`order_fiscal_actions.py`); no add on `OrderAdmin` (`order.py`) |
| `grooveshop-django-api/src/order/admin/forms.py` | `ReturnOrderForm`, `RestockReturnedForm`, `RecordRefundOutcomeForm` |
| `grooveshop-django-api/src/order/admin/order_item.py` | `OrderItemAdmin` freezing `vat_rate` once the invoice has a MARK |
| `grooveshop-django-api/src/order/models/item.py` | `OrderItem.vat_rate`, `product_name`, `sku` and their snapshot in `save()`; `product_name_for`; `OrderItem.refund`, the one restock path |
| `grooveshop-django-api/src/order/accounting/taxation.py` | `order_vat_lines`, `split_gross`, `_rate_weights` |
| `grooveshop-django-api/src/order/checkout/discounts.py` | `allocate_capped`, `discounted_line_gross`, `spread_by_remaining_value` |
| `grooveshop-django-api/src/order/discount_snapshot.py` | `heal_discount_allocation` |
| `grooveshop-django-api/src/order/accounting/invoicing.py` | `generate_invoice`: receipt totals from the VAT lines net of what came back at each source's allocation (`_net_of`), `_persist_invoice_row` keeping an existing row's figures |
| `grooveshop-django-api/src/order/accounting/receipt_rules.py` | Whether a receipt may be issued and why not: `receipt_issuable`, `ReceiptDeferred`, `refunded_before_receipt`, `refuse_if_fully_refunded` |
| `grooveshop-django-api/src/order/accounting/receipt_render.py` | The receipt's template context and PDF render, and `render_credit_pdf` |
| `grooveshop-django-api/src/order/accounting/credit_documents.py` | `create_pending_credits` (REFUND rows and settled `STORED_VALUE` attempts after the receipt row, each from its allocation and net of reversals; goods-returned chargebacks), `credit_breakdown` (exactly the allocation's rates, cumulative net, never past the receipt), settlement credit |
| `grooveshop-django-api/src/order/models/retail_credit.py` | `RetailCredit`, `CreditCounter` |
| `grooveshop-django-api/src/order/accounting/mydata/builder.py` | myDATA lines and summary from the same VAT lines |
| `grooveshop-django-api/src/order/accounting/movement.py` | The dispatch point (`loading_address`, `movement_receipts_on`) and the movement block of a courier or locker receipt (`ReceiptMovement`, `receipt_movement`); the rules are the Django repo's `docs/order/fiscal-mydata.md` §7.4 |
| `grooveshop-django-api/src/shipping/services.py` | `ShippingService.cancel_shipment`, `can_cancel_shipment` |
| `grooveshop-django-api/src/shipping/exceptions.py` | `CarrierError`, `CarrierUnavailableError` |
| `grooveshop-django-api/src/giftcard/signals.py` | Gift-card credit on cancel |
| `grooveshop-django-api/src/giftcard/services.py` | `GiftCardService.credit_refund`, in parts, capped per card under its row lock |
| `grooveshop-django-api/src/loyalty/services.py` | `restore_spent_points`, `reverse_order_points` and `LOYALTY_REFUND_ALLOWS_NEGATIVE_BALANCE` |
| `grooveshop-django-api/src/order/models/history.py` | `OrderHistory.log_status_change`, `log_payment_update`, `log_refund`, `log_note` |
| `grooveshop-django-api/src/order/communications/notifications.py` | `_ORDER_STATUS_COPY` and the live-notification tasks |
| `grooveshop-django-api/src/order/payments/payment_events.py` | Redis pub/sub payment-status publish |
| `grooveshop-django-api/src/order/payments/settlement.py` | `settle_landed_payment`: the sweep's read-back, per provider |
| `grooveshop-django-api/src/order/payments/viva_settlement.py` | `settle_landed_payment` (Viva), `_flag_for_review`, `apply_event` and its `EventRead`, `handle_payment_created` |
| `grooveshop-django-api/src/order/payments/stripe_settlement.py` | `settle_landed_payment` (Stripe: the PaymentIntent, then the recorded Checkout Session), `_what_settled` |
| `grooveshop-django-api/src/admin/dashboard/store/queries.py` | `attention_counts`: the `payments_to_review` count |
| `grooveshop-django-api/src/order/admin/order_filters.py` | `PaymentReviewFilter` (`payment_review=yes`) |
| `grooveshop-django-api/src/order/payments/payment_hold.py` | The hold and sweep definitions: `expired_unpaid_online_orders`, `payment_review_orders`, `awaits_payment_review`, `swept_orders`, `decided_by` |
| `grooveshop-django-api/src/loyalty/signals.py` | Earn on COMPLETED; reverse on CANCELED, on REFUNDED reached through `order_refunded` or `order_stored_value_returned`, on the REFUNDED status, and on `order_charged_back` once everything received is returned |
| `grooveshop-django-api/src/settings/store_settings.py` | `EXTRA_SETTINGS_DEFAULTS`: the merchant-editable order windows and thresholds |
| `grooveshop-django-api/src/settings/schedule.py`, `grooveshop-django-api/src/settings/domain.py` | `CELERY_BEAT_SCHEDULE` entries and their cadences (schedule), `REFUND_RECONCILE_AFTER_MINUTES` (domain) |
| `grooveshop-agent-gateway/internal/server/internalapi.go` | `POST /internal/events/order-status` |
| `grooveshop-storefront-ui-node-nuxt/server/api/orders/[id]/cancel.post.ts` | Cancel proxy that returns the typed refusal body |
| `grooveshop-storefront-ui-node-nuxt/server/utils/error.ts` | `forwardUpstreamDocumentedError` |
| `grooveshop-storefront-ui-node-nuxt/app/components/Storefront/Account/OrderDetail.vue` | Cancel button gated on `canBeCanceled`, `CANCEL_REFUSAL_KEYS`; each line printed by its `productName` |
| `grooveshop-storefront-ui-node-nuxt/app/components/Storefront/CheckoutSuccess.vue`, `app/components/variants/webside/Storefront/` | The checkout success lines and the webside copies, by `productName` |
