// Copies the framework-agnostic block stylesheet into dist/.
import { copyFileSync, mkdirSync } from 'node:fs';

mkdirSync('dist', { recursive: true });
copyFileSync('src/styles.css', 'dist/styles.css');
console.log('copied src/styles.css → dist/styles.css');
