import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { DIAGNOSTIC_CODES, formatDiagnostics } from './diagnostics.js';
import { CURRENT_VERSION, migrateDocument } from './migrate.js';
import { validateDocument } from './validate.js';

const HELP = `cms-block-workbench — validate CMS block documents

Usage
  cms-block-workbench [validate] <file.json...> [--json] [--strict] [--quiet] [--no-color]
  cms-block-workbench migrate <file.json>        Print the document upgraded to version ${CURRENT_VERSION}
  cms-block-workbench codes                      List every diagnostic code

Options
  --json      Print results as JSON (one object per file)
  --strict    Exit with code 1 on warnings as well as errors
  --quiet     Only print files that have errors or warnings
  --no-color  Disable ANSI colours

Exit codes: 0 ok · 1 content errors (or warnings with --strict) · 2 usage or I/O error`;

function main(argv: string[]): number {
  const flags = new Set(argv.filter((a) => a.startsWith('--')));
  const args = argv.filter((a) => !a.startsWith('--'));
  if (flags.has('--help') || args.length === 0) {
    console.log(HELP);
    return args.length === 0 && !flags.has('--help') ? 2 : 0;
  }

  const color = !flags.has('--no-color') && !flags.has('--json') && process.stdout.isTTY === true && !process.env.NO_COLOR;
  let command = 'validate';
  if (['validate', 'migrate', 'codes'].includes(args[0]!)) command = args.shift()!;

  if (command === 'codes') {
    for (const [code, { severity, summary }] of Object.entries(DIAGNOSTIC_CODES)) console.log(`${severity.padEnd(8)}${code.padEnd(34)}${summary}`);
    return 0;
  }

  const read = (file: string): string | undefined => {
    try {
      return readFileSync(file, 'utf8');
    } catch (error) {
      console.error(`Cannot read ${file}: ${(error as Error).message}`);
      return undefined;
    }
  };

  if (command === 'migrate') {
    const text = read(args[0] ?? '');
    if (text === undefined) return 2;
    try {
      console.log(JSON.stringify(migrateDocument(JSON.parse(text)).document, null, 2));
      return 0;
    } catch (error) {
      console.error((error as Error).message);
      return 1;
    }
  }

  let failed = false;
  let ioError = false;
  const json: unknown[] = [];
  const totals = { files: 0, error: 0, warning: 0, info: 0 };
  for (const file of args) {
    const text = read(file);
    if (text === undefined) {
      ioError = true;
      continue;
    }
    const result = validateDocument(text);
    totals.files++;
    totals.error += result.counts.error;
    totals.warning += result.counts.warning;
    totals.info += result.counts.info;
    const bad = result.counts.error > 0 || (flags.has('--strict') && result.counts.warning > 0);
    if (bad) failed = true;
    if (flags.has('--json')) {
      json.push({ file, ok: result.ok, counts: result.counts, blocks: result.blocks.map((b) => ({ index: b.index, id: b.id, type: b.type, status: b.status })), diagnostics: result.diagnostics });
      continue;
    }
    if (flags.has('--quiet') && result.diagnostics.every((d) => d.severity === 'info')) continue;
    const mark = result.counts.error ? (color ? '\u001b[31m✗\u001b[0m' : '✗') : color ? '\u001b[32m✓\u001b[0m' : '✓';
    const { error, warning, info } = result.counts;
    console.log(`${mark} ${basename(file)}  ${result.blocks.length} blocks · ${error} errors · ${warning} warnings · ${info} notes`);
    if (result.diagnostics.length) console.log(`${formatDiagnostics(result.diagnostics, { color })}\n`);
  }

  if (flags.has('--json')) console.log(JSON.stringify(json, null, 2));
  else if (totals.files > 1) console.log(`\n${totals.files} files · ${totals.error} errors · ${totals.warning} warnings · ${totals.info} notes`);
  return ioError ? 2 : failed ? 1 : 0;
}

process.exitCode = main(process.argv.slice(2));
