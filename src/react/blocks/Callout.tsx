import type { ReactNode } from 'react';
import type { CalloutData } from '../../blocks/callout.js';
import type { BlockComponentProps } from '../types.js';
import { Prose } from '../Inline.js';

// Lucide icons (https://lucide.dev, ISC), inlined so the package needs no icon dependency.
const ICONS: Record<CalloutData['tone'], ReactNode> = {
  info: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4" />
      <path d="M12 8h.01" />
    </>
  ),
  success: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="m16 9-5.5 5.5L8 12" />
    </>
  ),
  warning: (
    <>
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
    </>
  ),
  danger: (
    <>
      <path d="M12 16h.01" />
      <path d="M12 8v4" />
      <path d="M15.312 2a2 2 0 0 1 1.414.586l4.688 4.688A2 2 0 0 1 22 8.688v6.624a2 2 0 0 1-.586 1.414l-4.688 4.688a2 2 0 0 1-1.414.586H8.688a2 2 0 0 1-1.414-.586l-4.688-4.688A2 2 0 0 1 2 15.312V8.688a2 2 0 0 1 .586-1.414l4.688-4.688A2 2 0 0 1 8.688 2z" />
    </>
  ),
};

export function CalloutBlock({ data, block }: BlockComponentProps<CalloutData>) {
  return (
    <aside className={`cbw-callout cbw-callout--${data.tone}`} id={block.id} role={data.tone === 'danger' || data.tone === 'warning' ? 'note' : undefined}>
      <svg
        className="cbw-callout__icon"
        viewBox="0 0 24 24"
        width="22"
        height="22"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {ICONS[data.tone]}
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
