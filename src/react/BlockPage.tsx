import { useMemo, type CSSProperties, type ReactNode } from 'react';
import { defaultRegistry } from '../default-registry.js';
import type { BlockRegistry } from '../registry.js';
import type { BlockResult, ValidationResult } from '../types.js';
import { validateDocument, type ValidateOptions } from '../validate.js';
import { CalloutBlock } from './blocks/Callout.js';
import { CardsBlock } from './blocks/Cards.js';
import { HeroBlock } from './blocks/Hero.js';
import { TextBlock } from './blocks/Text.js';
import { RenderContext, type RenderContextValue } from './context.js';
import { BlockErrorBoundary, DiagnosticList, InvalidBlockFallback, UnknownBlockFallback } from './Fallbacks.js';
import type { BlockComponents } from './types.js';

/** Components for the four built-in blocks. Spread it to add your own: `{ ...defaultComponents, quote: QuoteBlock }`. */
export const defaultComponents: BlockComponents = {
  hero: HeroBlock,
  text: TextBlock,
  cards: CardsBlock,
  callout: CalloutBlock,
};

export interface BlockPageProps {
  /** A content document (object or JSON string). Ignored when `result` is given. */
  document?: unknown;
  /** A precomputed validation result, e.g. from the server or a shared editor state. */
  result?: ValidationResult;
  registry?: BlockRegistry;
  components?: BlockComponents;
  validateOptions?: Omit<ValidateOptions, 'registry'>;
  /** `editor` (default) shows fallbacks and inline warnings; `published` renders only valid blocks. */
  mode?: 'editor' | 'published';
  /** Rewrite media URLs, e.g. `(src) => import.meta.env.BASE_URL + src`. */
  resolveMedia?: (src: string) => string;
  /** Show warning chips under blocks that rendered with warnings (editor mode only). Default true. */
  inlineWarnings?: boolean;
  /** Called with a block index when an editor clicks a block or fallback. */
  onSelectBlock?: (index: number) => void;
  /** Index of the block to highlight. */
  selectedIndex?: number;
  className?: string;
  style?: CSSProperties;
}

/**
 * Validate and render a content document. Every block is rendered on its own:
 * unknown blocks, invalid content, missing media and component crashes each
 * get a fallback, and the blocks around them keep rendering.
 */
export function BlockPage({
  document,
  result: given,
  registry = defaultRegistry,
  components = defaultComponents,
  validateOptions,
  mode = 'editor',
  resolveMedia,
  inlineWarnings = true,
  onSelectBlock,
  selectedIndex,
  className,
  style,
}: BlockPageProps) {
  const result = useMemo(
    () => given ?? validateDocument(document, { ...validateOptions, registry }),
    [given, document, registry, validateOptions],
  );
  const doc = result.document;
  const context = useMemo<RenderContextValue>(
    () => ({ mode, resolveMedia: resolveMedia ?? ((s) => s), ...(doc?.locale ? { locale: doc.locale } : {}) }),
    [mode, resolveMedia, doc?.locale],
  );

  const docLevel = result.diagnostics.filter((d) => d.blockIndex === undefined);
  const classes = ['cbw-page', `cbw-page--${mode}`, className].filter(Boolean).join(' ');

  if (!doc) {
    return (
      <div className={classes} style={style} data-document-state="unreadable">
        {mode === 'editor' ? (
          <div className="cbw-fallback cbw-fallback--document" role="alert">
            <div className="cbw-fallback__head">
              <span className="cbw-fallback__badge">Document can’t be read</span>
            </div>
            <DiagnosticList diagnostics={docLevel} />
          </div>
        ) : null}
      </div>
    );
  }

  const renderBlock = (block: BlockResult): ReactNode => {
    if (block.status === 'unknown') return mode === 'editor' ? <UnknownBlockFallback block={block} /> : null;
    if (block.status === 'invalid' || block.data === undefined) return mode === 'editor' ? <InvalidBlockFallback block={block} /> : null;
    const Component = block.type ? components[block.type] : undefined;
    if (!Component) {
      return mode === 'editor' ? (
        <UnknownBlockFallback
          block={{
            ...block,
            diagnostics: [
              ...block.diagnostics,
              {
                code: 'block/unknown-type',
                severity: 'error',
                path: `blocks[${block.index}].type`,
                blockIndex: block.index,
                message: `“${block.type}” is registered but has no React component.`,
                hint: 'Pass it in the components prop.',
              },
            ],
          }}
        />
      ) : null;
    }
    const warnings = block.diagnostics.filter((d) => d.severity === 'warning');
    return (
      <BlockErrorBoundary block={block} mode={mode}>
        <Component data={block.data} block={block} />
        {mode === 'editor' && inlineWarnings && warnings.length > 0 && (
          <div className="cbw-inline-warnings">
            <DiagnosticList diagnostics={warnings} compact />
          </div>
        )}
      </BlockErrorBoundary>
    );
  };

  return (
    <RenderContext.Provider value={context}>
      <div className={classes} style={style} lang={doc.locale} dir={doc.dir} data-document-state={result.ok ? 'ok' : 'errors'}>
        {mode === 'editor' && docLevel.length > 0 && (
          <div className="cbw-doc-notes">
            <DiagnosticList diagnostics={docLevel} compact />
          </div>
        )}
        {result.blocks.map((block) => {
          const content = renderBlock(block);
          if (content === null) return null;
          return (
            <div
              key={`${block.id}-${block.index}`}
              className={`cbw-slot cbw-slot--${block.status}${selectedIndex === block.index ? ' cbw-slot--selected' : ''}`}
              data-block-index={block.index}
              data-block-type={block.type ?? ''}
              data-block-status={block.status}
              onClick={onSelectBlock ? () => onSelectBlock(block.index) : undefined}
            >
              {content}
            </div>
          );
        })}
      </div>
    </RenderContext.Provider>
  );
}
