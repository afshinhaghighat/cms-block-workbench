import { describe, expect, it } from 'vitest';
import { CURRENT_VERSION, migrateDocument, validateDocument } from '../src/index.js';
import { getFixture } from '../src/fixtures.js';

describe('migrations', () => {
  it('upgrades the legacy v1 fixture to the current version', () => {
    const { document, from, to, applied } = migrateDocument(getFixture('legacy-landing')!.document as Record<string, unknown>);
    expect([from, to, applied.length]).toEqual([1, CURRENT_VERSION, 1]);
    const blocks = document.blocks as Record<string, unknown>[];
    expect(blocks[0]).toMatchObject({ id: 'hero-1', image: { src: 'media/press.svg', alt: 'A printing press' } });
    expect(blocks[0]).not.toHaveProperty('imageAlt');
    expect(blocks[1]).toMatchObject({ id: 'callout-2', tone: 'info' });
    expect(blocks[1]).not.toHaveProperty('variant');
    expect((blocks[2]!.items as unknown[])[0]).toEqual({ title: 'Archive', image: { src: 'media/city.svg', alt: 'City at night' }, href: '/archive' });
  });

  it('does not mutate the input', () => {
    const input = structuredClone(getFixture('legacy-landing')!.document) as Record<string, unknown>;
    const snapshot = JSON.stringify(input);
    migrateDocument(input);
    expect(JSON.stringify(input)).toBe(snapshot);
  });

  it('leaves current documents untouched', () => {
    const doc = { version: CURRENT_VERSION, blocks: [] };
    expect(migrateDocument(doc).document).toBe(doc);
  });

  it('maps v1 callout variants to tones and keeps unknown variants for the validator', () => {
    const r = validateDocument({ version: 1, blocks: [{ type: 'callout', title: 'x', variant: 'error' }, { type: 'callout', title: 'y', variant: 'shout' }] });
    expect(r.blocks[0]!.data).toMatchObject({ tone: 'danger' });
    expect(r.blocks[1]!.diagnostics.map((d) => d.code)).toEqual(['field/invalid-option']);
  });

  it('throws for versions newer than the release', () => {
    expect(() => migrateDocument({ version: CURRENT_VERSION + 1 })).toThrow(/newer/);
  });
});
