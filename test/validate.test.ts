import { describe, expect, it } from 'vitest';
import { validateDocument } from '../src/index.js';
import { fixtures, getFixture } from '../src/fixtures.js';

const codes = (input: unknown) => validateDocument(input).diagnostics.map((d) => `${d.code} @ ${d.path || d.line + ':' + d.column}`);

describe('seeded fixtures', () => {
  it.each(fixtures.map((f) => [f.slug, f] as const))('%s produces stable diagnostics', (_slug, fixture) => {
    const result = validateDocument(fixture.document);
    expect({
      ok: result.ok,
      counts: result.counts,
      statuses: result.blocks.map((b) => `${b.type ?? '∅'}:${b.status}`),
      diagnostics: result.diagnostics,
    }).toMatchSnapshot();
  });

  it('is deterministic: same input, same output', () => {
    for (const f of fixtures) {
      expect(JSON.stringify(validateDocument(f.document).diagnostics)).toBe(JSON.stringify(validateDocument(structuredClone(f.document)).diagnostics));
    }
  });

  it('the baseline fixtures are clean', () => {
    expect(validateDocument(getFixture('editorial-landing')!.document).diagnostics).toEqual([]);
    expect(validateDocument(getFixture('minimal')!.document).diagnostics).toEqual([]);
    expect(validateDocument(getFixture('rtl-arabic')!.document).diagnostics).toEqual([]);
  });
});

describe('acceptance: long German title and missing image', () => {
  const result = validateDocument(getFixture('long-german-title')!.document);

  it('still validates (warnings only) so the layout renders immediately', () => {
    expect(result.ok).toBe(true);
    expect(result.blocks.every((b) => b.status === 'warning')).toBe(true);
  });

  it('flags the compound words and the empty hero image', () => {
    const list = codes(getFixture('long-german-title')!.document);
    expect(list).toContain('content/long-word @ blocks[0].title');
    expect(list).toContain('media/missing @ blocks[0].image');
    expect(list).toContain('media/missing @ blocks[2].items[1].image');
  });
});

describe('acceptance: unknown blocks next to valid ones', () => {
  const result = validateDocument(getFixture('unknown-block')!.document);

  it('marks only the unknown blocks as unknown', () => {
    expect(result.blocks.map((b) => b.status)).toEqual(['valid', 'unknown', 'valid', 'unknown', 'unknown', 'valid']);
  });

  it('suggests the closest registered type for typos', () => {
    const typo = result.blocks[3]!.diagnostics[0]!;
    expect(typo.code).toBe('block/unknown-type');
    expect(typo.hint).toBe('Did you mean “callout”?');
  });

  it('keeps valid neighbours parsed with defaults applied', () => {
    expect(result.blocks[2]!.data).toMatchObject({ heading: 'What changed', width: 'narrow', dropCap: false });
  });
});

describe('document envelope', () => {
  it('reports JSON syntax errors with line and column', () => {
    const r = validateDocument('{\n  "version": 2,\n  "blocks": [\n    { "type": "text", "body": "x" },\n  ]\n}');
    expect(r.ok).toBe(false);
    expect(r.diagnostics[0]).toMatchObject({ code: 'json/parse', line: 5, column: 3 });
    expect(r.diagnostics[0]!.message).toContain('trailing comma');
  });

  it.each([
    ['[]', 'document/not-object'],
    ['null', 'document/not-object'],
    ['{"blocks":[]}', 'document/missing-version'],
    ['{"version":3,"blocks":[]}', 'document/unsupported-version'],
    ['{"version":0,"blocks":[]}', 'document/unsupported-version'],
    ['{"version":2}', 'document/blocks-not-array'],
    ['{"version":2,"blocks":{}}', 'document/blocks-not-array'],
    ['{"version":2,"blocks":[]}', 'document/empty'],
  ])('%s → %s', (input, code) => {
    expect(validateDocument(input).diagnostics.map((d) => d.code)).toEqual([code]);
  });

  it('accepts parsed objects as well as strings', () => {
    expect(validateDocument({ version: 2, blocks: [{ type: 'text', id: 'a', body: 'Hi' }] }).ok).toBe(true);
  });

  it('flags a bad dir value without failing the blocks', () => {
    const r = validateDocument({ version: 2, dir: 'up', blocks: [{ type: 'text', id: 'a', body: 'Hi' }] });
    expect(r.diagnostics.map((d) => d.code)).toEqual(['field/invalid-option']);
    expect(r.blocks[0]!.status).toBe('valid');
  });
});

describe('blocks', () => {
  it('generates positional ids and notes it', () => {
    const r = validateDocument({ version: 2, blocks: [{ type: 'text', body: 'Hi' }] });
    expect(r.blocks[0]!.id).toBe('block-0');
    expect(r.diagnostics[0]!.code).toBe('block/missing-id');
    expect(r.blocks[0]!.status).toBe('valid');
  });

  it('de-duplicates ids so React keys never collide', () => {
    const r = validateDocument({ version: 2, blocks: [{ type: 'text', id: 'a', body: 'x' }, { type: 'text', id: 'a', body: 'y' }] });
    expect(r.blocks.map((b) => b.id)).toEqual(['a', 'a~1']);
    expect(r.blocks[1]!.diagnostics[0]!.code).toBe('block/duplicate-id');
  });

  it('maps schema problems to editor-facing codes', () => {
    expect(codes(getFixture('malformed-content')!.document)).toEqual([
      'field/invalid-option @ blocks[0].align',
      'field/invalid-format @ blocks[0].cta.href',
      'field/invalid-type @ blocks[0].lede',
      'field/too-short @ blocks[0].title',
      'field/unknown-key @ blocks[1].dropcap',
      'field/invalid-option @ blocks[2].columns',
      'field/too-few @ blocks[2].items',
      'block/duplicate-id @ blocks[3].id',
      'field/invalid-option @ blocks[3].tone',
      'block/not-object @ blocks[4]',
    ]);
  });

  it('reports missing required fields as field/required', () => {
    const r = validateDocument({ version: 2, blocks: [{ type: 'callout', id: 'c' }] });
    expect(r.diagnostics[0]).toMatchObject({ code: 'field/required', path: 'blocks[0].title', message: '“title” is required.' });
  });

  it('reports over-limit text with the actual length', () => {
    const r = validateDocument({ version: 2, blocks: [{ type: 'callout', id: 'c', title: 'x'.repeat(130) }] });
    expect(r.diagnostics.map((d) => d.code)).toContain('field/too-long');
    expect(r.diagnostics.find((d) => d.code === 'field/too-long')!.message).toBe('“title” has 130 characters; the limit is 120.');
  });

  it('can disable editorial checks', () => {
    const doc = getFixture('long-german-title')!.document;
    const r = validateDocument(doc, { longWordThreshold: 0, checkRecommendedLength: false });
    expect(new Set(r.diagnostics.map((d) => d.code))).toEqual(new Set(['media/missing']));
  });

  it('ignores URLs and respects soft hyphens in the long-word check', () => {
    const r = validateDocument({
      version: 2,
      blocks: [{ type: 'text', id: 't', body: 'See https://example.com/a-very-long-path-that-goes-on-and-on and Donau­dampf­schiff­fahrts­gesellschaft.' }],
    });
    expect(r.diagnostics).toEqual([]);
  });

  it('treats alt="" as decorative but a missing alt as a warning', () => {
    const r = validateDocument({
      version: 2,
      blocks: [
        { type: 'hero', id: 'a', title: 'A', image: { src: 'a.png', alt: '' } },
        { type: 'hero', id: 'b', title: 'B', image: { src: 'b.png' } },
      ],
    });
    expect(r.diagnostics.map((d) => `${d.code} @ ${d.path}`)).toEqual(['media/missing-alt @ blocks[1].image.alt']);
  });

  it('does not expect images on cards with withImages: false', () => {
    const r = validateDocument({ version: 2, blocks: [{ type: 'cards', id: 'c', withImages: false, items: [{ title: 'A' }] }] });
    expect(r.diagnostics).toEqual([]);
  });
});
