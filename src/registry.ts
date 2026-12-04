import type { AnyBlockDefinition, BlockDefinition } from './types.js';
import type { z } from 'zod';

/**
 * A set of block definitions keyed by `type`. Registries are immutable:
 * `with()` returns a new registry, so the shared default registry is never
 * changed by one page adding a custom block.
 */
export class BlockRegistry {
  readonly #blocks: ReadonlyMap<string, AnyBlockDefinition>;

  constructor(definitions: Iterable<AnyBlockDefinition> = []) {
    const map = new Map<string, AnyBlockDefinition>();
    for (const def of definitions) {
      if (map.has(def.type)) throw new Error(`Block type "${def.type}" is registered twice.`);
      map.set(def.type, def);
    }
    this.#blocks = map;
  }

  /** Return a new registry with these definitions added (or replaced when `replace` is true). */
  with<S extends z.ZodType>(definition: BlockDefinition<S> | BlockDefinition<S>[], options: { replace?: boolean } = {}): BlockRegistry {
    const list = (Array.isArray(definition) ? definition : [definition]) as AnyBlockDefinition[];
    const map = new Map(this.#blocks);
    for (const def of list) {
      if (map.has(def.type) && !options.replace) {
        throw new Error(`Block type "${def.type}" is already registered. Pass { replace: true } to override it.`);
      }
      map.set(def.type, def);
    }
    return new BlockRegistry(map.values());
  }

  /** Return a new registry without these types. */
  without(...types: string[]): BlockRegistry {
    return new BlockRegistry([...this.#blocks.values()].filter((d) => !types.includes(d.type)));
  }

  get(type: string): AnyBlockDefinition | undefined {
    return this.#blocks.get(type);
  }

  has(type: string): boolean {
    return this.#blocks.has(type);
  }

  /** Registered types in registration order. */
  get types(): string[] {
    return [...this.#blocks.keys()];
  }

  list(): AnyBlockDefinition[] {
    return [...this.#blocks.values()];
  }
}

export function createRegistry(definitions: Iterable<AnyBlockDefinition> = []): BlockRegistry {
  return new BlockRegistry(definitions);
}
