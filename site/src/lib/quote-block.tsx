import { z } from 'zod';
import { defaultRegistry, defineBlock } from '../../../src/index';
import { defaultComponents, type BlockComponentProps } from '../../../src/react/index';

// 1. Describe the content with Zod.
export const quoteBlock = defineBlock({
  type: 'quote',
  label: 'Pull quote',
  description: 'A large pull quote with attribution.',
  schema: z.object({
    text: z.string().min(1).max(280),
    cite: z.string().max(80).optional(),
    accent: z.boolean().default(true),
  }),
  example: { text: 'Content is a product. Ship it like one.', cite: 'Every good editor' },
  textFields: (d) => [{ path: 'text', value: d.text, recommendedMax: 160 }],
});

// 2. Render it with React.
export function QuoteBlock({ data, block }: BlockComponentProps<z.output<typeof quoteBlock.schema>>) {
  return (
    <figure id={block.id} className={`demo-quote${data.accent ? ' demo-quote--accent' : ''}`}>
      <blockquote>{data.text}</blockquote>
      {data.cite && <figcaption>— {data.cite}</figcaption>}
    </figure>
  );
}

// 3. Register both.
export const registry = defaultRegistry.with(quoteBlock);
export const components = { ...defaultComponents, quote: QuoteBlock };

export const quoteDocument = {
  version: 2,
  locale: 'en-GB',
  blocks: [
    { type: 'quote', id: 'pull', text: 'We stopped arguing about edge cases the day we could see them.', cite: 'A content lead, after the first week' },
    { type: 'quote', id: 'too-long', text: 'A pull quote that keeps going well past the length the design was tuned for, because somebody pasted the whole paragraph in, which is exactly the kind of thing the workbench should notice before a reader does.', accent: false },
    { type: 'quote', id: 'broken', cite: 'Nobody' },
  ],
};
