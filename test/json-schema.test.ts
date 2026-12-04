import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { toBlockJsonSchema, toDocumentJsonSchema } from '../src/index.js';

describe('JSON Schema export', () => {
  const schema = toDocumentJsonSchema() as { properties: Record<string, any> };

  it('describes one variant per registered block', () => {
    const variants = schema.properties.blocks.items.anyOf as { title: string; properties: { type: { const: string } } }[];
    expect(variants.map((v) => v.properties.type.const)).toEqual(['hero', 'text', 'cards', 'callout']);
    expect(variants.map((v) => v.title)).toEqual(['Hero', 'Text', 'Cards', 'Callout']);
  });

  it('pins the current document version', () => {
    expect(schema.properties.version.const).toBe(2);
  });

  it('matches the committed schema file (run `npm run schema` after changing blocks)', () => {
    const committed = JSON.parse(readFileSync('schema/document.schema.json', 'utf8'));
    expect(committed).toEqual(JSON.parse(JSON.stringify(schema)));
  });

  it('returns per-block schemas and undefined for unknown types', () => {
    expect((toBlockJsonSchema('callout') as any).properties.tone.enum).toEqual(['info', 'success', 'warning', 'danger']);
    expect(toBlockJsonSchema('nope')).toBeUndefined();
  });
});
