import type { z } from 'zod';
import { formatPath, getAtPath, joinPath } from './path.js';
import type { Diagnostic, DiagnosticCode, Severity } from './types.js';

/** Catalogue of every code with its default severity and a one-line description (used by docs and the demo). */
export const DIAGNOSTIC_CODES: Record<DiagnosticCode, { severity: Severity; summary: string }> = {
  'json/parse': { severity: 'error', summary: 'The text is not valid JSON.' },
  'document/not-object': { severity: 'error', summary: 'The document must be a JSON object.' },
  'document/missing-version': { severity: 'error', summary: 'The document has no numeric "version".' },
  'document/unsupported-version': { severity: 'error', summary: 'The version is newer than this release or has no migration.' },
  'document/migrated': { severity: 'info', summary: 'An older document was upgraded in memory before validation.' },
  'document/blocks-not-array': { severity: 'error', summary: '"blocks" is missing or not an array.' },
  'document/empty': { severity: 'warning', summary: 'The document has no blocks.' },
  'block/not-object': { severity: 'error', summary: 'A block entry is not an object.' },
  'block/missing-type': { severity: 'error', summary: 'A block has no "type".' },
  'block/unknown-type': { severity: 'error', summary: 'No block with this type is registered.' },
  'block/duplicate-id': { severity: 'warning', summary: 'Two blocks share an id, so anchors and keys collide.' },
  'block/missing-id': { severity: 'info', summary: 'A block has no id; a positional id was generated.' },
  'field/required': { severity: 'error', summary: 'A required field is missing.' },
  'field/invalid-type': { severity: 'error', summary: 'A field has the wrong type (e.g. text instead of a number).' },
  'field/invalid-option': { severity: 'error', summary: 'A field is not one of the allowed options.' },
  'field/too-short': { severity: 'error', summary: 'Text is shorter than the schema allows (often empty).' },
  'field/too-long': { severity: 'error', summary: 'Text is longer than the schema allows.' },
  'field/too-few': { severity: 'error', summary: 'A list has fewer items than required.' },
  'field/too-many': { severity: 'error', summary: 'A list has more items than allowed.' },
  'field/out-of-range': { severity: 'error', summary: 'A number is outside the allowed range.' },
  'field/invalid-format': { severity: 'error', summary: 'A value does not match the expected format (e.g. a URL).' },
  'field/unknown-key': { severity: 'warning', summary: 'A field is not part of the block and will be ignored.' },
  'field/invalid': { severity: 'error', summary: 'A field failed validation.' },
  'media/missing': { severity: 'warning', summary: 'An image slot is empty; a placeholder is rendered.' },
  'media/missing-alt': { severity: 'warning', summary: 'An image has no alt text.' },
  'media/insecure': { severity: 'warning', summary: 'An image is served over plain http.' },
  'content/long-word': { severity: 'warning', summary: 'A single word is long enough to overflow narrow screens.' },
  'content/over-recommended-length': { severity: 'warning', summary: 'Text is longer than the design recommends.' },
};

export function diagnostic(code: DiagnosticCode, fields: Omit<Diagnostic, 'code' | 'severity'> & { severity?: Severity }): Diagnostic {
  const { severity, ...rest } = fields;
  return { code, severity: severity ?? DIAGNOSTIC_CODES[code].severity, ...rest };
}

const describe = (v: unknown): string => {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'a list';
  if (typeof v === 'string') return v === '' ? 'empty text' : 'text';
  if (typeof v === 'number') return Number.isNaN(v) ? 'NaN' : 'a number';
  if (typeof v === 'boolean') return 'true/false';
  if (typeof v === 'object') return 'an object';
  return typeof v;
};

const EXPECTED: Record<string, string> = {
  string: 'text',
  number: 'a number',
  int: 'a whole number',
  boolean: 'true or false',
  object: 'an object',
  array: 'a list',
};

/**
 * Translate one Zod issue into an editor-facing diagnostic. Messages are
 * written for content editors, not developers, and never include Zod's own
 * wording, so they stay stable across Zod releases.
 */
export function fromZodIssue(issue: z.core.$ZodIssue, input: unknown, basePath: string, blockIndex?: number): Diagnostic[] {
  const rel = formatPath(issue.path);
  const path = joinPath(basePath, rel);
  const field = rel || 'block';
  const actual = getAtPath(input, rel);
  const at = { path, ...(blockIndex === undefined ? {} : { blockIndex }) };

  switch (issue.code) {
    case 'invalid_type': {
      if (actual === undefined) {
        return [diagnostic('field/required', { ...at, message: `“${field}” is required.`, hint: `Add ${EXPECTED[issue.expected] ?? issue.expected} for “${field}”.` })];
      }
      return [
        diagnostic('field/invalid-type', {
          ...at,
          message: `“${field}” should be ${EXPECTED[issue.expected] ?? issue.expected}, but is ${describe(actual)}.`,
        }),
      ];
    }
    case 'invalid_value':
      return [
        diagnostic('field/invalid-option', {
          ...at,
          message: `“${field}” is ${JSON.stringify(actual)}, which is not an allowed option.`,
          hint: `Use one of: ${issue.values.map((v) => JSON.stringify(v)).join(', ')}.`,
        }),
      ];
    case 'invalid_union': {
      // Literal unions (e.g. columns: 2 | 3 | 4) read best as an option list.
      const options = issue.errors.flatMap((branch) => branch.flatMap((i) => (i.code === 'invalid_value' ? i.values : [])));
      if (options.length === issue.errors.length && options.length > 0) {
        return [
          diagnostic('field/invalid-option', {
            ...at,
            message: `“${field}” is ${JSON.stringify(actual)}, which is not an allowed option.`,
            hint: `Use one of: ${options.map((v) => JSON.stringify(v)).join(', ')}.`,
          }),
        ];
      }
      return [diagnostic('field/invalid', { ...at, message: `“${field}” does not match any allowed shape.` })];
    }
    case 'too_small': {
      const min = Number(issue.minimum);
      if (issue.origin === 'string') {
        return [
          diagnostic('field/too-short', {
            ...at,
            message: min <= 1 ? `“${field}” is empty.` : `“${field}” needs at least ${min} characters.`,
            hint: min <= 1 ? `Write some text or remove the field if it is optional.` : undefined,
          }),
        ];
      }
      if (issue.origin === 'array') {
        return [diagnostic('field/too-few', { ...at, message: `“${field}” needs at least ${min} item${min === 1 ? '' : 's'}.` })];
      }
      return [diagnostic('field/out-of-range', { ...at, message: `“${field}” must be at least ${min}.` })];
    }
    case 'too_big': {
      const max = Number(issue.maximum);
      if (issue.origin === 'string') {
        const len = typeof actual === 'string' ? [...actual].length : undefined;
        return [
          diagnostic('field/too-long', {
            ...at,
            message: `“${field}” has ${len ?? 'too many'} characters; the limit is ${max}.`,
            hint: 'Shorten the text; the layout is not designed for more.',
          }),
        ];
      }
      if (issue.origin === 'array') {
        return [diagnostic('field/too-many', { ...at, message: `“${field}” can hold at most ${max} items.` })];
      }
      return [diagnostic('field/out-of-range', { ...at, message: `“${field}” must be at most ${max}.` })];
    }
    case 'unrecognized_keys':
      return issue.keys.map((key) =>
        diagnostic('field/unknown-key', { ...at, path: joinPath(path, key), message: `“${key}” is not a field of this block and is ignored.` }),
      );
    case 'invalid_format':
      return [diagnostic('field/invalid-format', { ...at, message: `“${field}” is not a valid ${issue.format}.` })];
    case 'not_multiple_of':
      return [diagnostic('field/out-of-range', { ...at, message: `“${field}” must be a multiple of ${String(issue.divisor)}.` })];
    case 'custom':
      return [diagnostic('field/invalid-format', { ...at, message: `“${field}” ${issue.message}` })];
    default:
      return [diagnostic('field/invalid', { ...at, message: `“${field}” is invalid.` })];
  }
}

const SEVERITY_RANK: Record<Severity, number> = { error: 0, warning: 1, info: 2 };

/** Stable order: document-level first, then by block index, path, severity and code. */
export function sortDiagnostics(list: Diagnostic[]): Diagnostic[] {
  return [...list].sort((a, b) => {
    const ai = a.blockIndex ?? -1;
    const bi = b.blockIndex ?? -1;
    if (ai !== bi) return ai - bi;
    if (a.path !== b.path) return a.path < b.path ? -1 : 1;
    if (a.severity !== b.severity) return SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
    return a.code < b.code ? -1 : a.code > b.code ? 1 : 0;
  });
}

/** One line per diagnostic, e.g. `error   blocks[1].title  field/too-short  “title” is empty.` */
export function formatDiagnostics(list: Diagnostic[], options: { color?: boolean } = {}): string {
  const paint = (s: string, code: number) => (options.color ? `\u001b[${code}m${s}\u001b[0m` : s);
  const sevColor: Record<Severity, number> = { error: 31, warning: 33, info: 36 };
  return list
    .map((d) => {
      const where = d.line ? `${d.line}:${d.column}` : d.path || '(document)';
      const head = `${paint(d.severity.padEnd(7), sevColor[d.severity])} ${where.padEnd(24)} ${paint(d.code, 2)}`;
      return `${head}\n        ${d.message}${d.hint ? `\n        → ${d.hint}` : ''}`;
    })
    .join('\n');
}
