import { Fragment, type ReactNode } from 'react';
import { parseInline, splitParagraphs, type InlineNode } from '../inline.js';

function renderNodes(nodes: InlineNode[]): ReactNode[] {
  return nodes.map((node, i) => {
    switch (node.type) {
      case 'text': {
        const lines = node.value.split('\n');
        return (
          <Fragment key={i}>
            {lines.map((line, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                {line}
              </Fragment>
            ))}
          </Fragment>
        );
      }
      case 'strong':
        return <strong key={i}>{renderNodes(node.children)}</strong>;
      case 'em':
        return <em key={i}>{renderNodes(node.children)}</em>;
      case 'code':
        return <code key={i}>{node.value}</code>;
      case 'link':
        return (
          <a key={i} href={node.href} {...(/^https?:/.test(node.href) ? { rel: 'noopener noreferrer' } : {})}>
            {renderNodes(node.children)}
          </a>
        );
    }
  });
}

/** Render inline markup (`**bold**`, `_em_`, `` `code` ``, `[link](href)`) as React nodes. */
export function Inline({ text }: { text: string }) {
  return <>{renderNodes(parseInline(text))}</>;
}

/** Render body copy as paragraphs. */
export function Prose({ text, className }: { text: string; className?: string }) {
  return (
    <>
      {splitParagraphs(text).map((p, i) => (
        <p key={i} className={className}>
          <Inline text={p} />
        </p>
      ))}
    </>
  );
}
