import { z } from 'zod';
import { defineBlock } from '../define.js';
import { Href, Media } from './shared.js';

export const CardSchema = z.object({
  title: z.string().min(1).max(120),
  body: z.string().max(320).optional(),
  tag: z.string().max(24).optional(),
  image: Media.nullable().optional(),
  href: Href.optional(),
});

export const CardsSchema = z.object({
  heading: z.string().max(140).optional(),
  columns: z.union([z.literal(2), z.literal(3), z.literal(4)]).default(3),
  /** Whether every card is expected to carry an image. */
  withImages: z.boolean().default(true),
  items: z.array(CardSchema).min(1).max(12),
});

export type CardData = z.output<typeof CardSchema>;
export type CardsData = z.output<typeof CardsSchema>;

export const cardsBlock = defineBlock({
  type: 'cards',
  label: 'Cards',
  description: 'A responsive grid of 1–12 linked cards with optional images and tags.',
  schema: CardsSchema,
  example: {
    heading: 'Keep reading',
    columns: 3,
    items: [
      { title: 'First card', body: 'A short teaser.', tag: 'Guide', image: { src: 'media/fields.svg', alt: 'Rolling fields' }, href: '#one' },
      { title: 'Second card', body: 'Another teaser.', tag: 'News', image: { src: 'media/city.svg', alt: 'City skyline' }, href: '#two' },
      { title: 'Third card', body: 'And one more.', tag: 'Essay', image: { src: 'media/peaks.svg', alt: 'Mountain peaks' }, href: '#three' },
    ],
  },
  textFields: (d) => [
    { path: 'heading', value: d.heading, recommendedMax: 80 },
    ...d.items.flatMap((item, i) => [
      { path: `items[${i}].title`, value: item.title, recommendedMax: 60 },
      { path: `items[${i}].body`, value: item.body, recommendedMax: 160 },
      { path: `items[${i}].tag`, value: item.tag, recommendedMax: 14 },
    ]),
  ],
  mediaFields: (d) => d.items.map((item, i) => ({ path: `items[${i}].image`, value: item.image, expected: d.withImages })),
});
