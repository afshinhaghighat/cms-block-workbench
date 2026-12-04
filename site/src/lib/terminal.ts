import { formatDiagnostics, validateDocument } from '../../../src/index';
import { fixtures } from '../../../src/fixtures';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Render real CLI output for a fixture as HTML (computed at build time). */
export function cliOutput(slugs: string[]): string {
  const lines: string[] = [`<span class="t-dim">$</span> npx cms-block-workbench ${slugs.map((s) => `fixtures/v2/${s}.json`).join(' ')}`];
  let errors = 0;
  let warnings = 0;
  let notes = 0;
  for (const slug of slugs) {
    const f = fixtures.find((x) => x.slug === slug)!;
    const r = validateDocument(f.document);
    errors += r.counts.error;
    warnings += r.counts.warning;
    notes += r.counts.info;
    const mark = r.counts.error ? '<span class="t-err">✗</span>' : '<span class="t-ok">✓</span>';
    lines.push(`${mark} ${slug}.json  ${r.blocks.length} blocks · ${r.counts.error} errors · ${r.counts.warning} warnings · ${r.counts.info} notes`);
    const text = esc(formatDiagnostics(r.diagnostics))
      .replace(/^error /gm, '<span class="t-err">error</span> ')
      .replace(/^warning/gm, '<span class="t-warn">warning</span>')
      .replace(/^info   /gm, '<span class="t-info">info</span>   ')
      .replace(/→ (.*)$/gm, '<span class="t-dim">→ $1</span>');
    if (text) lines.push(text, '');
  }
  lines.push(`${slugs.length} files · ${errors} errors · ${warnings} warnings · ${notes} notes`);
  lines.push(`<span class="t-dim">$</span> echo $?`, errors ? '1' : '0');
  return lines.join('\n');
}
