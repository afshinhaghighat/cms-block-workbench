import type { z } from 'zod';

/** How serious a diagnostic is. `error` blocks rendering of that block, `warning` renders with a visible hint, `info` is purely informational. */
export type Severity = 'error' | 'warning' | 'info';

/**
 * Every diagnostic code the workbench can emit. Codes are part of the public
 * contract: they never change meaning between minor versions, so editors,
 * tests and CI can match on them.
 */
export type DiagnosticCode =
  | 'json/parse'
  | 'document/not-object'
  | 'document/missing-version'
  | 'document/unsupported-version'
  | 'document/migrated'
  | 'document/blocks-not-array'
  | 'document/empty'
  | 'block/not-object'
  | 'block/missing-type'
  | 'block/unknown-type'
  | 'block/duplicate-id'
  | 'block/missing-id'
  | 'field/required'
  | 'field/invalid-type'
  | 'field/invalid-option'
  | 'field/too-short'
  | 'field/too-long'
  | 'field/too-few'
  | 'field/too-many'
  | 'field/out-of-range'
  | 'field/invalid-format'
  | 'field/unknown-key'
  | 'field/invalid'
  | 'media/missing'
  | 'media/missing-alt'
  | 'media/insecure'
  | 'content/long-word'
  | 'content/over-recommended-length';

export interface Diagnostic {
  /** Stable machine-readable code. */
  code: DiagnosticCode;
  severity: Severity;
  /** Human-readable, editor-facing sentence. Deterministic for the same input. */
  message: string;
  /** Optional advice on how to fix it. */
  hint?: string;
  /** JSON path to the offending value, e.g. `blocks[2].items[0].title`. Empty string for the whole document. */
  path: string;
  /** Index of the block in `document.blocks`, when the diagnostic belongs to a block. */
  blockIndex?: number;
  /** 1-based line/column, only for `json/parse`. */
  line?: number;
  column?: number;
}

/** A media reference as stored in content. */
export interface MediaRef {
  src: string;
  alt?: string;
  width?: number;
  height?: number;
}

/** A text field a block wants checked for editorial stress (long words, length). */
export interface TextField {
  /** Path relative to the block, e.g. `title` or `items[1].body`. */
  path: string;
  value: string | undefined;
  /** Recommended maximum length in characters (warning above it, never an error). */
  recommendedMax?: number;
}

/** A media slot a block declares, so missing media can be reported and rendered with a fallback. */
export interface MediaField {
  path: string;
  value: MediaRef | undefined | null;
  /** When true, an absent value is reported as `media/missing`. */
  expected?: boolean;
}

export interface BlockDefinition<S extends z.ZodType = z.ZodType> {
  /** The value of the block's `type` field, e.g. `hero`. */
  type: string;
  /** Short label for pickers and fallbacks. */
  label: string;
  description?: string;
  /** Zod schema for the block, without `type` and `id` (those are handled by the document). */
  schema: S;
  /** A minimal valid example used by the workbench “insert block” action and docs. */
  example: z.input<S>;
  /** Text fields to check for long words and recommended lengths. */
  textFields?: (data: z.output<S>) => TextField[];
  /** Media slots to check for missing images and alt text. */
  mediaFields?: (data: z.output<S>) => MediaField[];
}

export type AnyBlockDefinition = BlockDefinition<z.ZodType>;

export type BlockStatus = 'valid' | 'warning' | 'invalid' | 'unknown';

export interface BlockResult<T = unknown> {
  index: number;
  /** `id` from the content, or a generated `block-<index>` when missing. */
  id: string;
  /** `type` from the content (may be unknown or missing). */
  type: string | undefined;
  status: BlockStatus;
  /** Parsed data when the block passed its schema. */
  data?: T;
  /** The raw block exactly as found in the document. */
  raw: unknown;
  definition?: AnyBlockDefinition;
  diagnostics: Diagnostic[];
}

export interface ContentDocument {
  version: number;
  title?: string;
  notes?: string;
  locale?: string;
  dir?: 'ltr' | 'rtl';
  blocks: unknown[];
}

export interface ValidationResult {
  /** True when there are no `error` diagnostics. */
  ok: boolean;
  /** The normalised (migrated) document, or undefined when the envelope could not be read. */
  document?: ContentDocument;
  blocks: BlockResult[];
  /** All diagnostics, sorted by block index, then path, then code. */
  diagnostics: Diagnostic[];
  counts: Record<Severity, number>;
}
