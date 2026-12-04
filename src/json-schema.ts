import { z } from 'zod';
import { defaultRegistry } from './default-registry.js';
import { CURRENT_VERSION } from './migrate.js';
import type { BlockRegistry } from './registry.js';

/**
 * Build a JSON Schema (draft 2020-12) for documents that use the blocks in
 * `registry`. Point a fixture's `"$schema"` at the generated file to get
 * autocompletion and inline errors in VS Code and other editors.
 */
export function toDocumentJsonSchema(registry: BlockRegistry = defaultRegistry): Record<string, unknown> {
  const variants = registry.list().map((def) => {
    const base = z.object({ type: z.literal(def.type), id: z.string().min(1).optional() });
    const block = def.schema instanceof z.ZodObject ? base.extend(def.schema.shape) : z.intersection(base, def.schema);
    return block.meta({ title: def.label, ...(def.description ? { description: def.description } : {}) });
  });
  const blocks = variants.length === 1 ? variants[0]! : z.union(variants as unknown as [z.ZodType, z.ZodType, ...z.ZodType[]]);
  const document = z.object({
    $schema: z.string().optional(),
    version: z.literal(CURRENT_VERSION),
    title: z.string().optional(),
    notes: z.string().optional(),
    locale: z.string().optional().meta({ description: 'BCP 47 language tag, used for lang and hyphenation.' }),
    dir: z.enum(['ltr', 'rtl']).optional(),
    blocks: z.array(blocks),
  });
  return {
    ...z.toJSONSchema(document, { io: 'input', unrepresentable: 'any' }),
    title: 'CMS Block Workbench document',
    $id: 'https://afshinhaghighat.github.io/cms-block-workbench/document.schema.json',
  };
}

/** JSON Schema for a single block's content fields (without `type` and `id`). */
export function toBlockJsonSchema(type: string, registry: BlockRegistry = defaultRegistry): Record<string, unknown> | undefined {
  const def = registry.get(type);
  return def ? z.toJSONSchema(def.schema, { io: 'input', unrepresentable: 'any' }) : undefined;
}
