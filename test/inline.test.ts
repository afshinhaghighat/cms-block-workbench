import { describe, expect, it } from 'vitest';
import { inlineText, parseInline, splitParagraphs } from '../src/index.js';

describe('inline markup', () => {
  it('parses bold, italic, code and links', () => {
    expect(parseInline('a **b** _c_ `d` [e](https://x.dev)')).toEqual([
      { type: 'text', value: 'a ' },
      { type: 'strong', children: [{ type: 'text', value: 'b' }] },
      { type: 'text', value: ' ' },
      { type: 'em', children: [{ type: 'text', value: 'c' }] },
      { type: 'text', value: ' ' },
      { type: 'code', value: 'd' },
      { type: 'text', value: ' ' },
      { type: 'link', href: 'https://x.dev', children: [{ type: 'text', value: 'e' }] },
    ]);
  });

  it('nests emphasis inside links', () => {
    expect(parseInline('[**go**](/x)')).toEqual([{ type: 'link', href: '/x', children: [{ type: 'strong', children: [{ type: 'text', value: 'go' }] }] }]);
  });

  it('drops unsafe link schemes but keeps the label', () => {
    expect(parseInline('[click](javascript:alert(1))')).toEqual([{ type: 'text', value: 'click' }, { type: 'text', value: ')' }]);
    expect(inlineText(parseInline('[click](javascript:void)'))).toBe('click');
  });

  it('leaves unmatched markers as text', () => {
    expect(inlineText(parseInline('2 * 3 = 6, file_name, **open'))).toBe('2 * 3 = 6, file_name, **open');
  });

  it('splits paragraphs on blank lines and normalises CRLF', () => {
    expect(splitParagraphs('one\r\n\r\ntwo\nlines\n\n\n  three  ')).toEqual(['one', 'two\nlines', 'three']);
  });
});
