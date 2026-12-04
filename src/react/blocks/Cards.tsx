import type { CardsData } from '../../blocks/cards.js';
import type { BlockComponentProps } from '../types.js';
import { Inline } from '../Inline.js';
import { MediaFrame } from '../Media.js';

export function CardsBlock({ data, block }: BlockComponentProps<CardsData>) {
  return (
    <section className="cbw-cards" id={block.id}>
      {data.heading && <h2 className="cbw-heading">{data.heading}</h2>}
      <ul className="cbw-cards__grid" style={{ ['--cbw-columns' as string]: data.columns }}>
        {data.items.map((item, i) => {
          const showMedia = data.withImages || (item.image !== undefined && item.image !== null);
          const title = item.href ? (
            <a href={item.href} className="cbw-card__link">
              {item.title}
            </a>
          ) : (
            item.title
          );
          return (
            <li key={i} className="cbw-card">
              {showMedia && <MediaFrame media={item.image} slot={`blocks[${block.index}].items[${i}].image`} ratio="3 / 2" className="cbw-card__media" />}
              <div className="cbw-card__body">
                {item.tag && <span className="cbw-tag">{item.tag}</span>}
                <h3 className="cbw-card__title">{title}</h3>
                {item.body && (
                  <p className="cbw-card__text">
                    <Inline text={item.body} />
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
