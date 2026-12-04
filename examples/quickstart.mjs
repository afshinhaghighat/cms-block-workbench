// Quickstart: validate a document, look at each block, and print the diagnostics.
// Run with `node examples/quickstart.mjs` after `npm run build`
// (in your own project, import from '@afshinhaghighat/cms-block-workbench').
import { formatDiagnostics, validateDocument } from '../dist/index.js';

const page = {
  version: 2,
  locale: 'de-DE',
  blocks: [
    { type: 'hero', id: 'intro', title: 'Rindfleischetikettierungsüberwachungsaufgabenübertragungsgesetz', image: null },
    { type: 'testimonial', id: 'quote', quote: 'Great!' },
    { type: 'callout', id: 'note', tone: 'urgent', title: 'Heads up' },
    { type: 'text', id: 'body', body: 'Valid blocks keep rendering.' },
  ],
};

const result = validateDocument(page);

console.log(`ok: ${result.ok}`);
console.log(`counts: ${JSON.stringify(result.counts)}`);
for (const block of result.blocks) console.log(`#${block.index} ${block.type} → ${block.status}`);
console.log('');
console.log(formatDiagnostics(result.diagnostics));
