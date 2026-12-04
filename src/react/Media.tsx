import { useEffect, useState } from 'react';
import type { MediaValue } from '../blocks/shared.js';
import { useRenderContext } from './context.js';

export interface MediaFrameProps {
  media: MediaValue | null | undefined;
  /** Path of the slot in the document, shown on the placeholder in editor mode (e.g. `blocks[0].image`). */
  slot?: string;
  /** CSS aspect ratio for the frame, e.g. `16 / 9`. */
  ratio?: string;
  className?: string;
  /** Load eagerly (first screen) or lazily. */
  priority?: boolean;
}

/**
 * An image with visible fallbacks. Empty slots and images that fail to load
 * keep their space and show a labelled placeholder, so the layout an editor
 * sees is the layout readers get once the image arrives.
 */
export function MediaFrame({ media, slot, ratio = '16 / 9', className, priority }: MediaFrameProps) {
  const { resolveMedia, mode } = useRenderContext();
  const src = media?.src?.trim() ? resolveMedia(media.src) : '';
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);

  const classes = ['cbw-media', className].filter(Boolean).join(' ');
  if (!src || failed) {
    const reason = !src ? 'Image missing' : 'Image failed to load';
    return (
      <div
        className={`${classes} cbw-media--placeholder`}
        style={{ aspectRatio: ratio }}
        role="img"
        aria-label={media?.alt || reason}
        data-media-state={!src ? 'missing' : 'error'}
      >
        {mode === 'editor' && (
          <span className="cbw-media__label">
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path fill="currentColor" d="M21 5v14H3V5h18m0-2H3a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h18a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2Zm-6.5 9.5-3 3.9-2.1-2.6L6.5 17h11l-3-4.5Z" />
            </svg>
            <strong>{reason}</strong>
            {slot && <code>{slot}</code>}
            {failed && media?.src && <span className="cbw-media__src">{media.src}</span>}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={classes} style={{ aspectRatio: ratio }} data-media-state="ok">
      <img
        src={src}
        alt={media?.alt ?? ''}
        width={media?.width}
        height={media?.height}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        onError={() => setFailed(true)}
        style={media?.focus ? { objectPosition: `${media.focus.x}% ${media.focus.y}%` } : undefined}
      />
    </div>
  );
}
