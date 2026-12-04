## Register a new block

A block is three things: a Zod schema for its content, a React component that renders the parsed data, and an entry in a registry.

### 1. Define the block

```ts
import { defineBlock } from '@afshinhaghighat/cms-block-workbench';
import { z } from 'zod';

export const quoteBlock = defineBlock({
  type: 'quote',                 // lowercase kebab-case, the value of "type" in content
  label: 'Pull quote',           // shown in fallbacks, pickers and diagnostics
  description: 'A large pull quote with attribution.',
  schema: z.object({
    text: z.string().min(1).max(280),
    cite: z.string().max(80).optional(),
    accent: z.boolean().default(true),
  }),
  example: { text: 'Content is a product.' },   // used by "Insert" and checked in tests
  // Optional editorial checks:
  textFields: (d) => [{ path: 'text', value: d.text, recommendedMax: 160 }],
  mediaFields: (d) => [],         // e.g. [{ path: 'image', value: d.image, expected: true }]
});
```

Leave `type` and `id` out of the schema: the document handles them. Use `.default()` for optional settings so components always receive complete data. Top-level fields that are not in the schema are reported as `field/unknown-key` with a did-you-mean hint.

### 2. Write the component

```tsx
import type { BlockComponentProps } from '@afshinhaghighat/cms-block-workbench/react';
import type { z } from 'zod';

type QuoteData = z.output<typeof quoteBlock.schema>;

export function QuoteBlock({ data, block }: BlockComponentProps<QuoteData>) {
  return (
    <figure id={block.id} className="quote">
      <blockquote>{data.text}</blockquote>
      {data.cite && <figcaption>{data.cite}</figcaption>}
    </figure>
  );
}
```

Use `MediaFrame` for images to get the missing and failed-to-load placeholders, and `Inline` or `Prose` for body copy with inline markup. Style with container queries on the `cbw-page` container if the block should respond to the preview width.

### 3. Register it

```tsx
import { defaultRegistry } from '@afshinhaghighat/cms-block-workbench';
import { BlockPage, defaultComponents } from '@afshinhaghighat/cms-block-workbench/react';

const registry = defaultRegistry.with(quoteBlock);           // new registry; the default is unchanged
const components = { ...defaultComponents, quote: QuoteBlock };

<BlockPage document={doc} registry={registry} components={components} />;
```

Validation without React works the same way: `validateDocument(doc, { registry })`. To replace a built-in block, pass `{ replace: true }` to `with()`. To remove one, use `registry.without('cards')`.

### 4. Add a fixture and a story

* Add `fixtures/v2/<name>.json` with realistic content and at least one stress case, and list it in `src/fixtures.ts`.
* Run `npm run schema` so the JSON Schema includes the new block.
* Add a Storybook story next to the others in `stories/`.
* The test suite snapshots every fixture's diagnostics, so review the new snapshot with `npx vitest -u`.

A block component that throws while rendering is caught by `BlockErrorBoundary`: editors see a *Render error* fallback and the rest of the page renders.
