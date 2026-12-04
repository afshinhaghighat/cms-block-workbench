import legacyLanding from '../fixtures/v1/legacy-landing.json';
import editorialLanding from '../fixtures/v2/editorial-landing.json';
import longGermanTitle from '../fixtures/v2/long-german-title.json';
import malformedContent from '../fixtures/v2/malformed-content.json';
import minimal from '../fixtures/v2/minimal.json';
import missingMedia from '../fixtures/v2/missing-media.json';
import rtlArabic from '../fixtures/v2/rtl-arabic.json';
import unknownBlock from '../fixtures/v2/unknown-block.json';

export interface Fixture {
  /** File name without extension, e.g. `long-german-title`. */
  slug: string;
  /** Format version folder the fixture lives in. */
  version: number;
  title: string;
  notes: string;
  /** What the fixture stresses, for grouping in pickers. */
  kind: 'baseline' | 'stress' | 'broken' | 'legacy';
  document: unknown;
}

const make = (slug: string, version: number, kind: Fixture['kind'], document: { title?: string; notes?: string }): Fixture => ({
  slug,
  version,
  kind,
  title: document.title ?? slug,
  notes: document.notes ?? '',
  document,
});

/** The seeded fixtures shipped with the package, in display order. */
export const fixtures: readonly Fixture[] = [
  make('editorial-landing', 2, 'baseline', editorialLanding),
  make('long-german-title', 2, 'stress', longGermanTitle),
  make('missing-media', 2, 'stress', missingMedia),
  make('rtl-arabic', 2, 'stress', rtlArabic),
  make('minimal', 2, 'baseline', minimal),
  make('unknown-block', 2, 'broken', unknownBlock),
  make('malformed-content', 2, 'broken', malformedContent),
  make('legacy-landing', 1, 'legacy', legacyLanding),
];

export function getFixture(slug: string): Fixture | undefined {
  return fixtures.find((f) => f.slug === slug);
}
