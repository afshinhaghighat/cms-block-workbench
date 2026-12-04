import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createRegistry, defaultRegistry, defineBlock, validateDocument } from '../src/index.js';

const quoteBlock = defineBlock({
  type: 'quote',
  label: 'Quote',
  schema: z.object({ text: z.string().min(1).max(280), cite: z.string().optional() }),
  example: { text: 'Content is a product.', cite: 'An editor' },
  textFields: (d) => [{ path: 'text', value: d.text, recommendedMax: 140 }],
});

describe('registry', () => {
  it('ships the four built-in blocks in order', () => {
    expect(defaultRegistry.types).toEqual(['hero', 'text', 'cards', 'callout']);
  });

  it('adds custom blocks without changing the default registry', () => {
    const registry = defaultRegistry.with(quoteBlock);
    expect(registry.types).toContain('quote');
    expect(defaultRegistry.has('quote')).toBe(false);

    const doc = { version: 2, blocks: [{ type: 'quote', id: 'q', text: 'Hello' }] };
    expect(validateDocument(doc, { registry }).ok).toBe(true);
    expect(validateDocument(doc).blocks[0]!.status).toBe('unknown');
  });

  it('runs editorial checks for custom blocks', () => {
    const registry = defaultRegistry.with(quoteBlock);
    const r = validateDocument({ version: 2, blocks: [{ type: 'quote', id: 'q', text: 'x '.repeat(80) }] }, { registry });
    expect(r.diagnostics.map((d) => d.code)).toEqual(['content/over-recommended-length']);
  });

  it('refuses duplicate types unless replace is set', () => {
    expect(() => defaultRegistry.with({ ...quoteBlock, type: 'hero' })).toThrow(/already registered/);
    expect(defaultRegistry.with({ ...quoteBlock, type: 'hero' }, { replace: true }).get('hero')!.label).toBe('Quote');
    expect(() => createRegistry([quoteBlock, quoteBlock])).toThrow(/twice/);
  });

  it('removes types with without()', () => {
    expect(defaultRegistry.without('cards').types).toEqual(['hero', 'text', 'callout']);
  });

  it('validates block type names', () => {
    expect(() => defineBlock({ ...quoteBlock, type: 'Big Quote' })).toThrow(/kebab-case/);
  });

  it('every built-in example is valid', () => {
    for (const def of defaultRegistry.list()) {
      const r = validateDocument({ version: 2, blocks: [{ type: def.type, id: 'x', ...(def.example as object) }] });
      expect(r.counts.error, def.type).toBe(0);
    }
  });
});
