---
title: Page builder editor
description: "The storefront's visual page editor at /_builder: who may open it and in which mode, the platform look it is drawn in, the staff proxy routes it reads and saves documents through, the outline of a page and its section groups, structural changes with undo and redo, the settings forms generated from each block's schema, the live preview that draws the store's real pages with the working copies, the autosave with its conflict, refusal, retry and recovery paths, the address that keeps its view, and the labels it names blocks with."
---

# Page builder editor

The editor is where a store's staff compose its pages. It is a route of the
storefront itself, `/_builder` on the store's own host, opened from the store
admin with a single-use ticket ([Page builder foundation](/flows/page-builder),
section 9). It reads and writes builder documents through staff-only proxy
routes that forward the staff token to Django
([Page builder data](/flows/page-builder-data)).

It is built in slices. Today it opens a page with the store's section groups,
shows their outline, changes their structure (move, also by dragging a row of
the outline, duplicate, hide, remove)
and the settings of any section or block, in any language the store serves,
with undo and redo, draws every
change in a live preview of the store's real page, where a section is selected
and changed in place, saves every change as it goes, and publishes the page
and its section groups together, now or at a time it schedules. It also edits
the store's theme and the lists and records a block shows. Each slice extends
this page.

## Diagram

The editor and its documents:

```mermaid
flowchart TD
  Admin["Store admin: Edit storefront"] -->|"ticket"| Page["/_builder (ClientOnly)"]
  Page --> Shell["Builder/Shell: sign-in states"]
  Shell --> Editor["Builder/Editor"]
  View["useBuilderEditorView:<br/>?doc= ?node= ?device="] --> Editor
  Editor --> Outline["Builder/Outline:<br/>UTree per document"]
  Editor --> TopBar["Builder/TopBar: page switcher,<br/>view-only notice, account"]
  Editor --> Store["builderEditor store"]
  Store --> Autosave["builderAutosave store"]
  Store -->|"GET /api/builder/documents"| List["documents/index.get"]
  Store -->|"GET /api/builder/documents/key"| Detail["documents/[key]/index.get"]
  Autosave -->|"PUT .../draft, If-Match"| Draft["documents/[key]/draft.put"]
  List -->|"StaffBearer"| Django["Django builder staff API"]
  Detail -->|"StaffBearer"| Django
  Draft -->|"StaffBearer"| Django
```

The canvas and its preview:

```mermaid
flowchart TD
  Editor["Builder/Editor"] --> Canvas["Builder/Canvas: iframe of the<br/>store page ?builder-canvas"]
  Canvas <-->|"postMessage, same origin"| Bridge["canvas bridge in the framed page"]
  Bridge -->|"POST /api/builder/preview"| Preview["preview.post:<br/>builderPageOf, builderNavigationOf"]
  Bridge --> Seams["useBuilderPage, useNavigation:<br/>the preview in place of the release"]
  Preview -->|"POST builder/preview/resolve, StaffBearer"| Django["Django builder staff API"]
```

## How it works

### 1. Who opens it, and in which mode

The page signs in as before (`useBuilderSession`), then mounts the editor with
the session. The session states the staff member's role in the store:
`staff`, `admin`, `owner`, or `superuser` for a platform superuser
(`BUILDER_STAFF_ROLES`; the storefront's schema refuses any other value).

`admin`, `owner` and `superuser` edit (`BUILDER_EDITING_ROLES`). STAFF open the
editor read-only: the outline and every page are browsable, the top bar shows a
"View only" notice that says why, and no control that writes is offered. Django
refuses STAFF writes either way. The store exposes it as `canEdit`
(`app/stores/builderEditor.ts`).

### 2. The platform's look, not the store's

The editor is not the store. On a store's host Nuxt UI's `primary` is the
store's brand, so the editor sets its own palette from `appConfig.builder`
(`app/layouts/builder.vue`, `updateAppConfig`), and the store's design, theme
tokens and font faces are left off its page: `isBuilderEditorPath`
(`shared/utils/builderEditor.ts`) is checked by `app/plugins/design.ts`,
`server/plugins/tenant-theme.ts` and `server/plugins/tenant-fonts.ts`. It matches `/_builder` in every language
and nothing else. Staff leave the editor by a full page load, which gives the
storefront its own look back. The store's design is what the preview shows.

**The top bar on a phone** (`Builder/TopBar`). Below Tailwind's `sm`
(`width < 40rem`) the bar keeps the exit, the outline, the page switcher, the
language (its code only), Undo, Redo, the save status (a failed save's retry
is an icon that stands for it), Publish and the settings button. The account
menu's button becomes "More", which holds the assistant, "New page", "Share a
preview", "Version history", the person's name and role, and "Sign out", each
under the same conditions as its button on a wider screen. `Builder/NewPage`,
`Builder/ShareDialog` and `Builder/VersionHistory` then take `inMenu`, draw no
trigger and are opened through `v-model:open`, once the menu has closed and
"More" has the focus, so that closing the window gives the focus back to it.

### 3. Reading and saving documents

Three staff routes, each behind `requireBuilderStaff` (401 without a session),
forwarding the token as `StaffBearer`, answered `private, no-store` and never
cached:

| Route | Django | Answers |
|---|---|---|
| `GET /api/builder/documents` | `GET builder/documents`, every page at Django's largest page size | the whole list: key, kind, draft revision, published version, whether the draft has unpublished changes, who saved last |
| `GET /api/builder/documents/<key>` | `GET builder/documents/<key>` | the envelope and the working copy, `draft` and its overlay `i18n`, the content untouched |
| `PUT /api/builder/documents/<key>/draft` | `PUT builder/documents/<key>/draft`, `If-Match` passed on | the saved document; Django's 409 `revision_conflict` and 400 `invalid_document` as they are, and its documented 503 `storefront_unavailable` (`forwardUpstreamDocumentedError`) |

The save checks the body by its structure only (`ZodBuilderDraftWrite`: the
draft's shape and the overlay's `i18n[locale][node][pointer]`) and `If-Match`
as a revision number; what a block's settings may hold is Django's check,
against this build's catalogue.

A key is checked against Django's own pattern first
(`BUILDER_DOCUMENT_KEY_PATTERN`). Django's 4xx answers come back as they are.

### 4. Opening a page

`useBuilderEditorStore().open(key)` reads the list, then the page and every
section group the store has (`group:header`, `group:mobile`, `group:footer`;
`BUILDER_EDITOR_GROUPS`) that it has not opened yet. Each working copy is
checked by its structure (`ZodBuilderDraft`, `ZodBuilderOverlay`): ids Django
accepts, and each `order` / `blockOrder` naming every node of its map exactly
once. Every node is brought to its block's current version (`upgradeDraft`,
`app/utils/builderWorkingCopy.ts`), the only version Django accepts in a save.
A copy that fails either is not opened (`unreadable`), so it can never be
saved back mangled. A page with an anchor is completed as it is opened, and one
nobody has saved is listed too ([A page's anchor](#_20-a-page-s-anchor)). The editor also shows `notFound` (with a way back to the home page)
and `error` (with a retry).

### 5. The outline

`Builder/Outline` draws one `Builder/OutlineTree` (a flat `UTree`, `nested: false`) per document, top to bottom as the
storefront draws them: the groups above the page, the page, the groups below
it (`BUILDER_EDITOR_GROUPS_BELOW_PAGE`). `builderOutline`
(`app/utils/builderOutline.ts`) lists each document's sections and their blocks
in order. A row is named by its node's own title when it has one, "New
arrivals" rather than "Product grid": the first non-empty of the block's
`editor.title` settings (`defineBlock`; editor-only, never in the catalogue).
Otherwise it shows the block's name. A static part (`BlockConfig.static`) is
named by its slot (`parts.<slot>` in the labels: "Κύριο κουμπί"), with a pin
icon and no drag handle. A hidden node is dimmed and says so to a
screen reader. A row's reference is `<document key>/<node id>`
(`builderNodeRef`).

### 6. Changing the structure

The toolbar under the outline (`Builder/NodeActions`) acts on the selected
node through `useBuilderSelection`: move up and down (also Alt+Arrow), duplicate
(the node, its blocks and their translations under fresh ids, refused where the
parent's `maxBlocks` or a type's `maxPerTemplate` would be exceeded:
`canDuplicateNode`), hide from shoppers or show again (`disabled`), and
remove after a confirmation (with every translation of the removed nodes). Each
is a pure function of the working copy (`app/utils/builderWorkingCopy.ts`). A
static part (`builderStaticSlot`) offers only hide and show: it is moved,
copied and removed with its section, and a duplicated section's parts take the
ids derived from the copy's (`duplicateNode`). A new section from the library
arrives with its parts, each from its block's default preset
(`builderPresetNode`). A page's [anchor](#_20-a-page-s-anchor) offers only moving.

A row of the outline is also dragged by its handle (its icon, which turns into
a grip on hover and always shows one on a touch screen) to a new place among
its siblings: a section among the sections of its document, a block among the
blocks of its parent, never into another parent or document, as Move up and
Move down do. While a row is dragged, the rows under every sibling are folded
away, so a drop between two siblings is never a drop among one's blocks
(`builderOutlineDrag`, `builderOutlineDropIndex` in
`app/utils/builderOutline.ts`). The drag is Sortable.js through VueUse's
`useSortable` (`@vueuse/integrations`), the path Nuxt UI documents for
`UTree`; the dragged row's DOM move is undone and the outline redrawn from the
document. Keyboard users move with Alt+Arrow or the toolbar, the
single-pointer alternative WCAG 2.5.7 asks for.

Every move, from the toolbar, the shortcut or a drag, goes through
`useBuilderEditorStore().move(key, nodeId, to)` (`canMoveNode`, `moveNode`
take the target place among the siblings) and is announced through Nuxt's
`useAnnouncer` and the `<NuxtAnnouncer>` of the builder layout: "Hero
carousel moved to position 3 of 13".

Every change goes through `useBuilderEditorStore().change`, which records it
for undo (`BUILDER_HISTORY_LIMIT` steps, across every open document, kept
through saves) and hands the document to the autosave. Undo and redo are in the
top bar and on Cmd/Ctrl+Z, Shift+Cmd/Ctrl+Z and Cmd/Ctrl+Y, never while a text
field has focus, which keeps its own undo. Every shortcut of the editor on a letter answers
the Greek letter of the same key too (Ctrl+ζ; `app/utils/greekKeys.ts`), in the editor and in
the page it frames. Undoing a change of another page opens that page. STAFF get none of this.

### 7. Adding sections and blocks

The library (`Builder/Library.vue`), a command palette of everything that can be added, opens from the "+" of each
document in the outline (a section at its end), from the selection's toolbar
("Add below": a sibling right after it; "Add inside": a block at the end of a
node that takes blocks), and from the preview: a "+" on the bottom edge of
the section under the pointer and of the selected one adds a section right
below it, and one on the top edge of the first section adds one above it, so
every place between sections is one click away. The "+" stays while the
pointer is on it, though the pointer has left the frame, and STAFF get none. Where it was opened is
the library store's target (`useBuilderLibraryStore`: a document and a
`BuilderInsertPoint`, a parent and an index).

- **What it offers** (`builderLibraryOffers`, `app/utils/builderWorkingCopy.ts`):
  at the top of a document, the sections that may sit there
  (`builderPlacementAllowed`, `shared/builder/placement.ts`, a mirror of
  Django's `_placement_allowed`, tested against the same cases,
  `test/fixtures/builder/placement-cases.json`, which Django vendors); inside
  a node, the block types it allows, while nesting is allowed that deep, the
  parts and children the block arrives with included. Never
  a deprecated block, and only one with a preset to insert. Shown but refused,
  with the reason on the row: a block whose store feature is off, one the
  document already holds as many of as its `maxPerTemplate`, anything once the
  parent holds its `maxBlocks`, more of a kind than its `editor.most`, and a list
  once the document has as many as it may. It only filters what is offered; Django
  checks it all again on save.
- **The dialog**: Nuxt UI's `CommandPalette`, one row per block with its
  schematic (`BUILDER_SCHEMATICS`, `app/utils/builderSchematics.ts`), name and one
  line of what it is (`blocks.<type>.description`). With the search empty the rows
  are grouped: sections by their category (`editor.category`), elements by
  `BUILDER_ELEMENT_GROUPS` (`app/utils/builderLibrary.ts`), a part of one element
  under no heading, and above them the last four added since the editor opened
  (`useBuilderLibraryStore`, kept nowhere). Typing shows one list
  (`searchBuilderLibrary`): the palette's own filter is off, since it knows no
  Greek endings, and the word matching is the icon picker's
  (`app/utils/builderSearch.ts`), over each block's names, `blocks.<type>.words` and
  description in every editor language. A refused row is `aria-disabled` and not
  the palette's `disabled`, which the arrow keys skip with its reason. Full screen
  on a phone, where the search does not take the focus by itself.
- **What it inserts** (`builderPresetNode`, `app/utils/builderLibrary.ts`): the
  block's `default` preset (`presets` in the catalogue): its settings, its text
  from the labels in the language a draft is written in (`presets.<type>.<preset>`,
  never the editor's language), and its child blocks, each from its own type's
  default preset, every node under a fresh id. A block added on its own also gets
  its `editor.starts` (a button leads to the products); a section's own part does
  not, and says nothing until the merchant writes it. The new node is selected and drawn
  in the preview. `test/unit/app/builder/presets.spec.ts` holds every block's
  default preset to what a save accepts. A block that needs an image has none
  until the media picker, and is not offered (`gallery_image`, `hero_slide`).
- **A block whose store feature is off.** The published pages leave it out
  (`parseDocument` skips it as `feature_disabled`, with a warning), so turning a
  feature off never leaves a dead section live. A node already stored on the
  document (same id, same block type) no longer blocks a save or a publish;
  only introducing one is refused, and a stored node whose type changed counts
  as introduced (`grooveshop-django-api/src/builder/validation.py:
  validate_document`, its `kept` map). Whenever the selected node's feature is
  off, the inspector (`app/components/Builder/Inspector.vue`, through
  `storeFeatureOn`) shows a note on that node with the feature's name. The
  roles that edit (`BUILDER_EDITING_ROLES`: ADMIN, OWNER) also get its actions:
  a one-click "Remove", and "Turn on" with the feature's name, which opens the
  store admin's page for the first setting that is off in a new tab:
  `GET /api/builder/features` (Django's `builder/features`, staff only, never
  cached: `{ features: { <name>: { on, turnOnUrl } } }`), asked only when a
  selected node's feature is off. `turnOnUrl` is null when the plan keeps the
  feature off (only the platform can change that), and then only "Remove" is
  offered. STAFF, who cannot edit, see the note with no action.

### 8. Settings

The settings pane (`Builder/Inspector`, the right sidebar; a drawer below the
`lg` breakpoint, measured in rem like the styles, so the drawer never opens
where the pane is shown, which would hide the editor from a screen reader) shows a form for the selected node (`Builder/SettingsForm`).
The form is not written per block: `builderSettingsFields(definition, design, part)`
(`app/utils/builderSettingsFields.ts`) reads the block's settings schema as the
catalogue publishes it (`blockSettingsJsonSchema`, `shared/builder/jsonSchema.ts`,
the same JSON Schema Django validates with) and gives each setting a control
(`Builder/SettingField`), in the order the schema declares them. For a static
part (`builderStaticPart` in `app/utils/builderWorkingCopy.ts`), the form is
also narrowed to the settings the parent slot declares in
`editor.partSettings` (`shared/types/builder.ts`, validated against the
element's schema at load by `app/utils/builderEditorBlocks.ts:
buildEditorBlocks`) — for example, `hero_banner`'s and `hero_slide`'s `image`
slot omits `link` because neither draws the image part's link (a picture-only
slide still links its whole picture, through its primary button part's `to`). Any setting a design
or slot omits that still holds a value or has a validation problem stays
reachable under `undrawn` in `Builder/SettingsForm.vue` so it can be cleared.
The settings a block names in `editor.more` are folded under "More settings", open
while one of them has a problem. Between the two groups, `Builder/HeldList` lists what
the node holds, to open, move and add: the nodes of the outline, so it stores
nothing of its own. A setting is named, and helped, by the block's own text when it
has one, else by the one all blocks share (`builderSettingTextKey`,
`app/utils/builderSettingText.ts`).

| Schema | Control |
|---|---|
| a string up to `BUILDER_TEXTAREA_MIN_LENGTH` characters, or longer | one line, or a growing text area |
| an enum | segmented buttons up to `BUILDER_SEGMENTED_CHOICE_MAX` choices, else a select; an enum of fixed routes (`LINK_ROUTES`) names the pages |
| a boolean | a switch; an optional one offers Default, On, Off |
| a number, or a union of numbers | a number field with the schema's bounds (`Builder/NumberInput`). What is typed is read by the marks in it and never by the language (`app/utils/writtenNumber.ts`, the rule of Django's `core.utils.numbers`); one with two readings (`1.500`), or that is no number, is refused with the reason, and the number before it stays |
| `BUILDER_FIELD_PATTERNS` `hexColor`, `httpsUrl` | a colour picker with its hex value, an address |
| an icon (`format: "builder-icon"`, `BUILDER_ICON_FORMAT`) | a button that opens the icon picker (`Builder/IconPicker`); see [Icons](/flows/page-builder-elements#_8-icons) |
| a link (`builderField.link`) | no link, a store page, an external address, or a product, category, post or page picked by name (`Builder/RecordPicker`) |
| a reference (`refs`) | the record picker for its kind: a product, category, blog category, page or content page, saved as its id or key |
| a button's action (`builderField.action`) | what it does (`Builder/ActionField`): a link, or one of the kinds the store has the features for, then the product (`Builder/RecordPicker`) or the offer (`Builder/OfferPicker`, the public offers with a code). The link has no field of its own beside it. Nothing is saved until the target is picked, and a link and an action replace each other (`replacedBy`, `Builder/SettingsForm.vue`) |
| a list of strings | rows that can be added, reordered and removed, up to `maxItems` |
| an object | a group of its own fields |
| the style of an element (`styleSetting`, an object keyed by its parts) | the part, then a step of each scale (`Builder/StyleField`); see [Style](/flows/page-builder-elements#_4-style) |
| rich text | Nuxt UI's editor (`UEditor`, TipTap), writing HTML (`Builder/RichTextField`): bold, italic, underline, strikethrough, headings h2 to h4 (`BUILDER_RICH_TEXT_HEADING_LEVELS`), lists, quote, divider and links to an `https://` address or a store path (`builderRichTextLinkAllowed`); no code and no images. All of it is markup Django's sanitiser keeps, so a save never refuses it (`unsupported_markup`). An emptied field is no text (the editor's own `isEmpty`: no text and no divider). It loads only when a rich text setting is shown (`LazyBuilderRichTextField`), and keeps its own undo while it has focus |

An optional setting offers Default, which takes it out of the node so the
section component falls back to its own default (`setNodeSetting`; an empty
text or list is taken out too). The form checks the settings against the
block's Zod schema as the merchant types and shows the issue on its field;
a save Django refuses (`invalid_document`) shows each problem on the field its
JSON pointer names (`builderProblemSettingPath`, `fieldForSettingPath`).
Typing into one field is one undo step: changes to the same setting of the
same node within `BUILDER_HISTORY_COALESCE_MS` of each other are merged
(`change(key, next, { coalesce })`). STAFF see the form with every control
disabled.

The record picker (`Builder/RecordPicker`, `app/utils/builderRecordPicker.ts`)
finds records as the staff member types, `BUILDER_LINK_SEARCH_DELAY_MS` after
the last key, through `GET /api/builder/link-search` (Django's
`builder/link-search`: only what a link may point at, grouped by kind, at most
`BUILDER_LINK_SEARCH_LIMIT` of each). It names the record a setting already
holds through `GET /api/builder/link-labels` (Django's `builder/link-labels`)
and warns when that record can no longer be linked (`active: false`: a
publish refuses the page with `reference_not_found` until the link is changed,
and a page already published drops the link when it is drawn). Both routes are staff only, never
cached, and ask in the editor's language: Django matches and names records
in that language, else in the store's default.

#### Another language of the store

Every document is written in the platform's default language
(`DEFAULT_LOCALE`, Django's `PARLER_DEFAULT_LANGUAGE_CODE`); its other
languages live in the working copy's overlay, `i18n[locale][node id][pointer]`,
one entry per translatable setting (each block's `translatable` pointers).
A setting with no entry falls back to the draft's text, as the published pages
read it.

For a store that serves more than one language, the top bar's
`Builder/LocaleSwitcher` chooses the language being edited
(`useBuilderEditorView().locale`, `?locale=`, only a language the store
serves). Each language other than the draft's says how many settings of the
page still need translating into it (`builderMissingTranslations`: a
translatable setting with text in the draft and none in that language). In
another language:

- a translatable field shows its translation, with the draft's text as its
  placeholder and a "Not translated" badge until it has one; typing writes the
  overlay (`setNodeTranslation`, `app/utils/builderTranslation.ts`) and never
  the draft, and emptying it takes the entry out, so the setting falls back;
- every other field shows the draft's value, read only, as "Same in every
  language": layout is never per language;
- the form checks what the language reads (`builderTranslatedSettings`: the
  draft with its translations in place) against the block's schema, and a
  save Django refuses shows each problem of that language's overlay
  (`/i18n/<locale>/<id>/<pointer>`) on its field;
- the settings pane names the language ("Translating: English");
- the preview draws the store page in that language (`/en/…?builder-canvas`),
  so the page asks for the preview in it (`X-Language`) and draws its own texts
  in it too.

The outline keeps naming nodes by their draft titles.

### 9. Saving

`useBuilderAutosaveStore` (`app/stores/builderAutosave.ts`) saves a changed
document `BUILDER_AUTOSAVE_DELAY_MS` after the last change: the whole working
copy, against the revision it was made on. One save per document is on its way
at a time. The top bar's status line says where the most urgent document stands.

| Answer | What the editor does |
|---|---|
| 200 | Takes the new revision; saves again at once if the copy changed meanwhile. |
| 409 `revision_conflict` | Stops saving that document and opens `Builder/ConflictDialog`: who saved, when, which sections differ (`changedSections`), then **keep mine** (saved over theirs against their revision, whatever ours holds) or **load theirs** (their copy replaces ours; that document's history is dropped). |
| 400 `invalid_document` | Marks the refused nodes in the outline (`builderProblemNodeId` reads each problem's JSON pointer) and says so; the next change saves again. |
| 401 | Keeps the copy in this browser (`keepBuilderRecovery`, `app/utils/builderRecovery.ts`) and says the session ended. |
| no answer, 5xx (503 `storefront_unavailable` included) | Keeps the copy in this browser and tries again after each of `BUILDER_AUTOSAVE_RETRY_MS`; then stops and offers to try again. |
| any other 4xx | Keeps the copy and says the save failed; offers to try again. |

Leaving the page (`pagehide`, or the tab hidden) saves what waits, with
`keepalive` so the request outlives it. A copy kept in this browser is offered
back by `Builder/RecoveryNotice` when the document next opens, read once per
document (what the running session keeps is never offered to itself), with a
warning when the document has been saved since. The editor warns
`BUILDER_SESSION_WARNING_MS` before the staff session ends.

#### Publishing

ADMIN and OWNER publish from the top bar (`Builder/Publish`; STAFF see no
button, and a dot on it says something has changes). The dialog lists the
page, the section groups drawn around it and, last, the store's theme
(`BUILDER_THEME_DOCUMENT`, which every page draws with; `keys` in
`Builder/Publish.vue`), each with whether it has changes
to publish: a draft Django holds as unpublished (`hasUnpublishedChanges`) or a
change not saved yet. Those with changes are picked to begin with; one without
cannot be picked. An optional note goes with the release (as long as the
generated `zPublishWriteRequest` allows). The theme goes out with the rest, now
or at a time, and the list of publishes to come names it:
`documentLabel` (`app/composables/useBuilderLabels.ts`, `documents.theme` in
`app/builder/labels/{el,en}.json`) calls it "Theme: colours, corners, fonts".

**One naming function.** `documentLabel(key)` is the only way a document is named: the
theme and a section group as the outline names them (`groups.<name>`, for a key
`isBuilderEditorGroup` accepts, never by its path), a page type by its name, a page the
store made by its address. The Publish list, the refusals, the publishes to come
and the failed ones, the presence notice, the share links list, the media
picker's "used by" and the save-conflict dialog all call it (the conflict dialog's title
names the document: "{name} saved {document} in the meantime"; the theme saves
with `If-Match` like a page, so a second save of it gets the same dialog). The
list of what the editor works on is one function too, `documentsWith(key)` in
`useBuilderEditorStore`: the page, the section groups as the outline lists them,
then the theme. `open()`, the Publish list, the presence heartbeat and the version
history's picker read it, so they cannot disagree about what "the open documents" are.

After a release that holds the theme Django purges the `builder` surface
(`invalidated_by=("builder.BuilderRelease",)`, `src/builder/cache_surfaces.py`), which
is registered with `invalidates_tenant_config`, and moves the store's cache
generation (`tenant.signals`), so every cached page of the store is re-keyed and
shows the new look, and the store's emails read the new primary colour. Nothing
else is needed from the storefront.

Publishing first saves the picked documents and waits for those saves
(`useBuilderAutosaveStore().settle`): Django releases the drafts it holds, so a
change still waiting out the autosave delay is saved now, and one that cannot
be saved (refused, retrying, in conflict, signed out) stops the publish with
nothing published, naming the documents. Then `POST /api/builder/publish`
(Django's `builder/publish`, `{ documents, note }`) releases them together, or
none of them:

| Answer | What the editor does |
|---|---|
| 201 | Reads the list and each published document's envelope again (`useBuilderEditorStore().refresh`), closes the dialog and says which release went live. |
| 400 `invalid_document` | Lists every problem by document (the generated `zBuilderDocumentInvalidError`, the one schema the autosave reads too: Django's OpenAPI types this body only as an error), each with "Show", which opens its document and selects the node its pointer names. A theme problem (`insufficient_contrast`, from a failing rule of severity `error`: Django refuses those alone) has no node: its Show opens the theme panel on the rule, see below. |
| any other | Says the publish did not happen, with Django's reason (`useApiError`). |

Before that, as the dialog opens and whenever the picks change, the editor
saves the picked documents the same way and asks `POST
/api/builder/publish/check` (Django's `builder/publish/check`, which writes
nothing): `{ ok, changed, problems }`. Its problems are listed like a refusal,
and Publish stays disabled while there are any; a check overtaken by a newer
one is dropped. Django answers `nothing_to_publish` (with no `document`) when
the picks equal the live release.

**The theme's contrast at publish.** A problem of the theme document is showable
(`showable`): `show` calls `showThemeRule(problem.params.rule)`, which opens the
panel (`openPanel('theme')`), closes the dialog and gives the focus to the rule's
row, `theme-rule-<id>` (`Builder/ThemePanel.vue`, each row `tabindex="-1"`). The dialog
gives the focus back to the Publish button as it closes, so
`onCloseAutoFocus` (the dialog's `content`) prevents that and focuses the rule
instead. While the theme is picked, `themeWarnings` evaluates the working copy
against the design's rules (`evaluateContrastRules`, `themeContrastRulesFor`,
the panel's own function) and shows a `UAlert` with the count and, under it, one row per
failing rule of severity `warning`: its name (`contrastRuleLabel(rule)`) and its
own Show (`showThemeRule(rule.id)`). It never disables Publish: Django
refuses only error rules (`check_before_release`, `src/builder/validation.py`);
a warning is the editor's.

The rule names live in the design's catalogue (`RULE_TEXTS` in
`shared/builder/documentRoots.ts`: each rule's `label` in every language, its scheme
added), read by the theme panel's rows and by this dialog through
`useBuilderLabels().contrastRuleLabel(rule)`. Django's refusal names the rule by the
same label ("The colour pair “Text, light” has a contrast of …", `insufficient_contrast`
in `src/builder/errors.py`, its `label` params from the catalogue in
`check_before_release`).

**At a set time.** "When" offers now or a time (`UInputDate`, to the minute,
none in the past). The time is the staff member's wall clock in their own
zone, named under the field, sent with an explicit offset
(`toZoned(..).toAbsoluteString()`): the store's timezone is not exposed.
`POST /api/builder/schedules` (`{ documents, scheduledFor, note }`) validates
and freezes the drafts now; Django releases exactly that version then.

**Scheduled publishes.** The dialog lists the store's pending schedules
(`GET /api/builder/schedules?status=pending`: time, documents, note, author),
each cancellable (`DELETE /api/builder/schedules/<id>`, 409
`schedule_not_pending` once it ran), and the failed ones nobody has
acknowledged yet (`?status=failed`, `acknowledgedAt` empty), each with the
problems Django recorded (`failure`, untyped in the schema, read with
the generated `Schedule.failure`) and "Got it" (`POST
/api/builder/schedules/<id>/acknowledge`), which also takes it off the store
dashboard.

### 10. The live preview

The middle pane (`Builder/Canvas`) frames the store's real page for the open
document, at its own address with `?builder-canvas` (`builderDocumentPath`:
a template at its page type's route, a page the store made at its slug), so
every design draws the preview with its own components and chrome. The product
template (`template:product`), the category templates (`template:products-category`,
`template:blog-category`), the author template (`template:blog-author`), the two
blog post templates (`template:blog-post`, `template:blog-post-middle`) and the
template of the store's texts (`template:content-page`) have no address of their own: the page of every
record of a kind draws them (`builderDocumentRecord`), so the canvas previews
them on the store's newest one (`useBuilderPreviewRecord`; for a post
`/api/blog/posts` with `pageSize: 1` and `ordering: '-publishedAt'`, then
`blogPostPath`; for a category the newest that has products, for a blog category or an author the newest with posts, for a text the newest content page), and says so when the store has none, or when the list did not
load, with a retry. A link in the preview to another record of that kind keeps
the template open and draws it on that one.

The search page (`template:search`, `builderDocumentAnswersSearch`) is loaded at
`/search?query=<word>`: the first word of more than two letters in the newest
product's name (`builderPreviewWord`), so there are results to show. When the
products cannot be read, it opens without a search.

The message (`template:message`) is loaded at `/newsletter/confirm/preview` and the 404
(`template:not-found`) at `/not-found`, which the catch-all refuses
(`builderDocumentOutlet`). Opening a mail's address does nothing by itself: only its
button does.

#### Private pages, on sample data

The cart (`template:cart`), the checkout (`template:checkout`), the order confirmation
(`template:checkout-success`), the account's two templates (`template:account`,
`template:account-page`) and the sign-in's (`template:sign-in`, `template:sign-up`) are loaded at `/_builder/template/<key>` (`PRIVATE_PAGES`, `shared/utils/privatePreview.ts`), never at its own
address, which would show the person's own. That address is an `alias` of the page's own
file, so shell, layout and middleware are the page's. Nobody is behind it, by three rules:

1. The server draws it only as a render Nitro caches (`SWR_ROUTE_PATTERN_RULES`,
   `shared/constants/prerender.ts`), which is handed no cookie. Asked for another way it is
   a 404 (`app/private-preview/server.ts`).
2. The frame's own address is asked for with the staff member's cookies, as any frame's, and
   rule 1 leaves them unread. From then on the page's scripts send no cookie and read none, nor
   any storage, and no press or form does anything: its first script sees to it
   (`app/private-preview/guard.ts`).
3. Every request is answered from a table (`app/private-preview/requests.ts`): a sample
   (`app/private-preview/samples.ts`) or a read of the store that says the same to everyone.
   Anything else is refused, and the canvas names it ("Something is missing from the
   preview").

- The frame holds no session, so the editor itself asks for the drafts' preview and sends the
  frame the answer.
- The pane says "Sample data". Where the page has `states` (the cart: `full`, `empty`,
  `sold-out`), a menu beside it picks one, sent as `?state=` (`BUILDER_PRIVATE_STATE_QUERY`);
  each is a set of lines in `samples.ts`, and another page opened starts from `full`.
- `account-page` is previewed on the orders, and `sign-in` and `sign-up` on their first page: one of
  the many pages each draws (`oneOfMany`). The pane says that the others have no preview of their own.
- The confirmation reads its order from the tab's storage, so the preview puts the sample's there first
  (`app/private-preview/browser.ts`), in the storage of its own that rule 2 gave the page.
- A store without a page's features has no preview of it (`app/middleware/0.private-preview.global.ts`),
  also where the page itself is there: a confirmation outlives the store's cart.
- The share dialog is not offered (`builderDocumentPrivate`, `Builder/TopBar.vue`).
- Publishing drops the preview's cached render
  ([The cart](/flows/page-builder#the-cart)).

`test/browser/privatePreview.spec.ts` opens each as a signed-in person.

The middle bands appear only when `splitBlogArticle` can split the post. It
uses the first top-level `<div data-builder-slot="blog-post-middle">` marker.
Without one, it splits before the `h2` nearest the middle of the markup only
if that heading is top-level. Both sides need visible content. If there is
no split, the post still loads, so neither notice appears.

- **Framing.** Only that request, from a live staff session, may be framed,
  and only by the store's own pages; every answer to it is private
  ([Security model](/platform/security), "Framing"). The frame is
  sandboxed (`allow-same-origin allow-scripts`): it cannot navigate the
  editor, open windows or send forms.
- **Messages.** The editor and the framed page talk by `postMessage` on the
  same origin, each taking a message only from the window it expects, on
  `BUILDER_CANVAS_CHANNEL`, and only if it parses
  (`shared/schemas/builderCanvas.ts`). The canvas says `ready`; the editor
  sends the working copies of the page and its section groups, then again on
  every change; the canvas answers `drawn` or `failed` (it keeps what it
  drew last, and the editor offers to try again).
- **Drawing.** The framed page's bridge (`app/builder/canvas/bridge.ts`,
  started by `app/plugins/builder-canvas.client.ts` once the page has
  hydrated, and loaded only there) asks `POST /api/builder/preview`, one
  request for a burst of changes (`BUILDER_CANVAS_PREVIEW_DELAY_MS`), the
  answer of an overtaken request dropped. The route asks Django to resolve
  the copies (`POST builder/preview/resolve`): each stands in for the current
  release's document of its key and is resolved for the request's language by
  the code the published reads use, so there is one implementation of a
  document in a language. The answer has `published/<pageKey>`'s shape and
  goes through what the published routes run (`builderPageOf`,
  `builderNavigationOf`, `server/utils/builderPage.ts`).
  The answer goes into `useBuilderCanvasPreview`, which `useBuilderPage` and
  `useNavigation` read before the release. On the canvas a page the store has
  not published is drawn empty until the preview arrives, never answered as
  a 404.
- **Selecting.** On the canvas each section of the page is wrapped in an
  element that carries its node id (`BUILDER_CANVAS_NODE_ATTRIBUTE`,
  `PageSection/Renderer.vue`). The wrapper is `display: contents`, so the
  store's grids and gaps are unchanged, and it does not depend on a design
  passing attributes to its root; a shopper's page has none. A click on a
  section selects it (`pick`), whatever it was on. On the canvas only,
  `PageSection/Renderer.vue` calls `provideBuilderMark()`, and
  `useBuilderMark` (`app/composables/useBuilderMark.ts`) marks any
  static part's own element from the `nodeId` that `sectionProps`
  (`shared/builder/props.ts`) attaches to its props — at any depth, so a click
  on a hero's button, picture or search field, or on a carousel slide's button
  or picture, picks that part: the innermost mark wins
  (`app/builder/canvas/bridge.ts`), and a part is outlined by its own box
  rather than by what it holds. A selection made in the
  outline is sent to the canvas (`select`), which brings it into view, its
  top just under the store's pinned header (whatever is `sticky` or `fixed`
  at the top of the viewport, measured there, in every design), and keeps it
  in view when a move or a duplicate redraws the page. The canvas scrolls its
  own window only. The canvas
  reports where the section under the pointer and the selected one are drawn
  (`boxes`, the box of each wrapper's contents, clipped to the width the
  frame shows so a row that scrolls sideways is outlined on screen, once per
  frame on every scroll, resize or redraw), with the closing button of every open window
  (`closes`). The editor draws their outlines, scaled with the frame, and beside the
  selected one the same toolbar as the sidebar (`Builder/NodeActions`), which keeps its
  size (`BUILDER_CANVAS_TOOLBAR`). The toolbar stands above what is selected, else under
  it, else inside it (`app/utils/builderToolbarTop.ts`), always whole in the pane and never
  over a closing button, since what is drawn over the frame takes the press. Where none of
  the three is free it stands beside a closing button, above it first, or at the foot of
  the pane. The store's page is never painted on. A section
  group's nodes and a section that renders nothing are selected from the
  outline.
- **Links.** A link outside the sections never navigates the preview: one to
  a page the editor builds opens that page in the editor
  (`builderDocumentAt`); any other says it is not built here.
- **Widths.** Phone, tablet, desktop or the full pane
  (`BUILDER_PREVIEW_DEVICES`, `?device=`); a width wider than the pane is
  scaled down, so a desktop page keeps its desktop layout.

#### Typing over a text

A double click on a marked text (`useBuilderMark().text`,
[Page builder](/flows/page-builder)), or Enter on the selected one, types over it
where it stands. Only someone who may edit can, and never in a stored version or an
assistant's proposal that is being looked at (`writable`, `app/components/Builder/Canvas.vue`). The canvas's half is `app/builder/canvas/textEdit.ts` (the page)
and `bridge.ts` (the messages), the editor's `app/composables/useBuilderTextEditing.ts`.

| Message | From | What it says |
|---|---|---|
| `editing` `{ node, pointer, state }` | canvas | `begin` asks for the text; `full` and `room` say that nothing more fits, and that it does again; `end` and `cancel` that it is over; `panel` that this browser cannot take plain text alone, so the editor opens the setting in the panel |
| `text` `{ node, pointer, value, maxLength, multiline, name }` or `null` | editor | What is stored, to be typed over; `null` ends it |
| `edit` `{ node, pointer, value }` | canvas | What was typed, at a pause (`BUILDER_CANVAS_EDIT_PAUSE_MS`) and at the end, never on each key |
| `history` `{ step }` | canvas | Undo or redo was pressed in the page, outside a field |

- **The editor says what is stored.** What the page draws is not always the setting: an
  empty button draws the section's own words, a body is drawn as paragraphs, and a text
  without a translation is drawn in Greek. Only the working copy tells those apart, and it
  is ahead of the page by the preview's delay. The canvas shows what was drawn as a hint
  while the text is empty.
- **Reached by keyboard.** The texts of the selected node are Tab stops of the page
  (`placeStops`, `bridge.ts`); the words of a link or a button have its own. Enter types
  over the one that has the focus, which it gets back.
- **The pointer is for the text alone.** While it lasts the canvas stops every pointer,
  mouse and touch event before the page hears it (`POINTER_EVENTS`, `bridge.ts`): a menu
  gives the focus to the entry the pointer is on, which would end the typing. What the
  browser does by itself stays, so a press elsewhere takes the focus and ends it.
- **Not everything marked takes words.** A mark on a picture or a field opens nothing
  (`textAt`, `app/builder/canvas/marks.ts`).
- **What shows one of its items at a time opens the one that is picked** (`useElementItems`
  for an accordion, tabs and steps, `Faq.vue`), since the canvas keeps the press from it.
- **The phone menu is open while it, or one of its links, is picked**, at a width that
  shows its button, and shut by any other pick (`usePhoneMenuOpen`,
  `app/composables/usePhoneMenu.ts`), in every design. Its closing button picks the
  header. In a design whose phone menu follows the header, the header's links open it too.
- **At the limit** only what is typed, pasted or composed gives way, never the text around
  it. What the browser inserts by itself stays in its own undo. A paste cut at the limit or
  with its line breaks changed is written by the canvas, and the browser's undo goes no
  further back than that; Esc still takes back everything.
- **The editor judges what comes back.** `builderTextField` (`app/utils/builderText.ts`)
  takes a pointer only when the block lists it as translatable and its control is a plain
  text, and asks the block's own schema how long it may be in the node as it is now (a hero's
  subheading takes more in one layout than in the others); `builderTextTaken` refuses one
  past that length, or with a line break where
  the control has one line. It is written with `writeNodeSetting`, as the settings form
  writes it, in the language edited when the typing began.
- **The page's own nodes are set aside whole.** The box is a `span` of the canvas with
  `contentEditable = 'plaintext-only'`; Vue's nodes go back before the next redraw.
- **The redraw is held while a text is typed over.** The newest answer is kept, and drawn at
  once when nothing was typed. It ends with Enter (in a text of one line), Esc, the focus
  leaving it (Tab), another node selected, the theme changed (a save of the same settings
  is not sent, `Canvas.vue`), the page taking the text away, and
  with `null` from the editor when the node was moved or removed, or takes another length now. The editor answers every
  end with the documents as they are now; what was typed stays drawn until the page draws
  that answer, and an answer to an earlier pause is dropped. If the last redraw fails, the
  newest one held is drawn. A frame that starts anew (`ready`) has no text open.
- **One typing is one step of the undo history** (`change` with `whole`). Esc takes the step
  back as if it was never made (`forget`): the text, the history and what could be redone.
  Once it ends it is a step like any other (`commit`).
- **A text is given once.** One asked for again before the answer came is open already, and
  an answer to a request before the last opens and ends nothing.
- While it lasts the editor draws no outline, insert point or toolbar over the page, and
  says how it ends.

The editor and the canvas are the page builder's own pages, not a shopper's
visit (`useBuilderSurface`, `app/plugins/builder-surface.ts`, read once from
the address the page loaded at): no analytics, ad pixels, consent banner,
sign-in prompt, landing attribution or interaction timing, and never indexed.

### 11. The address keeps the view

`useBuilderEditorView` keeps the document (`?doc=`), the selected node
(`?node=`), the language being edited (`?locale=`, absent for the draft's)
and the preview's width (`?device=`) in the address, so a reload, a shared link or Back restores the
view. Opening another page is a history step; selecting a node or a width
replaces the current entry. A value that is not a document key or a node reference is read
as absent.

### 12. Names

The editor's names for blocks, section groups and page types live in
`app/builder/labels/el.json` and `en.json`, merged into a composer of their own
(`useBuilderLabels`), not the global locale files: no public page carries them,
and the store's text editor does not offer them. The same files name every setting (`settings`, with optional help), every
choice a setting offers (`options`, by the setting's name) and every fixed
route a link may name (`routes`). `test/unit/app/builder/labels.spec.ts`
fails when a block, group, page type, setting, choice or route lacks a name in
either language, a name is blank, or a name is left for something that no
longer exists. The editor's own interface
strings are its components' `<i18n>` blocks.

### 13. Version history

The panel shows the history of one of the documents the editor works on
(`documentsWith`): the page being edited unless a section group or the theme is
picked; opening another page shows that page's again. A theme version whose
settings this editor cannot read is not offered to put back (`unreadable`), nor
is a version that holds a block the builder no longer has: the list's
`blockTypes` says so, and its row reads **Can't be opened here**.

The top bar's history panel (`Builder/VersionHistory.vue`, store
`useBuilderHistoryStore`) lists what Django keeps of the open document, newest
first, a page at a time (`BUILDER_VERSIONS_PAGE_SIZE`), grouped by calendar day
(`builderHistoryRows`, `groupBuilderHistoryByDay`):

| Row | Where it comes from |
|---|---|
| **Draft** (Current) | The document's own state, shown while it has unpublished changes (`hasUnpublishedChanges`). Not a stored version. |
| **Saved version N** | A `checkpoint`: a named save (`POST documents/<key>/checkpoint`, the panel's "Save a named version" with an optional note). Autosaves never make one. |
| **Published version N** | A `publish` version. The one the store serves now (`publishedVersion`) carries a **Live** badge. |
| **Version N: restored from version M** | A `restore` version: Django records one when a version is put back (`restoredFrom` names the source M), unless the newest version already holds that content. |

A version is read when asked for (`GET .../versions/<number>`), made a working
copy this build can draw (`readBuilderWorkingCopy`, the function that opens a
document) and **previewed** in a fullscreen modal (`Builder/VersionPreview.vue`)
that mounts the editor's canvas with a read-only `preview` copy standing in for
the page: the same preview pipeline, but nothing in it selects, adds or moves.
A version this editor cannot read whole is not opened.

**Restore** (`POST .../versions/<number>/restore`) always lands as the DRAFT,
never as the live page; publishing is its own step. It asks first, then:

1. saves what the editor holds (`useBuilderAutosaveStore().save`) and refuses
   (`unsaved`) while that is not stored, because a restore over unsaved work
   would lose it;
2. when the draft differs from what is live, keeps it as a named version
   ("Before restoring version N"), so a restore costs no work;
3. restores against the draft revision the editor holds (`If-Match`); a 409
   `revision_conflict` restores nothing and opens the same conflict dialog an
   autosave conflict does (section 9: who saved, what differs, keep mine or
   load theirs), through `useBuilderAutosaveStore().reportConflict`;
4. takes the restored draft as the document's new base (`takeTheirs`): that
   document's undo history is dropped, because undoing into a copy that is no
   longer the base of anything would bring the old draft back as new changes.

Django does not validate the version again: the editor upgrades old blocks when
it opens the draft, and publishing validates. It refuses one with a block the
storefront no longer has (`unknown_block_type`), here and wherever a stored
version could be released again (`src/builder/services/review.py: stored_issues`).
A whole release (`POST rollback`, which only the API offers) is refused when one of
the versions it would bring back holds such a block, since that page would be served
empty; an older release without one is brought back as ever. The way that is left is
each document's own version, one at a time (`POST .../versions/<number>/publish`),
where it holds only blocks the storefront has.

### 14. Sharing a preview

The top bar's share dialog (`Builder/ShareDialog.vue`, store
`useBuilderShareStore`) makes a link that shows the SAVED drafts of the open
page and its section groups to someone without an account. Making one first
saves the editor's changes and refuses (`unsaved`) while they are not stored,
since the link freezes what Django holds. The answer carries the token **once**
(Django keeps only its hash); the dialog shows the address with a copy button
and lists the open links (`GET preview-links`, no token) with a Revoke action.
Only roles that edit see it.

The link is `/_builder/preview/<token>?page=<slug>` (`builderSharePath`; the
language prefix is the editor's). Opened, it moves to
`/_builder/preview/<token>/<slug>`, because the lists and the search keep their own
state in the query (`?page=2`, filters, `?query=`) and would replace the link's page
(`app/pages/_builder-preview/[token].vue`):

- `GET /api/builder/shared/<token>?page=<slug>` is **public**: the token is the
  only credential and no staff session is read. It asks Django's
  `builder/preview/<token>/<slug>` and answers the same `BuilderPreviewResponse`
  the editor's preview does, through one function (`builderPreviewOf`): the
  page under `page:<slug>`, the menus from the frozen groups.
- `app/pages/_builder-preview/[token].vue` puts that answer in
  `useBuilderCanvasPreview` (the seam `useBuilderPage` and `useNavigation`
  read) and mounts the body the store serves that page with
  (`builderShareBody`: a page type's own body, `brand-page` for the brand
  pages, `template-page` for a page with an [anchor](#_20-a-page-s-anchor),
  `custom-page` for a page the store made; for the product page the product body
  on the store's newest product, for the category page the category body on its
  newest category with products, for the blog category and author pages their bodies
  on the newest with posts, and for both blog post templates the post body
  on its newest published post, each given the record's id, and for the texts the
  body of the newest one, by its slug; the message is shown as the newsletter's, and
  the 404 without a second header and footer, `ErrorScreen`'s `bare`). A link to the
  search page carries the same `query` as the canvas. Every design uses the same split rule as the canvas for the
  middle bands. The same two notices apply when there is no such record or
  its list did not load. A body that declares
  its entity's own address (`useDocumentLocales`) does not redirect there on a
  share link: the link's address is its own, and a 301 would leave for the
  live page and stay in the reviewer's browser cache. The path is set with `definePageMeta` and the directory starts with an
  underscore, so it is no custom-page slug.
- The page is a `share` surface (`builderSurfaceOf`): no analytics, no consent
  banner, `robots: false`, out of the sitemap, in no route rule so
  `private, no-store` like the editor, and the data route adds
  `X-Robots-Tag: noindex, nofollow`.
- Any HTTPS site may frame it (`frame-ancestors https:`, no
  `X-Frame-Options`; [Security, Framing](/platform/security#framing)), so
  the merchant's AI app can show the draft inline. Every other store page
  stays unframeable, except as the editor's own preview for a live staff
  session.
- Django answers 404 `preview_link_expired` for a token that is unknown,
  revoked or past its time (one answer, so a probe learns nothing) and
  `page_not_published` for a page neither the link nor the release has; the
  page says the link is no longer valid, with a 404.

### 15. Who else is editing

`Builder/PresenceNotice.vue` (store `useBuilderPresenceStore`) tells Django
which documents the editor has open, the page, its section groups and the theme
(`documentsWith`), at once,
when they change, and every `BUILDER_PRESENCE_HEARTBEAT_MS` (a third of
Django's `BUILDER_PRESENCE_TTL_SECONDS`, 45 s by default), through
`POST /api/builder/presence`. The answer lists the other staff on each
document; the notice (`role="status"`, so it is announced) names them per
document with `documentLabel`, so a group is named as the outline names it, not by
its path. Leaving (`pagehide`, unmounting) lets go of the documents with
`DELETE /api/builder/presence`; a person whose beats stop lapses on their own.
Every staff role beats, because looking is a reason to be seen.

It is a **hint, never a lock**: saving is still decided by the draft's
revision (section 9). A heartbeat that fails clears the notice and is logged
once per streak; the editor works on.

### 16. The theme

The theme is a builder document like a page. The outline's theme button opens it
in the settings pane (`panel === 'theme'` in `BuilderInspector`, kept in the
address as `?panel=theme`), and `BuilderThemePanel` edits it: each colour scheme,
light and dark, with its colours, then the corners, the page width and the three
faces. A colour with a scale makes its eleven shades as it is picked. The action
colour follows the primary while `actionLinked` is on. The bands' two grounds
(`ground`, `ink`) are the design's own until the store takes one over
(`withBandColour`, `shared/theme/editing.ts`).

Every change goes through the editor store, so it is undone, saved and drawn in
the preview like any other. The panel lists the contrast each pair of the store's
design must keep (`themeContrastRulesFor`), with a Fix on every rule that fails
(`fixContrast`, which never makes a move that leaves a rule that stops the publish
failing further than before). On Groove Volt the neutral colour paints borders and badges, not
text, so only the action and accent colours and the bands' grounds have rules. The theme is published
from the Publish dialog like any other document (see Publishing): it is listed last
and picked when it has unpublished or unsaved changes. Its versions are read and
restored in the history panel like any other document's (section 13).

Two rules are **warnings** about the accent as large text on the muted ground, `accent-muted-light`
and `accent-muted-dark` (3:1, large text, WCAG SC 1.4.3), labelled "Accent on the
muted ground, light / dark" in the panel and the Publish dialog (`RULE_TEXTS` in
`shared/builder/documentRoots.ts`). A band draws the
accent as large text there: the newsletter band's accent heading and the showcase
hero's accent line. They hold in both groups of designs; the muted ground is
the store's own where it sets one, else its design's: a design token on Groove Volt
(`VOLT_MUTED_BACKGROUND`) and, for a store with its own
templates, white in the light scheme and the store's neutral 900 in the dark
(`MUTED_BACKGROUND`), both in `shared/builder/documentRoots.ts`. The text paints
`--ui-secondary-text`, never closer to the ground than the accent, so a rule
checks the accent itself. The panel lists a warning and offers its Fix; the Publish dialog shows the
failing ones with a count while the theme is picked, and they never block
(see Publishing).

The grounds of the bands have four rules per scheme: the text on each stops the
publish below 4.5:1 (`ground-text-*`, `ink-text-*`), the secondary text warns
(`ground-muted-text-*`, `ink-muted-text-*`). A colour the theme may leave unset is
named in a rule as `{ pointer, fallback }`, the fallback being what the design paints
without it (`themeBandSides` in `shared/builder/documentRoots.ts`,
`contrastSideColor` in `shared/builder/contrastRules.ts`); Django reads the same
(`grooveshop-django-api/src/builder/contrast.py: OptionalColour`). Both run
`test/fixtures/builder/contrast-cases.json`.

### 17. Data settings

A block's lists and records are data settings (`builderField.query` and
`builderField.ref`), which `BuilderSettingField` draws by their kind. A `query` is
`BuilderQueryField`: the mode the source allows, then the filters and the size,
capped by the field. It writes the whole descriptor, which is closed, so a key
left out is a key the list does not have. A hand-picked list and a single record
use `BuilderRecordList` and `BuilderRecordPicker`.

A product rule also carries the **Stock** select (`QueryField.vue`, product source,
`filter` mode only): "As they come" (`stock.any`, no value) or one of
`PRODUCT_STOCK_MODES`, `inStockFirst` and `inStockOnly`. "As they come" is the
absence of the `stock` key, so the select takes
the key out of the descriptor (`builderQueryPatch` drops a key set to `undefined`)
and an untouched list equals a reset one. A hand-picked list has no select. What
the key does downstream is in [Page builder foundation](/flows/page-builder#9-product-stock-colour-schemes-and-design-parts).

The editor stores only the descriptor or the id. The page route reads the data
(`resolveBuilderData`), and the canvas keeps a node the published page would hide
so it can still be selected.

### 18. Page settings

A page or a template carries root settings of its own, beside its sections:
`PAGE_ROOT` in `shared/builder/documentRoots.ts`, which
`builderDocumentRootsFor` gives the `page` and `template` kinds (the theme has
its own root, a section group none). Every field is an optional, translatable
string, and the catalogue publishes the root under `documentKinds`, so Django
validates a draft's `settings` against the same schema:

| Key | Max | What reads it |
|---|---|---|
| `seoTitle` | 70 | `<title>` and `og:title` (`useBuilderPage`, `tagPriority: 'high'`, so it beats the page's own `useSeoMeta`) |
| `seoDescription` | 300 | `description` and `og:description`, the same way. Empty: what the page's body writes (Offers, Contact and the lists have a text of the design's, the home page the store's general description), else the text of its sections (`sectionsText`, `shared/pageSections.ts`), which is sent at low priority |
| `seoKeywords` | 255 | nothing: stored, never emitted (search engines ignore keywords) |
| `heading` | `BUILDER_PAGE_HEADING_MAX_LENGTH` (120) | the h1 a body draws where it would otherwise draw the store's name |

The SEO limits are the model's (`SeoTranslationModel`), so a save the editor
accepts is one the database does. A template of a record's page
(`template:product` in `app/components/Storefront/ProductDetail.vue`;
`template:blog-post` and `template:blog-post-middle` in
`app/components/Storefront/BlogPost.vue` and its webside and ekfyseosfyteias
twins) is read with `useBuilderSections`, which writes no head tags at all, so its
`seoTitle` and `seoDescription` never override the record's own, and the panel does not offer the three search fields on a
template the page of every record draws.

**The panel.** What a page's settings hold is `builderPageSettingsHold`
(`app/utils/builderPageSettings.ts`): its texts, the way back to the standard page and
the deletion of a page the store made. The outline shows its button when there are
texts or a standard page, and names it by which. That "Page settings" button (`Builder/Outline.vue`)
calls `openPanel('page')`, kept in the address as `?panel=page`
(`useBuilderEditorView`), and `Builder/Inspector.vue` shows
`Builder/PageSettings.vue` in place of a node's settings, with the
"Translating" badge in another language. `builderPageSettingFields`
(`app/utils/builderPageSettings.ts`) lists the root's translatable string
properties in schema order with their `maxLength`; it leaves `heading` out
unless the document is in `BUILDER_HEADING_DOCUMENTS` (`shared/constants/builder.ts`,
today `template:home`), and the search fields out where `builderDocumentRecord`
names a kind and on the search page (`builderDocumentAnswersSearch`). A field up to `BUILDER_TEXTAREA_MIN_LENGTH` is one line,
a longer one a growing text area, each with a `length/max` counter. Labels and
help come from `documentSettings` in `app/builder/labels/{el,en}.json`
(`useBuilderLabels().documentSettingLabel` / `documentSettingHelp`). A
document kind with no root shows "This document has no page settings of its
own".

**Writing.** In the default language a field writes the draft's `settings`
(`setBuilderPageSetting`; an empty text takes the key out, and a draft left
with none drops `settings`). In another language it writes the overlay under
`BUILDER_DOCUMENT_NODE_ID` (`@document`) through `setNodeTranslation`, with the
draft's text as the placeholder; emptying it removes the entry. Every change
goes through `store.change(..)`, coalesced per language and key, so it is
undone, autosaved and checked like a node's settings. A save Django refuses
names `/settings/<key>` or `/i18n/<locale>/@document/<pointer>`, which
`builderProblemPageSetting` maps back to the field.

**A translation with no draft settings.** `setNodeTranslation` writes the
`@document` overlay whether or not the draft has `settings` (the panel drops
an empty one). Django registers `@document` for every kind that has a root
(`src/builder/validation.py: _check_root`), so `_check_node_overlay` checks such
an overlay against the root's schema over no settings, and
`src/builder/published.py: resolve_document` answers the translation alone. A
kind with no root still refuses it as `unknown_node`.

**Reading.** Django's `src/builder/published.py: resolve_document` starts from
the draft's root settings and overlays the language's `@document` entries
(`localised`), so a field not translated into a language falls back to the
default language's text on the live page too. `useBuilderPage`
(`app/composables/useBuilderPage.ts`) returns `seoTitle`, `seoDescription`
and `heading`; an unset field emits no tag at all.

**The heading.** `app/components/Storefront/Home.vue` and its webside twin
`app/components/variants/webside/Storefront/Home.vue` draw `heading`, or the store's name
when it is empty, as the page's h1 only when no section owns one
(`shared/pageSections.ts: sectionsProvideHeading`), and in both designs that
h1 is `sr-only`: read by search engines and screen readers, never seen, since
the hero sections own the visible top of the page. A store with no `heading`
keeps its name as the h1, as before.

A page the store made (`app/components/Storefront/CustomPage.vue` and its webside twin)
draws an `sr-only` h1 too when no section owns one: its `seoTitle`, else its first
section heading (`sectionsTitle`), else the store's name.

### 19. The AI assistant

The settings pane has a second tab, **Assistant** (`Builder/Assistant.vue`; the same component in the narrow screen's drawer). Entries: the top bar's labelled button (in "More" on a phone; icon only below `xl`, with an avatar while it works), the section toolbar's "Ask the assistant", and Ctrl/Cmd+K (`defineShortcuts` in `Builder/Editor.vue`). The store's own search shortcut has no owner on the canvas surface (`useSearchShortcut`), and the canvas bridge forwards the key as its `assistant` message, so the assistant opens wherever the focus is. STAFF are offered none of it.

**The ask.** `useBuilderAssistantStore` (`app/stores/builderAssistant.ts`) holds the conversation (sent back with every ask: the gateway holds none), the stream and the result. `POST /api/builder/assistant` reads the body with `readCappedJson` (`server/utils/readCappedJson.ts`: at most `BUILDER_ASSISTANT_BODY_MAX_BYTES`, counted on the bytes that arrive from the request's stream and the read stopped past it with 413, whatever `Content-Length` says or omits, which the panel says as `turn_too_large`, with a new conversation as the way on; the number is the gateway's `BUILDER_ASSISTANT_MAX_BODY_BYTES`; a body that is not JSON is 400), then validates it (`ZodBuilderAssistantRequest`: the working copy of the document with unsaved edits, the selected node or `null`, `mode` `change` or `ideas`, the message, the history, the editor's locale, and with `change` the plan the person confirmed for this document) and calls the agent gateway's `POST /builder/assistant` with `callGatewayAssistant` (`server/utils/builderAssistant.ts`): `node:http(s)`, because the gateway names the store by the real `Host` header and `fetch` cannot set it, with `Authorization: StaffBearer <token>`. The base URL is `NUXT_AGENT_GATEWAY_URL`, required at boot. The answer goes to the browser as it comes: a `text/event-stream` of `delta`, `tool`, `proposal`, `ideas`, `plan`, `error`, `done` (`ZodBuilderAssistantPayloads`; `plan` only for a design, below; a stream that ends without `done` or `error` is a failed turn), or a JSON refusal `{ error, code }` before it starts (`resetsAt` for `budget_exhausted`, `Retry-After` for `rate_limited`). A gateway 5xx never forwards its body, except the gateway's one documented 503, `{ error, code: 'unavailable' }` (Redis or Django could not be asked), which the panel says as "can't be reached right now, the page is unchanged"; a 5xx body cut off or of any other shape is dropped. Closing the response destroys the upstream request. What the assistant can do comes from `GET /api/builder/assistant` (Django's `builder/assistant`: `available`, `settingsUrl` for a role that may change the AI profile, `budget: { exhausted, resetsAt }`), which gives the panel its no-profile and budget states; the renewal date is printed as Django wrote it (`builderAssistantRenewalDate`).

**What is asked.** The suggested asks come from the selected block's definition, the store's design and, for a static part, its parent slot (`builderAssistantAsks(definition, design, part)`, `app/utils/builderAssistant.ts`, with `part` from `builderStaticPart` in `Builder/Assistant.vue`): text where a setting `builderSettingsFields(definition, design, part)` offers is translatable, images where it holds media, links where it holds a link, order where the block has children or a list. Never from a design's name: a block without a translatable setting gets no text asks, and a static part whose `editor.partSettings` omits `link` (such as `hero_banner`'s or `hero_slide`'s `image` part) gets no link ask.

**The assistant proposes, the person's Keep writes.** It answers whole copies (`proposal` after each write, up to three `ideas`). `builderAssistantChanges` turns them into changes against the document AS SENT, so an edit the person makes elsewhere is never reverted by a Keep: a setting with every language's text (only for what the block writes per language: `translatable`), whether a node is hidden, nodes **added** (ids the copy does not hold), **removed** (ids the proposal does not hold), **moved** to another parent (a change of its own, with everything below the node), and the order of the nodes both copies list under one parent. A node-scoped ask offers only the changes inside that node and below it (`builderAssistantChangesWithin`): the gateway refuses a write outside the selected node (`outside_selection`), and one that arrived anyway would let a Keep overwrite an edit made elsewhere while the assistant worked, which the out-of-date check, watching the node alone, would not notice. The panel lists the changes field by field (a move reads `Move: {name}`). A change that puts a node under a node the assistant adds waits for that addition (`builderAssistantNeeds`): its row says `Needs {name} first` with Keep off until the addition is kept, and Keep all keeps both. A node going into a static part of a section the assistant adds (a button in a new `cta_banner`'s `extras`) waits for that section, since the part arrives with it. Undo goes the other way: undoing an addition also lets go of every change that waits for it, however far down (`builderAssistantWithDependents`), so nothing is left on offer with nowhere to go. The canvas draws what keeping would make in place of the editor's copy (`Builder/Canvas.vue`; the `changed` command outlines the sections), which stays untouched.

**A result belongs to its page.** Keep writes the document the ask was about (`asked.documentKey`), so it is offered only while the editor shows it (the open page and the section groups and theme drawn with it). On another page the panel names the page (`These changes are for {page}`), offers `Open {page}`, and disables Keep, Keep all and an idea's Keep; Undo still works, since it writes nothing.

**Keep.** The kept changes are fixed when Keep is pressed, with the idea they come from (choosing another idea is ignored meanwhile). `useBuilderAutosaveStore().keepFromAssistant` first settles the person's pending saves; if one has not gone through (a failed save, a conflict, a signed-out session) it applies nothing and leaves that save's retry in place, and the panel says "Nothing was kept". Otherwise `applyBuilderAssistantChanges` applies the changes to the copy the person holds now, through `store.change` (so undo works), and the document is saved at once with `assistant: true`; the mark stays on that save through its retries, and is never added by a Keep that changed nothing. The apply keeps one parent for every id: placements go parent first (an added node alone, its children being their own additions, and its static parts with it, each with its own settings, visibility and translations as proposed but without the nodes inside it, which arrive through their own kept changes; a moved one by `relocateNode` in `app/utils/builderWorkingCopy.ts`, with its whole subtree and its translations, never into its own subtree), an id the copy already holds is never added, settings and visibility apply only to nodes the copy holds, removals come last (so a node moved out of a removed parent is not lost), and each parent that gained nodes or whose order is kept is arranged as the proposal lists it. Only a change that took effect is done with: a move that could not take effect stays on offer. `test/unit/app/utils/builderAssistant.spec.ts` tries EVERY subset of the offered changes on small fixtures and requires a sound document (one parent per id, orders naming what they hold, no translation of a missing node, the storefront's own `parseDocument` taking it with no skips), nothing shown that was not kept, and Keep all equal to the proposal. Django keeps the draft it replaces as a version and records the new one as kept from the assistant, shown in the history as "AI via the assistant".

**Out of date.** The result turns **Out of date** when the node asked about (with its children and translations), or the whole document when none was selected, differs from what the assistant read (`builderAssistantSnapshot`): its Keep buttons go and "Try again on the current version" asks again. An edit elsewhere does not. Nothing is locked; the section shows a soft "working" marker while the stream runs.

**A page from a design.** A person gives pictures of a page and at most one HTML file; the assistant reads them into a plan, the person reviews it, and an ordinary `change` turn builds it. Two entrances share one composable (`useBuilderReference`), one field (`Builder/ReferenceField.vue`) and one review (`Builder/PlanReview.vue`, always in the assistant's panel): the panel's "A page from a design", for the open page, and "New page" (`Builder/NewPage.vue`), which makes the empty page first, opens it and hands the design over. Both are offered only while `readsDesigns` holds: an AI profile, and a month's budget not used up. The gateway's side is in [The page editor's assistant](/flows/staff-mcp#the-page-editor-s-assistant).

- **What the browser sends.** The caps are the gateway's `BUILDER_REFERENCE_*`, written once as `BUILDER_REFERENCE_CAPS` (`shared/constants/builderAssistant.ts`); a cap changed in the gateway changes there too. Each picture (PNG, JPEG or WebP) is drawn again in a worker (`app/builder/referenceWorker.ts`, an `OffscreenCanvas`) and written as PNG, or as JPEG where PNG is over the cap, so nothing else its file held leaves the browser. `cutReference` (`app/utils/builderReference.ts`) cuts a tall one into tiles, top to bottom, that overlap by 64 pixels so a line of text at a cut is whole in one of them. It is drawn at its own width (at most the cap), up to a fifth narrower when that lets more of it fit. A picture 1080 to 1320 pixels wide (not 1280, a common desktop width) and more than six times as tall as it is wide is taken, the more the taller, for one drawn narrow, as a phone draws it, and past eight times it may go down to 640 pixels. Every picture gets one tile and the first that need more get the rest; a picture that passes a tile by less than the overlap is narrowed by those rows and takes none. What is still left out is said beside the picture before anything is sent. A picture over 50 MiB or 64 megapixels, one that does not open, and an HTML file that is empty, not UTF-8 or over the cap are refused with a sentence. The HTML is sent as text and never drawn.
- **The route.** `POST /api/builder/assistant/plan` (`ZodBuilderAssistantPlanRequest`), staff only, never cached, with the gateway's body cap for this endpoint. It logs nothing of the design, and a failed check names the field, not its value. Leaving the page or pressing stop ends the gateway's model call, as on the other route.
- **The plan** is a model's reading of a stranger's file, so the review draws all of it as text, names each section as the library does, and shows everything that will be built from. A plan with a type this build does not know is refused as `plan_invalid`. Moving and removing are buttons, and the focus stays on the section moved or goes to the next one.
- **A plan that waits** is said once as it comes, by `Builder/Editor.vue`: a notice with the way to the plan while the panel is not on the screen, else a line for a screen reader. The notice passes; the top bar's assistant button (on a phone "More" and its entry) says it for as long as one waits. The files being put together are the store's (`given`), so closing the panel loses none and stops no sending.
- **Building.** `buildPlan` sends the plan as the person left it in a `change` turn about the whole page. The result has the usual Keep and Undo. When nothing came of it (a failure, a stop, words alone), the plan comes back to be reviewed; cancelling it then also lets go of those builds, so nothing of it can be asked again. Later `change` turns about that page carry the plan, never the pictures; a new conversation drops it.
- **A reading that failed** keeps the design in memory, and the retry reads it again for the same page: making a page is only ever `NewPage`'s one `createPage`. Closing that dialog while the pictures are drawn ends it there, with no page and nothing sent; once the store was asked for the page, the dialog stays until it answers. A new page's design starts a new conversation, so while the assistant has a turn, a plan or changes not kept (`unfinished`), the dialog names their page beside "Create". A refusal that the same design cannot pass (`reference_rejected`, `reference_unreadable`) offers another design instead, and `reference_unreadable` the AI settings, to a role that has `settingsUrl`.

### 20. A page's anchor

The contact, feedback, withdrawal, product, products, category and search pages and
the blog's five (`blog`, `blog-category`, `blog-categories`, `blog-author`,
`blog-post`), and `offers`, `gift-cards`, `loyalty-program`, `content-page`, `message`,
`cart`, `checkout`, `checkout-success`, `account`, `account-page`, `sign-in`, `sign-up` and `not-found` hold one section they cannot be without, their [anchor](/flows/page-builder#_10-a-page-s-working-part). The
editor's rules are in `app/utils/builderAnchor.ts`.

- **A page saved before it had one** opens with it added after its sections (first,
  on the pages marked `anchorFirst`), under the id Django would give it (`withBuilderAnchor`), and so does a copy
  kept in the browser. Nothing is saved or offered to publish for that alone;
  it is saved before a publish, a schedule, a share link or a named save asks
  Django to judge the draft (`completed`, `settle` in
  `app/stores/builderAutosave.ts`).
- **A page nobody has saved** is in the page switcher anyway
  (`builderUnsavedPages`, every template of the store's design), opened as the
  store draws it, or empty where it has no anchor (`blog-post-middle`, `about`,
  `vision`); the first save creates it. It is left out when the store does not serve the page (feedback, the
  catalogue for the product, products, category and search pages, the blog for its
  own, the offers, gift cards or loyalty for theirs, or the cart or the customer accounts, switched off) or has its own `page:` document under that name. Such a document
  is an old one: Django refuses a new page named after a page type
  (`Catalogue.takes_page`, `grooveshop-django-api/src/builder/storefront.py`), as it
  would be read in place of the template.
- **It only moves**, and a message, the cart, the checkout, the order confirmation, the account's pages and the sign-in's not even that: they stay first
  (`withLeadingAnchor`; `moveBuilderNode` refuses the move, and `staysFirst` of
  `builderAnchorRule` picks the editor's words for it). The outline marks it with a lock, the toolbar and the
  settings pane say why, and hide, duplicate and remove are not offered. A
  hidden one can be shown and a second one removed, which is how a document
  Django refuses is put right (`builderAnchorRule`). The library never offers
  an `anchorOf` block, and the assistant's proposals never offer to hide,
  remove, repeat or nest it, nor the working part of the header or the footer
  (`builderDocumentAnchor`, `app/utils/builderAssistant.ts`). What is not taken is not taken in
  part: nothing the proposal puts in a second one is offered, nor another block's settings under
  its id, nor the loss of what it holds when the proposal leaves it out. A section proposed above
  one that stays first is kept below it (`applyBuilderAssistantChanges`).
- **Start again from the standard page** (page settings, roles that edit) puts
  the standard page of the store's design in the draft as one change: the sections added, their
  translations and the search texts leave it, and undo brings them back.
- **Django's `anchor_` refusals** are shown at the section, in the editor's own
  words.
- **A section, or the open slot of the product or the cart, that fails on the preview** says so in
  its place (`app/components/PageSection/FailedNote.vue`), where a click still picks
  it, and is drawn again on its next change.

## Invariants

- No editor code in the public bundle: the page renders inside `<ClientOnly>`,
  and the block definitions (with their Zod schemas) are imported only by the
  editor (`app/utils/builderEditorBlocks.ts`). The drag library is imported by
  `Builder/OutlineTree.vue` alone, which only the outline mounts
  (`test/unit/source-rules/drag-library-stays-in-the-editor.spec.ts`), so it
  ships in the `/_builder` page's chunk. The rich text editor is mounted by
  `Builder/RichTextField.vue` alone, and only by the settings form
  (`test/unit/source-rules/rich-text-editor-stays-in-the-editor.spec.ts`); it
  is its own chunk, which only the `/_builder` chunk loads.
- Every `/api/builder/**` staff route reads the session through
  `requireBuilderStaff` and is never cached.
- The editor never opens a working copy it cannot read whole.
- STAFF are never offered a control that writes.
- A settings form is generated from the block's schema; no block has a form of
  its own, and a new setting needs only its names.
- What the library inserts is what a save accepts: every offered block's
  default preset, with its text, parses with its schema.
- A block whose store feature is off is never drawn on a published page.
- No change is lost silently: it is saved, kept in this browser, or waits on the
  staff member's choice (a conflict, a refusal, a failed save).
- A save always names the revision it was made on; Django refuses a stale one.
- The preview draws every open working copy through the pipeline that draws a
  release, so it shows what publishing all of them would serve. A publish
  releases only the documents picked in its dialog, so a change left unpicked
  is in the preview and not in the release.
- No page of the page builder counts as a shopper's visit.
- A restore lands as a draft, after the editor's own changes are saved and a
  draft with changes is kept as a version; it never changes the live page.
- A share link shows only what was saved when it was made, is read without any
  staff session, and is never cached or indexed.
- A presence heartbeat never blocks or changes a save.
- The assistant never writes: its answer is a proposal, and only the person's Keep changes a document, through the editor's own change and save.
- A Keep changes only what the assistant changed: an edit elsewhere on the page is never undone by it, and a node-scoped ask offers only changes inside its node.
- After any subset of the changes is kept, every node has exactly one parent and every order names what it holds.
- Keep is offered only on the document the result is about, and does nothing while the person's own earlier save has not gone through.
- The assistant route reads at most `BUILDER_ASSISTANT_BODY_MAX_BYTES` of a body, counted on the bytes received.

## Failure modes

| Symptom | Cause |
|---|---|
| "Page not found" | The address names a document the store does not have (`?doc=`), or it was deleted. |
| "This page can't be opened" | A working copy fails `ZodBuilderDraft`; the console logs `builder:document_unreadable` with the failing paths. |
| "The page didn't load" | Django could not be asked, or answered an error; logged as `builder:open`. |
| Signed out on every request | The staff token expired (a working day) or was revoked; open the editor from the admin again. The unsaved changes are offered back. |
| "Offline, retrying" that does not clear | Django is unreachable, or cannot reach the storefront's catalogue (503 `storefront_unavailable`). |
| "Someone else saved" | Another session saved the document in between; the dialog asks which version to keep. |
| "The preview didn't update" | `POST /api/builder/preview` failed (logged by the route); the canvas shows the last version it drew. |
| The conflict dialog opens when restoring a version | The draft's revision moved since the editor read it (409 `revision_conflict`); nothing was restored. Keep mine or load theirs, then restore again. |
| "Your changes aren't saved yet" when restoring or sharing | The autosave has not stored the document (pending, retrying, refused); the action waits for it. |
| A share link says "This link is no longer valid" | Expired, revoked or unknown token, or the page is in neither the link nor the release. |
| No "is editing" notice though two people are in | The heartbeat fails (logged once as `presence heartbeat failed`), or Django's `BUILDER_PRESENCE_TTL_SECONDS` is below two beats. |
| The preview stays on "Drawing the preview" | The framed page never said `ready`: framing refused (an expired staff session answers `frame-ancestors 'none'`) or its bridge did not start. |
| "The assistant didn't finish the change" | The gateway refused (`session_expired`, `cannot_edit`, `rate_limited`, `provider_error`, `turn_timeout`, `shutting_down`) or the stream ended without `done`; the page is unchanged. Logged as `builder:assistant`. |
| "The assistant can't be reached right now" | The gateway answered its documented 503 `unavailable`: Redis or Django could not be asked, nothing was spent. Try again. |
| "Nothing was kept" | The person's own earlier edit is not saved yet (a failed save, a conflict, a signed-out session); its retry or its dialog is still in place. Keep works once it is saved. |
| Keep is off and the panel names another page | The result is for a page that is not open; `Open {page}` goes back to it. |
| The assistant panel says the store has set up no AI, or its budget is used up | `GET /api/builder/assistant` says `available: false` or `budget.exhausted`; the gateway checks both again on every ask. |
| Ctrl+K opens another palette in development | Nuxt DevTools binds it and swallows it; use the top bar's button. A production build has none. |
| A setting says it isn't valid | Its value fails the block's schema; the save that follows is refused by Django and the field names its problem. |

## Source

| File | What |
|---|---|
| `grooveshop-storefront-ui-node-nuxt/app/pages/_builder.vue` | The route |
| `grooveshop-storefront-ui-node-nuxt/app/layouts/builder.vue` | The editor's palette |
| `grooveshop-storefront-ui-node-nuxt/app/components/Builder/Shell.vue` | Sign-in states |
| `grooveshop-storefront-ui-node-nuxt/app/components/Builder/Editor.vue` | Panes and document states |
| `grooveshop-storefront-ui-node-nuxt/app/components/Builder/TopBar.vue` | Exit, page switcher, view-only notice, account, and the phone's "More" menu |
| `grooveshop-storefront-ui-node-nuxt/app/components/Builder/DocumentSwitcher.vue` | The page switcher |
| `grooveshop-storefront-ui-node-nuxt/app/components/Builder/Outline.vue` | The outline |
| `grooveshop-storefront-ui-node-nuxt/app/components/Builder/ThemePanel.vue` | The theme |
| `grooveshop-storefront-ui-node-nuxt/app/components/Builder/PageSettings.vue` | The page settings panel |
| `grooveshop-storefront-ui-node-nuxt/app/utils/builderPageSettings.ts` | The panel's fields; reading and writing a root setting |
| `grooveshop-storefront-ui-node-nuxt/shared/builder/documentRoots.ts` | `PAGE_ROOT`: a page's and a template's root settings |
| `grooveshop-storefront-ui-node-nuxt/shared/constants/builder.ts` | `BUILDER_HEADING_DOCUMENTS`, `BUILDER_PAGE_HEADING_MAX_LENGTH`, `BUILDER_DOCUMENT_NODE_ID` |
| `grooveshop-storefront-ui-node-nuxt/app/builder/labels/en.json`, `app/builder/labels/el.json` | `documentSettings` labels and help |
| `grooveshop-storefront-ui-node-nuxt/app/composables/useBuilderPage.ts` | The live page's `seoTitle`, `seoDescription` and `heading` |
| `grooveshop-storefront-ui-node-nuxt/app/components/Storefront/Home.vue`, `app/components/variants/webside/Storefront/Home.vue` | The home page's h1, both designs |
| `grooveshop-django-api/src/builder/published.py` | `resolve_document`: the root settings with the language's overlay |
| `grooveshop-django-api/src/builder/validation.py`, `src/builder/pointers.py` | `_check_root` registers `@document` for every kind that has a root, with or without `settings`; `_check_node_overlay` |
| `grooveshop-storefront-ui-node-nuxt/app/components/Storefront/BlogPost.vue`, `app/components/variants/webside/Storefront/BlogPost.vue`, `app/components/variants/ekfyseosfyteias/Storefront/BlogPost.vue` | The `below-content` blog-post bands, under and inside the article, which set no head tags |
| `grooveshop-storefront-ui-node-nuxt/app/utils/blogHeadings.ts: splitBlogArticle` | The top-level marker, heading and visible content checks for the middle bands |
| `grooveshop-storefront-ui-node-nuxt/app/components/Builder/QueryField.vue` | A list setting |
| `grooveshop-storefront-ui-node-nuxt/app/components/Builder/RecordList.vue` | A hand-picked list |
| `grooveshop-storefront-ui-node-nuxt/app/components/Builder/OutlineTree.vue` | One document's rows, dragged to reorder |
| `grooveshop-storefront-ui-node-nuxt/app/components/Builder/NodeActions.vue` | The selection's toolbar |
| `grooveshop-storefront-ui-node-nuxt/shared/utils/privatePreview.ts`, `app/private-preview/server.ts`, `app/private-preview/guard.ts`, `app/private-preview/requests.ts`, `app/private-preview/samples.ts` | The private pages' preview: which there are, and the three rules that leave nobody behind it |
| `grooveshop-storefront-ui-node-nuxt/app/components/Builder/Canvas.vue`, `app/utils/builderToolbarTop.ts`, `shared/constants/builderEditor.ts` | The preview frame, widths, link following, and where the toolbar of what is selected stands |
| `grooveshop-storefront-ui-node-nuxt/app/composables/useBuilderPreviewRecord.ts` | The record a template of every record is previewed on, in the canvas and a share link |
| `grooveshop-storefront-ui-node-nuxt/app/utils/builderAnchor.ts` | A page's anchor in the editor: the standard page, the missing anchor, what may be done to it |
| `grooveshop-storefront-ui-node-nuxt/shared/utils/pageAnchor.ts` | `withPageAnchor`, `freeNodeId` |
| `grooveshop-storefront-ui-node-nuxt/shared/utils/standardPage.ts` | `standardPageDocument`, `standardNode` |
| `grooveshop-storefront-ui-node-nuxt/app/builder/canvas/bridge.ts` | The framed page's half of the preview |
| `grooveshop-storefront-ui-node-nuxt/app/builder/canvas/textEdit.ts`, `app/builder/canvas/marks.ts`, `app/composables/useBuilderTextEditing.ts`, `app/utils/builderText.ts` | Typing over a text: in the page, which text a place is, in the editor, and what may be typed over |
| `grooveshop-storefront-ui-node-nuxt/app/composables/usePhoneMenu.ts` | When the phone menu is open on the canvas |
| `grooveshop-storefront-ui-node-nuxt/app/composables/useElementItems.ts`, `app/components/PageSection/Faq.vue` | The picked item of an accordion, tabs, steps or the questions opens |
| `grooveshop-storefront-ui-node-nuxt/app/plugins/builder-canvas.client.ts` | Starts the bridge on the canvas |
| `grooveshop-storefront-ui-node-nuxt/app/plugins/builder-surface.ts` | Whether a page is the editor or its canvas |
| `grooveshop-storefront-ui-node-nuxt/app/composables/useBuilderCanvas.ts` | `useBuilderSurface`, `useBuilderCanvasPreview` |
| `grooveshop-storefront-ui-node-nuxt/app/composables/useBuilderMark.ts` | `useBuilderMark`: the mark a part or a node carries on the canvas, from `nodeId` (the node's own id, or a part's) |
| `grooveshop-storefront-ui-node-nuxt/server/api/builder/preview.post.ts` | The preview of working copies |
| `grooveshop-storefront-ui-node-nuxt/server/utils/builderPage.ts` | One pipeline for a release and a preview |
| `grooveshop-storefront-ui-node-nuxt/shared/schemas/builderCanvas.ts` | The messages between editor and canvas |
| `grooveshop-storefront-ui-node-nuxt/app/components/Builder/Library.vue` | The library of what can be added |
| `grooveshop-storefront-ui-node-nuxt/app/components/Builder/Schematic.vue` | A library row's picture |
| `grooveshop-storefront-ui-node-nuxt/app/stores/builderLibrary.ts` | Where the library is open |
| `grooveshop-storefront-ui-node-nuxt/app/utils/builderLibrary.ts` | A preset as a node, the element groups and the library's search |
| `grooveshop-storefront-ui-node-nuxt/app/utils/builderSearch.ts` | How the editor's searches find a word, Greek or English |
| `grooveshop-storefront-ui-node-nuxt/app/utils/builderSchematics.ts` | The library's schematics |
| `grooveshop-storefront-ui-node-nuxt/shared/builder/placement.ts` | Where a section may sit |
| `grooveshop-storefront-ui-node-nuxt/app/components/Builder/Inspector.vue` | The settings pane |
| `grooveshop-storefront-ui-node-nuxt/app/components/Builder/Publish.vue` | Publishing the page and its groups |
| `grooveshop-storefront-ui-node-nuxt/server/api/builder/publish.post.ts` | The publish |
| `grooveshop-storefront-ui-node-nuxt/server/api/builder/publish/check.post.ts` | What a publish would do, writing nothing |
| `grooveshop-storefront-ui-node-nuxt/server/api/builder/schedules/` | Scheduled publishes: list, create, cancel, acknowledge |
| `grooveshop-storefront-ui-node-nuxt/app/components/Builder/LocaleSwitcher.vue` | The language being edited |
| `grooveshop-storefront-ui-node-nuxt/app/utils/builderTranslation.ts` | Translations: read, write, merge, count what is missing |
| `grooveshop-storefront-ui-node-nuxt/server/api/builder/features.get.ts` | Which features are on, and where this person turns one on |
| `grooveshop-storefront-ui-node-nuxt/app/components/Builder/SettingsForm.vue`, `app/components/Builder/HeldList.vue`, `app/components/Builder/StyleField.vue`, `app/utils/builderSettingText.ts` | A node's settings form and its problems, what the node holds, the style of an element, and the names of the settings |
| `grooveshop-storefront-ui-node-nuxt/app/components/Builder/SettingField.vue` | One setting's control |
| `grooveshop-storefront-ui-node-nuxt/app/components/Builder/LinkField.vue` | A link setting |
| `grooveshop-storefront-ui-node-nuxt/app/components/Builder/RichTextField.vue` | A rich text setting |
| `grooveshop-storefront-ui-node-nuxt/app/utils/builderRichText.ts` | The links rich text takes |
| `grooveshop-storefront-ui-node-nuxt/app/components/Builder/RecordPicker.vue` | A record picked by name |
| `grooveshop-storefront-ui-node-nuxt/app/utils/builderRecordPicker.ts` | The picker's records, groups and labels |
| `grooveshop-storefront-ui-node-nuxt/server/api/builder/link-search.get.ts` | Records that match what is typed |
| `grooveshop-storefront-ui-node-nuxt/server/api/builder/link-labels.get.ts` | The names of the records a document names |
| `grooveshop-storefront-ui-node-nuxt/app/utils/builderSettingsFields.ts` | Settings fields from a block's schema, narrowed by `editor.designSettings` and `editor.partSettings` |
| `grooveshop-storefront-ui-node-nuxt/app/utils/builderEditorBlocks.ts` | Editor block registry and load-time validation of `editor.partSettings` |
| `grooveshop-storefront-ui-node-nuxt/shared/builder/jsonSchema.ts` | A block's settings as JSON Schema |
| `grooveshop-storefront-ui-node-nuxt/app/components/Builder/History.vue` | Undo, redo, save status |
| `grooveshop-storefront-ui-node-nuxt/app/components/Builder/ConflictDialog.vue` | Keep mine or load theirs |
| `grooveshop-storefront-ui-node-nuxt/app/components/Builder/RecoveryNotice.vue` | Unsaved changes offered back |
| `grooveshop-storefront-ui-node-nuxt/app/stores/builderAutosave.ts` | The autosave |
| `grooveshop-storefront-ui-node-nuxt/app/composables/useBuilderSelection.ts` | The selected node and its changes |
| `grooveshop-storefront-ui-node-nuxt/app/utils/builderWorkingCopy.ts` | Structural and settings changes, upgrade, comparison |
| `grooveshop-storefront-ui-node-nuxt/app/utils/builderRecovery.ts` | The copy kept in this browser |
| `grooveshop-storefront-ui-node-nuxt/server/api/builder/documents/[key]/draft.put.ts` | The save |
| `grooveshop-storefront-ui-node-nuxt/app/stores/builderEditor.ts` | Documents, working copies, role, `canEdit`, undo history |
| `grooveshop-storefront-ui-node-nuxt/app/composables/useBuilderEditorView.ts` | The address state |
| `grooveshop-storefront-ui-node-nuxt/app/composables/useBuilderLabels.ts` | Names of blocks, groups, page types, settings, choices, routes |
| `grooveshop-storefront-ui-node-nuxt/app/utils/builderOutline.ts` | Outline rows, node references, where a dragged row may land |
| `grooveshop-storefront-ui-node-nuxt/server/api/builder/documents/index.get.ts` | Document list |
| `grooveshop-storefront-ui-node-nuxt/server/api/builder/documents/[key]/index.get.ts` | One document |
| `grooveshop-storefront-ui-node-nuxt/shared/schemas/builderEditor.ts` | Key and working-copy schemas |
| `grooveshop-storefront-ui-node-nuxt/shared/utils/builderEditor.ts` | `isBuilderEditorPath` |
| `grooveshop-storefront-ui-node-nuxt/app/components/Builder/VersionHistory.vue` | The history panel, restore and named save |
| `grooveshop-storefront-ui-node-nuxt/app/components/Builder/VersionPreview.vue` | A version in the read-only canvas |
| `grooveshop-storefront-ui-node-nuxt/app/stores/builderHistory.ts` | Reading, saving and restoring versions |
| `grooveshop-storefront-ui-node-nuxt/app/utils/builderHistory.ts` | The rows of a history and their days |
| `grooveshop-storefront-ui-node-nuxt/server/api/builder/documents/[key]/versions/index.get.ts` | A page of the history |
| `grooveshop-storefront-ui-node-nuxt/server/api/builder/documents/[key]/versions/[number]/restore.post.ts` | Restore as draft |
| `grooveshop-storefront-ui-node-nuxt/server/api/builder/documents/[key]/checkpoint.post.ts` | A named save |
| `grooveshop-storefront-ui-node-nuxt/app/components/Builder/ShareDialog.vue` | Make, copy and revoke a share link |
| `grooveshop-storefront-ui-node-nuxt/app/stores/builderShare.ts` | The links, made after a save |
| `grooveshop-storefront-ui-node-nuxt/app/pages/_builder-preview/[token].vue` | The share link's page |
| `grooveshop-storefront-ui-node-nuxt/app/utils/builderShare.ts` | The body that draws each page of a link |
| `grooveshop-storefront-ui-node-nuxt/app/composables/useDocumentLocales.ts` | An entity page's canonical redirect, skipped on a share link |
| `grooveshop-storefront-ui-node-nuxt/server/api/builder/shared/[token].get.ts` | The public read of a link |
| `grooveshop-storefront-ui-node-nuxt/server/api/builder/preview-links/index.post.ts` | Make a link |
| `grooveshop-storefront-ui-node-nuxt/server/utils/builderPreview.ts` | One preview pipeline for the editor and a link |
| `grooveshop-storefront-ui-node-nuxt/app/components/Builder/PresenceNotice.vue` | The heartbeat and the notice |
| `grooveshop-storefront-ui-node-nuxt/app/stores/builderPresence.ts` | Who else is on the documents |
| `grooveshop-storefront-ui-node-nuxt/server/api/builder/presence/index.post.ts` | The heartbeat |
| `grooveshop-storefront-ui-node-nuxt/app/components/Builder/Assistant.vue` | The assistant tab: asks, conversation, review, ideas |
| `grooveshop-storefront-ui-node-nuxt/app/stores/builderAssistant.ts` | The conversation, the stream, the result |
| `grooveshop-storefront-ui-node-nuxt/app/utils/builderAssistant.ts` | Asks from a block, changes between two copies (`builderAssistantChanges`, `builderAssistantChangesWithin`, `builderAssistantNeeds`), applying the kept ones, out of date |
| `grooveshop-storefront-ui-node-nuxt/app/utils/builderWorkingCopy.ts` | `relocateNode`: a node with its subtree and translations to another parent |
| `grooveshop-storefront-ui-node-nuxt/app/stores/builderAutosave.ts` | `keepFromAssistant`: settles the person's saves first, then the save marked as kept from the assistant |
| `grooveshop-storefront-ui-node-nuxt/server/api/builder/assistant.post.ts` | The ask, streamed from the agent gateway |
| `grooveshop-storefront-ui-node-nuxt/server/api/builder/assistant/plan.post.ts` | A design read into a page's plan, streamed from the agent gateway |
| `grooveshop-storefront-ui-node-nuxt/app/composables/useBuilderReference.ts` | The design a person gives: its files, what is refused or left out, what is sent |
| `grooveshop-storefront-ui-node-nuxt/app/utils/builderReference.ts`, `app/utils/builderReferenceImages.ts`, `app/builder/referenceWorker.ts` | Cutting a picture into tiles, and drawing them off the page's thread |
| `grooveshop-storefront-ui-node-nuxt/app/components/Builder/ReferenceField.vue`, `app/components/Builder/PlanReview.vue` | The one field for a design and the one review of a plan |
| `grooveshop-storefront-ui-node-nuxt/server/utils/builderAssistant.ts` | The call to the gateway's two endpoints with the store's Host |
| `grooveshop-storefront-ui-node-nuxt/server/utils/readCappedJson.ts` | The request body read with its cap enforced on the bytes received |
| `grooveshop-storefront-ui-node-nuxt/server/api/builder/assistant.get.ts` | What the assistant can do in this store |
| `grooveshop-storefront-ui-node-nuxt/shared/schemas/builderAssistant.ts` | The ask, the stream's events, a refusal |
