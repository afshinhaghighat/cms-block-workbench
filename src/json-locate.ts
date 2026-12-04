/**
 * Find where JSON text first goes wrong. JSON.parse error messages differ
 * between engines (and recent V8 no longer reports a position), so the
 * workbench scans the text itself to give editors a stable line, column and
 * explanation.
 */
export interface JsonProblem {
  offset: number;
  line: number;
  column: number;
  problem: string;
}

export function locateJsonProblem(text: string): JsonProblem | undefined {
  let i = 0;
  const fail = (problem: string, at = i): never => {
    throw Object.assign(new Error(problem), { at });
  };
  const ws = () => {
    while (i < text.length && ' \t\n\r'.includes(text[i]!)) i++;
  };
  const show = (ch: string | undefined) => (ch === undefined ? 'the end of the text' : `“${ch}”`);

  const value = (): void => {
    ws();
    const ch = text[i];
    if (ch === '{') return object();
    if (ch === '[') return array();
    if (ch === '"') return string();
    if (ch === '-' || (ch !== undefined && ch >= '0' && ch <= '9')) return number();
    for (const word of ['true', 'false', 'null']) {
      if (text.startsWith(word, i)) {
        i += word.length;
        return;
      }
    }
    if (ch === "'") fail('strings must use double quotes, not single quotes');
    if (ch === undefined) fail('the text ends where a value was expected');
    fail(`expected a value but found ${show(ch)}`);
  };

  const string = (): void => {
    i++; // opening quote
    while (i < text.length) {
      const ch = text[i]!;
      if (ch === '"') {
        i++;
        return;
      }
      if (ch === '\n') fail('a string is not closed before the end of the line');
      if (ch === '\\') {
        const next = text[i + 1];
        if (next === 'u') {
          if (!/^[0-9a-fA-F]{4}$/.test(text.slice(i + 2, i + 6))) fail('an \\u escape needs four hex digits');
          i += 6;
          continue;
        }
        if (next === undefined || !'"\\/bfnrt'.includes(next)) fail(`“\\${next ?? ''}” is not a valid escape`);
        i += 2;
        continue;
      }
      i++;
    }
    fail('a string is not closed');
  };

  const number = (): void => {
    const m = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/.exec(text.slice(i));
    if (!m || m[0] === '-') fail('this is not a valid number');
    i += m![0].length;
  };

  const object = (): void => {
    i++;
    ws();
    if (text[i] === '}') {
      i++;
      return;
    }
    for (;;) {
      ws();
      if (text[i] === '}') fail('trailing comma before “}”');
      if (text[i] !== '"') fail(text[i] === undefined ? 'the text ends inside an object' : `expected a quoted field name but found ${show(text[i])}`);
      string();
      ws();
      if (text[i] !== ':') fail(`expected “:” after the field name but found ${show(text[i])}`);
      i++;
      value();
      ws();
      if (text[i] === ',') {
        i++;
        continue;
      }
      if (text[i] === '}') {
        i++;
        return;
      }
      fail(text[i] === undefined ? 'the text ends inside an object (missing “}”)' : `expected “,” or “}” but found ${show(text[i])}`);
    }
  };

  const array = (): void => {
    i++;
    ws();
    if (text[i] === ']') {
      i++;
      return;
    }
    for (;;) {
      ws();
      if (text[i] === ']') fail('trailing comma before “]”');
      value();
      ws();
      if (text[i] === ',') {
        i++;
        continue;
      }
      if (text[i] === ']') {
        i++;
        return;
      }
      fail(text[i] === undefined ? 'the text ends inside a list (missing “]”)' : `expected “,” or “]” but found ${show(text[i])}`);
    }
  };

  try {
    value();
    ws();
    if (i < text.length) fail(`unexpected ${show(text[i])} after the end of the document`);
    return undefined;
  } catch (error) {
    const offset = (error as { at?: number }).at ?? i;
    const before = text.slice(0, offset).split('\n');
    return { offset, line: before.length, column: (before.at(-1)?.length ?? 0) + 1, problem: (error as Error).message };
  }
}
