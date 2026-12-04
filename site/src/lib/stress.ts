/** One-click content stress cases applied to the current document. */
type Doc = { version?: number; locale?: string; dir?: string; blocks: Record<string, any>[] };

export interface StressTool {
  id: string;
  label: string;
  description: string;
  /** Text-level tools receive and return raw JSON text (for syntax errors). */
  text?: (json: string) => string;
  apply?: (doc: Doc) => Doc;
}

const clone = <T,>(v: T): T => structuredClone(v);

const firstOf = (doc: Doc, type: string) => doc.blocks.findIndex((b) => b && typeof b === 'object' && b.type === type);

export const stressTools: StressTool[] = [
  {
    id: 'german',
    label: 'Long German title',
    description: 'Swap the hero headline for a 64-character compound noun.',
    apply(doc) {
      const next = clone(doc);
      const title = 'Rindfleischetikettierungsüberwachungsaufgabenübertragungsgesetz verabschiedet';
      const i = firstOf(next, 'hero');
      if (i === -1) next.blocks.unshift({ type: 'hero', id: 'stress-hero', title, image: { src: '', alt: '' } });
      else next.blocks[i] = { ...next.blocks[i], title };
      next.locale = 'de-DE';
      return next;
    },
  },
  {
    id: 'no-images',
    label: 'Remove all images',
    description: 'Empty every image slot to see placeholders hold the layout.',
    apply(doc) {
      const next = clone(doc);
      for (const b of next.blocks) {
        if (!b || typeof b !== 'object') continue;
        if ('image' in b) b.image = null;
        if (Array.isArray(b.items)) for (const item of b.items) if (item && typeof item === 'object') item.image = null;
      }
      return next;
    },
  },
  {
    id: 'broken-url',
    label: 'Break an image URL',
    description: 'Point the first image at a file that 404s.',
    apply(doc) {
      const next = clone(doc);
      for (const b of next.blocks) {
        if (b?.image?.src) {
          b.image.src = 'media/this-file-does-not-exist.jpg';
          return next;
        }
        const item = Array.isArray(b?.items) ? b.items.find((it: any) => it?.image?.src) : undefined;
        if (item) {
          item.image.src = 'media/this-file-does-not-exist.jpg';
          return next;
        }
      }
      next.blocks.unshift({ type: 'hero', id: 'broken-image', title: 'Broken image', image: { src: 'media/this-file-does-not-exist.jpg', alt: 'Broken' } });
      return next;
    },
  },
  {
    id: 'unknown',
    label: 'Insert unknown block',
    description: 'Add a “testimonial” block this registry has never heard of.',
    apply(doc) {
      const next = clone(doc);
      next.blocks.splice(Math.min(1, next.blocks.length), 0, { type: 'testimonial', id: 'quote', quote: 'Best CMS ever.', author: 'Someone' });
      return next;
    },
  },
  {
    id: 'typo',
    label: 'Typo a field',
    description: 'Rename a “title” to “titel” and watch the did-you-mean hint.',
    apply(doc) {
      const next = clone(doc);
      const b = next.blocks.find((x) => x && typeof x === 'object' && 'title' in x);
      if (b) {
        b.titel = b.title;
        delete b.title;
      }
      return next;
    },
  },
  {
    id: 'overfill',
    label: 'Overfill the cards',
    description: 'Push a card grid past its 12-item limit.',
    apply(doc) {
      const next = clone(doc);
      let i = firstOf(next, 'cards');
      if (i === -1) {
        next.blocks.push({ type: 'cards', id: 'many', withImages: false, items: [] });
        i = next.blocks.length - 1;
      }
      next.blocks[i]!.items = Array.from({ length: 13 }, (_, n) => ({ title: `Card ${n + 1}` }));
      return next;
    },
  },
  {
    id: 'rtl',
    label: 'Flip to right-to-left',
    description: 'Set dir="rtl" to check logical properties.',
    apply(doc) {
      const next = clone(doc);
      next.dir = next.dir === 'rtl' ? 'ltr' : 'rtl';
      return next;
    },
  },
  {
    id: 'trailing-comma',
    label: 'Add a trailing comma',
    description: 'Break the JSON itself to see line-and-column diagnostics.',
    text(json) {
      const at = json.lastIndexOf('}');
      const end = json.lastIndexOf(']', at);
      return end > 0 ? `${json.slice(0, end).trimEnd()},\n  ${json.slice(end)}` : `${json},`;
    },
  },
];
