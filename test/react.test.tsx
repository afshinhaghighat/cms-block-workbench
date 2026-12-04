// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { defaultRegistry, defineBlock } from '../src/index.js';
import { getFixture } from '../src/fixtures.js';
import { BlockPage, defaultComponents, type BlockComponentProps } from '../src/react/index.js';

afterEach(cleanup);

const statuses = (container: HTMLElement) => [...container.querySelectorAll('[data-block-status]')].filter((el) => el.classList.contains('cbw-slot')).map((el) => el.getAttribute('data-block-status'));

describe('<BlockPage>', () => {
  it('renders all four built-in blocks for the baseline fixture', () => {
    const { container } = render(<BlockPage document={getFixture('editorial-landing')!.document} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('The harbour that rebuilt itself in a single summer');
    expect(container.querySelector('.cbw-callout--info')).not.toBeNull();
    expect(container.querySelectorAll('.cbw-card')).toHaveLength(3);
    expect(screen.getByText('one season').tagName).toBe('STRONG');
    expect(statuses(container)).toEqual(['valid', 'valid', 'valid', 'valid']);
  });

  it('acceptance: long German title + missing image renders immediately with a placeholder', () => {
    const { container } = render(<BlockPage document={getFixture('long-german-title')!.document} />);
    const page = container.querySelector('.cbw-page')!;
    expect(page.getAttribute('lang')).toBe('de-DE');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('Donaudampfschifffahrtsgesellschaftskapitänsmütze');
    const missing = container.querySelectorAll('[data-media-state="missing"]');
    expect(missing).toHaveLength(2);
    expect(missing[0]!.textContent).toContain('Image missing');
    expect(missing[0]!.textContent).toContain('blocks[0].image');
    // Warnings are shown inline, under the block that caused them.
    expect(container.querySelectorAll('.cbw-inline-warnings').length).toBeGreaterThan(0);
  });

  it('acceptance: unknown blocks show a fallback while neighbours render', () => {
    const { container } = render(<BlockPage document={getFixture('unknown-block')!.document} />);
    expect(statuses(container)).toEqual(['valid', 'unknown', 'valid', 'unknown', 'unknown', 'valid']);
    const fallbacks = container.querySelectorAll('.cbw-fallback--unknown');
    expect(fallbacks).toHaveLength(3);
    expect(fallbacks[0]!.textContent).toContain('type: "testimonial"');
    expect(fallbacks[1]!.textContent).toContain('Did you mean “callout”?');
    expect(screen.getByText('Upgrading is automatic')).toBeTruthy();
  });

  it('shows invalid blocks with their errors and keeps valid ones', () => {
    const { container } = render(<BlockPage document={getFixture('malformed-content')!.document} />);
    expect(container.querySelectorAll('.cbw-fallback--invalid')).toHaveLength(4);
    expect(screen.getByText('This callout is valid')).toBeTruthy();
    expect(container.querySelector('[data-code="field/too-short"]')!.textContent).toContain('“title” is empty.');
  });

  it('published mode drops broken blocks and hides editor chrome', () => {
    const { container } = render(<BlockPage mode="published" document={getFixture('unknown-block')!.document} />);
    expect(container.querySelector('.cbw-fallback')).toBeNull();
    expect(statuses(container)).toEqual(['valid', 'valid', 'valid']);
  });

  it('shows a document-level fallback for unreadable JSON', () => {
    render(<BlockPage document={'{"version": 2, "blocks": [}'} />);
    expect(screen.getByRole('alert').textContent).toContain('line 1, column 27');
  });

  it('swaps a failed image for a placeholder that names the URL', () => {
    const doc = { version: 2, blocks: [{ type: 'hero', id: 'h', title: 'T', image: { src: 'nope.jpg', alt: 'Nope' } }] };
    const { container } = render(<BlockPage document={doc} resolveMedia={(s) => `/base/${s}`} />);
    const img = container.querySelector('img')!;
    expect(img.getAttribute('src')).toBe('/base/nope.jpg');
    fireEvent.error(img);
    const frame = container.querySelector('[data-media-state="error"]')!;
    expect(frame.textContent).toContain('Image failed to load');
    expect(frame.textContent).toContain('nope.jpg');
    expect(frame.getAttribute('aria-label')).toBe('Nope');
  });

  it('mirrors layout direction for RTL documents', () => {
    const { container } = render(<BlockPage document={getFixture('rtl-arabic')!.document} />);
    expect(container.querySelector('.cbw-page')!.getAttribute('dir')).toBe('rtl');
  });

  it('renders custom blocks and isolates crashes', () => {
    const quote = defineBlock({ type: 'quote', label: 'Quote', schema: z.object({ text: z.string() }), example: { text: 'x' } });
    const Quote = ({ data }: BlockComponentProps<{ text: string }>) => {
      if (data.text === 'boom') throw new Error('kaboom');
      return <blockquote>{data.text}</blockquote>;
    };
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const doc = {
      version: 2,
      blocks: [
        { type: 'quote', id: 'a', text: 'Hello' },
        { type: 'quote', id: 'b', text: 'boom' },
        { type: 'callout', id: 'c', title: 'Still here' },
      ],
    };
    const { container } = render(<BlockPage document={doc} registry={defaultRegistry.with(quote)} components={{ ...defaultComponents, quote: Quote }} />);
    spy.mockRestore();
    expect(screen.getByText('Hello').tagName).toBe('BLOCKQUOTE');
    expect(container.querySelector('.cbw-fallback--crashed')!.textContent).toContain('kaboom');
    expect(screen.getByText('Still here')).toBeTruthy();
  });

  it('reports registered blocks that have no component', () => {
    const quote = defineBlock({ type: 'quote', label: 'Quote', schema: z.object({ text: z.string() }), example: { text: 'x' } });
    const { container } = render(<BlockPage document={{ version: 2, blocks: [{ type: 'quote', id: 'q', text: 'x' }] }} registry={defaultRegistry.with(quote)} />);
    expect(container.querySelector('.cbw-fallback--unknown')!.textContent).toContain('has no React component');
  });

  it('calls onSelectBlock and highlights the selected block', () => {
    const onSelect = vi.fn();
    const { container } = render(<BlockPage document={getFixture('minimal')!.document} onSelectBlock={onSelect} selectedIndex={2} />);
    fireEvent.click(container.querySelector('[data-block-index="1"]')!);
    expect(onSelect).toHaveBeenCalledWith(1);
    expect(container.querySelector('.cbw-slot--selected')!.getAttribute('data-block-index')).toBe('2');
  });
});
