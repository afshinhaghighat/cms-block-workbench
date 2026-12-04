/**
 * Find the character offset where `blocks[index]` starts in JSON text, so
 * the editor can jump from a diagnostic or a preview click to the source.
 * Tolerant: returns undefined instead of throwing on broken JSON.
 */
export function findBlockOffset(text: string, index: number): number | undefined {
  let depth = 0;
  let inString = false;
  let key = '';
  let collecting = false;
  let lastKeyAtDepth1 = '';
  let blocksDepth = -1;
  let element = -1;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (inString) {
      if (ch === '\\') {
        i++;
        continue;
      }
      if (ch === '"') {
        inString = false;
        if (collecting) {
          collecting = false;
          // A key is a string followed by optional whitespace and a colon.
          const rest = text.slice(i + 1).match(/^\s*:/);
          if (rest && depth === 1) lastKeyAtDepth1 = key;
        }
      } else if (collecting) key += ch;
      continue;
    }
    if (ch === '"') {
      inString = true;
      collecting = true;
      key = '';
      if (blocksDepth !== -1 && depth === blocksDepth) {
        element++;
        if (element === index) return i;
      }
      continue;
    }
    if (ch === '{' || ch === '[') {
      if (blocksDepth !== -1 && depth === blocksDepth) {
        element++;
        if (element === index) return i;
      }
      depth++;
      if (ch === '[' && depth === 2 && lastKeyAtDepth1 === 'blocks' && blocksDepth === -1) blocksDepth = depth;
      continue;
    }
    if (ch === '}' || ch === ']') {
      depth--;
      if (blocksDepth !== -1 && depth < blocksDepth) blocksDepth = -2; // left the blocks array
      continue;
    }
    if (blocksDepth !== -1 && depth === blocksDepth && /[-\d tfn]/.test(ch)) {
      // primitive element (number, true, false, null)
      const prev = text.slice(0, i).trimEnd().at(-1);
      if (prev === '[' || prev === ',') {
        element++;
        if (element === index) return i;
      }
    }
  }
  return undefined;
}

export function lineOf(text: string, offset: number): number {
  let line = 1;
  for (let i = 0; i < offset && i < text.length; i++) if (text[i] === '\n') line++;
  return line;
}

export function offsetOfLine(text: string, line: number): number {
  let current = 1;
  for (let i = 0; i < text.length; i++) {
    if (current === line) return i;
    if (text[i] === '\n') current++;
  }
  return text.length;
}
