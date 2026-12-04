## Preview workflow

The workbench answers one question for an editor or developer: *what will this content look like, and what is wrong with it, at a phone width and a desktop width?*

1. **Choose a fixture.** Pick one of the seeded fixtures (baseline, stress, broken, legacy) or paste your own JSON. Every fixture is a real file in `fixtures/v1` or `fixtures/v2`.
2. **Edit the JSON.** Each keystroke re-runs `validateDocument`. Syntax errors are reported with line and column and the gutter line turns red; the preview keeps a document-level fallback instead of going blank.
3. **Check both widths.** The same `<BlockPage>` renders twice: in a phone frame (320, 375 or 414px) and a desktop frame (1024, 1280 or 1440px, scaled to fit). Block CSS uses container queries on `.cbw-page`, so each frame lays out exactly as a real device of that width would.
4. **Follow the diagnostics.** Click a diagnostic, an outline entry or a block in either preview to select it: both previews scroll to it and the editor jumps to its JSON.
5. **Stress it.** One-click tools swap in a long German compound title, remove or break images, insert an unknown block, misspell a field, overfill a card grid, flip to RTL or add a trailing comma.
6. **Compare editor and published views.** *Editor view* shows fallbacks and inline warnings. *Published view* renders what readers get: broken and unknown blocks are skipped, placeholders stay unlabeled.
7. **Keep or share the result.** Edits persist per fixture in your browser. *Share link* encodes the document in the URL hash; *Download* saves the JSON.

### Run it locally

```bash
git clone https://github.com/afshinhaghighat/cms-block-workbench.git
cd cms-block-workbench
npm ci
npm run site:dev      # Astro dev server at http://localhost:4321/cms-block-workbench/
npm run storybook     # Storybook at http://localhost:6006
```

### In CI

```bash
npx cms-block-workbench content/**/*.json            # exit 1 on errors
npx cms-block-workbench content/**/*.json --strict   # exit 1 on warnings too
npx cms-block-workbench page.json --json > report.json
```
