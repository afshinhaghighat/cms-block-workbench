import { createContext, useContext } from 'react';

export interface RenderContextValue {
  /** `editor` shows fallbacks and diagnostics; `published` silently drops broken blocks. */
  mode: 'editor' | 'published';
  /** Rewrite media URLs, e.g. to add a base path or an image CDN. */
  resolveMedia: (src: string) => string;
  /** Document locale, used for `lang` and hyphenation. */
  locale?: string;
}

export const RenderContext = createContext<RenderContextValue>({ mode: 'editor', resolveMedia: (s) => s });

export const useRenderContext = () => useContext(RenderContext);
