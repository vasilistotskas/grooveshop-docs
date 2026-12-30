---
title: Page builder foundation
description: "The page builder's block catalogue (defineBlock, the JSON Schema catalogue Django validates against, upgrade and parse of documents), the links of a block (a URL, a fixed route or a record, resolved when a page is read), the blocks and the navigation menus, how the storefront renders pages and menus from the builder, and the staff session of the editor on the store host."
---

# Page builder foundation

The page builder lets a store compose its pages from typed sections and
blocks. The design is split by who knows what: the **storefront owns every
block** (its settings schema, which settings are translatable or references,
its limits and children, how an older version is upgraded) and publishes them
as a catalogue; **Django stores documents and validates every save against
that catalogue**, adding only the checks it alone can make. This page covers
what exists in the storefront: the catalogue, the links of a block, the blocks
and the navigation menus, how pages and menus are rendered from the builder, and
the staff session. The Django side (documents, versions, releases) is in
[Page builder data](/flows/page-builder-data). The editor is in
[Page builder editor](/flows/page-builder-editor).

It follows the pattern of [Store-editable texts](/flows/store-texts): a
build-time collection, a public tenant-free endpoint whose content hash is its
ETag, and a Django side that keeps its own copy and refuses to save without
one.

## Diagram

```mermaid
flowchart TD
  subgraph Build["Storefront build"]
    Defs["app/blocks/*.block.ts: defineBlock"] --> Mod["modules/builder-blocks"]
    Mod --> Virtual["builder-blocks virtual module"]
  end

  subgraph Server["Storefront server"]
    Virtual --> Catalogue["builderCatalogue: z.toJSONSchema, hash"]
    Catalogue --> Endpoint["GET /api/builder/catalogue"]
    Virtual --> Parse["parseDocument: upgradeNode, validate, rebuild"]
  end

  Endpoint -->|"JSON Schema, ETag"| Django["Django builder: validates every save"]

  Django -->|"published release"| Pages["readPublishedPage, builderChrome: parse, resolve links"]
  Virtual --> Pages
  Pages -->|"sections and props, menus"| Render["PageSectionRenderer, useNavigation"]

  subgraph Editor["Editor sign-in"]
    Admin["Django admin: Edit storefront"] -->|"single-use ticket"| Page["/_builder?ticket="]
    Page -->|"POST /api/builder/session"| Session["builderSession"]
    Session -->|"POST builder/staff-session"| Django
    Session --> Cookie["__Host-builder-session cookie"]
  end
```

## How it works

### 1. One declaration per block

A section or block is a default-exported `defineBlock({...})` in
`app/blocks/<type>.block.ts` (`shared/builder/defineBlock.ts`). It carries:

- A block the library offers (one with a picture in `BUILDER_SCHEMATICS`) also
  needs, in both label files (`app/builder/labels/el.json` and `en.json`),
  `blocks.<type>.description` (one line, at most 80 characters, ending in a period,
  its own and not its name) and `blocks.<type>.words` (other words people search by).
  An element that may stand among others goes in one group of
  `BUILDER_ELEMENT_GROUPS` (`app/utils/builderLibrary.ts`); a part of one element only
  goes in none. `test/unit/app/builder/labels.spec.ts` and
  `test/unit/app/utils/builderLibrary.spec.ts` hold both.
- `type` (lower snake case), `version` (an integer, bumped by a breaking
  change) and `kinds`: where it may sit, as a `section` of a page or a `block`
  inside another node.
- `schema`: a Zod object, the settings.
- `translatable` and `refs`: JSON pointers into the settings. A translatable
  setting may be written per language; a ref names another record
  (`product`, `category`, `blogCategory`, `blogPost`, `page`, `contentPage`,
  `topic` or `media`) that Django checks exists. A pointer may name a whole
  string-array setting (`/bullets`) or a leaf inside an object (`/prompt/title`):
  the overlay value then replaces it, and is validated against that sub-schema.
  These two have no wildcards. Every reader and writer of a settings pointer in
  the storefront goes through `shared/builder/pointers.ts` (`parsePointer`,
  `formatPointer`), an RFC 6901 parser matched to Django's
  `src/builder/pointers.py` (`parse`, `format_path`): `~1` decodes to `/` before
  `~0` decodes to `~`, and any non-empty string that does not start with `/` is
  refused.
- `linkRefs`: not declared. `defineBlock` derives it from the schema: the
  pointers of every setting made with `builderField.link()` (`/ctaLink`,
  `/to`, `/slides/*/to`, where `*` stands for every list entry). See
  section 5 below.
- `limits` (`maxBlocks`, `maxPerTemplate`), `children` (`allowed` types,
  `maxDepth`), `groups`, `templates`, `feature` (a store feature that must be
  on), `deprecated`, `presets` and `childList`: the list prop of the section
  component each allowed child feeds (`sectionProps`, below).
- `static`: the block's fixed parts by slot, `{ primaryButton: 'button' }`
  (`shared/builder/staticParts.ts`). Each slot holds one node of its block under
  the id derived from its parent's, `staticChildId(parentId, slot)`
  (`<parentId>-<slot>` while it fits a node id's 64 characters, else
  `<16 hex digits>_<slot>`, an FNV-1a hash of the parent id; a plain id always
  holds a `-` and a hashed one never does, so the two cannot meet), so an
  upgrade that makes a part, the editor and Django
  reach the same id and its translations stay keyed to it. A part is made and
  copied with its section, may be hidden (`disabled`) but never moved, copied
  or removed alone, needs no place in `children.allowed` (which lists what a
  merchant may add), and reaches the component as the prop named by its slot,
  left out while hidden. Django refuses a document without one
  (`static_child_missing`) or with another block in its slot
  (`static_child_type`). A design that does not draw a part leaves its slot
  out of the block's `editor.designSettings` list, and the outline then
  hides the part while it holds nothing (`builderPartDrawn`,
  `app/utils/builderSettingsFields.ts`). No block has such a list today. A block whose slot does not draw
  every setting of its element (such as `image`'s `link` on `hero_banner` or
  `hero_slide`) narrows what that slot's form and the AI assistant offer with
  `editor.partSettings` (`shared/types/builder.ts`,
  `app/utils/builderSettingsFields.ts`, `app/utils/builderAssistant.ts`);
  `defineBlock` checks the slot names and list shape, and
  `app/utils/builderEditorBlocks.ts: buildEditorBlocks` checks each listed
  setting against the element's schema and ensures no required setting is
  omitted. The catalogue build refuses a block whose preset's children plus
  its parts exceed its `maxBlocks`, and refuses a static part whose element
  declares a `nodeId` setting (reserved because `sectionProps` adds `nodeId`
  to every static part's props for canvas marking;
  `server/utils/builderCatalogue.ts`), and Django's catalogue read applies
  its per-node cap, `BUILDER_MAX_BLOCKS_PER_NODE`, the same way
  (`src/builder/storefront.py`).
- **The bands' "see all" link** is the `seeAllButton` part (`button`) of
  `products_slider`, `products_grid`, `featured_products`,
  `blog_posts_carousel`, `blog_posts_grid`, `blog_posts_list`,
  `offers_preview`, `blog_categories` and `product_categories`. In each,
  a `part` step moved `ctaText`/`ctaLink` into it, or made it empty
  (`product_categories`, which had no such link). Unlike the hero's buttons, its label and
  link are optional: `useButtonElement` takes the text and destination the
  section computes (the listing, the sort's wording) for an empty part, and a
  hidden part draws nothing. `Band.vue`, `BandBold.vue` and
  `BandMagazine.vue` take the drawn button, keeping the band's own look
  (`app/utils/bandButton.ts`) while the merchant chooses no colour or style.
  The text link of the bold and magazine looks stays one only while size and
  icon are left out too; any of the four draws it as a button.
- **The content bands' buttons** are static `button` parts too:
  - `cta_banner` (version 3 to 4): `buttonText`/`buttonLink` moved into
    `primaryButton` (`app/blocks/cta_banner.block.ts`).
  - `loyalty_hero` (version 1 to 2): `ctaText`/`ctaLink` and
    `secondaryCtaText`/`secondaryCtaLink` moved into `primaryButton` and
    `secondaryButton` (`app/blocks/loyalty_hero.block.ts`), with the same two
    `part` steps as `hero_showcase`. Both buttons pass `given` defaults to
    `useButtonElement` (the programme's wording and routes, sign-up and the
    loyalty programme page), so an empty part still draws the programme's
    button and a hidden part draws nothing.
  - `features_grid` (version 2 to 3): the band's link (`ctaText`/`ctaLink`)
    became `seeAllButton` and the closing card's (`prompt.ctaText`/
    `prompt.ctaLink`) became `promptButton`, while `prompt` keeps `title` and
    `text` (`app/blocks/features_grid.block.ts`). Its `limits.maxBlocks` rose
    from 12 to 14 because the two static parts count among its blocks alongside
    the twelve `feature_item` cards.
  - A `feature_item` (`app/blocks/feature_item.block.ts`) is a card: it takes an
    `image`, a link (`to`) and up to six elements as its own children
    (`itemList: 'elements'`; no `image` element): it has one place for them, so
    an `element_group` would be a level that says nothing. A linked card
    is one link in its title laid over the card
    (`app/components/PageSection/CardTitle.vue`); its controls stand above that link
    (`app/components/PageSection/CardElements.vue`). `layout: 'uneven'` on the grid
    packs the cards in `UPageColumns`, and `framed` does not apply. All of it is
    optional, so no version moved.
  - `app/components/PageSection/CtaBanner.vue`,
    `app/components/PageSection/FeaturesGrid.vue` and
    `app/components/PageSection/LoyaltyHero.vue` read each part through
    `useButtonElement` and mark it with `button.mark`. The magazine look of
    the first two draws the same parts (`CtaBanner.vue` on
    `PageSection/BandMagazine`, `FeaturesGrid.vue` through
    `PageSection/FeaturesGridMagazine`).
- **The search band's field and the contact links** are static parts too:
  `search_bar` (version 1 to 2, `app/blocks/search_bar.block.ts`) makes a
  `search` part (`search@1`), `faq` (2 to 3, `app/blocks/faq.block.ts`) a
  `contactButton` part (`button@1`, `limits.maxBlocks` 30 to 31) and
  `contact_panel` (2 to 3, `app/blocks/contact_panel.block.ts`)
  a `primaryButton` part (`button@1`). Each is a `part` step that
  names no settings, so a stored node gets an empty,
  enabled part and draws what it always drew (vectors:
  `test/fixtures/builder/upgrade-cases.json`). `app/components/PageSection/SearchBar.vue`
  reads `useSearchElement`; `app/components/PageSection/Faq.vue` and
  `app/components/PageSection/ContactPanel.vue` read `useButtonElement` with the
  section's own label and contact route as `given`. Hiding `contactButton` hides
  the whole sentence; with a `subheading` set the sentence, and so the part, is
  not drawn.
- **Bands every design draws with one component.** `pull_quote`, `partner_strip`
  (with its `partner` blocks) and `contact_panel`
  (`app/components/PageSection/PullQuote.vue`, `PartnerStrip.vue`,
  `ContactPanel.vue`) take their ground from `bandGroundClass`
  (`app/utils/bandGround.ts`): `default`, `muted`, `ink` (the store theme's
  dark scheme) or `primary` (a tint of its primary colour). Each block's
  `surface` offers the three its component does not draw when it is left out.
  `soft` (a wash of the primary colour) is the fifth ground, for the sections
  that offer it. A design can give its bands a tint, cards and an accent of its
  own through optional tokens in its stylesheet: `--ds-band-primary`,
  `--ds-band-card`, `--ds-band-accent`, `--ds-on-band-accent` and
  `--ds-band-accent-hover`. `app/assets/css/tenants/ekfyseosfyteias.css` sets
  them (its greens and apricot); a design that sets none is
  painted with its page's tokens, and `app/assets/css/accessibility.css`
  overrides them all in high contrast. They paint the bands only: the page
  behind them keeps its own ground, and a `muted` band in its plain look keeps
  `--ui-bg-muted`, unless the store sets a ground for its bands (next).
- **A store's own grounds.** The theme may set two colours per scheme, `ground` (the
  muted ground) and `ink` (the dark one), its only optional keys
  (`shared/theme/settings.ts`). `shared/theme/compile.ts` writes them as
  `--ds-theme-ground`, by the scheme of the part, and `--ds-theme-ink`, by the
  page's, since a band on ink is itself a part forced dark. Every band takes them, a plain `muted` one too (`BAND_MUTED`,
  `app/utils/bandGround.ts`). Unset, nothing is written and a band is painted with
  the page's own surfaces.
- **One rule between two sections.** A band on the plain ground has a hairline
  above and below it, the class `band-ruled` (`app/assets/css/main.css`; a bold
  band in an open run, as on webside, has it on the muted ground instead). Under
  another such band it draws none above. The stylesheet asks the page as it is
  drawn, since only then is it known whether a section draws rules, or anything.
  It holds on the editor's preview too, where each section stands in a box
  (`test/browser/bandRules.spec.ts`).
- **The heroes' buttons, pictures and search** are static parts too:
  - `hero_showcase` (version 2 to 3, `app/blocks/hero_showcase.block.ts`):
    `/image`, `/mobileImage`, `/imageDecorative` and `/imageLink` moved into
    the `image` part (`image@1`), and `/searchPlaceholder` moved into the
    `search` part (`search@1`) with `shownBy: '/showSearch'` (version 1 to 2
    had already moved the two buttons into `primaryButton` and
    `secondaryButton`). Because `showSearch` is gone, a page whose search was
    off upgrades with `disabled: true` on its `search` part; a new hero's
    `search` part starts enabled. Both `PageSection/HeroShowcase.vue` and
    `PageSection/HeroShowcaseBold.vue` read all four parts through
    `app/composables/useHeroShowcase.ts`.
  - `hero_banner` (version 4 to 5, `app/blocks/hero_banner.block.ts`): its
    two buttons (`ctaText`/`ctaLink`, `secondaryCtaText`/`secondaryCtaLink`)
    and picture (`image`, `mobileImage`, `imageDecorative`) became
    `primaryButton`, `secondaryButton` and `image` parts, by three `part`
    steps. `limits.maxBlocks` is
    7 (four `stat` children plus the three static parts). Its
    `editor.partSettings.image` restricts the slot to `['image',
    'mobileImage', 'decorative']` because the banner never draws a linked
    picture. `app/components/PageSection/HeroBanner.vue` reads the parts
    through `useImageElement` and `useButtonElement`, and so does
    `app/components/PageSection/HeroBannerLayout.vue`, which draws the
    block's `layout` values (`split`, `ring`, `card`, `type`). `split` is the
    whole picture beside the copy, on the side `imagePosition` names, and keeps
    the paragraphs of a `subheading` of up to 1,500 characters. The other
    layouts take 500: the block states it for its own parse, which the
    editor's form shows beside the field, and as `if` / `else` in its JSON
    Schema, by which Django refuses the save, a translation included. A storefront
    from before a layout leaves a section that names it out, so roll the pages
    back before the storefront.
  - `hero_slide` (version 3 to 4, `app/blocks/hero_slide.block.ts`): the
    **first static parts inside a list child**. Each slide of `hero_carousel`
    (`children.maxDepth: 2` in `app/blocks/hero_carousel.block.ts`: slides at
    level 2, each slide's static parts at level 3) holds `primaryButton`,
    `secondaryButton` and `image` parts, made by the same three steps, with
    the same `editor.partSettings.image` (`['image', 'mobileImage',
    'decorative']`). `app/components/PageSection/HeroSlides.vue` draws the
    carousel in every design: slides that are pictures alone
    (`heroSlidesArePictures`, `app/utils/heroSlides.ts`) by the design's
    `picture_carousel` part, any other by
    `app/components/PageSection/HeroCarousel.vue`, which reads each slide's parts
    through `useImageElement` and `useButtonElement` and links a picture without
    copy to `slide.primaryButton?.to`.
  - `hero_carousel` (version 3 to 4) holds slides only, up to 18
    (`limits.maxBlocks`: the ten pictures a flat list held, beside the eight
    slides a carousel could hide). The step `artworks`
    (`shared/builder/upgradeSteps.ts`), a kind of its own, makes a slide of each picture of
    `artworks` and `mobileArtworks`, with the one `link` on its button. The lists
    of a carousel with a slide that shows go without one, as they were never
    drawn, and a slide never takes the id a hidden one has.
- **The media-and-text section's picture and button** (`media_text`, version 4
  to 5, `app/blocks/media_text.block.ts`): `image` and `imageDecorative` moved
  into the `image` part (`image@1`), and `ctaText` and `ctaLink` (with
  `ctaText`'s translations) moved into `primaryButton` (`button@1`), by two `part` steps.
  `limits.maxBlocks` is 14 (twelve `bullet`, `spec_card` and `button` children plus
  the two static parts). The optional settings `imageBelow` (the picture under the
  text) and `imageFit: 'whole'` (all of the picture, uncropped), the further buttons
  (`buttons`) and a bullet's own `title` and `icon` moved no version. Its `editor.partSettings.image` restricts the `image` slot to
  `['image', 'decorative']`, since neither look draws a phone picture or a
  picture link. `app/components/PageSection/MediaText.vue` reads the parts
  through `useImageElement` and `useButtonElement` and marks them with
  `.mark`; its magazine look reads them the same way
  (`app/components/PageSection/MediaTextMagazine.vue`).
- `upgrade`: `upgrade[n]` is the list of steps, in order, that turn a version `n`
  node into one for version `n + 1`. A step is data (`UpgradeStep`,
  `shared/types/builder.ts`), written once, beside the block: the catalogue serves
  it, the storefront runs it (`shared/builder/upgradeSteps.ts: runUpgradeSteps`) and
  Django runs the same one on the pages it stores. An empty list only renumbers.

  | Step | What it does |
  |---|---|
  | `drop` | takes the setting `at` out |
  | `rename` | moves `at` to `to`; what `to` holds already stays, and an empty text holds nothing |
  | `map` | writes a value of `at` under its new name, or takes the setting out (`null`), so the component's default is drawn; a value it does not list stays |
  | `set` | writes `value` where the node has none at `at` |
  | `part` | makes the static part `slot`, of `type`, from the settings it names, which leave the node |
  | `icon`, `mark`, `navLink`, `productRail`, `productCategories`, `artworks` | one past change of a few blocks each, which the five above cannot say |

  A step names a setting by its JSON pointer (`/ctaText`, `/prompt/ctaText`), so a
  key can be taken out of an object setting while the object keeps its other
  keys. A `drop`, `rename` or `map` that finds nothing to work on changes nothing. `set`
  writes just then, and `part` makes its part even from nothing, unless the node has
  one there. A `part` step may name
  `shownBy`, a boolean setting that said whether the part was shown: it leaves the
  node, and the part is `disabled: true` unless it held `true`. A language's
  translations follow each setting by themselves, into a part too
  (`upgradeNodeTranslations`, by node id). `defineBlock` refuses a step of an unknown
  kind, and `decide`, which the generator of the elements writes where only a person
  can say ([Generating](/flows/page-builder-elements#_2-generating)).

  So **a new version of a block needs no Django release**; a new kind of step does,
  and Django's goes first. Until it knows the kind, Django reads the catalogue and
  saves pages as usual, and only `persist_block_upgrades` stops, with nothing
  written in the store it had reached. What a store sees while the two services differ is in
  `grooveshop-django-api/docs/builder/documents.md`.

**Element blocks** are reusable blocks that sit as static parts inside
sections and child blocks:

- `button`, `badge`, `alert`, `avatar`, `separator` and the other Nuxt UI
  elements have no file each. Their blocks are generated from the installed
  package (`shared/builder/nuxt-ui/blocks.ts`): how one is decided about,
  offered, generated and drawn is in
  [Page builder elements](/flows/page-builder-elements). A section reads its
  button parts with `app/composables/useButtonElement.ts`. The button's `action`
  is the platform's own and no prop of `UButton`: see "What a button does" below.
- `image` (`app/blocks/image.block.ts`, `app/composables/useImageElement.ts`,
  `app/utils/builderImage.ts`): a platform element holding `image` and
  `mobileImage` (`builderField.ref('media', { onMissing: 'empty' })`), an
  explicit `decorative` boolean, and an optional `link`
  (`builderField.link()`). Alt text lives on the media asset itself, per
  language. `useImageElement` resolves ready assets (`readyImage`),
  `decorative`, the resolved `link` (`useLinkTo`) and the canvas `mark`
  (`useBuilderMark`), returning `undefined` when the part is hidden or
  neither picture is ready; `imagePartShown` and `imagePartAlt`
  (`app/utils/builderImage.ts`) pick the device's picture (`mobileImage` on a
  phone or tablet when ready, else `image`) and alt text (`''` when
  `decorative`, else the shown picture's alt, else the desk picture's alt,
  else the section's fallback).
- `search` (`app/blocks/search.block.ts`,
  `app/composables/useSearchElement.ts`): a platform element holding an
  optional translatable `placeholder` (up to 100 characters), drawn with the
  store's search field (`useSearchFieldPart`). `useSearchElement` returns
  `placeholder` and the canvas `mark`, or `undefined` when the part is hidden.
- `text` (`app/blocks/text.block.ts`): prose among other elements, sanitised as
  the `rich_text` section is. That section's `width: 'narrow'` sets its title and
  text in one column (`width` of `app/components/PageSection/Band.vue`).
- `element_group` (`app/blocks/element_group.block.ts`): an open slot, a static
  part whose block takes up to six elements as children. `cta_banner` (version
  5), `hero_showcase` (version 4) and the product page declare it as `extras`,
  drawn by every design that draws them (in `hero_showcase` under the buttons, in
  `cta_banner` under the copy, in the magazine look's box too); a section whose
  only content is its slot is a band. See
  [The open slot](/flows/page-builder-elements#_9-the-open-slot).

A whole section made of elements is
[the free section](/flows/page-builder-elements#_6-the-free-section).

**What a button does.** A button holds a link (`to`) or an `action`
(`builderField.action`, `shared/builder/fields.ts`), never both; the schema and
the catalogue both say so, so Django refuses a save that breaks it.

| `action.kind` | Its one target | Store features it needs | Component that runs it |
|---|---|---|---|
| `addToCart` | `product` | `cart`, `catalogue` | `PageSection/Action/AddToCart.vue` |
| `addToFavourites` | `product` | `favourites`, `catalogue` | `PageSection/Action/AddToFavourites.vue` |
| `copyCode` | `promotion` | `promotions` | `PageSection/Action/CopyCode.vue` |

- The kinds are a closed list (`BUILDER_ACTION_TARGETS`,
  `BUILDER_ACTION_FEATURES`, `shared/constants/builder.ts`). A new kind needs no
  new version of the block, since no saved button changes.
  `test/fixtures/builder/action-cases.json` pins what is valid, in the storefront
  and in Django.
- Every section draws its button with `PageSection/Button`
  (`app/components/PageSection/Button.vue`), the only place that binds one to
  `UButton` (`test/unit/source-rules/section-buttons-are-bound-once.spec.ts`).
  The action's component draws nothing: it gives the label, the click and the
  state, and loads only on a page that has one.
- Add to cart is `useProductAddToCart`
  (`app/composables/useProductAddToCart.ts`), shared with every buy button. Add
  to favourites is the heart's `useProductFavouriteToggle`; a guest gets the
  design's own `sign_in` part (`app/utils/variantRegistry.ts`).
- With nothing to act on (a product or an offer that is gone, an offer with no
  public code) `useButtonElement` returns nothing: the button is not drawn, the
  section stays, and the section's own default link does not take its place
  (`readyButtonAction`, `app/utils/buttonAction.ts`).
- With a feature off, the resolver takes the target out before it reads
  (`withoutRefusedActions`, `shared/builder/actions.ts`), so Django is asked
  nothing.
- An offer is stored by its id, never by its code. The reference kind is
  `promotion`: Django publishes a page only while the offer is live and has a code
  any shopper may be told (`PromotionQuerySet.with_public_code`,
  `grooveshop-django-api/src/promotion/managers/promotion.py`). The page reads
  the code from the public offers list. `src/builder/data_purge.py` purges the
  pages that name an offer when the offer or its codes change, and when it starts,
  ends or reaches its usage limit.

**Drawing an element.** `PageSection/Element`
(`app/components/PageSection/Element.vue`) draws one, whatever its type, dressed by
the look its section gives it: see
[Drawing](/flows/page-builder-elements#_5-drawing). Elements are not in the
library or on a page until a section, an element or an open slot allows them as a
child.

A definition holds **data only, never a component**: the server reads every
definition and must not bundle rendering code. The renderer maps `type` to its
component on the client. `defineBlock` refuses a malformed declaration when it
loads (a bad type, a gap in the upgrade chain, a pointer that names no
setting), so it stops the build or the first test rather than reaching a store.

`modules/builder-blocks/` collects the files, and the generated blocks of the Nuxt
UI elements, into the Nitro virtual module `#builder-blocks`, server bundle only. A new file needs a server restart in
dev.

### 2. The catalogue

`server/utils/builderCatalogue.ts: buildBlockCatalogue` turns the definitions
into the catalogue when the server loads: each schema through
`z.toJSONSchema` with `target: 'draft-2020-12'` and `io: 'input'`, every object
closed (`additionalProperties: false`), blocks sorted by type, and a hash of
the content. It refuses a set that contradicts itself: two blocks of one type,
or an allowed child that is missing or cannot be a `block`.

`io: 'input'` is deliberate: Django validates what the editor saves, in which a
field with a default may be absent; the output type would require it. The
input conversion leaves objects open, so every object is closed explicitly. A
setting JSON Schema cannot state (a `Date`, a transform) fails the load instead
of publishing a gap.

`GET /api/builder/catalogue?schema=<schema>`
(`server/api/builder/catalogue.get.ts`) answers

```json
{ "hash": "…",
  "blocks": [{
    "type": "…", "version": 1, "accepts": [1], "schema": {},
    "translatable": ["/title"], "refs": {"/productId": "product"}, "linkRefs": ["/ctaLink"],
    "limits": {}, "children": {"allowed": []}, "kinds": ["section"]
  }],
  "documentKinds": { "page": { "schema": {}, "translatable": ["/seoTitle"], "linkRefs": [] }, "template": { "...": "..." } },
  "templates": ["about", "blog", "…"],
  "$defs": { "s3305a5ae": { "type": "string", "enum": ["…"] } },
  "childGroups": {} }
```

with `groups`, `templates`, `feature` and `deprecated` of a block only when set, and
`ETag: "<hash>"`. Every block and every root states `linkRefs` (`[]` for none):
Django refuses a catalogue that leaves the key out, since it would index no link. Like the texts catalogue it is public, tenant-free (listed in
`server/utils/tenantBypass.ts`), has no Nitro cache, and answers 304 to a
matching `If-None-Match`; the body is a constant of the server bundle, so it is
immutable per build. `?schema=` names the store's design and is validated, but
every design offers every block today. With no block defined it is
`{ "hash", "blocks": [] }`, which Django answers by refusing every save: there
is no fallback.

The body is in a **short form** (`shared/builder/shortCatalogue.ts`): what repeats
is written once. A shape that settings of several blocks share stands in `$defs`,
and `{"$ref": "#/$defs/<name>"}` in a block's `schema` stands for it. A list of
block types can have a name in `childGroups`, and `@<name>` in a block's
`children.allowed` stands for all of them. There is one group, `element`: every
type that goes where elements go (`ELEMENT_TYPES`). Django and the agent gateway write it
out in full as they read it, and refuse a name that stands for nothing, so a
change of the form ships in both of them before the storefront serves it. The
hash is of the whole catalogue written out (`documentKinds` and the page types
too), not of its short form.

`documentKinds` says what a kind of document carries at its root: a page's and a
template's SEO copy (`seoTitle` 70, `seoDescription` 300, `seoKeywords` 255, all
translatable, the model's limits; `shared/builder/documentRoots.ts`). The theme
and a group carry none, and Django refuses a `settings` key on them. The overlay
names the root settings by the reserved node id `@document`. `templates` lists
the page types the storefront's static routes render (`STATIC_LAYOUT_ROUTES`,
sorted): a layout of one is the document `template:<pageType>`, any other the
custom page `page:<pageType>`; a block's `templates` restriction names these.
`templateAccepts` lists, for a page type that takes only some sections (`message`),
which ones. All are part of the hash.

`accepts` is the current version alone. Django holds one schema per type, so it
cannot validate an older version; an older node is upgraded on read and by the
editor on load, and is always saved at the current version. A block that has older
versions states their steps too (`upgrade`), which Django's `persist_block_upgrades`
runs.

### 3. Documents: upgrade, parse

A document is `{ settings?, sections: { id: node }, order: [id] }`; a node is
`{ type: "name@version", disabled?, settings, blocks?, blockOrder? }`, ids are
`[A-Za-z0-9_-]{1,64}`, and nesting is capped at eight levels
(`BUILDER_MAX_NODE_DEPTH` in `shared/constants/builder.ts`, Django's
`BUILDER_MAX_DEPTH`).

`shared/builder/upgrade.ts: upgradeNode` runs the steps of `upgrade[n]` from the node's
version up to the current one. It is pure (it works on a copy), usable by
the server and the editor, and throws a `BlockUpgradeError` with a code for a
node it cannot bring up: a malformed or foreign type, a version newer than the
build, or a version no step reaches.

`server/utils/builderDocument.ts: parseDocument(raw, kind)` is the single producer
of document data for rendering. It also reads the root `settings` of a page or
a template against `documentKinds` (invalid ones are left out with a warning).
For each node it upgrades, checks the block's kind
and allowed children and the depth, validates the settings with the block's
schema, and rebuilds the node from the parse, so a key the schema does not know
never reaches a component. Only what `order` and each `blockOrder` name is
kept, in that order. A node it cannot use is left out with a
`log.warn({ tag: 'builder', message: 'node skipped', node, reason })`, its
children with it; a document that is not one renders as empty. It never throws
for one bad node. Zod stays on the server, out of the client bundle.

### 4. Blocks and the section components

Every section type is a block in `app/blocks/<type>.block.ts`, with the child
blocks its lists need (`stat`, `hero_slide`, `testimonial`, `faq_item`,
`feature_item`, `gallery_image`, `timeline_entry`, `trust_badge`, `partner`,
`bullet`, and a media band's `spec_card` holding `spec_row`); an array of plain
strings stays a setting. Settings are camelCase, the shared shapes in
`shared/builder/fields.ts: builderField`; `title` is a translatable setting only
where the component reads it. An image is a media library reference
(`builderField.ref('media', ...)`), never a URL setting: the server reads the
asset and puts a `ResolvedImage` in the setting's place
(`server/utils/builderData/resolve.ts: resolveBuilderData`), and a component
takes the asset from it with `app/utils/builderImage.ts: readyImage`, which
gives nothing for an image that is missing or failed.

Section components never read blocks. `shared/builder/props.ts:
sectionProps(node, id, registry)` turns a parsed node into the component's props: its
settings, plus each list of child blocks (a disabled one left out) under the
prop `childList` names, and each static part under the prop of its slot, with
the part's node id added as `nodeId` (`{ ...sectionProps(part, partId, registry),
nodeId: partId }`) so `useBuilderMark` (`app/composables/useBuilderMark.ts`)
marks a part on the canvas at any depth — a section's part or a list child's
part such as a `hero_slide`'s buttons and picture. Its `text` marks the element
that draws a text setting with the setting's pointer
(`:data-builder-text="mark.text('/heading')"`), for the text to be typed over on
the canvas ([Typing over a text](/flows/page-builder-editor#typing-over-a-text)). A
band takes the pointers of its heading row in its `texts` prop
(`app/utils/bandTexts.ts`). It is one attribute and never a `v-bind`, which would
put the element's classes in another order in a shopper's page too.
A text drawn outside what marks its node (the name over a progress bar, an avatar's
letters beside a tab's name) names the node itself (`mark.textOf`): a press on it picks
the node, which stays outlined where its own mark is. A heading a Nuxt UI component
draws is marked on its own tag (`mark.tag`, for `as.title`), another text of one through
its slot, dressed as the component dresses it, and words that stand bare among others
through `app/components/PageSection/Words.vue`. A copy in a moving row
(`app/components/PageSection/Element/Copy.vue`) keeps the mark of its node and has none for its texts.
`test/nuxt/builder/canvasTexts.spec.ts` draws every block with a text, in every design
and look, and the menus of the header, the phone and the footer. It fails on a text
outside its mark, on one its block no longer draws, and on an element that looks other
than on the page; it names the texts that have no mark, with the reason (`UNMARKED`).
The same function feeds the page-heading rules
(`HEADING_SECTION_TYPES`, `HEADING_FROM_PROPS`, `heroCarouselHeading`).

The home's sections, block by block. Two of them, `hero_showcase` and
`store_assurances`, show the store's own data (the search, a product, the
delivery, shipping, returns and payment facts) as well as what is typed in.

- **`hero_showcase`** (`app/blocks/hero_showcase.block.ts`,
  `app/components/PageSection/HeroShowcase.vue`,
  `app/composables/useHeroShowcase.ts`) is a heading in two lines
  (`heading`, `headingAccent`, both in the page's one h1: `hero_showcase` is in
  `HEADING_SECTION_TYPES` and `sectionsHeadingText` joins the two; it is also in
  `HEADING_FROM_PROPS`, like `hero_banner`, so it owns the page's h1 only when
  its props give a heading: `ownsHeading` in `shared/pageSections.ts` asks
  `propsHeading`, and a hero with neither line leaves the page its own h1), a
  sub-line, four static parts — `image` (`image` element, with its `mobileImage`,
  `decorative` and `link`), `search` (`search` element, with its `placeholder`,
  hidden to switch off), and `primaryButton` and `secondaryButton` (`button`
  elements; version 2 moved the buttons and version 3 moved the picture and
  search, translations included; both looks read them through
  `useHeroShowcase`: `useImageElement`, `useSearchElement`, `useButtonElement`,
  with the merchant's colour, style, size and icon over the look's own, and the
  bold look's deep shade and arrow only on a button left to it) — and one
  `product` ref drawn by `Product/Spotlight.vue` (`showAddToCart`). The
  component lays one list of parts out in the order a phone reads them and
  places them in two columns by CSS grid on a desk.
- The hero draws nothing for a part it cannot have: no search or product with the
  `catalogue` feature off, no buy button with `cart` off, no picture for a
  missing media ref, no product for a `product` ref that did not resolve to a
  record (a sold-out product stays and offers the restock alert, with
  `productAlerts` on, in place of the buy button), and a button needs both its
  label and its link (a link `resolveLinks` removed leaves no button). The
  picture is a link only when something names it (its description, else the
  heading).
- Every link the hero draws goes through `useLinkTo()`
  (`app/composables/useLinkTo.ts`), the one rule for a section's, band's or
  banner's link: an absolute URL (`hasProtocol`) as it is, which `NuxtLink`
  draws as an external link with `rel="noopener noreferrer"`; a store path
  through `localePath(pathLocation(..))`, query and hash kept. `localePath`
  given an external URL as a location made a partner's offer a route of the
  store.
- On a phone the hero is one `grid-cols-[minmax(0,1fr)]` track (the implicit
  `auto` track grew to the widest part's min-content and pushed the page
  sideways); the two buttons are equal columns at Nuxt UI's `md` text size with
  `xs` padding, and a label too long for its half wraps inside its button (the
  label is our own span, since Nuxt UI's truncates). `Product/Spotlight.vue`
  becomes a grid below `sm` (`max-sm:contents` on its text column and price
  row) so the way to buy takes a row of its own across the card: beside the
  price a design's button (138 to 166px) was cut off at 320px.
- **`store_assurances`** (`app/blocks/store_assurances.block.ts`,
  `app/components/PageSection/StoreAssurances.vue`, `useStoreAssurances`)
  states four rows (delivery with the dispatch cutoff under it, free shipping
  with each carrier's price below the threshold, returns, ways to pay) from
  `useStoreAssuranceFacts`, the one reader of those facts, which the product
  page's assurances (`useProductAssurances`) read too. Every fact is `null`
  when the store has not said it (no rate with delivery days, no threshold,
  `returnWindowDays` of 0, no active pay way), its row is left out, and the
  section draws nothing when no row is left. The block declares
  `feature: 'cart'`, so a store without the cart does not get it, and the facts
  make no request for such a store. A promise rests on the country-wide rates
  of `/shipping/policy` (its rows whose `regionCodes` is empty); only a country
  the store reaches just in some regions falls to those regions' rates, and a
  delivery or carrier promise that holds there names them ("ACS 3,50 € για
  Αττική και Κρήτη"; `promisedRates` and `regionNames` in
  `app/composables/useStoreAssuranceFacts.ts`, the region records from
  `server/api/shipping/policy.get.ts`). The Organization `hasShippingService`
  markup (`shippingServicesSchema` in `app/utils/organizationPolicies.ts`)
  states country-wide rows only: a destination without `addressRegion` is the
  whole country, and Google reads `addressRegion` only as an ISO 3166-2 code in
  the US, Australia and Japan.
- **`newsletter_signup`** (`app/blocks/newsletter_signup.block.ts`,
  `app/components/PageSection/NewsletterSignup.vue`) takes an optional
  `headingColor` (`z.enum(['accent'])`): `accent` paints the h2 with
  `text-accent`, the token the hero's accent line uses, and no key keeps
  `text-highlighted`. It is one component in every design, so both draw it.
- **`blog_posts_grid`** (`app/blocks/blog_posts_grid.block.ts`) takes an
  optional `phoneLayout` (`z.enum(['list'])`: no key is the row to swipe),
  passed by `PageSection/BlogPosts.vue` to `Blog/Rail.vue`: below `sm`, `list`
  draws the posts as compact rows (a grid per row: the thumbnail spans two rows
  beside "category · reading time" and the title, each row one link at least
  92px tall) and from `sm` up the band is the swipe row or the grid as ever.
  The list sets `data-phone-layout="list"` on the `<ul>`, and it is off for a
  `stacked` rail (the load-more band), so only the grid block offers it. The
  magazine look's rail (`Blog/RailMagazine.vue`) takes the same setting: `list`
  puts its cards one under the other instead of the swipe row.
- **`blog_categories`** is at version 4: an optional `layout` (`tiles`; no key
  is the slider) and `subheading` beside its `title`, and its `seeAllButton`
  part. The steps of version 1 give a node without `categories` a descriptor for ten (`{ limit: 10 }`),
  those of version 2 take out a stored `layout: 'slider'`, and those of version 3
  move `ctaText`/`ctaLink` into the part. The `tiles` layout is the
  platform's `PageSection/BlogCategoryTiles.vue` in every design.

`headingColor` and `phoneLayout` are optional, so no block version bump and no
upgrade: a stored node without the key is the old look. Each enum has ONE value
because the other state is the absence of the key: an optional enum is offered
in the editor with **Default** first, which stores no key
(`Builder/SettingField.vue`, segmented buttons up to
`BUILDER_SEGMENTED_CHOICE_MAX`), so a second value saying the same would be a
third state. The choices are named under `options.headingColor` and
`options.phoneLayout` in `app/builder/labels/{el,en}.json`.

**The bold look and the home board's settings.** Five blocks (`hero_showcase`,
`products_grid`, `blog_categories`, `blog_posts_grid`, `newsletter_signup`) take
an optional `look` (`z.enum(['bold'])`; no key is the look they always had), in
every design. The pattern is a twin: the original component keeps its markup
untouched and, when `look === 'bold'`, hands over to a separate component
(`PageSection/HeroShowcaseBold.vue`, `PageSection/BandBold.vue` through
`PageSection/Band.vue`, `PageSection/BlogCategoryTilesBold.vue`,
`Blog/RailBold.vue`, `Product/SpotlightBold.vue`) or, for a form,
branches inside `PageSection/NewsletterSignup.vue`. A twin has no `<i18n>` of
its own: the original passes its `useStoreI18n` function down as a `texts` prop
(`BlogCategoryTiles.vue`, `Blog/Rail.vue`), so a store's edited wording follows
the look. What the original and its twin both read (`useHeroShowcase`,
`useBlogCategoryTiles`, `useProductSpotlight`) is a composable, so the two
cannot drift. A slider of categories ignores `look`, and the load-more band
(`blog_posts_list`) has no `look` setting. The
help text of each setting in `app/builder/labels/{el,en}.json` names what a look
or layout ignores; keep it true when a branch changes.

New settings on those blocks, all optional and so with no version bump or
upgrade: `store_assurances.layout` (`card`);
`products_grid.eyebrow`, `phoneLimit` and `categoryTile`;
`blog_categories.eyebrow`; `blog_posts_grid.eyebrow`, `phoneLimit`, `layout`
(`feature`) and `icon`. `{count}` in the label of `blog_categories`' `seeAllButton` is replaced by
the total of the listed categories' `postCount` (`useBlogCategoryTiles`), in
the `tiles` layout's every look; the slider shows the label as typed. `categoryTile` is `builderField.query('category', ...)`, the
existing category data source with its `roots` mode, so **a new optional
setting needs no Django change, while a new data filter (a query mode the
resolver does not know) does**: the setting is checked against the catalogue
Django serves, and the query goes to Django's API.

`phoneLimit` hides items by CSS, not by a shorter list, so the cached render is
one for every device: `phoneHidden(limit, index)` (`app/utils/phoneLimit.ts`)
returns `''` past the limit, a section sets it as `data-phone-hidden`, and
`main.css` hides `[data-phone-hidden]` below `sm`. The same idea serves the
band's button: `PageSection/BandBold.vue` takes `phoneCta` (`inline`, `below`
or `none`) and `phoneCtaText`, and draws both texts in `sm:hidden` and
`max-sm:hidden` spans, so a bold product grid whose `seeAllButton` has no label reads
`all_products_phone` on a phone and `all_products` on a desk.
`PageSection/BlogCategoryTilesBold.vue` passes `phoneCta="none"`: bold tiles
show no button (and no sub-line) on a phone.

**The band flow.** A section that draws its own full-width band
(`sectionDrawsBand` in `shared/pageSections.ts`: the bold look, `layout: 'card'`,
`layout: 'feature'`) is laid out of a shell's frame by `sectionRuns`. In
webside's shell (`Page/SectionsShell.vue`, `Page/BandRun.vue`) a run of such
sections is edge to edge on the page's ground with no rule, and `BandRun`
provides `provideBandFlow('open')` (`app/composables/useBandFlow.ts`; `ruled`
is the default) and, per section, `provideFollowsBand`. A card of
`store_assurances` reads `useFollowsBand()` and rises over the band above only
when it directly follows a band of the run, never as a page's first section.

**Chrome in webside.** `useTabBarCart` (`app/composables/useTabBarCart.ts`) is
the one answer to whether the tab bar carries the cart: the store shows a tab
bar and the page is not an account page. `layouts/default.vue` passes it to the
tab bar and webside's header draws its own cart button only when it is false.
`announcementLead` (`shared/utils/announcementBar.ts`) splits the sentence at
the `shortText` when it opens with it, and webside's `Chrome/AnnouncementBar.vue`
sets that lead in bold; the bar's `link` is also drawn as its own «Details»
link. The footer's last row (`Footer/Legal.vue`) reads pay ways and carriers
from `useStoreAssuranceFacts`, never typed. The theme compiler writes
`--ui-secondary-deep` (`shared/theme/compile.ts`), the light accent mixed 80%
with black in both schemes, a fill that keeps the store's hue on a part forced
dark, with `--ui-on-secondary-deep` (`readableTextOn`) as the text on it; the
bold hero's solid button is drawn on it in every design, and `main.css` holds
the platform default.

`test/unit/server/utils/builderRealBlocks.spec.ts` holds every real block to
the rules that do not depend on the block: a consistent catalogue, no link that
is translatable, rich text marked, every schema closed.

### 5. Links

A link setting never holds a typed internal path. `builderField.link()`
(`shared/builder/fields.ts`) is exactly one of three closed shapes:

| Shape | Means |
|---|---|
| `{ "href": "https://…" }` | An external URL (https only). |
| `{ "route": "/offers" }` | A fixed route that points at no record: one of `LINK_ROUTES` (the navigation routes and the two account entrances, `/account/login` and `/account/signup`). |
| `{ "ref": { "kind": K, "id": ID } }` | A record. `K` is `product`, `category`, `blogCategory` or `blogPost` with an integer id, `page` with a page type, or `contentPage` with a slug. |

Why: a record renamed after a page was written would leave a stale address in
every page that linked it (a redirect at best, a 404 for a content page slug).
A link by record is resolved to its address when the page is read, so it
follows the rename.

- **`linkRefs`.** The setting carries one JSON Schema keyword (`x-builder-link`),
  and `defineBlock` lists every marked setting of a block as its `linkRefs`
  (`shared/builder/linkPointers.ts`). Django collects the `ref` values at those
  pointers, so a release is refused for a link to something that does not exist,
  and "where is this used" knows them. A block cannot gain a link Django does not
  check.
- **A link is never translatable.** No `linkRefs` pointer is, or sits under, a
  `translatable` pointer, on a block or a document root
  (`builderRealBlocks.spec.ts` pins it, and Django refuses such a catalogue). An
  object setting that holds both text and a link therefore translates its text
  leaves individually, never the whole object.
- **Resolving a link.** See the rendering section: `resolveLinks` turns each link
  into the path it has now, and section components still receive a string.
- **A link to a switched-off feature is taken out too.** `resolveLinks`
  computes the store path a link stands for (`storePath`: a `route`, or the
  address of a page, content page or record) and asks
  `isFeaturePathBlocked(path, targets.blocked)` (`shared/utils/gatedRoutes.ts`)
  of every one, a published page too (it can be `/blog` itself). An `href` is
  someone else's page and no feature of the store gates it. `targets.blocked`
  is `blockedFeaturePaths(tenant)` (`readLinkTargets`), the paths
  `FEATURE_GATED_ROUTES` says the store does not serve. A blocked `/blog`
  also blocks `/blog/<anything>`, matched on a segment boundary and with the
  locale prefix removed. The link is removed like a link to a record that is gone, so
  the component draws no call to action. `FEATURE_GATED_ROUTES` is the same
  table the menus and the sitemap read.

### 6. Navigation menus

A menu is a group document of one section: `header_menu`, `mobile_menu` or
`footer_menu` (each restricted to its group), whose children are `nav_link`
blocks; the footer's are `footer_column` blocks holding the links, three levels
deep. A link names exactly one target, never a typed path: `page` (a page type),
`contentPage` (a slug), `route` (one of `NAVIGATION_ROUTES`: `/`, `/products`,
`/blog`, `/contact`, `/offers`, `/gift-cards`, `/loyalty-program`, `/feedback`) or
`href` (https). The catalogue states it as a `oneOf`, so Django refuses a link with
none or two; `page` and `contentPage` are references Django checks. A link's label
is the effective one per language, strict.

`shared/builder/navigation.ts: navigationItems` turns a parsed group document
into the `NavLink` / `NavColumn` shapes the chrome reads (`useNavigation`,
`shared/types/navigation.ts`). **A link whose page or content page is not
published is hidden, and a footer column left with no visible link goes with it**;
the document keeps them, as the read-time omission always did. A content page
resolves through the legal routes (`LEGAL_ROUTE_BY_SLUG`) rather than to
`/info/<slug>`, which would redirect; a page type a static route renders links to
that route (`home` to `/`). The caller supplies the sets of published page types
and content page slugs from the release.

The header menu's links to `/products` and `/blog` open dropdown panels of live
categories, in both designs, and the phone menu has sections for them. That is not
part of the document: `app/utils/menuDropdown.ts` maps a link's path to its
dropdown (`menuDropdownFor`, locale prefix removed), so an operator's own row
for the listing keeps its panel under the operator's label. The panels read
`useCategoryMenu` and `useBlogCategoryMenu`, each its own request cut down by
`transform` to what the menus draw (`categoryMenu`, `blogCategoryMenu`: at most
eight roots, and for the shop at most eight children each; at most eight blog
topics), and each gated on its store feature, so a store without the feature
asks for nothing.

- **Two entries per section.** `withDropdownToggles` draws a section with
  `children` as two entries: the link (`data-menu-section`) and an adjacent
  button that carries the panel (`data-menu-section`, `data-menu-toggle`;
  WAI-ARIA's disclosure navigation). One entry could not be both: Nuxt UI draws
  an entry with a panel and a `to` as Reka's trigger on an `<a>`, which Enter
  followed instead of opening. A section with no `children` (none, the feature
  off, the read failed) is one plain link with its `slot` dropped, so no arrow
  opens an empty panel. A closed section's button states no `aria-controls`
  (Reka assigns the id in `onMounted`, so the server HTML carried an empty
  IDREF); an open one keeps Reka's.
- **Who opens and closes a panel.** `useMenuPanels` (`app/composables/useMenuPanels.ts`)
  keeps the menu's one `v-model` and is driven by pointer and click handlers on
  an element AROUND the lazily hydrated menu (`onPointermove`, `onPointerleave`,
  `onPointerdown`, `onPointerup`, `onClickCapture`; `onEscapeKeyDown` is the
  menu's `content` handler). The wrapper hydrates with the page and the menu
  does not (`hydrate-on-interaction` with `pointermove`, `pointerdown` and
  `focusin`, held by `test/unit/source-rules/navigation-menu-hydration.spec.ts`:
  Reka opens on `pointermove`, never `pointerenter`), so with Reka owning the click
  the first tap after a load only hydrated the menu and opened nothing. The
  wrapper therefore owns hover, tap and click: a touch toggles on its `pointerup`
  and its own click is swallowed; a click is stopped before Reka's trigger toggles
  it back; the mouse opens on the name or the button and closes 150 ms after it left
  both and the panel. Reka's hover is switched off (`disable-hover-trigger`,
  `disable-pointer-leave-close`) because two hover machines fought. Reka's
  trigger guards are ported with the section standing for the trigger: a click
  within 300 ms of the mouse opening the panel leaves it open
  (`hasPointerMoveOpenedRef`; only the movement that opens starts the window),
  and a panel a click or Escape closed is not reopened by the mouse until it
  left the section and came back (`wasClickCloseRef`, `wasEscapeCloseRef`). A
  key's click (`detail` 0) always acts. Escape on a panel the mouse opened closes
  it where the focus is.
- **The current section.** `currentMark(active, to, currentPath)` is the one rule
  for `aria-current` in the headers, the tab bars and the account sidebar:
  `page` when the entry leads to the page on screen (query aside), `location`
  when the page is inside its section (a product under Shop), nothing otherwise.
  `withCurrentPage(items, currentPath)` applies it to a menu.
- **Sign-in links.** `useAuthLinks().authLink(name, { hash })` returns a location
  object for an auth page carrying `next`: on an auth page the `next` it came
  with (`returnPath`: a path of this site that is not itself an auth page,
  `isAuthPagePath`), elsewhere the page (`returnTarget(route)`). The destination
  is the PATH only unless the page opts in with `definePageMeta({ signInReturn })`
  (`app/types/global.d.ts`): `'path-and-query'` for view state worth keeping
  (the product and blog listings, search and six account lists: addresses,
  favourite products and posts, notifications, orders, reviews), `'nowhere'` for
  the four one-time-token pages (unsubscribe, the alert and newsletter
  confirmations, a share preview). A query can hold a payment
  session or a token and `next` lands in an address, a history and a `Referer`,
  so the default is deny. Every writer and reader of `next` goes through these
  (the auth middleware, `app/plugins/auth.ts`, the flow forms);
  `test/unit/source-rules/auth-links-keep-next.spec.ts` holds every link to an
  auth page to the accessor.
- **The tab bar.** `useBottomNavItems({ tabs, icons, accountAvatar, includeCart,
  onAccount })` gives both designs' entries: the default's Home, Search, Saved,
  Cart and Account, or the tabs a design asks for (webside: Home, Shop, Blog,
  Cart, Account). Each tab shows while its page serves (`useGatedRoute`: Search
  and Shop `catalogue`, Saved `favourites`, Blog `blog`, Cart `cart`, Account
  `customerAccounts`), the bar by the `mobileBottomNav` store preference. The Cart tab carries the count; the
  Account tab shows the shopper's picture when the design asks. `active` is
  decided from the route name and `currentMark` marks one tab. The default
  bar's active pill shrinks to what is left of the dock and shows its icon alone
  below a 21rem dock (`@container/dock`).

### 7. Rendering pages and menus from the builder

Pages and menus come from the store's published release.

- **A page.** `GET /api/builder/pages/<pageKey>`
  (`server/api/builder/pages/[pageKey].get.ts`, not cached itself) takes the
  parsed document from `readPublishedPage` (`server/utils/builderPageDocument.ts`,
  cached as `builderPageDocument`), which reads Django's
  `GET builder/published/<key>?locale=` and runs `parseBuilderPage`. Then
  `renderBuilderPage` reads the store's data as it is now, runs `resolveLinks`
  and `sectionProps`, and the route answers `{ page: { settings?, sections: [{ id,
  componentType, props }] } | null }`. `settings` is the page's SEO copy in the
  page's language. A page the store has not built is Django's `page_not_published`:
  `{ page: null }`, cached because it is data. Any other failure, a 5xx included,
  propagates and is never cached, so a page that cannot be fetched is not taken for
  one that does not exist. `useBuilderPage(pageKey)` (`app/composables/useBuilderPage.ts`)
  is what a page that leads its route uses, with its SEO copy. A page whose own
  record gives the head (a product, an article) reads the sections alone, through
  `useBuilderSections(pageKey)` (`app/composables/useBuilderSections.ts`), which the first
  is made of. The payload key carries the page and the language. On a client navigation the data rides the route's `_payload.json`;
  without one the client calls the route above.
- **The menus.** `GET /api/builder/navigation` (`builderChrome`) reads
  `builder/published` and the published content page slugs, and answers the menus
  as `navigationItems` shapes. `useNavigation` reads them. A menu that cannot be
  read is empty, never the built-in menu; the built-in menu stays only for a slot
  the store never configured.
- **Links.** `shared/builder/links.ts: resolveLinks` turns each link setting
  into the path (or URL) it stands for: an `href` or a `route` as it is; a record
  as its current address (`shared/utils/entityPaths.ts`, the one module that
  writes these routes, also used by `useUrls` and the menus). The slugs of the
  records come from ONE `GET builder/link-targets` call (`product`, `category`,
  `blogPost`, `blogCategory` as comma-separated ids; Django answers at most 100 ids
  of a kind, so a page naming more makes one call per hundred; no call when no
  link names a record by id). A slug does not vary by language, so the call
  carries none. The published pages are read only when a link names a page or a
  content page. A link to a record that is gone, or a page or content page that is
  not published, is left out of the props, so a component draws no call to action
  rather than one that leads nowhere. A read that fails fails the page. Section
  components still receive a plain string.
- **Records.** A block's `builderField.query` and `builderField.ref` settings are
  read by `resolveBuilderData` (`server/utils/builderData/resolve.ts: readData`)
  between the parse and `resolveLinks`. A kind or list whose store feature is off
  is not asked for: `DATA_FEATURES` (`shared/constants/builder.ts`) maps each
  record kind and list source to the feature without which Django serves none of
  it (`catalogue` for products and categories, `blog` for posts and blog
  categories, `promotions` for the offers, none for media), `readData` takes the
  store's `featureOn` (`storeFeatureOf(event)`), and a record of such a kind
  resolves as gone and a list as empty. This is for the settings of a block
  that is not itself the feature (a hero's product); a block that is the feature
  is left out of the document earlier by its own `feature`. A refused read is
  never cached, so without this every render of such a page would ask again.
  The reads are `cachedRead` functions (`builderDataProduct`, `builderDataCategory`,
  `builderDataBlogPost`, `builderDataBlogCategory`, `builderDataPromotion`,
  `builderDataMedia`, `server/utils/builderData/loaders.ts`), cached
  `DATA_CACHE_SECONDS` (60) without `swr`; the links add `builderDataSlug` and
  `builderDataTargets`.
- **Cache.** The page's document (the function `builderPageDocument`) and the
  menus (the handler `builderChrome`) are cached 5 minutes with a stale hour,
  keyed on the store, the language and the epoch. Django's purge after a release
  names them (`src/builder/cache_surfaces.py`, the `builder` surface), so
  renaming either stops a release reaching visitors until the TTL runs out. A rename of a record shows
  within that TTL, with no release.
- **The sitemap** lists the published pages (`publishedPagesForHost`).

### 8. The editor's staff session

The editor runs on the store's own host, at `/_builder`. A staff member opens
it from Django's admin, which mints a **single-use ticket**.

1. The browser lands on `/_builder?ticket=…`
   (`app/pages/_builder.vue`, `app/composables/useBuilderSession.ts`). The page
   takes the ticket off the address first, so it does not outlive its one use in
   the history, a reload or a `Referer`.
2. It posts it to `POST /api/builder/session`
   (`server/api/builder/session.post.ts`), which exchanges it with Django
   server to server: `POST {apiBaseUrl}/builder/staff-session` `{ ticket }` →
   `{ token, expiresAt, staff: { id, name, role } }`, or 400
   `{ code: "invalid_ticket" }`, returned as it is.
3. `server/utils/builderSession.ts` seals the answer in its **own cookie**,
   `__Host-builder-session`: HttpOnly, Secure, SameSite=Strict, `Path=/`, no
   Domain (the `__Host-` prefix makes a browser enforce that), with a
   `Max-Age` of the time left to `expiresAt`. It is separate from the customer
   session. The browser is told `{ staff, expiresAt }`, never the token.
4. `GET /api/builder/session` says who is signed in (a reload, a second tab) or
   401. `DELETE` revokes the token at Django (`DELETE {apiBaseUrl}/builder/staff-session`
   with the token as `StaffBearer`; a 401 or 404 means it is already revoked) and
   expires the cookie. If Django cannot be asked, the cookie is still expired
   and the request then fails with 502, so the token may live on until
   `expiresAt`. A request without a session has nothing to revoke.
5. Every future `/api/builder/**` route calls `requireBuilderStaff(event)`: 401
   without a live session, else the staff member and an
   `Authorization: StaffBearer <token>` header for the Django call.
   (`StaffBearer`, not `Bearer`: Knox owns that keyword for customer tokens.)

The shell page is a placeholder (a Nuxt UI dashboard frame, the staff name and
a sign-out button); the editor replaces it.

### 9. Product stock, colour schemes and design parts

**The `stock` key.** A product rule (`DATA_DESCRIPTORS.product`,
`shared/builder/dataSources.ts`) takes an optional `stock` from
`PRODUCT_STOCK_MODES` (`shared/constants/builder.ts`): `inStockFirst`,
`inStockOnly`. A descriptor without the key is the list as ordered, which no
value names, so an untouched list and a reset one are the same document:
`Builder/QueryField.vue` offers that as its first item and takes the key out for
it (the product bands' upgrades drop a stored `any`). A hand-picked list has no `stock`. The key then runs
end to end:

1. The editor writes it (`QueryField.vue`, the **Stock** select, product source,
   `filter` mode only).
2. Django validates it on save (`src/builder/data_sources.py`: `PRODUCT_STOCK`,
   `_stock`; any other value is `invalid_data_value`, and a `picked` list with a
   `stock` key is refused as an unknown key). It adds no facet to the list's
   `BuilderReference` row, which is why a stock flip purges by any list (see
   [Caches and purging](/operations/caches#stock-flips-and-the-page-builder)).
3. The storefront turns it into Django's query
   (`server/utils/builderData/queries.ts: productQuery`): `inStockFirst` orders by
   `-availabilityPriority,<ordering>` (the product list's `availability_priority`
   first, then the merchant's order), `inStockOnly` adds `inStock=true`.
4. A band's automatic "see all" keeps the rule when the listing has a twin of it:
   `productRailStockQuery` (`app/utils/productRail.ts`) adds `?inStock=true` for
   `inStockOnly`, and `inStockFirst` has none. `ProductsGrid.vue` and
   `ProductsSlider.vue` use it, and a link the operator set wins. A post list's
   automatic "see all" leads to the category its rule names (`useBlogCategoryNames`
   gives each category's name and path, `BlogPosts.vue: allPostsLink`) and to the
   blog otherwise; the post carousel still goes to the blog.

**A forced light or dark band.** `colorScheme` (`SECTION_COLOR_SCHEMES`: `light`,
`dark`; empty means the page's) is a setting of the product and post bands
(`builderField.productRail` and `blogRail`) and of `hero_showcase`
(`builderField.colorScheme`). `colorSchemeClass` (`app/utils/colorScheme.ts`)
puts Nuxt UI's `light` or `dark` class and `text-default` on the band: the class
switches every token inside, and the text colour is on the band because `body`
paints in the page's scheme. For the band to get the STORE's colours and not the
stylesheet's, `themeCss` (`shared/theme/compile.ts`) writes each scheme for the
forced subtree as well: `html:root, html .light { ... } html.dark, html .dark { ... }`.
The innermost class wins because each declares the scheme on its own element.
`test/helpers/themeCascade.ts` computes what an element inside a forced band
gets from the real stylesheets, and `schemes.spec.ts` pins it.

**Text on the store's colours.** `themeCss` (`shared/theme/compile.ts`) picks the
text on a solid action colour or accent per design and scheme, so no component
writes `text-white` or `text-inverted` on one:

- `actionPair`: `--ui-on-primary` is the design's own inverted text wherever it
  reads at 4.5:1, else `readableTextOn` the colour.
- `accentPair`: `--ui-on-secondary` is the design's own ink on its own accent, and
  `readableTextOn` an accent the store picked.
- `--ui-primary-hover` and `--ui-secondary-hover` (`hoverOf`) are the design's own
  step wherever the text still reads on it and the change shows, else the colour
  moves away from its text, or toward it where there is no room left.
- `--ui-knob-on-primary` and `--ui-knob-on-secondary`, a radio's dot and a switch's
  thumb, are the page's surface where it shows at 3:1, else the colour's text.

**Design parts.** A shared component can draw one piece of itself in the store's
own design. `resolvePart(key, tenantSchema)` (`app/utils/variantRegistry.ts`)
returns a `DesignPart` (`component` and a `props` function from the part's input,
`DesignPartInput` for a product's part, to the props that component takes) for a
`DesignPartKey`: `part:<key>@<schema>` in `partVariants`, else `partDefaults`;
`useDesignPart(key)` reads it for the current store. The parts are the product's
controls (`product_add_to_cart`, `product_restock_alert`), the `search_field`, and
the cards the shared sections draw: `product_card`, `product_grid`,
`recently_viewed`, `blog_category_slider`, `blog_post_list` and
`picture_carousel`. So a setting added to a section works in every design at
once. `Product/Spotlight.vue` is the same in every
design and draws the buy button or the restock alert through it, because the
two designs' controls take different props and an attribute one does not declare
would fall through onto its root.

**Announcement tokens.** The bar's text may name `{freeShippingThreshold}` and
`{dispatchCutoff}` (`ANNOUNCEMENT_TOKENS`, `shared/utils/announcementBar.ts`).
`useAnnouncementBar` fills them in the render, so the server and the browser print
the same sentence: the threshold from `useFreeShippingInfo` (read only when some
wording of the bar names it) and the cutoff from the typed settings
(`parseDispatchCutoff`). `fillAnnouncementTokens` replaces a token that has a value
and leaves any other `{word}` as typed. A bar whose wording for this visitor (the
locale's text and short text) names a token with no value is `null`, so the chrome
draws nothing: neither a hole nor a raw token reaches a visitor.

**The search shortcut.** Ctrl+K / Cmd+K and "/" belong to ONE search field of a
page. `useSearchShortcut(header, open)` (`app/composables/useSearchShortcut.ts`)
registers each field in `useState`; the owner is the header's field when there
is one, else the first other, and only the owner answers the keys. A section's
field (the hero's, the search band's) therefore never opens a second palette, and
a design whose header has no search field still has the shortcut.

**The dock.** The phone's fixed bars (the tab bar, the sticky add-to-cart bar,
the cookie notice, the assistant button) stack by custom properties in
`app/assets/css/main.css`: `--dock-inset` (the safe-area inset, or the funding
strip's `--dock-edge` when larger), `--dock-base`, `--dock-tabbar`, `--dock-bar`,
`--dock-fab`, `--dock-stack` and `--dock-top`. A bar marks itself
`data-dock="tabbar" | "bar" | "fab"` and `:root:has([data-dock=...])` turns its
height on. A design that draws its bars edge to edge adds `data-dock-flush`: they
have no gap, the bottom-most stands on the screen's edge and pads the rest of the
inset inside itself, and the sticky bar stands on the tab bar (`--dock-floor`,
`--dock-floor-pad`). The default layout pads the footer by
`--dock-inset + --dock-tabbar + --dock-bar` for a store without a design of its
own; a design's footer keeps clear of the dock itself (`app/layouts/default.vue`).

**Phone product cards and targets.** Webside's product card is a named container
below `sm` (`max-sm:@container/card`) and answers to ITS width, not the screen's,
because the listing and the bands put it in two columns on a phone
(`grid-cols-2`): below `3xs` the buy button becomes a 44px icon beside the price
(its label `sr-only`; a price too long for the row sends it to a line of its
own), and below 8.625rem the price takes a row and the button the full width. The listing's page numbers are links
(`pageLink`). A product that cannot be bought gets a neutral, subtle, disabled
button with the label "Unavailable" in both designs' buy buttons, and the product
page draws no quantity control for it. Every control of the product page is a
44px target on a phone: a control in the flow carries `max-sm:min-h-11` (an icon
alone also `max-sm:min-w-11`), one floating over a picture keeps its size and
takes a 44px hit area from an `::after`;
`test/unit/source-rules/product-page-targets.spec.ts` checks both designs' pages
and galleries.

**Card titles.** A card heading that prints a name someone wrote (a post's title,
a product's name, an offer's, a saved address's) breaks a word too long for its
line, in both designs: `wrap-anywhere` on the heading, inherited by the text in it
(25 Greek letters are 380px at the phone article card's size, so without a break
the word overflowed, or a clamp cut it mid-word, or the whole page scrolled
sideways). Unlike `wrap-break-word` it lets a box sized by its content shrink
below the word. A heading that `truncate`s ends with an ellipsis instead.
`test/unit/source-rules/card-titles-break-long-words.spec.ts` holds every
`*Card*.vue` (and `Card/` folders, and `Blog/Rail.vue`) of both designs.

**The default gallery's position.** `Product/Images.vue` no longer sets `dots` on
its carousel: Nuxt UI's dots are buttons 6px wide and 6px apart, no target a
finger can hit. Below `lg` it draws plain marks (`data-slot="position"`, a `<div>`
of `<span>`s, `aria-hidden`, the current one `data-current`, following the
carousel's `select` event), which are neither buttons nor focusable. The position
is read as words instead: each slide holds an `sr-only` "Image N of M"
(`position` in the component's `<i18n>`), as the hero carousel does. Swiping, the
zoom viewer and the thumbnails move between photographs as before. Webside's
gallery draws no dots (thumbnails and arrows) and is unchanged.
`product-page-targets.spec.ts` fails a gallery carousel that sets `dots`. The viewer and the gallery share one
index: `Product/ImageModal.vue` takes `v-model:index` (the carousel opens at the
value it had, read once as `startIndex`, since Embla reads it once, and follows
it by `scrollTo` afterwards), so the viewer opens on the photograph the gallery
shows and the gallery is on whichever one the viewer closes on, jumping rather
than sliding since it is under the viewer. Webside's gallery derives the index
from `selectedImageId` (`selectedIndex`) and does the same.

### 10. A page's working part

The contact form, the feedback form, the withdrawal, the product itself, the
list of products, the search results, the blog's lists, author and article, the
offers, the purchase of a gift card, the loyalty programme, a text of the store, a
message and the 404 are sections of their pages, each its page's **anchor**: a stored page holds it exactly once, at the
top level and shown. It can be moved among the page's sections and nothing else.

**Declared once in the storefront.** `STATIC_LAYOUT_ROUTES`
(`shared/utils/staticLayoutRoutes.ts`) names the anchor of `contact`,
`feedback`, `withdrawal`, `product`, `products`, `products-category`, `search`,
`blog`, `blog-category`, `blog-categories`, `blog-author`, `blog-post`, `offers`,
`gift-cards`, `loyalty-program`, `content-page`, `message` and `not-found`; the block says the same with `anchorOf`
(`app/blocks/contact_form.block.ts` and its twins). The catalogue publishes
`anchorOf` per block and `templateDefaults`: the document of each such page as a
store that saved none has it (`standardPageDocument`,
`shared/utils/standardPage.ts`): the anchor alone, and for the product page the
sections `standardPageTypes` names, in the order of the store's design.

**The page draws it whatever was saved.** The three form pages mount one body,
`Storefront/TemplatePage.vue`, in the design's `page_frame`, as the brand pages (`about` and
`vision`) mount `Storefront/BrandPage.vue`, which has no anchor: it answers 404 until the store publishes
the page, and where no section draws an `h1` it hands the frame one from the search title,
or its own words for `about` and `vision`.
`providePageAnchor` (`app/composables/usePageAnchor.ts`) passes the published
sections through `withPageAnchor`: the first anchor the store placed stays in
its place, a second is dropped, and with none it goes at the end, or first on a page marked
`anchorFirst` in `STATIC_LAYOUT_ROUTES` (the product, the blog post, a text, a message and
the 404; `anchorOpensPage`). The catalogue lists those pages as `templatesAnchorFirst`, which
Django's `with_anchor` (`src/builder/anchors.py`) reads, so the page a store sees and
the document Django stores agree. That covers a
page the store never built or saved before it had an anchor, and sections that
could not be read. A design draws the anchor with its own component where it
has one (`contact_form@webside` in `app/utils/componentRegistry.ts`), else with
the default. The anchor has no error boundary of its own: without it there is no
page. It draws the page's `h1` unless a section that owns the heading stands
above it; with one below it, it draws an `h2` (`anchorHeading`,
`shared/pageSections.ts`). A `hero_banner` with the `card` layout owns it only
as the page's first section (`ownsHeading`, the same file). An Opening hours
section on the contact page takes the hours card out of the form's side.

**The product page** (`template:product`) is drawn for every product and has no
address of its own. `app/components/Storefront/ProductDetail.vue` is its body in
every design: it loads the product (`useProductDetail`), answers the 404, the 503
and the redirect to the product's own address, and writes the head and the
structured data. It reads the store's sections beside the product
(`app/composables/useBuilderSections.ts`) and never sends the product's id, so the
builder route holds one answer per store and language for all of them.

| Section | Drawn by | |
|---|---|---|
| `product_main` | `app/components/Storefront/Product/Main.vue`, `app/components/variants/webside/Storefront/ProductDetail.vue` | the anchor |
| `product_reviews` | `app/components/PageSection/ProductReviews.vue` and webside's twin | optional, once, on this page only |
| `product_suggestions` | `app/components/PageSection/ProductSuggestions.vue` and webside's twin | the same |

- The sections load nothing. They take the product from `useProductPage()`
  (`app/composables/useProductPage.ts`), which throws on a page without one.
- **What the law or the sale needs is no setting and no part** of `product_main`,
  so no document can lose it: name, pictures, price with prior price and VAT,
  stock, variants, quantity and buy button, description, specifications, safety
  and the reminder of the legal guarantee. Its one part, `extras`, is an open
  slot under the promises (`app/components/PageSection/OpenSlot.vue`, which the [cart](#the-cart) has too).
  Its elements stand in an error boundary of their own
  (`app/components/PageSection/OpenSlotElements.vue`): a fault there takes only the slot.
  **It waits for its scripts alone.** Each element is a file of its own, and the slot has
  its own `Suspense`: in the page's, one script that never came left the page without a live
  buy button, or a link to it without a page. What the server drew stays until the scripts
  are there; a page opened from a link gets the elements when they come.
- `product_reviews` and `product_suggestions` name no store `feature`. With the
  feature off they draw nothing and the page still saves; turned on later, it
  shows on the page the store had saved.
- **The page says of reviews what it shows** (`reviewsShown`). Without the reviews
  section the structured data has no rating and no review, and the stars link
  nowhere and carry the sentence on how reviews are checked
  (`app/components/Product/Reviews/Origin.vue`).
- **A page never saved, or that cannot be read, is drawn directly** by the
  design's `StandardPage.vue` (`app/components/Storefront/Product/StandardPage.vue`,
  `app/components/variants/webside/Storefront/Product/StandardPage.vue`). Only a
  saved page loads the renderer and the section registry
  (`app/components/Storefront/SavedPage.vue`), about 8 kB of script more.
- Each design's `product_main` file also exports the page body and the other
  sections, so a product page stays one lazy file.

**The pages that list products.** `products` and `products-category` share the
anchor `product_listing`; `search` has `search_results`. The page loads and the
anchor draws: the texts come from `useListingPage()`
(`app/composables/useListingPage.ts`), the category from `useListingScope()`, the
search from `useSearchPage()` (`app/composables/useSearchPage.ts`).

| Template | Address | `h1` | Search-engine copy | Rendered pages purged |
|---|---|---|---|---|
| `products` | `/products` | a hero with a heading, else the list's title | the template's settings, else the design's texts | `/products` |
| `products-category` | none (`record: 'category'`) | the category's name, always | the category's own | every category page (`RECORD_ROUTES`) |
| `search` | `/search` | a hero with a heading, else the search's title | none (`answersSearch`), `noindex` | never kept |

- Each design keeps its page files (`app/components/Storefront/ProductsIndex.vue`,
  `ProductsCategory.vue`, `SearchPage.vue` beside it, and webside's twins). They
  draw through `app/components/Storefront/AnchoredPage.vue`: a page no store
  saved is the trail and the anchor, with none of the script that draws sections;
  a saved one is `app/components/Storefront/SavedPage.vue`, the product page's
  too.
- The sections are read beside the page's data and never with the category's id,
  so one cached answer serves every category.
- **Another page's anchor takes only itself away.** Only a broken document holds
  one. It is drawn in an error boundary (`useIsPageAnchor`,
  `app/composables/usePageAnchor.ts`) and fails there, because the page provides
  nothing for it: it never lists the whole catalogue in place of a category.
- `test/nuxt/components/Storefront/ListingTemplates.spec.ts` holds a page saved
  unchanged to the markup of one never saved.

**The blog's pages.** `blog` and `blog-category` share the anchor `blog_listing`;
`blog-categories` has `blog_category_list`, `blog-author` has `blog_author` and
`blog-post` has `article`.

| Template | Address | `h1` | Search-engine copy | Rendered pages purged |
|---|---|---|---|---|
| `blog` | `/blog` | a hero with a heading, else the list's title | the template's settings, else the design's texts | `/blog` |
| `blog-category` | none (`record: 'blogCategory'`) | the category's name, always | the category's own | every category of the blog (`RECORD_ROUTES`) |
| `blog-categories` | `/blog/categories` | a hero with a heading, else the page's title | the template's settings, else the design's texts | `/blog/categories` |
| `blog-author` | none (`record: 'blogAuthor'`) | the author's name, always | the author's own | every author |
| `blog-post` | none (`record: 'blogPost'`) | the post's title, always | the post's own | every post |

- **The first four draw their anchor themselves.** Each design keeps the page's
  data, texts and markup in one file. `AnchoredPage.vue` hands its default slot
  (`providePageDrawing`, `app/composables/usePageDrawing.ts`) to the section that
  stands for the anchor on a saved page (`PageDrawing`, in
  `app/components/Storefront/SavedPage.vue`). The slot is given the heading to draw
  and whether a section stands above or below it.
- **A post is different.** Its sections stand inside the article's own frame:
  `useSectionsAroundAnchor` (`app/composables/usePageAnchor.ts`) cuts the page into
  what is above and below the article, and `app/components/PageSection/Stack.vue`
  draws each part.
- `blog-post-middle` has no anchor: it stands inside the article's text. So the
  editor lists it only once it is stored (`builderUnsavedPages`,
  `app/utils/builderAnchor.ts`).

**Offers, gift cards, loyalty and the store's texts.** `offers`, `gift-cards` and
`loyalty-program` draw their anchor themselves, as the blog's pages do
(`offers_listing`, `gift_card_purchase`, `loyalty_programme`). `content-page` is the
template of every content page: `app/components/Storefront/Legal.vue` (the four legal
routes) and `app/components/Storefront/Info.vue` (`/info/<slug>`), with webside's
twins. Its anchor, `content_text`, holds the title, the text and, on the legal
pages, the date of the last change. It has no setting, so no edit can hide a text the law asks for.
`gift_card_purchase` holds what a buyer pays for, the terms, the right of withdrawal
and the button that pays, for the same reason.

**Templates no link can name.** `message` and `not-found` have a `preview` in
`STATIC_LAYOUT_ROUTES` in place of a `path`: an address the editor shows them at.
They are in no sitemap and no cache, a purge of them drops nothing
(`builderDocumentOutlet`), and they have no search-engine copy. The [cart](#the-cart), the
[account's pages](#the-account) and the [sign-in's](#the-sign-in-and-the-sign-up) are too, with
one difference: their preview is cached, so a purge of one drops that.

- `message` is drawn by `app/components/Storefront/MessagePage.vue` around the body of
  the address the visitor is on (`newsletter/confirm`, `alerts/confirm`,
  `email/unsubscribe`, `gift-cards/success`), which knows nothing of the sections. The
  body is always first, whatever the stored order (`anchorLeads`).
- The page of a message takes only the sections in `accepts`, because its address
  holds a key: none that loads another site, asks for something or sells, and a video
  in a text stays a link. The catalogue serves the list as `templateAccepts`, the
  editor's library offers no other (`shared/builder/placement.ts`), and Django refuses
  one with `section_not_accepted`.
- `not-found` is drawn by each design's `ErrorScreen.vue`, for a 404 alone. Any other
  error reads nothing of the store. The server waits for the sections; a browser that
  is already on the store does not, so the message is there at once.

| Template | Address | `h1` | Search-engine copy | Rendered pages purged |
|---|---|---|---|---|
| `offers`, `loyalty-program` | `/offers`, `/loyalty-program` | a hero with a heading, else the page's title | the template's settings, else the design's texts | the page |
| `gift-cards` | `/gift-cards` | the same | the same, `noindex` | the page |
| `content-page` | none (`record: 'contentPage'`) | the text's title, always | the text's own | `/info/<slug>` and the four legal pages (`RECORD_ROUTES`) |
| `message` | none (`preview`) | the message's, always | none, `noindex` | nothing |
| `not-found` | none (`preview`) | the 404's, always | none (a 404) | nothing |
| `cart` | none (`preview`) | the cart's, always | none | its preview alone |
| `checkout`, `checkout-success` | none (`preview`) | the page's own | none | its preview alone |
| `account`, `account-page` | none (`preview`) | the page's, always | none | its preview alone |
| `sign-in`, `sign-up` | none (`preview`) | the page's, always | none | its preview alone |

#### The cart

`template:cart` is the first template of a page that is somebody's own (`PRIVATE_PAGES`,
`shared/utils/privatePreview.ts`: the cart, the checkout, the order confirmation, the
account's two, the sign-in's two). `app/pages/cart/index.vue` draws
`app/components/Storefront/CartPage.vue` (the page body `cart-page`) in every design, around the design's own
`Storefront/Cart.vue`.

- **The anchor** is `cart_main` (`app/blocks/cart_main.block.ts`), always first
  (`anchorLeads`) and without a setting: the lines, the stock warnings, the total, the
  checkout button, the reminder of an unpaid order and the empty state. Its one part,
  `extras`, is the open slot under the lines (`app/components/Cart/Extras.vue`); an empty
  cart does not draw it.
- **Below it** the page takes `PRIVATE_PAGE_SECTIONS`, the message's short list, and
  `product_suggestions` (`accepts`, `shared/utils/staticLayoutRoutes.ts`).
- **A document is never needed.** It is read for at most `PRIVATE_SECTIONS_WITHIN_MS`
  (`useBuilderSections`' `within`), on the server as in the browser. A cart no store saved,
  one that could not be read and one that is late are the design's own, for as long as
  the page is open: a later document would mount the cart anew under whoever is using it.
- **Nothing the store adds holds the cart.** On a saved one
  (`app/components/Storefront/SavedCart.vue`) the server draws the cart and the slot, and in
  `app/components/Storefront/SectionsBelow.vue`, which the other private pages use too, the browser draws the sections below, all together, in a place the server's HTML keeps for
  them (`app/composables/useKeptPlace.ts`), so nothing in sight moves. One that throws takes only itself
  away; one that is not done in `PRIVATE_SECTIONS_TOGETHER_MS` keeps the others waiting no longer.
- **The suggestions** are part of an unsaved cart and a section of a saved one, drawn by
  the cart's own component (`product_suggestions:cart` in `app/utils/componentRegistry.ts`,
  a drawing one page has of a section) and seeded with the basket
  (`app/composables/useCartSuggestions.ts`). They are left out when the cart and their answer
  take more than a second together.
- **The trail** follows `hideTrail`. The page takes no section that could hold the
  `page_trail` element, and one a document holds in such a section does not count
  (`providePageTrail`).
- A video in a text stays a link (`videosAsLinks`, `shared/pageSections.ts`).

**A private page has no address the builder may use.** `/cart` shows whoever asks their own,
so the template names only `/_builder/template/cart`, its
[preview on sample data](/flows/page-builder-editor#private-pages-on-sample-data). It has no
share link: such an address answers 404
(`app/pages/_builder-preview/[token].vue`). No cache holds the page itself. The preview is a
cached render, and a purge that names `template:cart` drops it, in every language
(`builderDocumentMatchers`, `server/utils/builderDocumentPurge.ts`).

`test/browser/cartPage.spec.ts` holds these rules in every design.

#### The checkout and the order confirmation

Two templates more, `checkout` (anchor `checkout_main`) and `checkout-success` (anchor
`order_confirmation`). Both anchors are outlets, first and without a setting, and take
`PRIVATE_PAGE_SECTIONS` below them.

- **What the law asks beside an order is the page's** (`app/components/Storefront/Checkout.vue`,
  `app/components/variants/webside/Storefront/Checkout.vue`): where the store delivers and how it is
  paid, the lines, the total and the delivery, the button's words, the terms, the legal guarantee,
  the consents and the refusal of marketing. No document reaches it.
- **The frame** (`app/components/Chrome/CheckoutFrame.vue`,
  `app/components/variants/webside/Chrome/CheckoutFrame.vue`; the `checkout_frame` chrome, which
  `app/layouts/checkout.vue` draws) holds the page's measure, the sections in the page's own column
  and, last whatever the store adds, the withdrawal, the cookie settings and the seller's identity:
  the checkout has no site footer.
- **No button of a section changes the cart of the checkout** (`refusesActions` of the template,
  `shared/utils/staticLayoutRoutes.ts`): neither `addToCart` nor `addToFavourites`, which signs a
  guest in and so merges the account's cart. A cart that changes while an order's outcome is unknown
  gets a new idempotency key, and the next try would place a second order. The server leaves such a
  button without its target (`pageDocumentOf`, `server/utils/builderPage.ts`: the published page, the
  preview and a share link), so it is not drawn, and the editor does not offer the action. The
  confirmation takes both: a new cart is a new purchase, and it starts once the ordered cart is let
  go, which happens once per order, at the checkout or at the confirmation
  (`app/utils/orderedCart.ts`). Every read and change asked of the old cart ends with it
  (`cleanCartState`, `app/stores/cart.ts`): its call is aborted, so no late answer brings it back.
- **The browser alone draws the confirmation** (`app/components/Storefront/ConfirmationPage.vue`),
  because the order is in the tab's storage (`app/utils/checkoutArrival.ts`). The server keeps the
  sections' place and the browser draws them once the order is on the screen, never above it. They
  are bands as wide as the page, as on the cart (`app/components/Storefront/SectionBands.vue`).
- **The address a payment comes back to holds the order's key**
  (`app/pages/checkout/success/[uuid].vue`). It draws nothing and forwards to `/checkout/success`,
  which holds none, reports the purchase and has the sections.
- Neither template has a trail of the builder's.

`test/browser/checkoutOrder.spec.ts` places an order by the button of every step for each way a
store can have saved the page and each way a section fails, and finds everything the law asks for on
each step; `test/browser/checkoutPages.spec.ts` holds the rest. Both run in every design.

#### The account

Two templates, both private pages as the cart is: `account`, the overview (anchor
`account_overview`), and `account-page`, which every other page inside the account's frame
shares (anchor `account_page`). Both anchors always stay first, have no setting and no part,
and take `PRIVATE_PAGE_SECTIONS` below them.

- **The sections belong to the frame, not to a page.** Each design's `AccountShell`
  (`app/components/Chrome/AccountShell.vue`,
  `app/components/variants/webside/Chrome/AccountShell.vue`) puts
  `app/components/Storefront/AccountPage.vue` around its slot. That picks the template, and
  `app/components/Storefront/FramedPage.vue`, which the [checkout](#the-checkout-and-the-order-confirmation) and the
  [sign-in](#the-sign-in-and-the-sign-up) use too, draws the page as it is and the sections under it, in the page's own column. A page of the
  account does nothing for them, and a new one has them by standing in the frame.
- **What the law asks for is the page's**, such as the way out of the contract on an order's
  page (`app/components/Order/Withdrawal.vue`), so no document reaches it.
- **The document is the store's**, the same for every customer, and holds nothing of one.
- **Nothing waits for it but the server**, for `PRIVATE_SECTIONS_WITHIN_MS`, so that the
  sections' place is in its HTML; the browser draws the page without it
  (`app/components/Storefront/FrameSections.vue`, `hold: false`). A document that is absent,
  late or cannot be read is no section, and an account no store saved loads none of their
  scripts.
- Going from one page to the next keeps the sections that are drawn, and none of the room they
  were given (`useKeptPlace`); the overview has its own.
- Neither template has a trail (`shared/utils/pageTrail.ts`).

`test/browser/accountPages.spec.ts` holds these rules in every design.

#### The sign-in and the sign-up

Two more templates on the account's rules: `sign-up` for the four pages that make an account
(`isSignUpRoute`, `app/utils/route.ts`), and `sign-in` for the other sixteen of the sign-in's
frame, those that ask a shopper to confirm it is them included. Both have the anchor `auth_form`
(`app/blocks/auth_form.block.ts`), an outlet as the account's are.

- **The frame** is `app/layouts/auth-split.vue` in the shared design. webside keeps the layout
  each page file names: `app/layouts/default.vue`, which puts the design's `auth_frame` chrome
  (`app/components/variants/webside/Chrome/AuthFrame.vue`; the platform's is
  `app/components/Chrome/AuthFrame.vue`) around the sign-in and sign-up pages, and
  `app/layouts/auth.vue` for the six that confirm it is the shopper. `auth-split`, `auth.vue` and
  each `AuthFrame` put `app/components/Storefront/AuthPage.vue` around their slot. The picture and
  the line beside the form are the store setting `AUTH_PANEL`, not the template's.
- **The form never moves.** In `auth-split` the page fills what the window has left beside the bar
  on a phone and the cookie settings at the foot, and the sections come after it, so the form is
  centred in the same place with sections, without, and when they come late.
- **An address that holds a key is told to nobody** (`isPrivateUrl`: a new password's link, a
  provider's return, a `next` with one in it). No tracker runs there, whatever the page asks for
  carries the store's origin and never the address
  ([Addresses that hold a secret](/flows/analytics-and-consent#addresses-that-hold-a-secret)), and
  no section is drawn that asks the store for something, such as the shopping promises
  (`sectionsUnder`, `shared/pageSections.ts`). A block added to `PRIVATE_PAGE_SECTIONS` that reads
  the store as it is drawn goes in `ASKING_SECTIONS` there.
- What was typed before the page was live is kept, with sections and without
  (`app/composables/useKeepTypedBeforeHydration.ts`).
- Neither template has a trail of the builder's; the one webside's pages draw is their own.

`test/browser/signInPages.spec.ts` holds these rules in every design.

**A script that is lost never wipes what somebody typed.** A script the browser could not
download loads the page again, once in five minutes for one address
(`app/plugins/chunk-reload.client.ts`), and only where the tab can note that it did
(`app/utils/loadAgain.ts`): a browser that refuses `sessionStorage` would load it without end.
A connection that is gone puts the decision off until it is back, and it ends with the page it was
about. A link always opens its page: when a script of that page is lost on the way there, or the
page they leave had lost the layout or the frame the next one would stand in, the browser opens it
as a document, however often and whatever the tab can note. A page somebody has typed in
(`app/utils/typedHere.ts`) stays once it is live and the form with it, whichever script is missing; one that
could not start, or whose form is what was lost, loads again. A newer build comes with the next
page they open. Whoever keeps a page without one of its parts is told so, with a button that loads it
again (`useLostPartNotice`, `app/composables/useLostPart.ts`), until they are on a page that
misses nothing. An app that could not start a second time cannot say so: the server's page
stays, and its links work.

A page with something under way on it stays too, whoever typed or not: loaded again, a checkout
would forget the key of an order that is not answered yet, and the next press would place a second
one. What needs it says so while it does (`app/composables/usePageHold.ts`): the checkout from the
press until the order is answered and paid, a gift card's payment, a withdrawal not answered yet, a store's form
being sent, the editor's unsaved work and its uploads. The notice then has no button. A newer build
waits for the next page as for a typed one, and a consent taken back loads the page again as soon as
that ends (`setupConsentWithdrawal`, `app/composables/setups.ts`). `test/browser/checkoutOrder.spec.ts`
loses a script with the order on its way, in every design. What the server drew of a layout, a page or a part whose script is
lost stays on the page: Vue hydrated it as nothing when the script came a moment later, which
`patches/@vue__runtime-core@3.5.48.patch` stops. An error boundary
about something else, such as the checkout's, never hears of a lost script
(`app/components/ChunkFailureBoundary.vue`). `test/browser/typedText.spec.ts` holds it in every
design.

**One `h1` on a page.** On a page that no fixed address names (a product, a category,
an author, an article, a text, a message, the 404) the `h1` is the name, title or
message, wherever the store's sections stand: the page calls
`provideRecordHeading`, and a hero there draws an `h2` (`useHeroHeading`, both in
`app/composables/usePageSectionPlacement.ts`). On any other page the first hero
with a heading has the `h1` and the ones after it an `h2` (`headingSection`,
`shared/pageSections.ts`). A section below an anchor is
`below-content` (`app/utils/sectionPlacement.ts`), so a hero there does not fetch
its picture ahead of the product's.

**Django refuses a page without it** (`grooveshop-django-api/src/builder/anchors.py`,
`src/builder/services/review.py`; the whole table is in
`grooveshop-django-api/docs/builder/documents.md`, "A page's anchor"):

| Path | What happens to a page without its anchor |
|---|---|
| Save, named save, publish, schedule, share link, live preview | refused: `anchor_missing`, `anchor_hidden`, `anchor_repeated` |
| Restoring a version, discarding a draft, the draft frozen before an AI's change | a missing anchor is added |
| Publishing an older version, a due schedule, a rollback that would change the page | refused, `anchor_missing` |

The rule covers `template:contact` and `page:contact` alike, since both are
drawn on the contact page. A catalogue without `anchorOf` gives no page an
anchor, so Django's release is the one that goes live first. Pages stored before
keep drawing with the anchor at the end.
`manage.py persist_block_upgrades --tenant <schema>` (or `--all-tenants`; it
refuses to run without one of them) stores it in them, and `--dry-run` names
each page that would gain it. It is run by hand, once the storefront release has proved itself. The editor's half is in
[The editor, a page's anchor](/flows/page-builder-editor#_20-a-page-s-anchor).

**A section group's working part.** The header (`group:header`) and
the footer (`group:footer`) are held to the same rule as a page. `shared/utils/sectionGroups.ts` states per group its working part
(`anchor`: `header_menu`, `footer_menu`) and the page sections it takes besides
(`accepts`, `free_section`), and the catalogue tells Django with `groupAnchors`,
`groupDefaults` and `groupAccepts` (`server/utils/builderCatalogue.ts`). Django
holds the part to exactly once, at the top level and shown, on every save, publish,
schedule, share link and preview, adds it on a restore, a discard and the draft
frozen before an AI's change, and `persist_block_upgrades` gives it only to a group
saved without any (`grooveshop-django-api/docs/builder/documents.md`, "The
footer's"). Without the three keys nothing changes, so Django's release goes first.

- The settings of `footer_menu` and `header_menu` leave parts out (`hideNewsletter`,
  `hideFavourites` and the others), absent while the part shows, so the blocks stay at
  version 1; the header's `scrollsAway` lets it go up with the page.
  `editor.designSettings` offers each design the parts it draws. What the law asks
  for, and the header's ways through the store (logo, menu, search, cart, account), are no
  setting. The default footer shows the language and the colour mode while the header
  leaves them out.
- `app/components/Chrome/SectionGroup.vue` draws the design's header or footer once
  whatever is saved, and with nothing saved or readable the standard one
  (`useStandardHeader`, `useStandardFooter`; one table each,
  `shared/utils/standardHeader.ts` and `shared/utils/standardFooter.ts`, for the pages and
  for the editor's `builderStandardGroup`, which writes the links in the store's own
  words). A first save therefore changes nothing but what was added
  (`test/nuxt/components/Chrome/FirstSave.spec.ts`). The legal texts are linked whatever the menu holds.
- `group:mobile` has no working part: while it is empty a phone lists the header's links,
  or the phone menu the design has of its own (`phoneMenuFollowsHeader`).
- The store's sections around each travel with the menus (`server/api/builder/navigation.get.ts`)
  and go through the pages' own pipeline. `Chrome/GroupSections.vue` draws them,
  loaded only by a store that has some. They are left off every address that holds a
  secret (`isPrivateUrl`), off a page with `groupSections: false` in its meta, and
  off error pages other than the 404. A render in which one of them could not read its
  data is not cached.
- A change to a record one of them shows purges every page and the menus
  (`grooveshop-django-api/src/builder/data_purge.py`): a footer listing the newest
  posts does it at each post saved.

**The trail over a page.** A page's body draws its breadcrumb inside `PageTrail`
(`app/components/Page/Trail.vue`), in every design. `usePageTrail`
(`app/composables/usePageTrail.ts`) says where it goes: at the top, nowhere with the
page's root setting `hideTrail`, or in the section that shows the `page_trail` element
(`app/blocks/page_trail.block.ts`, one for each page). The server marks that one element
(`withPlacedTrail`, `shared/builder/trail.ts`): the first that is not hidden and stands only
in what always shows what it holds (`SHOWS_WHAT_IT_HOLDS`). A window, a tab, a slide, a chat
message and the like are not in that set, and `test/unit/shared/builder/trail.spec.ts` makes
a new holder be decided. With none marked the element changes nothing: the top is as it would
be without it, so a place that does not show never takes the trail away, and a page never
has two.

A page the store made has no trail at its top, and draws one only where that element
stands: home, then the page by its first heading, else by its title
(`app/composables/useCustomPage.ts`, for the body of every design).

A free section that holds the trail alone is no band: it takes a trail's room, with no
rule around it (`isTrailAlone`, `shared/pageSections.ts`), so a trail put first on a page
stands where one at the top would.

Which pages have one at their top is `pageHasTrail` (`shared/utils/pageTrail.ts`), by
page type and design, whether the store saved the page as `template:<type>` or
`page:<type>`: the editor offers the switch by it. The server marks the element on
those and on the store's own pages (`pageTakesTrail`, `shared/builder/trail.ts`). The band
inside an article, the header and the footer have none. In the default design
the contact, feedback and withdrawal pages (`app/components/Chrome/PageFrame.vue`) draw none at the top
under a first section that has the page's heading; the element still shows it. The
structured data (`defineBreadcrumb`: a product, a blog post, a blog category) does not follow
any of this.

### 11. A page made from a ready design

"New page" (`app/components/Builder/NewPage.vue`) starts empty or from a design in
`app/builder/pages/<name>.json`, `{ document, i18n, notes }`, read by
`builderPageDesigns` (`app/utils/builderPageDesigns.ts`) in the editor alone. A new
design is a file and its name in both label files (`pageDesigns.<name>`).

- `builderPageFromDesign` leaves out the sections whose store feature is off, which
  Django would refuse, keeps the languages the store serves, and gives every node a
  fresh id.
- The page is made with one draft save (`createPage`,
  `app/stores/builderEditor.ts`), as an empty one is. Django has no part of its own
  in it.
- `notes` names the texts that are notes to the merchant. `builderPageNotes` finds
  the ones still on a page, by block, setting and words, and
  `app/components/Builder/Publish.vue` lists them without stopping the publish. A
  hidden node does not count.
- `test/unit/server/utils/builderSeeds.spec.ts` holds each design to the real blocks
  of every design of store.

## Invariants

- A definition holds data, never a component; the server bundle carries no
  rendering code for blocks.
- The catalogue is a constant of the build: one answer for every store, its
  hash the ETag. Django never saves without a catalogue.
- Every object schema in the catalogue is closed.
- A section renders from `sectionProps(node, id, registry)`: components never read blocks.
- A document stores where a link goes, never a typed internal path, and no link
  is ever translatable. What a page links to is always the current address.
- A store feature that is off takes away what depends on it: a block with that
  `feature` is left out, a record of a kind in `DATA_FEATURES` is read as gone and
  its list as empty, and a link to a path `FEATURE_GATED_ROUTES` blocks is removed.
  None of them asks Django for what it would refuse.
- A forced colour scheme is a class on the band and the theme writes both schemes
  for its subtree; a band never sets a colour of its own.
- `parseDocument` rebuilds nodes from the parse; unknown keys never reach a
  component, and one bad node never takes a page down.
- **Only `server/api/builder/**` and `builderSession.ts` may read the staff
  cookie, and no builder route is cached.** The storefront's SSR and handler
  caches hold anonymous renders, replayed to every visitor; a cached route that
  read the cookie would serve one staff member's view to the next visitor
  (`test/unit/source-rules/builder-session-is-private.spec.ts`).
- `/_builder` is in no route rule: `isCachedSsrRoute` is false for it, so it
  gets a per-request nonce CSP and `private, no-store`, and `robots: false`
  keeps it out of indexes and the sitemap.
- Reading the staff session never mints a cookie, and a cookie that holds no
  live session is expired on the spot.
- No saved document takes the price, the stock, the buy button, the safety details
  or the legal guarantee off a product page
  (`test/browser/productPage.spec.ts`, on the production build, in each design).

## Failure modes

| Symptom | Cause |
|---|---|
| A save is refused for an unknown type | The catalogue is empty or the block's file is missing: production serves an empty catalogue until blocks are defined |
| The build or first test fails with `defineBlock(<type>): …` | A malformed declaration (type, version, upgrade steps or a pointer); "is gone, and … is new" is a `decide` step nobody has answered yet |
| The server fails to load with "is defined twice" or "allows … inside it" | Two blocks of one type, or an allowed child that is missing or not a `block` |
| A page renders without a section and logs `node skipped` | An unknown or newer type, settings that fail the schema, a misplaced block or an upgrade that cannot run |
| A call to action is missing from a page | Its link names a record that is gone, or a page or content page that is not published: left out at render, kept in the document |
| A hero has no search, product or buy button | The `catalogue` feature (search, product) or `cart` (buy button) is off, or the `product` ref is gone: left out at render |
| The shopping promises band is missing | The store has no cart, or none of its four facts is known (no delivery days, no free-shipping threshold, no return window, no active pay way) |
| The announcement bar is missing | Its wording for this locale names `{freeShippingThreshold}` or `{dispatchCutoff}` and the store has no value for it |
| A menu link or footer column is missing from the chrome | Its page or content page is not published in the current release: hidden at render, kept in the document |
| `/_builder` shows "You are not signed in" | No staff cookie: the editor was opened without a ticket, the session ended, or the cookie expired |
| `/_builder` shows the link is no longer valid | Django answered `invalid_ticket`: the ticket expired, was already used, or was minted for another store |

## Source

| File | What |
|---|---|
| `grooveshop-storefront-ui-node-nuxt/shared/builder/defineBlock.ts` | `defineBlock` and its load-time checks |
| `grooveshop-storefront-ui-node-nuxt/shared/builder/upgrade.ts` | `upgradeNode`, `parseVersionedType`, `BlockUpgradeError` |
| `grooveshop-storefront-ui-node-nuxt/shared/types/builder.ts` | Definition, document and catalogue types |
| `grooveshop-storefront-ui-node-nuxt/shared/constants/builder.ts` | Kinds, reference kinds, document kinds, `NAVIGATION_ROUTES`, the depth cap, id and type patterns |
| `grooveshop-storefront-ui-node-nuxt/server/utils/builderPageDocument.ts`, `server/api/builder/pages/[pageKey].get.ts`, `server/api/builder/navigation.get.ts` | The cached page document, the page route that reads it, and the cached menus (`builderChrome`) |
| `grooveshop-storefront-ui-node-nuxt/shared/builder/fields.ts` | `builderField`: the setting shapes the blocks share |
| `grooveshop-storefront-ui-node-nuxt/shared/builder/documentRoots.ts` | What a page and a template carry at their root (SEO copy) |
| `grooveshop-storefront-ui-node-nuxt/app/blocks/` | The blocks: one `<type>.block.ts` per section or child block |
| `grooveshop-storefront-ui-node-nuxt/shared/builder/props.ts` | `sectionProps`: a parsed node as the props of the unchanged component, adding `nodeId` to each static part |
| `grooveshop-storefront-ui-node-nuxt/shared/builder/staticParts.ts` | `staticChildId`: a static part's id from its parent's |
| `grooveshop-storefront-ui-node-nuxt/shared/builder/pointers.ts`, `grooveshop-django-api/src/builder/pointers.py` | `parsePointer` / `formatPointer` and `parse` / `format_path`: the one RFC 6901 JSON pointer parser and formatter on each side |
| `grooveshop-storefront-ui-node-nuxt/shared/builder/upgradeSteps.ts` | `runUpgradeSteps` and `UPGRADE_STEPS`: what each kind of step does |
| `grooveshop-django-api/src/builder/block_upgrades.py` | `upgrade_node`, `upgrade_translations`, `upgrade_document`: a stored page brought on, for `persist_block_upgrades` |
| `grooveshop-storefront-ui-node-nuxt/app/blocks/cta_banner.block.ts`, `app/blocks/features_grid.block.ts`, `app/blocks/loyalty_hero.block.ts` | The content bands whose buttons are static `button` parts |
| `grooveshop-storefront-ui-node-nuxt/app/blocks/hero_banner.block.ts`, `app/blocks/hero_slide.block.ts`, `app/blocks/hero_carousel.block.ts` | The heroes whose buttons and picture are static parts, including `hero_slide` inside `hero_carousel` (`editor.partSettings`) |
| `grooveshop-storefront-ui-node-nuxt/app/blocks/media_text.block.ts` | `media_text`: picture and button as static parts (`editor.partSettings.image`) |
| `grooveshop-storefront-ui-node-nuxt/app/components/PageSection/MediaText.vue`, `app/components/PageSection/MediaTextMagazine.vue` | `media_text` in its usual and magazine looks, reading the image and button parts through `useImageElement` and `useButtonElement` |
| `grooveshop-storefront-ui-node-nuxt/app/components/PageSection/HeroBanner.vue`, `app/components/PageSection/HeroBannerLayout.vue`, `app/components/PageSection/HeroSlides.vue`, `app/components/PageSection/HeroCarousel.vue` | Hero banner (over the picture, and its `ring`, `card` and `type` layouts) and carousel reading their button and image parts through `useButtonElement` and `useImageElement` |
| `grooveshop-storefront-ui-node-nuxt/app/components/PageSection/CtaBanner.vue`, `app/components/PageSection/FeaturesGrid.vue`, `app/components/PageSection/LoyaltyHero.vue` | Content-band components reading their button parts through `useButtonElement` |
| `grooveshop-storefront-ui-node-nuxt/app/components/PageSection/BandMagazine.vue`, `app/components/PageSection/FeaturesGridMagazine.vue`, `app/components/PageSection/StoryTimelineMagazine.vue`, `app/components/Blog/RailMagazine.vue` | The magazine look (`look: 'magazine'`): its band, feature grid, timeline and post cards |
| `grooveshop-storefront-ui-node-nuxt/app/blocks/search_bar.block.ts`, `app/blocks/faq.block.ts`, `app/blocks/contact_panel.block.ts` | The search band, the questions and the contact band, with their static parts |
| `grooveshop-storefront-ui-node-nuxt/app/components/PageSection/SearchBar.vue`, `app/components/PageSection/Faq.vue`, `app/components/PageSection/ContactPanel.vue` | The components that draw those parts |
| `grooveshop-storefront-ui-node-nuxt/test/fixtures/builder/upgrade-cases.json` | The upgrade vectors both repositories run |
| `grooveshop-storefront-ui-node-nuxt/shared/builder/nuxt-ui/blocks.ts`, `app/composables/useButtonElement.ts` | The blocks of the Nuxt UI elements ([Page builder elements](/flows/page-builder-elements)), and how a section reads its button parts |
| `grooveshop-storefront-ui-node-nuxt/app/blocks/image.block.ts`, `app/composables/useImageElement.ts`, `app/utils/builderImage.ts` | The `image` element, `useImageElement`, `readyImage`, `imagePartShown`, `imagePartAlt` |
| `grooveshop-storefront-ui-node-nuxt/app/blocks/search.block.ts`, `app/composables/useSearchElement.ts` | The `search` element and how a section reads it |
| `grooveshop-storefront-ui-node-nuxt/app/composables/useBuilderMark.ts`, `app/utils/builderEditorBlocks.ts` | Canvas marking of static parts from `nodeId` at any depth, and of the texts of a section; `buildEditorBlocks` validating `editor.partSettings` |
| `grooveshop-storefront-ui-node-nuxt/shared/builder/linkPointers.ts` | `linkPointers`: the link settings of a schema, as `linkRefs` |
| `grooveshop-storefront-ui-node-nuxt/shared/builder/linkSettings.ts` | `mapLinkSettings`: rewrite the link settings of a node |
| `grooveshop-storefront-ui-node-nuxt/shared/utils/entityPaths.ts` | The routes of the records a link names |
| `grooveshop-storefront-ui-node-nuxt/shared/utils/gatedRoutes.ts` | `FEATURE_GATED_ROUTES`, `blockedFeaturePaths`, `isFeaturePathBlocked`: the one table of routes a switched-off feature takes away |
| `grooveshop-storefront-ui-node-nuxt/app/blocks/hero_showcase.block.ts`, `app/components/PageSection/HeroShowcase.vue`, `app/composables/useHeroShowcase.ts`, `app/components/Product/Spotlight.vue` | The hero with a picture, search and one product |
| `grooveshop-storefront-ui-node-nuxt/app/blocks/store_assurances.block.ts`, `app/components/PageSection/StoreAssurances.vue`, `app/composables/useStoreAssurances.ts`, `app/composables/useStoreAssuranceFacts.ts` | The shopping promises band and the facts it shares with the product page |
| `grooveshop-storefront-ui-node-nuxt/app/blocks/blog_categories.block.ts`, `app/components/PageSection/BlogCategories.vue`, `app/components/PageSection/BlogCategoryTiles.vue` | Blog categories as a slider or tiles |
| `grooveshop-storefront-ui-node-nuxt/app/components/PageSection/BandBold.vue`, `HeroShowcaseBold.vue`, `BlogCategoryTilesBold.vue`, `BlogPostsFeature.vue`, `ProductsCategoryTile.vue`, `app/components/Blog/RailBold.vue`, `app/components/Product/SpotlightBold.vue` | The bold look's twin components and the two layouts |
| `grooveshop-storefront-ui-node-nuxt/app/utils/phoneLimit.ts`, `app/composables/useBandFlow.ts`, `app/composables/useTabBarCart.ts`, `app/composables/useBlogCategoryTiles.ts` | `phoneHidden`, the band flow, the cart rule, `{count}` |
| `grooveshop-storefront-ui-node-nuxt/app/components/variants/webside/Page/SectionsShell.vue`, `app/components/variants/webside/Page/BandRun.vue`, `app/components/variants/webside/Footer/Legal.vue`, `app/components/variants/webside/Chrome/AnnouncementBar.vue` | Webside's band run, footer legal row and announcement bar |
| `grooveshop-storefront-ui-node-nuxt/app/builder/labels/en.json`, `app/builder/labels/el.json` | The editor labels and help texts the admin guide quotes |
| `grooveshop-storefront-ui-node-nuxt/app/utils/builderLibrary.ts`, `test/unit/app/builder/labels.spec.ts`, `test/unit/app/utils/builderLibrary.spec.ts` | The library's groups, and what holds every offered block to a description, words and a group |
| `grooveshop-storefront-ui-node-nuxt/shared/builder/trail.ts`, `shared/utils/pageTrail.ts`, `app/composables/usePageTrail.ts`, `app/components/Page/Trail.vue`, `app/components/PageSection/Element/PageTrail.vue`, `app/blocks/page_trail.block.ts` | The trail over a page: where it stands and which pages have one |
| `grooveshop-storefront-ui-node-nuxt/app/blocks/cart_main.block.ts`, `app/components/Storefront/CartPage.vue`, `app/components/Storefront/SavedCart.vue`, `app/components/Cart/Extras.vue`, `app/components/Cart/SuggestionsBand.vue`, `app/composables/useCartSuggestions.ts`, `app/composables/useKeptPlace.ts` | The cart's template |
| `grooveshop-storefront-ui-node-nuxt/app/blocks/checkout_main.block.ts`, `app/blocks/order_confirmation.block.ts`, `app/components/Chrome/CheckoutFrame.vue`, `app/components/variants/webside/Chrome/CheckoutFrame.vue`, `app/layouts/checkout.vue`, `app/components/Storefront/ConfirmationPage.vue`, `app/components/Storefront/SectionBands.vue`, `app/utils/orderedCart.ts`, `test/browser/checkoutOrder.spec.ts`, `test/browser/checkoutPages.spec.ts` | The checkout's and the confirmation's templates, what stands around them, and what holds them |
| `grooveshop-storefront-ui-node-nuxt/app/blocks/account_overview.block.ts`, `app/blocks/account_page.block.ts`, `app/components/Storefront/AccountPage.vue`, `app/components/Chrome/AccountShell.vue`, `app/components/variants/webside/Chrome/AccountShell.vue`, `test/browser/accountPages.spec.ts` | The account's two templates, the frames they stand in, and what holds them |
| `grooveshop-storefront-ui-node-nuxt/app/blocks/auth_form.block.ts`, `app/components/Storefront/AuthPage.vue`, `app/layouts/auth-split.vue`, `app/layouts/auth.vue`, `app/layouts/default.vue`, `app/components/Chrome/AuthFrame.vue`, `app/components/variants/webside/Chrome/AuthFrame.vue`, `test/browser/signInPages.spec.ts` | The sign-in's two templates, the frames they stand in, and what holds them |
| `grooveshop-storefront-ui-node-nuxt/app/components/Storefront/FramedPage.vue`, `app/components/Storefront/FrameSections.vue` | A page drawn as it is with the store's sections below it: the checkout, its confirmation, the account and the sign-in |
| `grooveshop-storefront-ui-node-nuxt/app/plugins/chunk-reload.client.ts`, `app/utils/typedHere.ts`, `app/composables/useLostPart.ts`, `app/composables/usePageHold.ts`, `app/components/ChunkFailureBoundary.vue`, `app/utils/loadAgain.ts` | When a page is loaded again for a script that is lost, and what is told when it stays |
| `grooveshop-storefront-ui-node-nuxt/app/components/Storefront/SectionsBelow.vue` | The place of the store's sections under a private page |
| `grooveshop-storefront-ui-node-nuxt/app/components/PageSection/OpenSlot.vue`, `app/components/PageSection/OpenSlotElements.vue` | The open slot of the product and the cart |
| `grooveshop-storefront-ui-node-nuxt/server/utils/builderDocumentPurge.ts` | Which cached renders a changed document drops |
| `grooveshop-storefront-ui-node-nuxt/shared/utils/sectionGroups.ts`, `shared/utils/standardHeader.ts`, `shared/utils/standardFooter.ts`, `app/components/Chrome/SectionGroup.vue`, `app/components/Chrome/GroupSections.vue` | The working part of the header and of the footer, their standard links and the store's sections around them |
| `grooveshop-django-api/src/builder/data_purge.py` | What a changed record purges, the menus included |
| `grooveshop-storefront-ui-node-nuxt/shared/constants/builder.ts` | `PRODUCT_STOCK_MODES`, `SECTION_COLOR_SCHEMES`, `DATA_FEATURES`, `DATA_CACHE_SECONDS` |
| `grooveshop-storefront-ui-node-nuxt/server/utils/builderData/queries.ts`, `server/utils/builderData/resolve.ts`, `server/utils/builderData/loaders.ts` | A product rule as Django's query; reading records, skipped for a feature that is off; the cached reads |
| `grooveshop-storefront-ui-node-nuxt/app/utils/productRail.ts` | `productRailStockQuery`: where an in-stock band's "see all" opens |
| `grooveshop-storefront-ui-node-nuxt/app/utils/colorScheme.ts`, `shared/theme/compile.ts`, `test/helpers/themeCascade.ts` | `colorSchemeClass`; the theme written for a forced subtree; the cascade the tests compute |
| `grooveshop-storefront-ui-node-nuxt/app/utils/variantRegistry.ts` | `resolvePart`, `DesignPartKey`, the design parts |
| `grooveshop-storefront-ui-node-nuxt/shared/utils/announcementBar.ts`, `app/composables/useAnnouncementBar.ts` | The announcement bar's tokens |
| `grooveshop-storefront-ui-node-nuxt/app/composables/useSearchShortcut.ts` | One owner for the search shortcuts |
| `grooveshop-storefront-ui-node-nuxt/app/composables/useLinkTo.ts`, `shared/pageSections.ts` | `useLinkTo`; `HEADING_SECTION_TYPES`, `HEADING_FROM_PROPS`, `ownsHeading` |
| `grooveshop-storefront-ui-node-nuxt/app/composables/useAuthLinks.ts`, `app/utils/auth.ts`, `app/types/global.d.ts`, `app/utils/route.ts` | `authLink`, `returnPath`, `returnTarget`, `signInReturn`, `isAuthPagePath` |
| `grooveshop-storefront-ui-node-nuxt/test/unit/source-rules/navigation-menu-hydration.spec.ts`, `auth-links-keep-next.spec.ts`, `product-page-targets.spec.ts` | Source rules for the menus' hydration events, the auth links and the 44px targets |
| `grooveshop-storefront-ui-node-nuxt/app/utils/menuDropdown.ts`, `app/composables/useMenuPanels.ts`, `app/composables/useCategoryMenu.ts`, `app/composables/useBlogCategoryMenu.ts`, `app/composables/useBottomNavItems.ts`, `app/assets/css/main.css` | The header's dropdown panels, the menus' category reads, the tab bar's entries, the dock's custom properties |
| `grooveshop-storefront-ui-node-nuxt/shared/builder/links.ts` | `collectLinkRefs`, `resolveLinks` |
| `grooveshop-storefront-ui-node-nuxt/server/utils/builderLinks.ts` | `readLinkTargets` |
| `grooveshop-storefront-ui-node-nuxt/server/utils/builderTargets.ts` | The published pages and content pages a link or a menu may name |
| `grooveshop-storefront-ui-node-nuxt/server/api/builder/pages/[pageKey].get.ts` | `GET /api/builder/pages/<pageKey>`: a published page, links resolved |
| `grooveshop-storefront-ui-node-nuxt/server/api/builder/navigation.get.ts` | `GET /api/builder/navigation`: the menus |
| `grooveshop-storefront-ui-node-nuxt/app/composables/useBuilderPage.ts`, `app/composables/useBuilderSections.ts` | A page's sections, with and without its SEO copy |
| `grooveshop-storefront-ui-node-nuxt/app/composables/useProductPage.ts` | The product the sections of the product page draw |
| `grooveshop-storefront-ui-node-nuxt/shared/builder/navigation.ts` | `navigationItems`: the menus the chrome reads, hidden links dropped |
| `grooveshop-storefront-ui-node-nuxt/shared/types/navigation.ts` | `NavLink`, `NavColumn` |
| `grooveshop-storefront-ui-node-nuxt/test/unit/server/utils/builderRealBlocks.spec.ts` | The rules every real block keeps |
| `grooveshop-storefront-ui-node-nuxt/test/fixtures/builder/seeds/` | The documents a new store starts with (`{key, document, i18n}`), vendored by Django |
| `grooveshop-storefront-ui-node-nuxt/shared/builderBlocks.d.ts` | The `#builder-blocks` virtual module type |
| `grooveshop-storefront-ui-node-nuxt/modules/builder-blocks/index.ts` | Collects `app/blocks/**/*.block.ts` into the virtual module |
| `grooveshop-storefront-ui-node-nuxt/server/utils/builderCatalogue.ts` | `buildBlockCatalogue`, the served document |
| `grooveshop-storefront-ui-node-nuxt/server/utils/builderDocument.ts` | `parseDocument` |
| `grooveshop-storefront-ui-node-nuxt/server/api/builder/catalogue.get.ts` | `GET /api/builder/catalogue` |
| `grooveshop-storefront-ui-node-nuxt/server/utils/tenantBypass.ts` | The catalogue is tenant-free |
| `grooveshop-storefront-ui-node-nuxt/server/utils/builderSession.ts` | The staff cookie, `requireBuilderStaff` |
| `grooveshop-storefront-ui-node-nuxt/server/api/builder/session.post.ts` | Ticket exchange and sign-in |
| `grooveshop-storefront-ui-node-nuxt/server/api/builder/session.get.ts` | Who is signed in |
| `grooveshop-storefront-ui-node-nuxt/server/api/builder/session.delete.ts` | Sign-out |
| `grooveshop-storefront-ui-node-nuxt/shared/constants/builderSession.ts` | The cookie name |
| `grooveshop-storefront-ui-node-nuxt/shared/schemas/builderSession.ts` | Ticket body, Django's answer, the cookie's content |
| `grooveshop-storefront-ui-node-nuxt/app/pages/_builder.vue` | The staff shell page |
| `grooveshop-storefront-ui-node-nuxt/app/components/Builder/Shell.vue` | The placeholder dashboard frame |
| `grooveshop-storefront-ui-node-nuxt/app/composables/useBuilderSession.ts` | Ticket sign-in, session lookup, sign-out |
| `grooveshop-storefront-ui-node-nuxt/test/unit/source-rules/builder-session-is-private.spec.ts` | Source rule: only the builder routes read the staff cookie |
