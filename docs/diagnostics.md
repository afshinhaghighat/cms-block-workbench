## Diagnostics

Every problem is a `Diagnostic`:

```ts
interface Diagnostic {
  code: DiagnosticCode;          // stable, e.g. "block/unknown-type"
  severity: 'error' | 'warning' | 'info';
  message: string;               // one sentence for editors
  hint?: string;                 // how to fix it
  path: string;                  // e.g. "blocks[2].items[0].title"; "" for the document
  blockIndex?: number;
  line?: number; column?: number; // json/parse only
}
```

**Stability rules.** Codes never change meaning within a major version. Messages are written by this package, never copied from Zod, so a Zod upgrade cannot change them. Output is sorted by block index, path, severity and code, so the same input always produces the same list (the test suite snapshots every fixture to enforce this).

**Severities.** An *error* replaces the block with a fallback in editor view and skips it in published view. A *warning* renders the block with a hint underneath. An *info* note is informational.

| Code | Severity | Meaning |
| --- | --- | --- |
| `json/parse` | error | The text is not valid JSON. Includes line, column and a plain explanation (trailing comma, single quotes, unclosed string…). |
| `document/not-object` | error | The document is not a JSON object. |
| `document/missing-version` | error | No numeric `version`. |
| `document/unsupported-version` | error | The version is newer than this release, or has no migration. |
| `document/migrated` | info | An older document was upgraded in memory. |
| `document/blocks-not-array` | error | `blocks` is missing or not an array. |
| `document/empty` | warning | No blocks. |
| `block/not-object` | error | A block entry is a string, number, list or null. |
| `block/missing-type` | error | A block has no `type`. |
| `block/unknown-type` | error | No block with that type is registered. Includes a did-you-mean hint for typos. |
| `block/duplicate-id` | warning | Two blocks share an id. |
| `block/missing-id` | info | A block has no id; `block-<index>` is used. |
| `field/required` | error | A required field is missing. |
| `field/invalid-type` | error | Wrong type, e.g. a number where text is expected. |
| `field/invalid-option` | error | Not one of the allowed values; the hint lists them. |
| `field/too-short` | error | Text is shorter than allowed (usually empty). |
| `field/too-long` | error | Text is longer than allowed; the message gives the actual length. |
| `field/too-few` / `field/too-many` | error | A list has too few or too many items. |
| `field/out-of-range` | error | A number is outside its range. |
| `field/invalid-format` | error | A value doesn’t match its format, e.g. an unsafe link. |
| `field/unknown-key` | warning | A field the block doesn’t define; ignored, with a did-you-mean hint. |
| `field/invalid` | error | Any other schema failure. |
| `media/missing` | warning | An expected image slot is empty. |
| `media/missing-alt` | warning | An image has no `alt`. Use `""` for decorative images. |
| `media/insecure` | warning | An image URL uses `http://`. |
| `content/long-word` | warning | A word longer than 20 characters (configurable) that can overflow phones. URLs and soft hyphens are respected. |
| `content/over-recommended-length` | warning | Text is longer than the design is tuned for, but within the hard limit. |

`cms-block-workbench codes` prints the same list from the installed version.
