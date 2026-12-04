import { calloutBlock, cardsBlock, heroBlock, textBlock } from './blocks/index.js';
import { createRegistry } from './registry.js';
import type { AnyBlockDefinition } from './types.js';

/** The four built-in blocks: hero, text, cards and callout. */
export const builtInBlocks = [heroBlock, textBlock, cardsBlock, calloutBlock] as unknown as AnyBlockDefinition[];

export const defaultRegistry = createRegistry(builtInBlocks);
