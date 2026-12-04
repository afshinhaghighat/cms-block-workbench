import { z } from 'zod';
import { defineBlock } from '../define.js';

export const TextSchema = z.object({
  heading: z.string().max(140).optional(),
  /**
   * Body copy. Paragraphs are separated by a blank line. Inline markup:
   * `**bold**`, `_italic_`, `` `code` `` and `[label](https://…)`.
   */
  body: z.string().min(1),
  width: z.enum(['narrow', 'wide']).default('narrow'),
  dropCap: z.boolean().default(false),
});

export type TextData = z.output<typeof TextSchema>;

export const textBlock = defineBlock({
  type: 'text',
  label: 'Text',
  description: 'Long-form copy with light inline markup, optional heading and drop cap.',
  schema: TextSchema,
  example: {
    heading: 'Why it matters',
    body: 'Write in short paragraphs.\n\nUse **bold** for the one idea the reader must keep, and [link](https://example.com) to sources.',
  },
  textFields: (d) => [
    { path: 'heading', value: d.heading, recommendedMax: 80 },
    { path: 'body', value: d.body },
  ],
});
