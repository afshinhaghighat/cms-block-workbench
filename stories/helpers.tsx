import { BlockPage, type BlockPageProps } from '../src/react/index';

/** Storybook serves fixture media from /media, so relative paths resolve as-is. */
export const resolveMedia = (src: string) => (/^(https?:|data:|\/)/.test(src) ? src : `./${src}`);

export function Page(props: BlockPageProps) {
  return <BlockPage resolveMedia={resolveMedia} {...props} />;
}

export const doc = (blocks: unknown[], extra: Record<string, unknown> = {}) => ({ version: 2, locale: 'en-GB', ...extra, blocks });
