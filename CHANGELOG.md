# Changelog

All notable changes to this project are recorded here, one entry per release. Versions follow [Semantic Versioning](https://semver.org): fixes are patch releases and new features are minor releases. While the version is 0.x, breaking changes bump the minor version and are marked **Breaking:**. How releases are made is described in [RELEASING.md](RELEASING.md).

## [1.0.1](https://github.com/afshinhaghighat/cms-block-workbench/releases/tag/v1.0.1) - 2026-12-11

### Fixes and improvements

- Default block styles now use a slate and emerald palette with Roboto. The `--cbw-*` custom properties are unchanged, so existing themes keep working. ([#8](https://github.com/afshinhaghighat/cms-block-workbench/pull/8))

- Demo: refreshed color palette (slate and emerald) and typography (Roboto) across the site, workbench and Storybook. ([#8](https://github.com/afshinhaghighat/cms-block-workbench/pull/8))

## [1.0.0](https://github.com/afshinhaghighat/cms-block-workbench/releases/tag/v1.0.0) - 2026-12-04

### Added

- Zod schemas for the `hero`, `text`, `cards` and `callout` blocks, with defaults, hard limits and recommended lengths.
- `validateDocument()` with per-block results and 28 stable, editor-facing diagnostic codes, including JSON syntax errors with line and column, unknown block types with did-you-mean hints, unknown fields, duplicate ids, missing media and alt text, long words and over-length copy.
- Immutable block registry (`defaultRegistry.with()`, `without()`, `defineBlock()`).
- Document format version 2 and a migration from version 1 (`migrateDocument()`).
- React renderer (`BlockPage`) with editor and published modes, container-query layouts, image placeholders for missing and failed media, and fallbacks for unknown blocks, invalid content, render crashes and unreadable JSON.
- Eight seeded, versioned fixtures in `fixtures/v1` and `fixtures/v2`.
- Generated JSON Schema (`schema/document.schema.json`).
- `cms-block-workbench` CLI with `--json`, `--strict`, `migrate` and `codes`.
- Astro demo site with the interactive workbench, stress gallery, docs and case study; Storybook for every block, fixture and fallback.
