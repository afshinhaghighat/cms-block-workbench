# CMS Block Workbench

[![CI](https://github.com/afshinhaghighat/cms-block-workbench/actions/workflows/ci.yml/badge.svg)](https://github.com/afshinhaghighat/cms-block-workbench/actions/workflows/ci.yml)
[![Deploy demo](https://github.com/afshinhaghighat/cms-block-workbench/actions/workflows/pages.yml/badge.svg)](https://github.com/afshinhaghighat/cms-block-workbench/actions/workflows/pages.yml)
[![License](https://img.shields.io/github/license/afshinhaghighat/cms-block-workbench)](LICENSE)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)

**Preview CMS editorial blocks against realistic content stress cases.** Zod schemas, versioned JSON fixtures, stable editor-facing diagnostics and a React renderer that shows a visible fallback for every unknown block, malformed field and missing image, at a phone width and a desktop width at the same time.

**[Live demo](https://afshinhaghighat.github.io/cms-block-workbench/)** · [Docs](https://afshinhaghighat.github.io/cms-block-workbench/docs/) · [Case study](https://afshinhaghighat.github.io/cms-block-workbench/case-study/) · [Storybook](https://afshinhaghighat.github.io/cms-block-workbench/storybook/)

![The workbench with the long German title fixture: JSON editor, stress tools and diagnostics on the left, phone and desktop previews on the right](.github/assets/workbench-german.png)

## What it is for

Block-based CMSs (Contentful, Sanity, Storyblok, Payload or your own page builder) hand the front end a list of blocks as JSON, and the front end usually trusts it. Then a German editor writes *Kraftfahrzeughaftpflichtversicherungsbedingungen* into a headline, the hero image isn’t chosen yet, the CMS adds a block type the site hasn’t deployed, or an import leaves a trailing comma. Pages crash, collapse or quietly ship broken.

CMS Block Workbench gives editors and developers one place to see all of that before readers do:

* **Validate** every block with a Zod schema, one block at a time, so a broken block never hides the others.
* **Explain** problems with 28 stable diagnostic codes, written for editors (“*“title” is empty.*”, “*There is no “calout” block. Did you mean “callout”?*”), each with a JSON path and a hint.
* **Render** with the same React components the site ships, in an editor mode that shows fallbacks and a published mode that skips broken blocks.
* **Preview two widths at once.** Block CSS uses container queries, so the same page renders as a 375px phone and a 1280px desktop side by side.
* **Test with real stress cases.** Eight seeded fixtures cover long compounds, missing and broken media, RTL, unknown blocks, malformed content and a legacy v1 document.

## Install

```bash
npm install @afshinhaghighat/cms-block-workbench zod react react-dom
```

`zod` 4 is a dependency; `react` 18 or 19 is an optional peer (only needed for the renderer). Node 20+.

> The npm package is prepared but not published yet. Until it is, install from GitHub: `npm install github:afshinhaghighat/cms-block-workbench`, or clone the repo (see [Local setup](#local-setup)).

## Usage

### Validate content

```ts
import { validateDocument, formatDiagnostics } from '@afshinhaghighat/cms-block-workbench';

const result = validateDocument(jsonStringOrObject);

result.ok;          // false when any diagnostic is an error
result.counts;      // { error, warning, info }
result.blocks;      // [{ index, id, type, status: 'valid' | 'warning' | 'invalid' | 'unknown', data, diagnostics }]
console.log(formatDiagnostics(result.diagnostics));
```

### Render it

```tsx
import { BlockPage } from '@afshinhaghighat/cms-block-workbench/react';
import '@afshinhaghighat/cms-block-workbench/styles.css';

export function Page({ content }) {
  return <BlockPage document={content} mode={import.meta.env.DEV ? 'editor' : 'published'} />;
}
```

`BlockPage` also accepts a precomputed `result`, a custom `registry` and `components`, `resolveMedia(src)` for CDNs or base paths, and `onSelectBlock` / `selectedIndex` for editor UIs. It works in Astro (`<BlockPage ... />` renders on the server), Next.js, Remix and plain React.

### Worked example

[`examples/quickstart.mjs`](examples/quickstart.mjs) validates a four-block German page with a long compound title, a missing image, an unknown `testimonial` block and an invalid callout tone:

```bash
npm ci && npm run build
node examples/quickstart.mjs
```

Expected output:

```text
ok: false
counts: {"error":2,"warning":2,"info":0}
#0 hero → warning
#1 testimonial → unknown
#2 callout → invalid
#3 text → valid

warning blocks[0].image          media/missing
        “image” has no image yet, so a placeholder is shown.
        → Choose an image, or remove the slot if the layout should go without one.
warning blocks[0].title          content/long-word
        “Rindfleischetikettierungsüberwachungsaufgabenübertragungsgesetz” (63 characters) can overflow narrow screens.
        → Add a soft hyphen (­ or &shy;) where it may break. The renderer also hyphenates by document locale.
error   blocks[1].type           block/unknown-type
        There is no “testimonial” block. It is skipped and the rest of the page still renders.
        → Available blocks: hero, text, cards, callout.
error   blocks[2].tone           field/invalid-option
        “tone” is "urgent", which is not an allowed option.
        → Use one of: "info", "success", "warning", "danger".
```

The hero still renders (warnings only) with a labelled image placeholder, the text block renders normally, and the two broken blocks get fallbacks in editor mode and are skipped in published mode.

### Validate in CI

```bash
npx cms-block-workbench content/**/*.json             # exit 1 on errors
npx cms-block-workbench content/**/*.json --strict    # exit 1 on warnings too
npx cms-block-workbench page.json --json              # machine-readable report
npx cms-block-workbench migrate old-page.json         # print the v1 → v2 upgrade
npx cms-block-workbench codes                         # list every diagnostic code
```

### Register a block

```tsx
import { defaultRegistry, defineBlock } from '@afshinhaghighat/cms-block-workbench';
import { BlockPage, defaultComponents } from '@afshinhaghighat/cms-block-workbench/react';
import { z } from 'zod';

const quoteBlock = defineBlock({
  type: 'quote',
  label: 'Pull quote',
  schema: z.object({ text: z.string().min(1).max(280), cite: z.string().optional() }),
  example: { text: 'Content is a product.' },
  textFields: (d) => [{ path: 'text', value: d.text, recommendedMax: 160 }],
});

const QuoteBlock = ({ data, block }) => <blockquote id={block.id}>{data.text}</blockquote>;

<BlockPage document={doc} registry={defaultRegistry.with(quoteBlock)} components={{ ...defaultComponents, quote: QuoteBlock }} />;
```

Full walkthrough: [docs/registering-blocks.md](docs/registering-blocks.md).

## How it works

```text
JSON text ──▶ locate syntax errors ──▶ migrate (v1 → v2) ──▶ per block:
                                                             type registered?  ── no ──▶ unknown  (fallback)
                                                             Zod schema passes? ── no ──▶ invalid  (fallback)
                                                             editorial checks  ───────▶ warnings (render + hint)
                                                                 │ long words, recommended lengths,
                                                                 │ missing media / alt, http images
                                                                 ▼
                                    ValidationResult ──▶ <BlockPage> ──▶ same components at 375px and 1280px
```

* **Schemas** (`src/blocks/*`) hold hard limits and defaults. Each block also declares its text fields with a `recommendedMax` and its media slots, which drive the editorial warnings.
* **Diagnostics** (`src/diagnostics.ts`) translate Zod issues into 28 documented codes with the package’s own wording, so messages stay stable across Zod releases. Output is sorted deterministically and every fixture’s diagnostics are snapshotted in the tests.
* **JSON errors** are located by a small scanner (`src/json-locate.ts`), because engines no longer agree on `JSON.parse` error positions.
* **Rendering** (`src/react/*`) wraps every block in its own slot and error boundary. `MediaFrame` keeps the image’s aspect ratio for missing or failing images and labels the slot in editor mode.
* **Styles** (`src/styles.css`) use `@container` queries on `.cbw-page`, logical properties for RTL, `hyphens: auto` with the document `lang`, and `overflow-wrap` as a last resort. Theme everything with `--cbw-*` custom properties.
* **Fixtures** live in `fixtures/v<version>/` and point at the generated [`schema/document.schema.json`](schema/document.schema.json) for editor autocompletion.

## The demo

The [live demo](https://afshinhaghighat.github.io/cms-block-workbench/) is an Astro site that imports the library from `src/`, so it always runs the code that ships:

* **Workbench**: pick a fixture, edit the JSON, and watch phone and desktop previews and diagnostics update on every keystroke. Click a block or a diagnostic to jump between source and output. One-click stress tools add a German compound title, remove or break images, insert an unknown block, misspell a field, overfill a card grid, flip to RTL or add a trailing comma. Toggle editor and published views, then share the document as a link or download it.
* **Stress gallery**: every fixture rendered at build time by Astro with the same React renderer, with its diagnostic counts.
* **Diagnostics reference**, a **live custom block** example and real **CLI output** generated during the build.
* **[Storybook](https://afshinhaghighat.github.io/cms-block-workbench/storybook/)** with controls for each block, every fixture and every fallback.

![Unknown blocks render as fallbacks while the blocks around them keep rendering](.github/assets/workbench-unknown-block.png)

![The eight seeded stress-case fixtures](.github/assets/stress-gallery.png)

![The workbench in dark mode with the malformed-content fixture](.github/assets/workbench-dark.png)

## Local setup

```bash
git clone https://github.com/afshinhaghighat/cms-block-workbench.git
cd cms-block-workbench
npm ci
npm test               # unit + React tests (Vitest)
npm run build          # library → dist/
npm run site:dev       # demo at http://localhost:4321/cms-block-workbench/
npm run storybook      # Storybook at http://localhost:6006
npm run demo:build     # site + Storybook → site/dist
npm run test:e2e       # Playwright against site/dist (run demo:build first)
npm run validate:fixtures
```

## Reproducing the acceptance checks

| Check | How to reproduce |
| --- | --- |
| A long German title and a missing image render immediately | Open the demo with [`?fixture=long-german-title`](https://afshinhaghighat.github.io/cms-block-workbench/?fixture=long-german-title#workbench). Both frames render the hero with a hyphenated title and an *Image missing* placeholder; the page reports *Publishable* with 15 warnings. Automated in `test/validate.test.ts`, `test/react.test.tsx` and `e2e/workbench.spec.ts` (which also asserts nothing overflows the 375px frame). |
| An unknown block shows a fallback while neighbours render | Open [`?fixture=unknown-block`](https://afshinhaghighat.github.io/cms-block-workbench/?fixture=unknown-block#workbench): three *Unknown block* fallbacks between three rendered blocks, with *Did you mean “callout”?* on the typo. Switch to *Published view* and only the three valid blocks remain. Same tests as above. |
| Quickstart and main workflow from a clean checkout | `git clone … && npm ci && npm run build && node examples/quickstart.mjs` prints the output shown above. CI runs this on Node 22 and 24, plus `npm run smoke`, which installs the packed tarball into an empty project and checks ESM, CJS, React SSR, CSS, the JSON Schema and the CLI. |

## Documentation

* [Reference](docs/reference.md): document format, every block’s fields and limits, versions and migrations, JSON Schema, API.
* [Preview workflow](docs/preview-workflow.md): how the workbench is meant to be used, locally and in CI.
* [Registering blocks](docs/registering-blocks.md): add a block with a schema, component, fixture and story.
* [Diagnostics](docs/diagnostics.md): every code, its severity and the stability rules.
* [Case study](docs/case-study.md): the constraints, what changed while building it, and the evidence.

## Known limitations

* Unknown fields are only reported at a block’s top level; unknown keys inside nested objects (such as card items) are stripped silently.
* The long-word check counts characters, not rendered width; adjust `longWordThreshold` for very narrow or wide typefaces.
* Hyphenation depends on the browser having a dictionary for the document language. `overflow-wrap` guarantees no overflow, not pretty breaks.
* Inline markup is intentionally small (bold, italic, code, links). Map CMS rich text to its own block.
* The demo’s JSON editor is a textarea with a line gutter, not a full code editor.

## Changelog and versions

Every merged change is logged in [CHANGELOG.md](CHANGELOG.md), and each version is tagged with a [GitHub release](https://github.com/afshinhaghighat/cms-block-workbench/releases). Fixes are patch releases and new features are minor releases; while the version is 0.x, a breaking change is a minor release marked **Breaking:** in the changelog. Each pull request adds a changeset (`npx changeset`); see [RELEASING.md](RELEASING.md).

## License

[MIT](LICENSE) © [Afshin Haghighatnia](https://afshin.dev)
