import type { CalloutData } from '../../blocks/callout.js';
import type { BlockComponentProps } from '../types.js';
import { Prose } from '../Inline.js';

const ICONS: Record<CalloutData['tone'], string> = {
  info: 'M11 7h2v2h-2zm0 4h2v6h-2zm1-9a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z',
  success: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm-2 15-5-5 1.4-1.4 3.6 3.6 7.6-7.6L19 8l-9 9Z',
  warning: 'M1 21h22L12 2 1 21Zm12-3h-2v-2h2v2Zm0-4h-2v-4h2v4Z',
  danger: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 15h-2v-2h2v2Zm0-4h-2V7h2v6Z',
};

export function CalloutBlock({ data, block }: BlockComponentProps<CalloutData>) {
  return (
    <aside className={`cbw-callout cbw-callout--${data.tone}`} id={block.id} role={data.tone === 'danger' || data.tone === 'warning' ? 'note' : undefined}>
      <svg className="cbw-callout__icon" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <path fill="currentColor" d={ICONS[data.tone]} />
      </svg>
      <div className="cbw-callout__content">
        <p className="cbw-callout__title">{data.title}</p>
        {data.body && (
          <div className="cbw-callout__body">
            <Prose text={data.body} />
          </div>
        )}
        {data.action && (
          <a className="cbw-callout__action" href={data.action.href}>
            {data.action.label} <span aria-hidden="true">→</span>
          </a>
        )}
      </div>
    </aside>
  );
}
