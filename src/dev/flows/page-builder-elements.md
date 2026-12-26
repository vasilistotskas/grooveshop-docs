---
title: Page builder elements
description: "The elements a page-builder section holds: how a Nuxt UI component is decided about, offered and generated into a block, how one renderer draws them all, how a merchant's style stays inside the design, and what to do to add one."
---

# Page builder elements

An **element** is a block that draws one component: a button, a card, a badge.
Most are Nuxt UI components, and none of those has a block file or a component
of its own: their blocks are generated from the installed package, and one
component draws them all. A few are the platform's own, written by hand
(`image`, `text`, `search`, `form` and those of `store_data` in
`BUILDER_ELEMENT_GROUPS`, and the drawing of `button`).

This page covers how an element is offered, generated and drawn, the section
made only of elements (`free_section`) and the open slot of other sections
(`element_group`). What a block, a static part and the catalogue are is in
[Page builder foundation](/flows/page-builder).

## Diagram

```mermaid
flowchart TD
  PKG["installed @nuxt/ui<br/>types and theme"] --> READ["read.ts"]
  DEC["classify.ts<br/>what each component and prop is"] --> GEN["generate.ts"]
  OFF["offered.ts<br/>which are offered, and how"] --> GEN
  READ --> GEN
  GEN --> T["table.txt<br/>every part, with its decision"]
  GEN --> J["elements.json<br/>the elements offered"]
  GEN --> U["uiComponents.ts<br/>how the page loads and fills each"]
  J --> B["nuxt-ui/blocks.ts<br/>ordinary block definitions"]
  B --> CAT["the catalogue<br/>Django, the editor, the AI tools"]
  U --> UI["Element/Ui.vue<br/>draws them all"]
```

## How it works

### 1. What is decided, and what is offered

The files are in `scripts/builder/nuxt-ui/`:

| File | What it holds |
|---|---|
| `read.ts` | The facts: every component of the installed package with its props, slots, events and theme parts, read with the TypeScript compiler over Nuxt's generated app tsconfig. The values of a choice (`color`, `variant`, `size`) are therefore the ones this build's theme types |
| `classify.ts` | The decisions about all of them: a component is an `element`, a `container`, a form `field`, a `working` part fed by the store's data, or `out` with its reason, and each prop, slot and event becomes a kind of setting, a place for elements, or stays out |
| `offered.ts` | `OFFERED`: the components a merchant is offered today, by name, each with its `purpose` (what the AI tools choose by) and what the table cannot say |

What an entry of `OFFERED` may say besides `purpose`:

| Key | Meaning |
|---|---|
| `needs` | The settings without which it draws nothing, or `always`; left out, any text, icon or picture it has |
| `requires` | The settings it cannot be drawn without, every one of them, whatever else it has: a link's words and where it leads |
| `only`, `max` | The types it may hold, when not every element, and how many |
| `main` | The slot its own children go in, when not the default one (an alert's `actions`) |
| `holds` | It places what it holds itself: `cells` (a grid), `list`, `slides` (a carousel), or `copies` where it draws them again and again (a moving row) |
| `wide` | It takes a row of its own; any other is as wide as what it says |
| `heading` | Its title is a heading, whose level follows from its place |
| `undrawn` | Theme parts nothing drawn has, so no style is offered on them |
| `starts`, `arrivesWith` | The settings and the children one added from the library begins with; no number and no name ([what a new one starts with](#_10-names-and-adding-an-element)) |
| `items` | The items of its list, by their block type (`tabs_item`), each with a `purpose`, `needs`, `requires`, `main` and `own` of its own, and `most`, how many the element has a place for (a table's columns) |
| `offersDefaults` | Its choices hold the value drawn when one is left out. Only for the elements stores had saved before that was refused |
| `own` | Settings the platform adds where Nuxt UI has no prop for them (a grid's `columns`) |

### 2. Generating

```bash
node scripts/builder/nuxt-ui/generate.ts
```

writes four files. The first three are never edited by hand:

- `scripts/builder/nuxt-ui/table.txt`: every component, prop, slot and event
  with its decision;
- `shared/builder/nuxt-ui/elements.json`: the elements offered, with their
  settings, parts and slots;
- `app/utils/uiComponents.ts`: `UI_COMPONENTS` (one lazy import per element, so a
  page loads only the ones it has) and `UI_BINDINGS` (how the page fills each);
- `shared/builder/nuxt-ui/upgrades.json`: the steps from each older version of an
  element to the next ([`upgrade`](/flows/page-builder#_1-one-declaration-per-block)).

**When an update takes something away.** `scripts/builder/nuxt-ui/upgrades.ts` compares the
committed `elements.json` with what the installed package gives. A property, a
value or a part of the style that is gone is dropped, so the component's default
is drawn; a new place for elements is made, empty. Where something new of the same
kind came, it writes `decide`, and nothing builds until a person has written
`rename` (or the value in a `map`), or `drop` (or `null`). It also writes `decide`
where a default that the component declares or documents has changed: keep the old
look with `set`, or delete the step. On a loss no step mends (an
element or a place for elements gone, a text or a number that takes less) it
stops and names it. A step that is released is never changed: what comes later is
the next version. `.claude/rules/nuxt-modules.md` of the storefront has the whole order
of work for an update.

Run it after a Nuxt UI upgrade, a theme change or a changed decision, and read
the diff: it is what the change brings. The tool stops, naming them all, on a
part no decision covers and on a decision about a part that is gone.
`test/unit/app/builder/nuxt-ui-table.spec.ts` fails until the four files are
what it writes.

### 3. From data to blocks

`shared/builder/nuxt-ui/blocks.ts` turns `elements.json` into ordinary
definitions (`nuxtUiBlocks`, through `defineBlock`), so the catalogue, Django,
the editor, the outline and the AI tools read them as any other block:

- a setting's kind picks its field (`builderField`); every setting is optional,
  and one left out is the design's own;
- `translatable` is every text, a group's (`/avatar/text`) included;
- children are `ELEMENT_TYPES`, or the types of `only`; a component that takes a
  list of items (the logos) gets a block per item (`page_logo`) through
  `childList`;
- each further slot that takes elements is a static part of the type
  `element_slot`: a card's `footer` (its `#header` is out in `classify.ts`, since Nuxt
  UI draws it in place of the title and the description);
- `OWN` holds what only one element has beside its component's settings: a
  button's `action`, and the rule that it holds a link or an action, not both;
- `editor.more` names the settings the form folds under "More settings", and
  `editor.starts` what a block gets when a person adds it, which a section's
  own part does not.

`modules/builder-blocks/index.ts` adds them to `#builder-blocks` beside the files
of `app/blocks/`, and `app/utils/builderEditorBlocks.ts` to the editor's set.
`nuxt.config.ts` names their components to Nuxt UI's `componentDetection`, since
no template does.

**`ELEMENT_TYPES`** is every generated element with `image` and `text`: all that
goes where elements go. The served catalogue writes it once, as the group
`element` of `childGroups`, and blocks say `@element`
(`server/utils/builderCatalogue.ts`; [the short form](/flows/page-builder#_2-the-catalogue)).
Django keeps pinned copies of the catalogue in
`grooveshop-django-api/src/builder/catalogues/`, so a storefront release that
changes the elements is followed by a re-pin there.

`alert`, `avatar`, `badge`, `button` and `separator` had files of their own
before. They kept their type and version 1, and the settings saved pages hold,
so the change upgraded no page. For the same reason an alert's buttons are optional
children and not a static part: Django would refuse a saved alert without one.

### 4. Style

Every generated element with theme parts, and `text`, has a `style` setting:
for each part (`root`, `title`, `footer`), a step on each of eleven scales
(`padding`, `gap`, `width`, `textAlign`, `radius`, `background`, `textColor`,
`textSize`, `textWeight`, `border`, `shadow`).

`shared/builder/nuxt-ui/style.ts: STYLE_CLASSES` maps a step to one static
Tailwind class, written out in the file; `app/assets/css/main.css` names that file as
a `@source`, since Tailwind does not read `shared/` by itself. What is saved is
the name of the step, never a class or a value, so it stays inside the design in
light and dark and a page's stylesheet does not grow with it.
`styleClasses` (`app/utils/uiElement.ts`) turns the saved steps into the
component's `ui`.

Every text colour reads on every ground a merchant may choose, in every design and
mode: `background` offers `default` and `muted` alone, because the muted and the main
text colour fall under 4.5:1 on the stronger ones. A `width` step never passes the
room there is.

### 5. Drawing

`app/components/PageSection/Element.vue` takes `type`, the `part` as
`sectionProps` gives it, and the `look`: what dresses it where the merchant chose
nothing. It draws

- the platform's own component, for a type `elementRegistry`
  (`app/utils/componentRegistry.ts`) names: `button`, `image`, `text`;
- otherwise `app/components/PageSection/Element/Ui.vue`, the one renderer of
  every Nuxt UI element.

`Ui.vue` turns the part into props (`settingProps`, `app/utils/uiElement.ts`, and `uiElementProps`, `app/utils/uiElementProps.ts`: a
link becomes its address, a picture its Media Stream URL, a style the `ui`; the few
components with props of another shape are in `ADAPTED`) and what it holds into
the component's slots, each element through `PageSection/Element` again. The slots are
built in script, because a component that counts what it holds (`UAvatarGroup`)
needs its children with no fragment around them.

- **Nothing to show.** `useElementDraws` (`app/composables/useElementDraws.ts`) is
  the one answer to whether an element draws: by `requires`, by `needs`, by what it holds, or,
  for a button, a picture and a text, by their own readers. One that draws
  nothing is left out of the page; in a free section it is a note on the
  editor's canvas (`app/components/PageSection/Element/EmptyNote.vue`), to be
  picked. An alert its visitor closed draws nothing any more
  (`app/composables/useClosedElements.ts`, kept by the section), so a band of
  nothing else goes with it.
- **Not filled in yet, on the canvas.** `useElementDraws().stands` draws a wide
  element that holds something, though none of it draws: its parts say
  `builder_canvas.unnamed` or `builder_canvas.empty_row`, to be picked. A `chart` and a
  `progress_group` have no shape without numbers, so they are one note.
- **No wider than its place.** `ELEMENTS_FIT` (`app/utils/uiElement.ts`) is on
  everything that holds elements: none passes the room there is, and a word with
  no place to break breaks, so a phone never scrolls sideways. A button element's
  label takes more lines there (`app/components/PageSection/Element/Button.vue`),
  while a badge's is cut (Nuxt UI's own `truncate`). It has no weight
  (`:where`), so a width the merchant chose stands.
- **The space between.** What a merchant chose for a place that holds elements is
  the gap of the row they stand in (`elementsGap`, `app/utils/uiElement.ts`), given to
  `app/components/PageSection/Elements.vue`.
- **What a merchant leaves half done.** A light and dark picture or avatar with
  one of the two shows it in both modes, and a person without a name is no link,
  which would have none to be called by (`ADAPTED`).
- **Headings.** `provideElementHeading` and `useElementHeading`
  (`app/composables/useElementHeading.ts`) carry the level down: an element's
  title is one level under the heading it stands below.
- **Logos** are drawn by `app/components/PageSection/Element/Logos.vue`, at one
  height and their own width: Nuxt UI draws each as an avatar, a circle that
  cuts a wide logo.
- **The canvas.** Every element, and each place of one, carries its node's mark
  (`useBuilderMark`), so a click on the preview picks it at any depth.
- **The text catalogue** reads `elementRegistry` as roots of every design
  (`modules/text-catalogue/reachability.ts`).

A button in a section still goes through `useButtonElement` and
`PageSection/Button`; what a merchant sets of it beyond the settings that
drawing names (`more`: its width, an icon at its end, its style) is put over
what the section passes.

### 6. The free section

`free_section` (`app/blocks/free_section.block.ts`,
`app/components/PageSection/FreeSection.vue`) is a band with an optional heading
row that holds any element. It arrives with a `text` and a `button`.

- `app/components/PageSection/Elements.vue` lays its elements out: small ones in a
  wrapping row at their own width, the ones `UI_BINDINGS` calls `wide` (and a
  `text`) on a row of their own. The same component fills the inside of a card
  and of a group.
- `FREE_LOOKS` (`app/utils/elementTypes.ts`) dresses them: those of an open slot,
  but a button is solid in the primary colour.
- `surface` is `muted` or `ink`; left out, the plain ground of a band. The tints of the primary colour
  (`soft`, `primary`) are out: any element may stand there, and links and small
  texts fell under 4.5:1.
- Nesting stops at the eighth level of the document, the section being the first
  (`BUILDER_MAX_NODE_DEPTH`, `shared/constants/builder.ts`; Django's
  `BUILDER_MAX_DEPTH`). The library counts what a block arrives with, so it does
  not offer one whose own parts would go deeper
  (`app/utils/builderWorkingCopy.ts`). A node takes at most 50 children, but for a table and a chart ([The limits](#_7-elements-with-lists)).
- With neither a heading nor an element that draws, it is no band.

### 7. Elements with lists

`tabs`, `accordion`, `stepper` and `timeline` are drawn from a list of items;
`table`, `chart`, `tree`, `progress` and `progress_group` from what the merchant types.

**How items are held.** An item is a child block of a type of its own
(`tabs_item`, `table_row`), made from the element's `items`; `childList` names the
prop each type feeds. So an item is a node like any other: it is moved, hidden,
copied and translated by the editor's ordinary machinery, and no setting holds a
list. An item with a `main` slot holds elements itself; a `tree_item` holds more
of its own kind (`inner`).

**Rows and points are named places.** The texts of a `table_row` are the group
`cells` (`c1` to `c8`) and the numbers of a `chart_point` the group `values` (`v1` to
`v6`), so each text is translated by itself and Django checks each number. A
column or a series answers the place it has among its kind, hidden ones counted
(`childPlaces`, `place` in `shared/builder/props.ts`). There are eight columns and six
series at most: the item's `most`, as `editor.most` of the block. The library greys
out one more, with the reason (`blocks.<type>.most` of the labels), and it cannot be
duplicated past it (`hasMost`, `app/utils/builderWorkingCopy.ts`). It is the editor's rule, not the
catalogue's: one saved another way has no place and is left out of the page.

**Drawing.** `useElementItems` (`app/composables/useElementItems.ts`) turns the items
into the component's props and slots, says which is open, and on the canvas opens
the one that holds the selected node. What is closed stays in the server's HTML
(`hidden="until-found"`), so the browser's own search can open it.
`useElementData` (`app/composables/useElementData.ts`) does it for the data elements.
What stands around them is in `app/components/PageSection/Element/`:

| Component | What it does |
|---|---|
| `Moving.vue` | The button that stops what moves by itself: a `marquee`, logos with `marquee`, a carousel with `autoplay` or `autoScroll`. Nothing moves on the canvas, or for a visitor who asked for less motion |
| `Copy.vue` | A repeated copy in a moving row, passed over by screen readers and the keyboard |
| `Scroll.vue` | What is wider than its place (a table) scrolls in it, and takes the keyboard while it does |
| `Numbers.vue` | The numbers of a chart as a table under it |

**Steps are said in the page's language.** Reka UI announces "Step 2 of 3" in
English, with no text to set. `app/components/Steps.vue` is `UStepper` with that line
hidden (`ENGLISH_STEP_HIDDEN`, `app/utils/uiElement.ts`) and `elements.step` in its place;
every flow with steps uses it, and the builder's `stepper` says the same through
`useElementItems`. `test/unit/source-rules/steps-are-said-in-the-page-language.spec.ts`
fails on a `UStepper` used without it.

**The limits.** An element takes 50 children (`MAX_CHILDREN`,
`shared/builder/nuxt-ui/blocks.ts`) unless its `max` says otherwise: a table 58 (50 rows
beside 8 columns), a chart 56 (50 points beside 6 series). Django caps every node
at `BUILDER_MAX_BLOCKS_PER_NODE` (`grooveshop-django-api/src/settings/domain.py`), 60,
whatever the catalogue says: a `max` above it is offered by the editor and refused
on save.

### 8. Icons

An icon setting (`builderField.icon()`, `shared/builder/fields.ts`) holds
`i-<set>-<name>`. Its schema states the shape (`BUILDER_ICON_PATTERN`) and
`format: "builder-icon"`, not the names: those are written once, in the
catalogue's `iconSets` (`builderIconSets`, `server/utils/builderIcons.ts`), as names by
set. `lucide` is there whole, older and retired names included, read from the
installed `@iconify-json/lucide`; `fa6-solid` and `heroicons` with only the
ones stores already use. The catalogue's `icons` is still the short list
`BUILDER_ICONS`, which a blog category's icon is chosen from.

- **A page is read by the shape alone.** `resolveIcons`, on the server, takes a name
  no set has off its node, with a warning in the log, and the rest of the section
  stays. A block that then lacks a mark it needs gets its preset's icon.
- **A page carries its drawings.** `BUILDER_ICONS` are in the client bundle. For any
  other icon `resolveIcons` puts the drawing (the inside of its `<svg>` and its box) in
  `icons` of the page (`BuilderPage`) or of the menus (`NavigationItems`), and
  `keepIconDrawings` (`app/utils/iconDrawings.ts`) puts it where `@nuxt/icon` looks
  before it asks the server. A page without such an icon carries nothing more.
- **The picker** (`app/components/Builder/IconPicker.vue`, `app/utils/builderIcons.ts`) loads the
  set only when it opens. The usual icons are the keys of `usualIcons` in the
  label files. The Greek words of the search are `app/builder/icons/el.json`, written by
  hand; a word with no good Greek is left out, and its icon is found in English.
- **An update of `@iconify-json/lucide`** changes `iconSets`, so the committed
  catalogues are regenerated and Django's copies re-pinned.

### 9. The open slot

`element_group` (`app/blocks/element_group.block.ts`) is a static part whose block
takes children: `badge`, `button`, `separator`, `alert`, `avatar` and `image`, at
most six, with no settings of its own. `cta_banner`, `hero_showcase` and the
product page declare it as `extras`; a `feature_item` takes the same elements but
`image` as its own children.

`itemList: 'elements'` (`defineBlock`, `sectionProps`; storefront-only, not in the
catalogue) hands all the children, whatever their type, as one ordered list of
`{ type, part }`. `app/components/PageSection/ElementGroup.vue` draws them in a
wrapping row, and nothing while none draws (`useElementGroup`, through
`useElementDraws`), each dressed by `ELEMENT_GROUP_LOOKS`, or by
`TINTED_CARD_LOOKS` on a tinted card.

### 10. Names, and adding an element

What a merchant reads is in `app/builder/labels/el.json` and `en.json`:

- `blocks.<type>.label`, and `blocks.<type>.settings.<path>` for a name or help
  line that is this block's alone. Else the shared `settings.<path>` stands
  (`builderSettingTextKey`, `app/utils/builderSettingText.ts`);
- `presets.<type>` for the words a new one arrives with. One rule for all: only words
  that are fine on a shop as they stand ("New", "See the products"). No instructions,
  no made-up names and no made-up numbers, so most elements and every item of a list
  start empty;
- `styleParts` and `styleScales` for the parts and the steps.

To offer one more Nuxt UI component:

1. Add its entry to `OFFERED`, with a `purpose` written from how it looks.
2. Run `generate.ts` and read the diff. It stops if a setting is of a kind no
   block takes yet.
3. Add its names, its `description` and `words`, and a starting text only if it may be
   published as it stands, to both label files, its drawing for the library to
   `app/utils/builderSchematics.ts`, and its group to `BUILDER_ELEMENT_GROUPS`
   (`app/utils/builderLibrary.ts`).
4. If it shows only a record of the store, add what fills it to `FILL` in
   `test/browser/store.ts`.
5. Describe it in the guide's
   <a href="/admin/content/free-section" target="_self">Free section</a> page, or, for one
   with a list, in
   <a href="/admin/content/tabs-tables-charts" target="_self">Tabs, tables and charts</a>.

### 11. The forms a store makes

`form` (`app/blocks/form.block.ts`) is written by hand. It stands in the free
section and in the elements that take every element (`ELEMENT_TYPES`, which holds it): a
card, a grid, a window. One that names what it takes (`only`), the open slot
(`element_group`) and the cards of `features_grid` do not take it, nor does a form. Its fields are generated like the elements, class `field` in `classify.ts`, and
stand in a form alone (`FIELD_TYPES`, never in `ELEMENT_TYPES`). `FIELD_SETTINGS` is all a
merchant sets of each. A named preset (`presetNames` in the labels) and a ready form
(`app/builder/forms/<name>.json`, `formDesigns` in the labels) are rows of their own in
the library.

**The contract is Django's**, [Page builder: the forms a store makes](/django/reference/builder/forms):
the names of the settings and blocks it reads, what stops a publish, the refusals and the
budgets. A name changes there first.

1. `app/components/PageSection/Element/Form.vue` and
   `app/components/PageSection/Element/FormField.vue` draw it. The purpose, the days an
   answer is kept (the public setting `formAnswersRetentionDays`) and the link to the
   privacy policy always stand above the button; the last two are locked texts
   (`shared/constants/lockedTexts.ts`).
2. `app/utils/storeForm.ts` checks an answer by Django's rules; `useStoreForm`
   (`app/composables/useStoreForm.ts`) sends it to `server/api/forms/answers.post.ts`, with the
   published document and version it was drawn from (`useFormSource`). A preview has
   none, so it sends nothing.
3. The same answers go under the same `answerId` until Django has them, so a press after a
   504 records nothing twice. A form published again meanwhile (`form_changed`) is read again
   in place, under what was typed.
4. What was typed is kept in memory only, by document, form and address
   (`STORE_FORMS_STATE`), and goes with the session. The route refuses what one customer
   typed under another's session (`FORM_OTHER_CUSTOMER`).
5. What stops a publish is said in the publish dialog and at the setting itself
   (`app/composables/useBuilderPublishProblems.ts`).

A block that needs a store feature may not hold a form at any depth: Django would go on
taking the answers of one the page no longer shows.

## Invariants

- No Nuxt UI element has a block file or a component of its own.
- The generated files are what the installed package and the decisions
  give; an upgrade that brings a part nobody decided about fails a test.
- A merchant's style is a step of the design's scales, never a class or a value.
- An element with nothing to show, or a link that leads nowhere, is never drawn on
  a visitor's page.
- A new required part or a new version of an element is a change to saved pages;
  an optional setting or child is not.

## Failure modes

| Symptom | Cause |
|---|---|
| `nuxt-ui-table.spec.ts` fails after an upgrade | The package changed: run `generate.ts`, and decide in `classify.ts` about what it names |
| The generator stops with "is offered, but the table has no element or container of that name" | `OFFERED` names a component that is gone, or is classed as something else |
| The generator stops with "which no block takes yet" | The component has a prop of a kind (a list of texts, a date) no field exists for |
| An element is missing from a published page | It has nothing to show: see its `needs` |
| A save is refused for an unknown type after a storefront release | Django still judges by the catalogue it had: see [the catalogue](/flows/page-builder#_2-the-catalogue) |
| A table's 51st row is offered and then refused on save | Django's `BUILDER_MAX_BLOCKS_PER_NODE` is below the element's `max` |
| An icon is missing, with `unknown icon` in the log | The name is in none of the catalogue's `iconSets` |
| An element is unstyled | Its component is not in Nuxt UI's `componentDetection`: it is read from `elements.json`, so run `generate.ts` |

## Source

| File | Role |
|---|---|
| `grooveshop-storefront-ui-node-nuxt/scripts/builder/nuxt-ui/read.ts`, `scripts/builder/nuxt-ui/classify.ts`, `scripts/builder/nuxt-ui/table.ts` | The facts of the installed package, the decisions, and the table they make |
| `grooveshop-storefront-ui-node-nuxt/scripts/builder/nuxt-ui/offered.ts`, `scripts/builder/nuxt-ui/generate.ts` | What is offered, and the generator |
| `grooveshop-storefront-ui-node-nuxt/shared/builder/nuxt-ui/elements.json`, `app/utils/uiComponents.ts`, `scripts/builder/nuxt-ui/table.txt` | The generated files |
| `grooveshop-storefront-ui-node-nuxt/shared/builder/nuxt-ui/upgrades.json`, `scripts/builder/nuxt-ui/upgrades.ts` | The steps between the versions of an element, and what writes them |
| `grooveshop-storefront-ui-node-nuxt/shared/builder/nuxt-ui/blocks.ts`, `shared/builder/nuxt-ui/data.ts`, `shared/builder/nuxt-ui/style.ts` | `nuxtUiBlocks`, `ELEMENT_TYPES`, `ELEMENT_SLOT`, `OWN`; the shape of the data; the style scales |
| `grooveshop-storefront-ui-node-nuxt/app/blocks/text.block.ts`, `app/blocks/image.block.ts`, `app/blocks/search.block.ts` | The platform's own elements |
| `grooveshop-storefront-ui-node-nuxt/app/blocks/form.block.ts`, `app/components/PageSection/Element/Form.vue`, `app/components/PageSection/Element/FormField.vue`, `app/utils/storeForm.ts`, `app/composables/useStoreForm.ts`, `app/composables/useFormSource.ts`, `app/utils/builderFormDesigns.ts`, `app/composables/useBuilderPublishProblems.ts`, `shared/constants/lockedTexts.ts`, `server/api/forms/answers.post.ts` | A store's own forms |
| `grooveshop-storefront-ui-node-nuxt/app/blocks/free_section.block.ts`, `app/components/PageSection/FreeSection.vue`, `app/components/PageSection/Elements.vue` | The free section and how its elements are laid out |
| `grooveshop-storefront-ui-node-nuxt/app/components/PageSection/Element.vue`, `app/components/PageSection/Element/Ui.vue`, `app/components/PageSection/Element/Button.vue`, `app/components/PageSection/Element/Image.vue`, `app/components/PageSection/Element/Text.vue`, `app/components/PageSection/Element/Logos.vue`, `app/components/PageSection/Element/EmptyNote.vue` | Drawing one element |
| `grooveshop-storefront-ui-node-nuxt/app/utils/uiElement.ts`, `app/composables/useElementDraws.ts`, `app/composables/useElementHeading.ts` | Props from a part, whether it draws, its heading level |
| `grooveshop-storefront-ui-node-nuxt/app/composables/useElementItems.ts`, `app/composables/useElementData.ts`, `app/utils/uiElementProps.ts`, `app/components/PageSection/Element/Moving.vue`, `app/components/PageSection/Element/Copy.vue`, `app/components/PageSection/Element/Scroll.vue`, `app/components/PageSection/Element/Numbers.vue`, `app/components/Steps.vue` | The elements with lists |
| `grooveshop-storefront-ui-node-nuxt/shared/builder/icons.ts`, `server/utils/builderIcons.ts`, `app/utils/iconDrawings.ts`, `app/utils/builderIcons.ts`, `app/builder/icons/el.json`, `app/components/Builder/IconPicker.vue` | Which icons there are, their drawings, and the picker |
| `grooveshop-storefront-ui-node-nuxt/app/blocks/element_group.block.ts`, `app/components/PageSection/ElementGroup.vue`, `app/composables/useElementGroup.ts`, `app/utils/elementTypes.ts` | The open slot, and `ELEMENT_GROUP_LOOKS`, `TINTED_CARD_LOOKS`, `FREE_LOOKS` |
| `grooveshop-storefront-ui-node-nuxt/app/utils/componentRegistry.ts`, `modules/text-catalogue/reachability.ts` | `elementRegistry`, and its reachability as roots of every design |
| `grooveshop-storefront-ui-node-nuxt/app/utils/builderSchematics.ts`, `app/utils/builderLibrary.ts` | The library's drawings and the groups of its elements |
| `grooveshop-storefront-ui-node-nuxt/app/builder/labels/el.json`, `app/builder/labels/en.json`, `app/utils/builderSettingText.ts` | What a merchant reads |
| `grooveshop-storefront-ui-node-nuxt/app/components/Builder/StyleField.vue`, `app/components/Builder/HeldList.vue` | The style control and "What it holds" in the settings form |
| `grooveshop-storefront-ui-node-nuxt/test/unit/app/builder/nuxt-ui-table.spec.ts`, `test/unit/shared/builder/nuxtUiBlocks.spec.ts` | The generated files are current; the blocks nest to the eighth level and take a style by step only |
| `grooveshop-storefront-ui-node-nuxt/test/nuxt/components/PageSection/FreeSection.spec.ts`, `test/nuxt/components/Builder/ElementForm.spec.ts`, `test/browser/freeSection.spec.ts` | Drawing, the form, and a section made in the editor in every design |
| `grooveshop-storefront-ui-node-nuxt/test/browser/listElements.spec.ts`, `test/browser/dataElements.spec.ts`, `test/browser/icons.spec.ts` | The elements with lists and the icons, in every design |
| `grooveshop-storefront-ui-node-nuxt/test/browser/freeSectionPage.spec.ts` | The page at its limits in every design: long texts on a phone, one picture for both modes, an upright line, every text colour on every ground, a rule for every style step |
