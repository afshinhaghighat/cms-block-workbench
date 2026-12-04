import { z } from 'zod';
import { defineBlock } from '../define.js';
import { Link, Media } from './shared.js';

export const HeroSchema = z.object({
  eyebrow: z.string().max(60).optional(),
  title: z.string().min(1).max(160),
  lede: z.string().max(400).optional(),
  image: Media.nullable().optional(),
  cta: Link.optional(),
  align: z.enum(['start', 'center']).default('start'),
  theme: z.enum(['paper', 'ink', 'accent']).default('paper'),
});

export type HeroData = z.output<typeof HeroSchema>;

export const heroBlock = defineBlock({
  type: 'hero',
  label: 'Hero',
  description: 'Page opener with eyebrow, headline, lede, image and one call to action.',
  schema: HeroSchema,
  example: {
    eyebrow: 'Feature',
    title: 'A headline that earns the scroll',
    lede: 'One or two sentences that tell the reader why this page matters.',
    image: { src: 'media/harbor.svg', alt: 'Boats in a harbour at dawn' },
    cta: { label: 'Read the story', href: '#story' },
  },
  textFields: (d) => [
    { path: 'eyebrow', value: d.eyebrow, recommendedMax: 32 },
    { path: 'title', value: d.title, recommendedMax: 72 },
    { path: 'lede', value: d.lede, recommendedMax: 220 },
    { path: 'cta.label', value: d.cta?.label, recommendedMax: 28 },
  ],
  mediaFields: (d) => [{ path: 'image', value: d.image, expected: true }],
});
