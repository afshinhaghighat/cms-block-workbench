import { z } from 'zod';
import { defaultRegistry } from './default-registry.js';
import { diagnostic, fromZodIssue, sortDiagnostics } from './diagnostics.js';
import { CURRENT_VERSION, migrateDocument } from './migrate.js';
import { locateJsonProblem } from './json-locate.js';
import { joinPath } from './path.js';
import type { BlockRegistry } from './registry.js';
import { suggest } from './suggest.js';
import type { AnyBlockDefinition, BlockResult, ContentDocument, Diagnostic, Severity, ValidationResult } from './types.js';

export interface ValidateOptions {
  /** Which blocks are allowed. Defaults to the four built-in blocks. */
  registry?: BlockRegistry;
  /** Words longer than this (in characters) get `content/long-word`. Default 20. Set to 0 to disable. */
  longWordThreshold?: number;
  /** Report text above each field's `recommendedMax`. Default true. */
  checkRecommendedLength?: boolean;
}

const RESERVED = new Set(['type', 'id']);

const Envelope = z.object({
  version: z.number().int(),
  title: z.string().optional(),
  /** Free-form note about the fixture, ignored by renderers. */
  notes: z.string().optional(),
  locale: z.string().optional(),
  dir: z.enum(['ltr', 'rtl']).optional(),
  blocks: z.array(z.unknown()),
});

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

const WORD_SPLIT = /[\s­​/\-–—]+/u;

function longWords(text: string, threshold: number): string[] {
  const found = new Set<string>();
  for (const raw of text.split(WORD_SPLIT)) {
    const word = raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
    if (/^(https?:|mailto:|www\.)/i.test(raw)) continue;
    if ([...word].length > threshold) found.add(word);
  }
  return [...found];
}

function checkBlock(
  def: AnyBlockDefinition,
  raw: Record<string, unknown>,
  index: number,
  options: Required<Omit<ValidateOptions, 'registry'>>,
): { data?: unknown; diagnostics: Diagnostic[] } {
  const base = `blocks[${index}]`;
  const content: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) if (!RESERVED.has(k)) content[k] = v;

  const diagnostics: Diagnostic[] = [];
  const parsed = def.schema.safeParse(content);

  // Unknown top-level keys are warnings with a "did you mean" hint, never errors.
  if (def.schema instanceof z.ZodObject) {
    const known = Object.keys(def.schema.shape);
    for (const key of Object.keys(content)) {
      if (known.includes(key)) continue;
      const near = suggest(key, known);
      diagnostics.push(
        diagnostic('field/unknown-key', {
          path: joinPath(base, key),
          blockIndex: index,
          message: `“${key}” is not a field of ${def.label.toLowerCase()} blocks and is ignored.`,
          hint: near ? `Did you mean “${near}”?` : `Known fields: ${known.join(', ')}.`,
        }),
      );
    }
  }

  if (!parsed.success) {
    for (const issue of parsed.error.issues) diagnostics.push(...fromZodIssue(issue, content, base, index));
    return { diagnostics };
  }

  const data = parsed.data;
  if (options.longWordThreshold > 0 || options.checkRecommendedLength) {
    for (const field of def.textFields?.(data as never) ?? []) {
      if (!field.value) continue;
      const path = joinPath(base, field.path);
      if (options.longWordThreshold > 0) {
        for (const word of longWords(field.value, options.longWordThreshold)) {
          diagnostics.push(
            diagnostic('content/long-word', {
              path,
              blockIndex: index,
              message: `“${word}” (${[...word].length} characters) can overflow narrow screens.`,
              hint: 'Add a soft hyphen (\\u00AD or &shy;) where it may break. The renderer also hyphenates by document locale.',
            }),
          );
        }
      }
      const length = [...field.value].length;
      if (options.checkRecommendedLength && field.recommendedMax && length > field.recommendedMax) {
        diagnostics.push(
          diagnostic('content/over-recommended-length', {
            path,
            blockIndex: index,
            message: `“${field.path}” has ${length} characters; the design is tuned for ${field.recommendedMax} or fewer.`,
            hint: 'It will still render. Check the preview at mobile width.',
          }),
        );
      }
    }
  }

  for (const slot of def.mediaFields?.(data as never) ?? []) {
    const path = joinPath(base, slot.path);
    const value = slot.value;
    if (!value || !value.src.trim()) {
      if (slot.expected) {
        diagnostics.push(
          diagnostic('media/missing', {
            path,
            blockIndex: index,
            message: `“${slot.path}” has no image yet, so a placeholder is shown.`,
            hint: 'Choose an image, or remove the slot if the layout should go without one.',
          }),
        );
      }
      continue;
    }
    if (value.alt === undefined) {
      diagnostics.push(
        diagnostic('media/missing-alt', {
          path: joinPath(path, 'alt'),
          blockIndex: index,
          message: `The image in “${slot.path}” has no alt text.`,
          hint: 'Describe the image for screen readers, or set alt to "" if it is purely decorative.',
        }),
      );
    }
    if (/^http:\/\//i.test(value.src)) {
      diagnostics.push(
        diagnostic('media/insecure', {
          path: joinPath(path, 'src'),
          blockIndex: index,
          message: `The image in “${slot.path}” is served over http and may be blocked on https pages.`,
        }),
      );
    }
  }

  return { data, diagnostics };
}

function statusOf(diagnostics: Diagnostic[], known: boolean): BlockResult['status'] {
  if (!known) return 'unknown';
  if (diagnostics.some((d) => d.severity === 'error')) return 'invalid';
  if (diagnostics.some((d) => d.severity === 'warning')) return 'warning';
  return 'valid';
}

function finish(document: ContentDocument | undefined, blocks: BlockResult[], extra: Diagnostic[]): ValidationResult {
  const diagnostics = sortDiagnostics([...extra, ...blocks.flatMap((b) => b.diagnostics)]);
  const counts: Record<Severity, number> = { error: 0, warning: 0, info: 0 };
  for (const d of diagnostics) counts[d.severity]++;
  return { ok: counts.error === 0, document, blocks, diagnostics, counts };
}

/**
 * Validate a content document. Accepts a JSON string or an already parsed
 * value, migrates older versions, and validates every block independently,
 * so one broken block never hides the others.
 */
export function validateDocument(input: unknown, options: ValidateOptions = {}): ValidationResult {
  const registry = options.registry ?? defaultRegistry;
  const opts = {
    longWordThreshold: options.longWordThreshold ?? 20,
    checkRecommendedLength: options.checkRecommendedLength ?? true,
  };
  const docDiagnostics: Diagnostic[] = [];

  let value = input;
  if (typeof input === 'string') {
    try {
      value = JSON.parse(input);
    } catch {
      const found = locateJsonProblem(input) ?? { line: 1, column: 1, problem: 'the text is not valid JSON' };
      const { line, column } = found;
      return finish(undefined, [], [
        diagnostic('json/parse', {
          path: '',
          line,
          column,
          message: `The JSON could not be read at line ${line}, column ${column}: ${found.problem}.`,
          hint: 'Check for a trailing comma, a missing quote or an unclosed bracket near that position.',
        }),
      ]);
    }
  }

  if (!isObject(value)) {
    return finish(undefined, [], [diagnostic('document/not-object', { path: '', message: 'The document must be a JSON object with "version" and "blocks".' })]);
  }

  if (typeof value.version !== 'number') {
    return finish(undefined, [], [
      diagnostic('document/missing-version', {
        path: 'version',
        message: 'The document has no numeric "version".',
        hint: `Add "version": ${CURRENT_VERSION} at the top level.`,
      }),
    ]);
  }

  let doc: Record<string, unknown> = value;
  if (value.version !== CURRENT_VERSION) {
    try {
      const outcome = migrateDocument(value);
      doc = outcome.document;
      docDiagnostics.push(
        diagnostic('document/migrated', {
          path: 'version',
          message: `Upgraded from version ${outcome.from} to ${outcome.to}: ${outcome.applied.map((m) => m.summary).join('; ')}.`,
          hint: 'Save the migrated JSON to make the upgrade permanent.',
        }),
      );
    } catch {
      return finish(undefined, [], [
        diagnostic('document/unsupported-version', {
          path: 'version',
          message: `Version ${String(value.version)} cannot be read by this release (current version is ${CURRENT_VERSION}).`,
          hint: value.version > CURRENT_VERSION ? 'Upgrade the workbench package.' : `Set "version" to ${CURRENT_VERSION}.`,
        }),
      ]);
    }
  }

  if (!Array.isArray(doc.blocks)) {
    return finish(undefined, [], [
      ...docDiagnostics,
      diagnostic('document/blocks-not-array', { path: 'blocks', message: '"blocks" must be a list of blocks.', hint: 'Use "blocks": [] for an empty page.' }),
    ]);
  }

  const envelope = Envelope.safeParse(doc);
  if (!envelope.success) {
    for (const issue of envelope.error.issues) docDiagnostics.push(...fromZodIssue(issue, doc, ''));
  }
  const document: ContentDocument = {
    version: CURRENT_VERSION,
    blocks: doc.blocks,
    ...(typeof doc.title === 'string' ? { title: doc.title } : {}),
    ...(typeof doc.notes === 'string' ? { notes: doc.notes } : {}),
    ...(typeof doc.locale === 'string' ? { locale: doc.locale } : {}),
    ...(doc.dir === 'rtl' || doc.dir === 'ltr' ? { dir: doc.dir } : {}),
  };

  if (doc.blocks.length === 0) {
    docDiagnostics.push(diagnostic('document/empty', { path: 'blocks', message: 'The page has no blocks yet.', hint: 'Insert a block to see a preview.' }));
  }

  const seen = new Map<string, number>();
  const blocks = doc.blocks.map((raw, index): BlockResult => {
    const base = `blocks[${index}]`;
    if (!isObject(raw)) {
      return {
        index,
        id: `block-${index}`,
        type: undefined,
        status: 'invalid',
        raw,
        diagnostics: [diagnostic('block/not-object', { path: base, blockIndex: index, message: `Block ${index + 1} is ${raw === null ? 'null' : Array.isArray(raw) ? 'a list' : typeof raw === 'string' ? 'text' : `a ${typeof raw}`}, not an object.` })],
      };
    }

    const diagnostics: Diagnostic[] = [];
    let id = typeof raw.id === 'string' && raw.id.trim() ? raw.id : '';
    if (!id) {
      id = `block-${index}`;
      diagnostics.push(diagnostic('block/missing-id', { path: joinPath(base, 'id'), blockIndex: index, message: `Block ${index + 1} has no id; using “${id}”.`, hint: 'Stable ids keep anchors and analytics working when blocks move.' }));
    } else if (seen.has(id)) {
      diagnostics.push(
        diagnostic('block/duplicate-id', {
          path: joinPath(base, 'id'),
          blockIndex: index,
          message: `The id “${id}” is already used by block ${seen.get(id)! + 1}.`,
          hint: 'Ids must be unique on a page.',
        }),
      );
      id = `${id}~${index}`;
    }
    if (!seen.has(id)) seen.set(id, index);

    const type = typeof raw.type === 'string' ? raw.type : undefined;
    if (!type) {
      diagnostics.push(
        diagnostic('block/missing-type', {
          path: joinPath(base, 'type'),
          blockIndex: index,
          message: `Block ${index + 1} has no "type".`,
          hint: `Set "type" to one of: ${registry.types.join(', ')}.`,
        }),
      );
      return { index, id, type, status: 'unknown', raw, diagnostics };
    }

    const def = registry.get(type);
    if (!def) {
      const near = suggest(type, registry.types);
      diagnostics.push(
        diagnostic('block/unknown-type', {
          path: joinPath(base, 'type'),
          blockIndex: index,
          message: `There is no “${type}” block. It is skipped and the rest of the page still renders.`,
          hint: near ? `Did you mean “${near}”?` : `Available blocks: ${registry.types.join(', ')}.`,
        }),
      );
      return { index, id, type, status: 'unknown', raw, diagnostics };
    }

    const checked = checkBlock(def, raw, index, opts);
    diagnostics.push(...checked.diagnostics);
    return {
      index,
      id,
      type,
      status: statusOf(diagnostics, true),
      raw,
      definition: def,
      diagnostics: sortDiagnostics(diagnostics),
      ...(checked.data === undefined ? {} : { data: checked.data }),
    };
  });

  return finish(document, blocks, docDiagnostics);
}
