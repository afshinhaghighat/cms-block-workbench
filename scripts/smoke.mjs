// Packs the library, installs the tarball into a throwaway consumer project and
// checks the ESM, CommonJS, React SSR, CSS, JSON Schema and CLI entry points.
import { execSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const run = (cmd, cwd) => execSync(cmd, { cwd, stdio: ['ignore', 'pipe', 'inherit'] }).toString().trim();
const root = resolve('.');
// `npm pack` runs the `prepare` build first, and its logs share stdout with the JSON report.
const packOutput = run('npm pack --json', root);
const tarball = resolve(JSON.parse(packOutput.slice(packOutput.search(/^\[/m)))[0].filename);
const dir = mkdtempSync(join(tmpdir(), 'cbw-smoke-'));

try {
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'consumer', private: true, type: 'module' }));
  run(`npm install --silent --no-audit --no-fund ${tarball} zod react react-dom`, dir);

  writeFileSync(
    join(dir, 'esm.mjs'),
    `import { validateDocument, defaultRegistry } from '@afshinhaghighat/cms-block-workbench';
import { fixtures } from '@afshinhaghighat/cms-block-workbench/fixtures';
import { BlockPage } from '@afshinhaghighat/cms-block-workbench/react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const r = validateDocument(fixtures.find((f) => f.slug === 'unknown-block').document);
if (r.blocks.map((b) => b.status).join() !== 'valid,unknown,valid,unknown,unknown,valid') throw new Error('statuses');
const html = renderToStaticMarkup(createElement(BlockPage, { document: fixtures[0].document }));
if (!html.includes('cbw-hero')) throw new Error('ssr');
require.resolve('@afshinhaghighat/cms-block-workbench/styles.css');
require('@afshinhaghighat/cms-block-workbench/schema.json');
console.log('esm ok', defaultRegistry.types.join(','));`,
  );
  writeFileSync(
    join(dir, 'cjs.cjs'),
    `const { validateDocument } = require('@afshinhaghighat/cms-block-workbench');
if (validateDocument('{"version":2,"blocks":[]}').diagnostics[0].code !== 'document/empty') throw new Error('cjs');
console.log('cjs ok');`,
  );
  console.log(run('node esm.mjs', dir));
  console.log(run('node cjs.cjs', dir));
  const fixture = join(dir, 'node_modules/@afshinhaghighat/cms-block-workbench/fixtures/v2/minimal.json');
  console.log(run(`npx --no-install cms-block-workbench ${fixture}`, dir).split('\n')[0]);
  console.log('smoke test passed');
} finally {
  rmSync(dir, { recursive: true, force: true });
  rmSync(tarball, { force: true });
}
