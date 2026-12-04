/** A node of the tiny inline-markup language used by text, card and callout bodies. */
export type InlineNode =
  | { type: 'text'; value: string }
  | { type: 'strong'; children: InlineNode[] }
  | { type: 'em'; children: InlineNode[] }
  | { type: 'code'; value: string }
  | { type: 'link'; href: string; children: InlineNode[] };

const TOKEN = /(\*\*(.+?)\*\*)|(_(.+?)_)|(`([^`]+)`)|(\[([^\]]+)\]\(([^)\s]+)\))/su;

const SAFE_HREF = /^(https?:\/\/|mailto:|tel:|\/|#)/i;

/**
 * Parse `**bold**`, `_italic_`, `` `code` `` and `[label](href)`. Anything
 * else stays literal text, so unusual input never throws or disappears.
 * Links with unsafe schemes (e.g. `javascript:`) are kept as plain text.
 */
export function parseInline(source: string): InlineNode[] {
  const out: InlineNode[] = [];
  let rest = source;
  while (rest) {
    const m = TOKEN.exec(rest);
    if (!m) {
      out.push({ type: 'text', value: rest });
      break;
    }
    if (m.index > 0) out.push({ type: 'text', value: rest.slice(0, m.index) });
    if (m[1]) out.push({ type: 'strong', children: parseInline(m[2]!) });
    else if (m[3]) out.push({ type: 'em', children: parseInline(m[4]!) });
    else if (m[5]) out.push({ type: 'code', value: m[6]! });
    else if (m[7]) {
      const href = m[9]!;
      if (SAFE_HREF.test(href)) out.push({ type: 'link', href, children: parseInline(m[8]!) });
      else out.push({ type: 'text', value: m[8]! });
    }
    rest = rest.slice(m.index + m[0].length);
  }
  return out;
}

/** Split body copy into paragraphs on blank lines; single newlines become line breaks in the renderer. */
export function splitParagraphs(body: string): string[] {
  return body
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/** Plain text of inline nodes, for previews and character counts. */
export function inlineText(nodes: InlineNode[]): string {
  return nodes.map((n) => ('value' in n ? n.value : inlineText(n.children))).join('');
}
