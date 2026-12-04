// Regenerates schema/document.schema.json from the built package.
import { mkdirSync, writeFileSync } from 'node:fs';
import { toDocumentJsonSchema } from '../dist/index.js';

mkdirSync('schema', { recursive: true });
writeFileSync('schema/document.schema.json', `${JSON.stringify(toDocumentJsonSchema(), null, 2)}\n`);
console.log('wrote schema/document.schema.json');
