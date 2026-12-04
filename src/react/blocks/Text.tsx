import type { TextData } from '../../blocks/text.js';
import type { BlockComponentProps } from '../types.js';
import { Prose } from '../Inline.js';

export function TextBlock({ data, block }: BlockComponentProps<TextData>) {
  return (
    <section className={`cbw-text cbw-text--${data.width}${data.dropCap ? ' cbw-text--dropcap' : ''}`} id={block.id}>
      {data.heading && <h2 className="cbw-heading">{data.heading}</h2>}
      <div className="cbw-prose">
        <Prose text={data.body} />
      </div>
    </section>
  );
}
