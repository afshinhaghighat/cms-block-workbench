import type { HeroData } from '../../blocks/hero.js';
import type { BlockComponentProps } from '../types.js';
import { MediaFrame } from '../Media.js';

export function HeroBlock({ data, block }: BlockComponentProps<HeroData>) {
  const hasMediaSlot = data.image !== undefined;
  return (
    <header
      className={`cbw-hero cbw-hero--${data.theme} cbw-hero--${data.align}${hasMediaSlot ? ' cbw-hero--with-media' : ''}`}
      id={block.id}
    >
      <div className="cbw-hero__copy">
        {data.eyebrow && <p className="cbw-eyebrow">{data.eyebrow}</p>}
        <h1 className="cbw-hero__title">{data.title}</h1>
        {data.lede && <p className="cbw-hero__lede">{data.lede}</p>}
        {data.cta && (
          <a className="cbw-button" href={data.cta.href}>
            {data.cta.label}
            <span aria-hidden="true" className="cbw-button__arrow">→</span>
          </a>
        )}
      </div>
      {hasMediaSlot && <MediaFrame media={data.image} slot={`blocks[${block.index}].image`} ratio="4 / 3" className="cbw-hero__media" priority />}
    </header>
  );
}
