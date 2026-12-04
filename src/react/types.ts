import type { ComponentType } from 'react';
import type { BlockResult } from '../types.js';

export interface BlockComponentProps<T = unknown> {
  /** Parsed, defaulted block data. */
  data: T;
  /** The validation result for this block (id, index, diagnostics). */
  block: BlockResult<T>;
}

export type BlockComponent<T = any> = ComponentType<BlockComponentProps<T>>;

/** Map of block `type` → React component. */
export type BlockComponents = Record<string, BlockComponent>;
