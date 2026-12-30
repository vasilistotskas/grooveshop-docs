---
title: Store-admin tools over MCP
description: "How a store's owner and staff connect their own AI app to /mcp/admin: the staff OAuth issuer on the connect host, tokens bound to one store, role and scope checks on every call, the read tools, the page-builder draft tools with their MCP Apps draft view (Keep and Undo), the store's declared actions with admin approval for customer-facing changes, and the page editor's assistant."
---

# Store-admin tools over MCP

A store's owner and staff connect their own AI app (Claude, ChatGPT, Gemini and other MCP clients) to `https://<store>/mcp/admin` and ask it about the store: orders, sales, profit, products and stock, customers, reviews and contact messages. What they see follows their role in the store. The app can also create and edit drafts of the store's pages (the page-builder tools, below), but **nothing publishes**: a person publishes in the editor. In an app that runs MCP Apps and lets its views call tools, each draft change shows in the conversation with **Keep** and **Undo**, a new page without **Undo** ([The draft view](#the-draft-view-mcp-apps)); an app that runs MCP Apps without tool calls shows the change with neither. The other writes are the store's declared actions, and one that changes what customers see is approved by a person in the store admin first ([below](#proposed-changes-propose-and-confirm)). The page editor's own AI assistant runs some of these page tools on a copy of the page it has open ([below](#the-page-editor-s-assistant)).

**The store turns it on.** `STAFF_AI_ACCESS_ENABLED` is a store feature, `staff_ai_access` (`src/tenant/features.py`, `IsStaffAiAccessEnabled` in `src/tenant/permissions.py`). It is declared off, because what the app reads goes to its provider and the store, as controller, decides that. It is served as `TenantConfig.features.staffAiAccess`.

While it is off:
- every `/api/v1/agent/staff/*` route answers a bare 404, a connected app's token included;
- the consent refuses (`src/agent/staff_connect.py`);
- the gateway answers 404 on `/mcp/admin` and its metadata (`internal/adminmcp/identity.go`, `metadata.go`).

Turning it off cuts connected apps at their next call: Django refuses at once. Until the gateway's tenant cache catches up, a tool call that meets Django's 404 asks `/agent/staff/me` again and answers `access_off`, never "no data" (`upstreamErr`, `internal/adminmcp/server.go`). No token is revoked: turning it back on lets connected apps read again. Turning it on reaches the gateway within that cache's lifetime.

This is a different surface from the shoppers' `/mcp` ([Agentic commerce](/flows/agentic-commerce)), with a different identity:

| | Shoppers, `/mcp` | Staff, `/mcp/admin` |
|---|---|---|
| Who signs in | The store's customers (tenant schema) | Platform identities with a role in the store (public schema) |
| Authorization server | The store's own issuer, on its API host | The platform's staff issuer, on `connect.grooveshop.space` |
| Token tables | The store's schema | `public` |
| Resource (RFC 8707) | `https://<store>/mcp` | `https://<store>/mcp/admin` |
| Without a token | Most tools work anonymously | Every call gets the 401 challenge |

## Diagram

```mermaid
sequenceDiagram
  participant App as AI app
  participant GW as Gateway /mcp/admin
  participant C as connect.grooveshop.space (Django, public)
  participant API as Store API (Django, tenant)
  App->>GW: tools/call (no token)
  GW-->>App: 401, resource_metadata = /.well-known/oauth-protected-resource/mcp/admin
  App->>GW: GET protected-resource metadata
  GW-->>App: resource https://store/mcp/admin, AS https://connect.grooveshop.space
  App->>C: DCR, then authorize (resource, PKCE)
  C-->>App: staff sign-in, consent cut to the role, code
  App->>C: token (code, verifier, resource)
  App->>GW: tools/call, Bearer
  GW->>API: GET /api/v1/agent/staff/me (verify, cached 60 s)
  GW->>API: GET /api/v1/agent/staff/orders (same bearer)
  API-->>GW: rows, if scope AND role AND membership hold
```

## Steps

1. **Challenge.** `RequireStaff` (`grooveshop-agent-gateway/internal/adminmcp/identity.go`) answers a call without a bearer with 401. The challenge names the staff scopes Django's issuer publishes (the connect host's `scopes_supported`, read by `internal/adminmcp/issuer.go` and kept 5 minutes; `offline_access` left out, as MCP asks) and `resource_metadata` of the store's `/mcp/admin` metadata. When the list cannot be read the gateway answers 503: it has no copy of its own.
2. **Discovery.** `ResourceMetadataHandler` (`internal/adminmcp/metadata.go`) serves `/.well-known/oauth-protected-resource/mcp/admin`. The resource is the store's `/mcp/admin` on its primary domain, and the authorization server is `https://$STAFF_CONNECT_HOST`. Each store's ingress routes that path to the gateway (`grooveshop-infrastructure`, the stores' `ingress*.yaml`).
3. **The connect host.** `PlatformTenantMainMiddleware` (`grooveshop-django-api/src/tenant/middleware.py`) maps `STAFF_CONNECT_HOST` to the public schema. It gives the host its own URLconf, `src/agent/urls_connect.py`, which serves nothing but the staff issuer. `allauth.idp.oidc` is in `SHARED_APPS` as well as `TENANT_APPS` (`src/settings/application.py`), so the issuer has client and token tables in `public`. The IdP routes are not served on the platform host at all (`src/urls/__init__.py`).
4. **Registration.** DCR is open, as for shoppers. `AgentOIDCAdapter._register_staff_client` (`src/agent/oidc.py`) gives a staff client every staff scope plus `offline_access`, and refuses any grant type but `authorization_code` and `refresh_token`. The device flow is not routed.
5. **Sign-in.** `StaffConnectLoginView` (`src/agent/staff_connect.py`) uses the admin's own `PlatformAdminAuthenticationForm`. That form brings the staff lockouts and the authenticator code. Whoever has not set one up is sent to the admin first. `prompt=login` signs the current person out and back to this page, never to allauth's account login.
6. **Consent.** `StaffAuthorizationView` (`src/agent/staff_connect.py`) requires exactly one `resource`, naming an active store's `/mcp/admin` on its primary domain (`store_for_staff_resource`, `src/agent/staff.py`). It also requires an active membership in that store. It offers only the requested scopes the role opens (`scopes_for_role`), and the page wears that store's brand (`src/core/templates/agent/staff_connect/`).
7. **Every call.** `StaffAgentTokenAuthentication` (`src/agent/staff_auth.py`) looks the token up in `public` only. It requires the token's resource to equal this store's `/mcp/admin`, the account to be active and `is_staff`, and an active membership in this store. Each failure is 401 with `realm="agent-staff"`. `HasStaffScope` then needs the scope on the token **and** the permission behind it on the role, read from `TenantRolePermissionBackend` directly, so a superuser gets their store role and nothing more.
8. **Tools.** `internal/adminmcp/server.go` and `tools.go` hold the tools. A scope not granted (`not_granted`) or not open to the role (`not_allowed`) is refused before Django is asked, from the cached `/agent/staff/me`. Customer-written text comes back as `{untrusted: true, source, text}`. Besides its own builder tools, the server lists one tool per action in Django's catalogue (`GET /api/v1/agent/staff/actions`, `internal/adminmcp/actions.go`), with the action's input schema and the hints Django declares; a write runs `POST /api/v1/agent/staff/actions/<name>` once, a read `POST /api/v1/agent/staff/actions/<name>/read`. Every action the token's scopes, role and store features allow is listed, whatever its tier. A tier A write applies at once. A tier B or C write is only proposed, and a person approves it in the store admin ([Proposed changes](#proposed-changes-propose-and-confirm)). The server's own `proposal_status` tool reads how a proposal stands. A call whose outcome is unknown (a timeout or a failed answer after Django may have committed) says so and asks to check the store before calling it again.

## Scopes and tools

| Tool | Endpoint (`src/agent/staff_views.py`) | Scope | Permission | STAFF | ADMIN | OWNER |
|---|---|---|---|---|---|---|
| `whoami` | `GET agent/staff/me` | any | — | ✓ | ✓ | ✓ |
| `list_orders`, `get_order` | `agent/staff/orders`, `orders/{id}` | `admin:orders:read` | `order.view_order` | ✓ | ✓ | ✓ |
| `sales_report` | `agent/staff/sales` (`src/order/reporting/turnover.py`) | `admin:sales:read` | `order.view_turnover_report` | | ✓ | ✓ |
| `profit_report` | `agent/staff/profit` (`src/order/reporting/profit.py`) | `admin:profit:read` | `order.view_profit_report` | | | ✓ |
| `list_products` | `agent/staff/products` | `admin:catalog:read` | `product.view_product` | ✓ | ✓ | ✓ |
| `find_customers` | `agent/staff/customers` | `admin:customers:read` | `user.view_useraccount` | ✓ | ✓ | ✓ |
| `list_reviews` | `agent/staff/reviews` | `admin:reviews:read` | `product.view_productreview` | ✓ | ✓ | ✓ |
| `list_messages` | `agent/staff/messages` | `admin:messages:read` | `contact.view_contact` | ✓ | ✓ | ✓ |
| `proposal_status` | `GET agent/staff/proposals/{id}` | any | — | ✓ | ✓ | ✓ |
| `list_pages`, `get_page`, `list_blocks`, `get_block`, `find_link_targets`, `find_media`, `find_icons`, `get_brand_guide`, `search_store`, `review_summary` (listed, and named in the server's instructions, only while the store has product reviews on: `newServer` in `internal/adminmcp/server.go`), `list_versions` | `builder/documents`, `catalogue`, `link-search`, `media`, `builder/brand-guide`, `builder/brain/search`, `builder/brain/reviews`, `versions` | `admin:builder:read` (or `:write`) | builder `view` | ✓ | ✓ | ✓ |
| `create_page`, `add_section`, `update_section`, `move_section`, `remove_section`, `set_texts`, `set_theme`, `restore_version`, `preview_link`, `check_page` | `PUT builder/documents/{key}/draft` with `If-Match` (`"0"` for `create_page`), `restore`, `preview-links`, `publish/check` | `admin:builder:write` | builder `change` | | ✓ | ✓ |

The builder rows are checked by `AgentBuilderAccess` (`src/agent/staff_auth.py`) on the page builder's own routes, and the builder's services refuse an AI app every publish and every media-library change. The gateway validates every draft write against the block's schema from `GET builder/catalogue` before it sends it, with the revision the model read (`grooveshop-agent-gateway/internal/adminmcp/builder_tools.go`, `.claude/rules/adminmcp.md`). The page tools are annotated as adding or changing, never destructive, and none calls a publish, schedule or delete route.

**Build a page from a design.** `create_page` (`grooveshop-agent-gateway/internal/adminmcp/builder_create_page.go`) creates a new `page:<slug>` draft against `If-Match: "0"` (`NEW_DOCUMENT_REVISION` in `grooveshop-django-api/src/builder/services/drafts.py`, refusing reserved slugs and the page limit). To build a page from a design, the model calls `create_page` (key, title, optionally first sections), then `add_section` for each remaining part, then `check_page`, then `preview_link`; a person publishes in the editor. Both `instructions` and `create_page`'s tool description in `grooveshop-agent-gateway/internal/adminmcp/server.go` state this sequence.

**Icons.** An icon setting's schema says `format: "builder-icon"`, and the names are the catalogue's `iconSets`, too many for an answer or a prompt. `find_icons` (`grooveshop-agent-gateway/internal/adminmcp/builder_icons.go`) finds them by a word (a Greek one finds only the ones stores use most) and answers at most 20 names; `get_block` points the model at it. A draft write with a name no set has is refused before it is sent, `unknown_icon` at the setting, with the nearest names when any is near. A name the draft already holds is left alone.

The scope table is `STAFF_SCOPE_PERMISSIONS` (`src/agent/staff.py`). The role columns follow `src/tenant/role_scopes.py`, because the check is the same one the admin makes. Every read tool is annotated `readOnlyHint: true`, `destructiveHint: false`, `idempotentHint: true` and `openWorldHint: false`. Lists are capped at `STAFF_AGENT_LIST_LIMIT`. Reports default to the last `STAFF_AGENT_REPORT_DEFAULT_DAYS` days.

### The working part of a page, the header and the footer

The contact form, the feedback form and the withdrawal are sections their pages
hold exactly once and shown ([Page builder, a page's working part](/flows/page-builder#_10-a-page-s-working-part)).
The store's header and footer hold one each too: the catalogue names it by group
(`groupAnchors`: `header_menu`, `footer_menu`). The gateway says which section that
is and leaves the rule to Django:

- `get_page`, `list_blocks` and `get_block` show the block's `anchorOf`, the
  pages it is the working part of, or the group (`group:footer`), and the tools' descriptions say it can be
  moved, never hidden, removed or added again (`internal/adminmcp/builder_catalogue.go`,
  `internal/adminmcp/builder_tools.go`, `internal/adminmcp/server.go`). A
  catalogue without it shows nothing; one whose `groupAnchors` names a section it
  does not have is refused.
- No tool refuses first. Django's `anchor_missing`, `anchor_hidden` and
  `anchor_repeated` come back with its reason and a hint saying what to do
  instead (`internal/adminmcp/server.go`, `invalidDocumentHint`). A page stored
  with it hidden or twice refuses every change until a person puts it right in
  the editor, and the hint says to tell them and not to try again.
- The anchor may be placed on `template:contact` and `page:contact` alike
  (`internal/adminmcp/builder_placement.go`, `placementAllowed`). There too: a
  group takes the sections `groupAccepts` lists beside its own (`free_section`
  around the header and the footer), and a page type `templateAccepts` lists
  (`message`) takes those and its anchor alone.
- An app changes the header or the footer once the store has saved it: a document
  never saved is a 404 in Django (`src/builder/views/documents.py`), and
  `create_page` makes pages only.
- The editor assistant's copy never reaches Django, so its prompt states the
  rule (`internal/builderassistant/prompt.go`) and the editor drops a proposed
  change that breaks it.

## The draft view (MCP Apps)

An app that runs MCP Apps (extension `io.modelcontextprotocol/ui`, spec 2026-01-26) shows each page tool's result in a view the gateway serves: the draft page through its share-preview link, with **Keep** and **Undo**. Every other client ignores the tools' `_meta` and reads the same results and preview link as text: the stateless server cannot see a client's `initialize` capabilities, so the tools always carry it, as the spec's text-only fallback allows.

```mermaid
sequenceDiagram
  participant H as AI app (MCP Apps host)
  participant V as Draft view (sandboxed iframe)
  participant GW as Gateway /mcp/admin
  participant API as Store API (Django)
  H->>GW: resources/read ui://admin/draft-preview
  GW-->>H: HTML, _meta.ui.csp.frameDomains = [https://<store>]
  H->>GW: tools/call update_section (revision N)
  GW->>API: PUT builder/documents/{key}/draft, If-Match N
  GW-->>H: {page, revision N+1}
  H->>V: ui/notifications/tool-input, tool-result
  Note over V: "Show preview" (no call yet)
  V->>H: on Show preview: tools/call preview_link (revision N+1)
  H->>GW: preview_link
  GW-->>V: share-preview URL on https://<store>
  Note over V: framed if the host approved the origin, else "Open preview"
  V->>H: Undo: tools/call list_versions, then restore_version (If-Match N+1)
  H->>GW: restore_version
  GW->>API: POST builder/documents/{key}/versions/{n}/restore, If-Match N+1
```

1. **The tools name the view.** `preview_link`, `create_page`, `add_section`, `update_section`, `move_section`, `remove_section`, `set_texts`, `set_theme` and `restore_version` carry `_meta.ui.resourceUri` = `ui://admin/draft-preview`, with visibility left at the default (model and app), so the view may call tools itself (`grooveshop-agent-gateway/internal/adminmcp/server.go`, through `surface.draftView` in `internal/adminmcp/pages.go`). The editor's assistant's servers name no view and serve none (`internal/adminmcp/editor.go`).
2. **The resource.** `internal/adminmcp/draft_view.go` serves one self-contained HTML document (`internal/adminmcp/draft_view.html`, embedded) as `text/html;profile=mcp-app`. Its `resources/read` `_meta.ui.csp` declares one origin, the store's primary domain (`storefront.Origin(t.PrimaryHost())`), as `frameDomains`, the origin `preview_link` builds the share link on. No resource, connect or base-uri domain is declared: the script and style are inline, and the host's restrictive default holds for the rest.
3. **The preview.** On the tool's result the view shows a **Show preview** button and calls nothing: `preview_link` runs only when the person presses it, for the write's revision. Every call makes a new share link, and Django caps a store's open AI-app links (`BUILDER_MAX_AGENT_PREVIEW_LINKS`, store-wide, one hour each), so a view that asked by itself would use them up and block the model's own `preview_link` (`TestTheDraftViewMakesAPreviewLinkOnlyWhenAsked`). It frames the link only when the host lists that origin in `hostCapabilities.sandbox.csp.frameDomains`. Otherwise it offers **Open preview**, which asks the host to open the link (`ui/open-link`). claude.ai allows no nested frame in a view today, so it shows the button. The storefront's share-preview page lets any https page frame it (`grooveshop-storefront-ui-node-nuxt/server/utils/builderSession.ts`, `builderFraming`; [Security, Framing](/platform/security#framing)).
4. **Keep** calls no tool. The draft stays a draft, and the view tells the model so through `ui/update-model-context`.
5. **Undo** takes back exactly the app's last write. Django keeps the draft an app's write replaces as the version just before the app's own (`grooveshop-django-api/src/builder/services/drafts.py`, `save_draft` and `_keep_before_ai`). The view reads `list_versions`, requires the newest version to be an app's checkpoint, and calls `restore_version` on the version before it, with the write's revision as `If-Match`.
6. **The language** of the view's labels follows the host's `locale` (Greek or English).

| Undo meets | Answer |
|---|---|
| The write changed nothing (its revision did not move) | No Undo offered: "Nothing changed on this page." |
| The result came from `create_page`, `restore_version` or `preview_link`, or the host named no tool (`hostContext.toolInfo`) | No Undo offered |
| The newest version is not an app's checkpoint (a person published since, for one) | Refused before any write: the page changed since; use the editor's version history |
| A save since moved the draft | `restore_version` answers `revision_conflict`: the view says the page changed since, nothing is undone |
| `list_versions` or `restore_version` fails for another reason (unavailable, throttled) | Nothing changed: the view says Undo failed and keeps **Keep** and **Undo** for another try |
| A successful Undo | The view says the change was undone, drops the frame and the link of the replaced draft, and offers **Show preview** again |
| Show preview fails | The view says the preview could not be made and offers **Show preview** again |
| The host cannot call tools (`serverTools` missing) | No preview and no Undo; the view asks to request a preview link in the chat |

Only the newest preview request may change the view: a preview still on its way when Undo succeeds, or when a newer result arrives, is ignored. The view calls only `preview_link`, `list_versions` and `restore_version` (`TestTheDraftViewCallsOnlyOurDraftTools`), so nothing in it publishes.

## Proposed changes (propose and confirm)

Actions outside the page builder are declared in Django's action registry (`grooveshop-django-api/src/agent/actions/registry.py`) and run through `POST /api/v1/agent/staff/actions/<name>` (`src/agent/actions/views.py: StaffAgentActionRunView`). A tier A action (a draft) applies at once and answers **200**. A tier B (live, customer-visible) or tier C (outward) action never runs on the AI app's word:

1. **Propose.** `proposals.propose` (`src/agent/actions/proposals.py`) validates the input, checks that the staff member's AI app has fewer than `STAFF_AGENT_WAITING_PROPOSALS_LIMIT` waiting proposals in the store (409 `too_many_proposals` otherwise), and records an `AgentChange` in state `proposed` with the validated input, a SHA-256 digest of `current_state` (`expected_state`) and `expires_at` (`AGENT_PROPOSAL_TTL_MINUTES` from now; 60 by default, 10–10080). The endpoint answers **202** with `{action, tier, state, change, expiresAt, adminUrl}`.
2. **Poll.** The AI app may read how a proposal stands through `GET /api/v1/agent/staff/proposals/<id>` (`StaffAgentProposalView`, scoped to the same `staff_id` and OAuth `agent_client_id`). No token-authenticated route can approve or decline a proposal (`403 person_required`).
3. **Confirm or decline.** A signed-in staff member with the action's permission opens `adminUrl` (`Settings → AI Changes`, `src/agent/admin.py: AgentChangeAdmin`) and clicks **Approve** (`proposals.apply`) or **Decline** (`proposals.decline`). `apply` locks the row, re-checks expiry, store features, approver permission, proposer eligibility and app connection, re-validates the stored input and compares `current_state` against `expected_state` (409 `proposal_stale` if what it would overwrite changed since), then runs the service and clears the stored input. Unconfirmed proposals are marked expired by `expire-agent-proposals` every five minutes (and treated as expired inline once `expires_at` passes).

For the full action registry, serializer constraints, state digest rules and audit retention, see [Agent actions](/django/reference/agent-actions).

### What the AI app sees

The gateway (`grooveshop-agent-gateway/internal/adminmcp/proposals.go`) has no route that decides a proposal. It shows the way to the admin page and reports how the proposal ended.

| The client | The call answers |
|---|---|
| Declares URL mode elicitation (protocol 2026-07-28) | An input request with one link, the proposal's admin page, never signed in for anyone, with a message in the store's language (Greek, else English), and a request state |
| Anything else (no elicitation, forms only, an older protocol) | The proposal as an ordinary result: `state: proposed`, `change`, `expiresAt`, `adminUrl` and a note that nothing has changed yet |

The call that comes back after the link reads the proposal and never runs the action again:

| The proposal | The call answers |
|---|---|
| `applied` | Success |
| `proposed`, the link accepted | Tool error `awaiting_approval`; the link is not asked for again |
| `proposed`, the link declined or cancelled | The ordinary proposal result with the link: a client also answers so when it cannot show the request |
| `declined` | Tool error `proposal_declined` |
| `expired` | Tool error `proposal_expired` |

The request state is authenticated (HMAC, with a key derived from `SIGNING_KEY_ENCRYPTION_KEY`), bound to the store, the person, the action and the arguments of the call, and read until a day after the proposal expires. Sent again with the same call, it only reads the proposal again; nothing runs. A state that was altered, was made for another call or is past that day reads nothing and answers `invalid`.

`proposal_status` takes the `change` id and needs no scope of its own: Django answers only the person and the AI app that made the proposal. An app is told apart by its OAuth client, so one that comes back with a new registration cannot read the older proposals; the person finds them in Settings → AI Changes.

With too many proposals waiting the call answers `too_many_proposals`. When the answer to a proposing call is lost it answers `outcome_unknown` and says to look before calling again.

### Environment settings

Declared in `grooveshop-django-api/src/settings/domain.py`:

| Variable | Default | Purpose |
|---|---|---|
| `STAFF_CONNECT_HOST` | `""` | Public-schema host serving the staff OAuth issuer (`connect.grooveshop.space`); empty turns the host off |
| `STAFF_AGENT_LIST_LIMIT` | `50` | Maximum rows returned by one list endpoint under `/api/v1/agent/staff/*` |
| `STAFF_AGENT_WAITING_PROPOSALS_LIMIT` | `50` | Maximum waiting (`proposed`, unexpired) proposals one staff member's AI app may hold in a store at once; past it, `propose` answers 409 `too_many_proposals` |
| `STAFF_AGENT_REPORT_DEFAULT_DAYS` | `30` | Default lookback window (days) for sales and profit reports when no start date is given |

## Invariants

- **A customer token never opens a staff tool.** Staff tokens are looked up in `public` only, and customer tokens live in the store's schema. Proven on real schemas in `tests_mt/test_staff_agent_schema_binding.py`, and against a real stack in `internal/realstack/staff_test.go`.
- **A staff token works only on the store it was connected to**, and only while the holder is on that store's team. The resource and the membership are both checked on every call.
- **A staff token never opens the shopper surface.** It is not in the store's token table, and its resource is not `/mcp`.
- **No structured field carries a street or phone.** Order detail carries city and country; customers carry name, email and order counts. Free text is the exception: a review, an order note or a contact message is returned as the customer wrote it (marked untrusted), street or phone included.
- **No customer data or token in logs.** The gateway logs the tool, store, outcome and duration of each call. Django's request log already redacts `Authorization`.
- **The platform host keeps its basic-auth.** The connect host serves only the issuer (`src/agent/urls_connect.py`), so leaving it outside basic-auth opens nothing else. On staging, the connect host's browser pages stay behind staging basic-auth (`grooveshop-infrastructure/manifests/app-constructs/grooveshop/overlays/staging/ingress-connect.yaml`).

## Failure modes

| What happens | Answer |
|---|---|
| The store has not turned `staff_ai_access` on | 404 on `/mcp/admin`, its metadata and `/api/v1/agent/staff/*`; the consent refuses |
| The store turned it off while an app is connected | Tool error `access_off` until the gateway's tenant cache catches up, then 404 |
| No bearer on `/mcp/admin` | 401, `scope="admin:orders:read …"`, `resource_metadata` |
| An unknown, expired or revoked token; a refresh token sent as the bearer; another store's token; not on the team; `is_staff` cleared | 401 `error="invalid_token"`: the client connects again |
| Scope not granted at consent | Tool error `not_granted`: disconnect and connect again, approving it. Every area scope of the AI app's writes is declared at once (`grooveshop-django-api/src/tenant/migrations/0085_staff_clients_action_scopes.py`), so staff connected before it reconnect once |
| Role does not open the area | Tool error `not_allowed` (Django: 403) |
| An authorize request naming no store, or an unknown one | 400 page on the connect host, before sign-in |
| A token request with no `resource`, or one naming no store | 400 `invalid_target` (RFC 8707), as for a `resource` with a query component: the staff issuer requires the `resource` on the token request too. The exception is the `refresh_token` grant (`AgentOIDCAdapter.validate_resource_uris`, `src/agent/oidc.py`): without a `resource` it is issued for the store its grant holds, and a rotated refresh token keeps it |
| A refresh naming a store other than its grant's | 400 `invalid_target`: allauth refuses a resource outside the grant (RFC 8707 section 2.2). The refresh token is spent by then (allauth rotates it before checking the resource), so the app has to connect again |
| Signed in, but not on that store's team | 403 page, no consent form |
| An account with no authenticator yet | Asked to set one up in the admin first |
| One staff member's AI app already has `STAFF_AGENT_WAITING_PROPOSALS_LIMIT` waiting proposals in the store | 409 `too_many_proposals`: decide waiting proposals in the admin or wait for them to expire |
| The record a waiting proposal would overwrite changed since it was proposed, or the action now reads the stored input as another value (a deploy changed its serializer) | 409 `proposal_stale`: nothing is applied; the AI app must propose it again |
| The stored input no longer validates against the action (a deploy tightened it) | 400 with the field errors (`_still_reads`, `src/agent/actions/proposals.py`): nothing is applied and the proposal keeps waiting until it is declined or expires |
| Django down | Gateway 503 on verification; `unavailable` on a tool |

## The page editor's assistant

The editor's own AI assistant ([The AI assistant](/flows/page-builder-editor#_19-the-ai-assistant) on the storefront side, where [a page from a design](/flows/page-builder-editor#_19-the-ai-assistant) is planned and built too) is served by the gateway's `POST /builder/assistant`, and its plan of a page from a design by `POST /builder/assistant/plan` (`grooveshop-agent-gateway/internal/builderassistant/service.go`). It is not an outside AI app, so neither `staff_ai_access` nor a staff OAuth token is involved: the store's AI profile gates it, and the person's builder session authorizes it.

```mermaid
sequenceDiagram
  participant Ed as Editor (browser)
  participant SF as Storefront server
  participant GW as Gateway /builder/assistant
  participant API as Store API (Django)
  participant M as The store's AI provider
  Ed->>SF: POST /api/builder/assistant (working copy, node, mode, message)
  SF->>GW: same body, Authorization: StaffBearer, in the cluster
  GW->>API: GET builder/staff-session (who, which role)
  GW->>API: GET builder/brand-guide (StaffBearer)
  GW->>API: GET tenant/ai-usage (budget, cached 60 s)
  GW->>M: model loop over the page tools on the turn's copy
  GW->>API: GET builder/catalogue, link-search, media (StaffBearer)
  GW-->>SF: SSE: delta, tool, proposal, ideas, error, done
  SF-->>Ed: the stream as it comes
  GW->>API: POST tenant/ai-usage (feature builder)
```

**Route.** `POST /builder/assistant` and `POST /builder/assistant/plan` on the store's host (the store from the real `Host` header). Only the storefront's server calls them, in the cluster; no ingress routes them. Both skip the gateway's per-client rate limiter as `/internal/*` does (`exceptInCluster`, `internal/server/routes.go`), because every editor arrives from the storefront pods' addresses and would share one bucket.

**Before the stream**, in this order, each refusal JSON `{error, code}` with the message in the request's `locale`; the 404, and the 400 for a body that does not decode or fails its field checks, speak the store's default:

| Check | Refusal |
|---|---|
| The store's AI profile is valid | 404 `assistant_unavailable` |
| The body: one JSON object of known fields, `documentKey` present, `locale` a language tag. On `POST /builder/assistant`: `document.draft` present, `nodeId` null or non-empty, `mode` `change` or `ideas` (with a node), optional `plan` (`change` mode only; later turns carry the plan, never the images), at most `BUILDER_ASSISTANT_MAX_HISTORY` earlier messages, at most `BUILDER_ASSISTANT_MAX_BODY_BYTES`. On `POST /builder/assistant/plan`: `mode` `plan`, `references` (`images[{mediaType,data}]`, `html`, `textsAreMine`) present, no `document`, `nodeId`, `history` or `plan`, at most `BUILDER_REFERENCE_MAX_BODY_BYTES` | 400 `bad_request` |
| `Authorization: StaffBearer <token>` present, and Django's `GET /api/v1/builder/staff-session` accepts it | 401 `session_expired` |
| The person still holds a role, and it is `admin`, `owner` or `superuser` | 403 `cannot_edit` |
| Django throttled the check | 429 `rate_limited`, its `Retry-After` |
| On `POST /builder/assistant/plan`, the reference (`references`): caps on image count, size and dimensions, HTML size, and image format (PNG, or a baseline or extended sequential JPEG with no more scans than components; other JPEG kinds are refused, PNG recommended) | 400 `reference_rejected` (the cap in the message) |
| The document: `documentKey` a page, template or group, a draft that decodes, `nodeId` a node it holds (`adminmcp.NewEditorTurn`), and on a `change` turn carrying `plan`, the plan passes the gateway's checks | 400 `bad_request`, in `locale` |
| The store's brand guide (`GET /api/v1/builder/brand-guide`, `django.Client.GetBrandGuide` with the editor's `StaffBearer`; Django answers 200 with `revision: 0` when none is saved yet; skipped on `POST /builder/assistant/plan`) | Same refusal mapping as the session check (`401 session_expired`, `403 cannot_edit`, `429 rate_limited` with `Retry-After`, else `503 unavailable`); spends no quota turn |
| The store's monthly AI budget (`ai.Budget`, shared with the chat) | 403 `budget_exhausted` with `resetsAt`, Django's renewal date |
| The turn quota: `BUILDER_ASSISTANT_STORE_TURNS_PER_HOUR` per store per clock hour and `BUILDER_ASSISTANT_STAFF_TURNS_PER_DAY` per staff member per store per UTC day, in Redis (`ai.Quota`, `ag:{schema}:builder:quota:…`), spent only for a turn every check above lets through, so no refusal costs a turn | 429 `rate_limited`, `Retry-After` until the window resets |
| Redis or Django failed in any check | 503 `unavailable` |

**The turn.** `adminmcp.EditorTurn` (`internal/adminmcp/editor.go`) holds a copy of the page the editor sent; Django is never asked for it. The model loop (`internal/modelloop/loop.go`, shared with the chat) offers `get_page`, `list_blocks`, `get_block`, `find_link_targets`, `find_media`, `find_icons`, `search_store` and `review_summary` (`editorReads` in `internal/adminmcp/editor.go`; it does not include `get_brand_guide`, because the guide is already in the system prompt, whereas on `/mcp/admin` `update_section` and `set_texts` tell the model to call `get_brand_guide` via `adminSurface.brandGuideCue` in `internal/adminmcp/pages.go` and `internal/adminmcp/server.go`), and in `change` mode the draft writes `add_section`, `update_section`, `move_section`, `remove_section` and `set_texts`; in `ideas` mode `offer_ideas` instead, which offers one to three versions of the selected node. These are the `/mcp/admin` handlers themselves, with the same checks. The catalogue, link and media reads go to Django with the session token; a draft save replaces the copy and moves its revision by one, and nothing reaches a Django write route. With a node selected, a write outside it is the tool error `outside_selection`, which the model reads and corrects. Limits: `BUILDER_ASSISTANT_MAX_ITERATIONS` model calls of `BUILDER_ASSISTANT_MAX_TOKENS` within `BUILDER_ASSISTANT_TURN_TIMEOUT`; the last call is offered no tools and told to answer now, and a response cut short fails the turn, as in the chat ([The chatbot](/flows/agentic-commerce#the-chatbot)). For every saved brand guide (`revision > 0`), the system prompt (`systemPrompt` and `brandGuideBlock` in `internal/builderassistant/prompt.go`) carries a delimited `STORE BRAND GUIDE` block (marked as store-authored data governing wording and style only, never overriding tool rules): the form of address always (noting `εσείς` vs `εσύ` for Greek), the `neverTranslate` terms when there are any, and each language in `servedLanguages` that has guidance (`about`, `tone`, `avoid`, `examples`); every store value is quoted (`%q`) so none can break out of the block, and nothing is truncated; a store that has saved no guide gets one line saying so instead (`noBrandGuide`), because the write tools point at the guide in the instructions (Django's caps and routes are documented in [Page builder: brand guide](/django/reference/builder/brand-guide)). The prompt also keeps the store's own voice: unless the person asks, it never changes a brand name, a slogan or deliberate wordplay, and asked to check or fix a page it changes a text only when it is clearly wrong (a typo, a broken sentence, contradicting texts, a button with no text or link), else mentions it; it says only what it checked and changed. `search_store` looks up the store's own products, blog posts, builder pages and content pages (Django `GET builder/brain/search`); `review_summary` summarises approved product reviews with the reviewers' details redacted (`GET builder/brain/reviews`, which answers 404 when product reviews are off). The turn offers `review_summary` only while the store has product reviews on (`offeredTools` in `internal/builderassistant/service.go`, from the tenant's `Features.ProductReviews`), and the prompt names it only then (`storeFactsRule` in `internal/builderassistant/prompt.go`). The prompt tells the model that facts about the store's products, posts and pages, and what customers say, come from these tools and are never invented, and that a review excerpt is never presented as a quote from a named customer. Both tools' behaviour is documented in `grooveshop-django-api/docs/builder/brain.md` (`src/builder/brain.py`, `src/builder/views/brain.py`). A failed tool is explained with its reason in the editor's language.

**The stream**, `text/event-stream`:

| Event | Data | When |
|---|---|---|
| `delta` | `{text}` | The assistant's words, as they stream |
| `tool` | `{name, status: running\|done\|error, nodeId?}` | Before and after each tool call; `nodeId` is the node it names |
| `proposal` | `{draft, i18n}` | The whole copy after each write that succeeded |
| `ideas` | `{options: [{title, summary, draft, i18n}]}` | After `offer_ideas`, the whole page per option |
| `plan` | `{textsAreMine, sections: [{type, intent, textsSeen, layoutNotes}], unmatched: [{what, why}]}` | A `plan` turn's result, after `tool` events for `propose_page_plan`; no `proposal` |
| `error` | `{message, code, retryAfter?}` | `rate_limited` (the provider throttled; `retryAfter` its wait), `provider_error`, `reference_unreadable`, `plan_invalid`, `turn_timeout`, `shutting_down`, `turn_failed` |
| `done` | `{}` | The turn finished |

A stream that ends without `done` or `error` is a failed turn; a caller that leaves cancels the model call. After the last event the turn's tokens are reported to Django as feature `builder`, on a context the shutdown cannot end, bounded by `UPSTREAM_TIMEOUT`: the same tail as the chat's, so the shutdown window needs nothing more. The person keeps a change in the editor, which saves it with `assistant: true`.

The full contract is `grooveshop-agent-gateway/.claude/rules/builder-assistant-sse.md`.

## Writes outside the page builder

They are the actions of Django's registry ([Agent actions](/django/reference/agent-actions)), approved as above for tiers B and C. Refunds, payment capture or cancellation, order cancellation, deletions, customer-data edits, settings, team changes and replies to customers stay out of MCP.

## Source

| Concern | Files |
|---|---|
| Policy: scopes, resource, role check | `grooveshop-django-api/src/agent/staff.py` |
| Which `resource` each issuer accepts; a refusal at the token endpoint is allauth's 400 `invalid_target` | `grooveshop-django-api/src/agent/oidc.py` |
| The two issuers | `grooveshop-django-api/src/agent/oidc.py`, `src/settings/application.py` (`SHARED_APPS`), `src/settings/domain.py` (`STAFF_CONNECT_HOST`) |
| Connect host routing and pages | `grooveshop-django-api/src/tenant/middleware.py`, `src/agent/urls_connect.py`, `src/agent/staff_connect.py`, `src/core/templates/agent/staff_connect/` |
| Staff API | `grooveshop-django-api/src/agent/staff_auth.py`, `src/agent/staff_views.py`, `src/agent/staff_serializers.py`, `src/agent/urls.py` |
| Proposed changes (propose / confirm) | `grooveshop-django-api/src/agent/actions/proposals.py`, `src/agent/actions/views.py`, `src/agent/admin.py`, `src/settings/store_settings.py` (`AGENT_PROPOSAL_TTL_MINUTES`), `src/settings/domain.py` (`STAFF_AGENT_WAITING_PROPOSALS_LIMIT`), `grooveshop-agent-gateway/internal/adminmcp/proposals.go`, `internal/adminmcp/proposals_test.go` |
| Gateway server | `grooveshop-agent-gateway/internal/adminmcp/`, `internal/django/client_staff.go`, `internal/django/client_builder.go`, `internal/server/routes.go` |
| The draft view (MCP Apps) | `grooveshop-agent-gateway/internal/adminmcp/draft_view.go`, `internal/adminmcp/draft_view.html`, `internal/adminmcp/draft_view_test.go`, `internal/realstack/builder_test.go` (`TestTheDraftViewUndoesExactlyTheAppsWrite`); the share page's framing, `grooveshop-storefront-ui-node-nuxt/server/utils/builderSession.ts` |
| The editor's assistant | `grooveshop-agent-gateway/internal/builderassistant/service.go`, `internal/builderassistant/prompt.go`, `internal/adminmcp/server.go`, `internal/adminmcp/editor.go`, `internal/adminmcp/pages.go`, `internal/modelloop/`, `internal/ai/quota.go`, `.claude/rules/builder-assistant-sse.md`; Django's `grooveshop-django-api/src/builder/session_api.py` (`GET builder/staff-session`), `src/builder/brand_guide.py`, `src/builder/views/brand_guide.py` |
| Assistant tests | `grooveshop-agent-gateway/internal/builderassistant/service_test.go`, `internal/adminmcp/editor_test.go`, `internal/integration/builder_assistant_test.go`, `internal/server/routes_test.go` |
| Routes | `grooveshop-infrastructure/manifests/app-constructs/grooveshop/overlays/*/ingress-connect.yaml`, the stores' ingresses |
| Tests | `grooveshop-django-api/tests/unit/agent/test_staff_agent_api.py`, `tests_mt/test_staff_agent_schema_binding.py`, `grooveshop-agent-gateway/internal/adminmcp/adminmcp_test.go`, `internal/realstack/staff_test.go` |
| Runbook | `grooveshop-agent-gateway/docs/agent-protocols-runbook.md` §7 |
