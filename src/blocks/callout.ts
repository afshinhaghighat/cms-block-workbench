import { z } from 'zod';
import { defineBlock } from '../define.js';
import { Link } from './shared.js';

export const CalloutSchema = z.object({
  tone: z.enum(['info', 'success', 'warning', 'danger']).default('info'),
  title: z.string().min(1).max(120),
  body: z.string().max(600).optional(),
  action: Link.optional(),
});

export type CalloutData = z.output<typeof CalloutSchema>;

export const calloutBlock = defineBlock({
  type: 'callout',
  label: 'Callout',
  description: 'A toned notice (info, success, warning, danger) with an optional action link.',
  schema: CalloutSchema,
  example: {
    tone: 'info',
    title: 'Good to know',
    body: 'Callouts carry one message the reader should not miss.',
  },
  textFields: (d) => [
    { path: 'title', value: d.title, recommendedMax: 70 },
    { path: 'body', value: d.body, recommendedMax: 280 },
    { path: 'action.label', value: d.action?.label, recommendedMax: 28 },
  ],
});
