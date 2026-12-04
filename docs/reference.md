## Document format

A page is one JSON document. The current format is **version 2**.

```json
{
  "$schema": "../../schema/document.schema.json",
  "version": 2,
  "title": "Spring launch",
  "locale": "de-DE",
  "dir": "ltr",
  "blocks": [
    { "type": "hero", "id": "intro", "title": "Hallo" },
    { "type": "text", "id": "story", "body": "First paragraph.\n\nSecond paragraph." }
  ]
}
```

| Field | Type | Notes |
| --- | --- | --- |
| `version` | `2` | Required. Version `1` documents are migrated in memory (see below). |
| `title`, `notes` | string | Optional labels. Renderers ignore them. |
| `locale` | string | BCP 47 tag. Sets `lang` on the page, which drives CSS hyphenation. |
| `dir` | `"ltr"` \| `"rtl"` | Sets `dir` on the page. All block CSS uses logical properties. |
| `blocks` | array | Rendered in order. Each entry is validated on its own. |

Every block has a `type` (which registered block to use) and an `id` (a stable anchor and React key). A missing `id` is replaced by `block-<index>` and reported as `block/missing-id`; a repeated one is reported as `block/duplicate-id` and suffixed internally so keys never collide.

## Built-in blocks

### `hero`

Page opener. The image slot is *expected*: when it is `null`, missing or has an empty `src`, the validator reports `media/missing` and the renderer keeps a labelled placeholder of the same size.

| Field | Type | Default | Limits |
| --- | --- | --- | --- |
| `eyebrow` | string | | max 60, recommended 32 |
| `title` | string | | **required**, 1–160, recommended 72 |
| `lede` | string | | max 400, recommended 220 |
| `image` | media \| null | | `media/missing` when empty |
| `cta` | `{ label, href }` | | label recommended 28 |
| `align` | `"start"` \| `"center"` | `"start"` | |
| `theme` | `"paper"` \| `"ink"` \| `"accent"` | `"paper"` | |

### `text`

Long-form copy. Paragraphs are separated by a blank line. Inline markup: `**bold**`, `_italic_`, `` `code` `` and `[label](href)`. Links with schemes other than `http(s):`, `mailto:`, `tel:`, `/` and `#` are rendered as plain text.

| Field | Type | Default | Limits |
| --- | --- | --- | --- |
| `heading` | string | | max 140, recommended 80 |
| `body` | string | | **required**, min 1 |
| `width` | `"narrow"` \| `"wide"` | `"narrow"` | |
| `dropCap` | boolean | `false` | |

### `cards`

A grid of 1–12 cards: one column on phones, two from 520px and `columns` from 900px (measured on the page container, not the viewport).

| Field | Type | Default | Limits |
| --- | --- | --- | --- |
| `heading` | string | | max 140 |
| `columns` | `2` \| `3` \| `4` | `3` | |
| `withImages` | boolean | `true` | when true, every card expects an image |
| `items[].title` | string | | **required**, 1–120, recommended 60 |
| `items[].body` | string | | max 320, recommended 160 |
| `items[].tag` | string | | max 24, recommended 14 |
| `items[].image` | media \| null | | |
| `items[].href` | link | | makes the whole card clickable |

### `callout`

| Field | Type | Default | Limits |
| --- | --- | --- | --- |
| `tone` | `"info"` \| `"success"` \| `"warning"` \| `"danger"` | `"info"` | |
| `title` | string | | **required**, 1–120, recommended 70 |
| `body` | string | | max 600, inline markup allowed |
| `action` | `{ label, href }` | | |

### Shared shapes

* **media**: `{ "src": string, "alt"?: string, "width"?: int, "height"?: int, "focus"?: { "x": 0–100, "y": 0–100 } }`. `alt: ""` marks a decorative image; leaving `alt` out is reported as `media/missing-alt`. `focus` becomes `object-position`.
* **link** (`href`): `https://…`, `http://…`, `mailto:`, `tel:`, `/path`, `#anchor` or a relative path. Anything else (for example `javascript:`) is `field/invalid-format`.

## Versions and migrations

`CURRENT_VERSION` is `2`. Version 1 stored images as strings with a sibling `imageAlt`, named callout tones `variant` (`note`, `tip`, `caution`, `error`) and had no block ids. `validateDocument` runs the migration in memory and adds a `document/migrated` note; `migrateDocument()` and `cms-block-workbench migrate file.json` return the upgraded JSON so you can save it.

Fixtures live in `fixtures/v<version>/`, so a fixture always records the format it was written for.

## JSON Schema

`schema/document.schema.json` is generated from the Zod schemas (`npm run schema`, also exported as `@afshinhaghighat/cms-block-workbench/schema.json`). Add `"$schema"` to a document to get autocompletion and inline errors in VS Code. The schema covers structure only; editorial checks (long words, recommended lengths, missing media) come from the validator.

## API

```ts
import {
  validateDocument, // (input: string | unknown, options?) => ValidationResult
  defaultRegistry, createRegistry, defineBlock,
  migrateDocument, CURRENT_VERSION,
  DIAGNOSTIC_CODES, formatDiagnostics, sortDiagnostics,
  toDocumentJsonSchema, toBlockJsonSchema,
  parseInline, splitParagraphs,
} from '@afshinhaghighat/cms-block-workbench';
import { BlockPage, defaultComponents, MediaFrame, DiagnosticList } from '@afshinhaghighat/cms-block-workbench/react';
import { fixtures, getFixture } from '@afshinhaghighat/cms-block-workbench/fixtures';
import '@afshinhaghighat/cms-block-workbench/styles.css';
```

`validateDocument(input, { registry, longWordThreshold = 20, checkRecommendedLength = true })` returns:

```ts
{
  ok: boolean;                       // no errors
  document?: ContentDocument;        // migrated envelope, undefined if unreadable
  blocks: BlockResult[];             // one per entry: index, id, type, status, data, raw, diagnostics
  diagnostics: Diagnostic[];         // all of them, stably sorted
  counts: { error, warning, info };
}
```

`BlockResult.status` is `valid`, `warning` (renders with hints), `invalid` (schema errors, renders a fallback) or `unknown` (type not registered or missing).

`<BlockPage>` props: `document` or `result`, `registry`, `components`, `mode` (`"editor"` shows fallbacks and inline warnings, `"published"` silently skips broken blocks), `resolveMedia(src)`, `inlineWarnings`, `onSelectBlock(index)`, `selectedIndex`, `validateOptions`.
