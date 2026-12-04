import type { z } from 'zod';
import type { BlockDefinition } from './types.js';

/**
 * Declare a block. This is an identity function that exists for type
 * inference: `example`, `textFields` and `mediaFields` are typed from the
 * schema you pass.
 */
export function defineBlock<S extends z.ZodType>(definition: BlockDefinition<S>): BlockDefinition<S> {
  if (!/^[a-z][a-z0-9-]*$/.test(definition.type)) {
    throw new Error(`Block type "${definition.type}" must be lowercase kebab-case (a-z, 0-9, -).`);
  }
  return definition;
}
