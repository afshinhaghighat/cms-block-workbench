## The problem

Block-based CMSs (Contentful, Sanity, Storyblok, Payload, a home-grown page builder) all hand the front end the same thing: a list of blocks as JSON. The front end usually trusts that list. That is fine until the content stops looking like the designer's mockup:

* a German editor writes *Kraftfahrzeughaftpflichtversicherungsbedingungen* into a headline designed for “Spring sale”;
* the hero image hasn’t been chosen yet, so `image` is `null`;
* the CMS schema gained a `testimonial` block last week but the site hasn’t deployed the component yet;
* somebody typed `"tone": "urgent"` or left a trailing comma in an imported fixture.

In a typical setup each of these either crashes the page, renders an empty gap, or quietly ships broken. The editor finds out from a reader.

This project is a small, reusable answer to that: validate the blocks with real schemas, render them with the real components, show the failure where it happens, and do it at a phone width and a desktop width at the same time.

## Initial constraints

1. **One renderer.** The preview must use exactly the components the site ships. A separate “preview renderer” drifts within weeks.
2. **Fail per block, never per page.** One unknown or malformed block must not take its neighbours down, in the editor or in production.
3. **Messages for editors.** Diagnostics have to make sense to someone who has never heard of Zod, and must not change wording when a dependency updates, so teams can write tests and docs against them.
4. **Realistic content first.** Fixtures should be the content that breaks layouts (long compounds, RTL, missing media, legacy shapes), not lorem ipsum.
5. **Two widths, one screen.** Checking mobile after desktop is the step editors skip, so both must be visible at once.
6. **Content has versions.** Old documents exist and must keep rendering after the format changes.
7. **No backend.** It has to run as a static site, in Storybook and in CI.

## What changed along the way

**Zod issues are translated, not forwarded.** The first version showed Zod’s messages (“Too small: expected string to have >=1 characters”). They are precise but read like a stack trace, and they change between Zod releases. `fromZodIssue` now maps each issue kind to one of 28 documented codes and writes its own sentence: *“title” is empty.* Literal unions such as `columns: 2 | 3 | 4` are collapsed into one *not an allowed option* message with the options listed, instead of three nested union errors.

**Hard limits and design limits are separate.** A 134-character headline is valid content but a design problem. Schemas carry hard limits (errors); blocks declare `recommendedMax` per text field (warnings). The block renders either way and the editor sees why it looks wrong.

**Long words became a first-class check.** CSS `hyphens: auto` plus the document `lang` handles most German compounds, but not all of them, and not in every browser. The validator flags words over 20 characters (respecting soft hyphens and skipping URLs) and the CSS falls back to `overflow-wrap: anywhere` on display text, so nothing overflows even when hyphenation can’t help.

**Missing media keeps its space.** An empty slot renders a labelled placeholder with the same aspect ratio as the real image, and an image that fails to load swaps to the same placeholder. The layout the editor approves is the layout readers get once the photo arrives.

**Viewport media queries were replaced by container queries.** Rendering the page twice side by side only works if blocks respond to the width of the page container, not the window. Every responsive rule in `styles.css` is an `@container` rule on `.cbw-page`.

**JSON errors needed their own parser.** Recent V8 versions no longer report a position for some `JSON.parse` failures. A small scanner (`json-locate.ts`) finds the first problem and explains it (*trailing comma before “]”*, *strings must use double quotes*), with a line and column the editor gutter can highlight.

**Unknown blocks get a hint.** `calout` suggests `callout`, `dropcap` suggests `dropCap`. Both use the same small edit-distance helper.

**Editor and published modes.** The same component renders fallbacks for editors and skips broken blocks for readers, so production pages degrade instead of crashing.

## Evidence

The numbers below are computed from the repository when this site is built.

Every seeded fixture is validated in the test suite and its full diagnostic list is snapshotted, so a change in wording, ordering or severity fails CI. The two acceptance criteria have dedicated tests in `test/validate.test.ts` and `test/react.test.tsx`:

* **A long German title and a missing image render immediately.** `long-german-title.json` validates with warnings only, renders every block, shows two labelled image placeholders and lists the compound words with their paths.
* **An unknown block shows a fallback while its neighbours render.** In `unknown-block.json` the statuses are `valid, unknown, valid, unknown, unknown, valid`; the typo’d block suggests `callout`, and the valid blocks render with their defaults applied.

The end-to-end suite (`e2e/workbench.spec.ts`) drives the deployed demo in Chromium at phone and desktop sizes: loading fixtures, typing invalid JSON, inserting an unknown block and checking that nothing overflows a 375px frame.

## Known limitations

* Only top-level unknown fields are reported; unknown keys inside nested objects (such as a card item) are stripped silently.
* The long-word check counts characters, not rendered width, so narrow or wide typefaces may need a different threshold (`longWordThreshold`).
* `hyphens: auto` depends on the browser having a dictionary for the document language; the `overflow-wrap` fallback guarantees no overflow but not pretty breaks.
* Inline markup is intentionally tiny (bold, italic, code, links). Rich text from a CMS should be mapped to its own block.
* The JSON editor in the demo is a plain textarea with a line gutter, not a full code editor.
