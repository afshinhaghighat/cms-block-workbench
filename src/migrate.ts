/** The document format version this release reads and writes. */
export const CURRENT_VERSION = 2;

type Json = Record<string, unknown>;

export interface Migration {
  from: number;
  to: number;
  /** One-line summary shown in `document/migrated` diagnostics. */
  summary: string;
  up: (doc: Json) => Json;
}

const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);

function imageFromString(value: unknown, alt: unknown): unknown {
  if (typeof value !== 'string') return value;
  return { src: value, ...(typeof alt === 'string' ? { alt } : {}) };
}

const TONE_FROM_VARIANT: Record<string, string> = { note: 'info', tip: 'success', caution: 'warning', error: 'danger' };

/**
 * Version 1 stored images as plain URL strings with a sibling `imageAlt`,
 * named callout tones `variant`, and had no block ids.
 */
const v1ToV2: Migration = {
  from: 1,
  to: 2,
  summary: 'image strings became { src, alt } objects, callout "variant" became "tone", blocks gained ids',
  up(doc) {
    const blocks = doc.blocks;
    return {
      ...doc,
      version: 2,
      blocks: Array.isArray(blocks)
        ? blocks.map((block, index) => {
            if (!isObject(block)) return block;
            const next: Json = { ...block };
            if (next.id === undefined && typeof next.type === 'string') next.id = `${next.type}-${index + 1}`;
            if ('image' in next) {
              next.image = imageFromString(next.image, next.imageAlt);
              delete next.imageAlt;
            }
            if (Array.isArray(next.items)) {
              next.items = next.items.map((item) => {
                if (!isObject(item) || !('image' in item)) return item;
                const { imageAlt, ...rest } = item;
                return { ...rest, image: imageFromString(item.image, imageAlt) };
              });
            }
            if (next.type === 'callout' && 'variant' in next) {
              const variant = String(next.variant);
              next.tone = TONE_FROM_VARIANT[variant] ?? variant;
              delete next.variant;
            }
            return next;
          })
        : blocks,
    };
  },
};

export const migrations: readonly Migration[] = [v1ToV2];

export interface MigrationOutcome {
  document: Json;
  from: number;
  to: number;
  applied: Migration[];
}

/**
 * Upgrade a document envelope to {@link CURRENT_VERSION}. Documents already at
 * the current version are returned unchanged. Throws for versions that are
 * newer than this release or have no migration path.
 */
export function migrateDocument(doc: Json): MigrationOutcome {
  const from = Number(doc.version);
  if (!Number.isInteger(from) || from < 1) throw new Error(`Unsupported document version: ${String(doc.version)}`);
  if (from > CURRENT_VERSION) throw new Error(`Document version ${from} is newer than this release (${CURRENT_VERSION}).`);
  let current = doc;
  let version = from;
  const applied: Migration[] = [];
  while (version < CURRENT_VERSION) {
    const step = migrations.find((m) => m.from === version);
    if (!step) throw new Error(`No migration from version ${version}.`);
    current = step.up(current);
    applied.push(step);
    version = step.to;
  }
  return { document: current, from, to: version, applied };
}
