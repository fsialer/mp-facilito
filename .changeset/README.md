# Changesets

This repo uses [Changesets](https://github.com/changesets/changesets) to manage plugin versions and changelogs.

## How it works

Each plugin is a Changesets package (defined by `plugins/<name>/package.json`). Changesets bumps the `version` in each plugin's `package.json`, and a sync script copies that version into:

- `plugins/<name>/.claude-plugin/plugin.json`
- `.claude-plugin/marketplace.json` (the matching `plugins[].version` entry)

## Making a plugin change

1. Make your change in a plugin (e.g. `plugins/facilito-developer`).
2. Create a changeset describing it:

   ```bash
   pnpm changeset
   # or
   npx @changesets/cli add
   ```

   This prompts you to pick the plugin package and a semver bump (`patch`, `minor`, `major`), then writes a Markdown file to `.changeset/`:

   ```markdown
   ---
   "development-tools": patch
   ---

   Added the bdd-gherkin testing skill.
   ```

3. Open a PR with your change + changeset. CI verifies versions stay in sync.

## Releasing

A maintainer versions and releases from `main`:

```bash
# Bump versions per pending changesets, then sync plugin.json + marketplace.json
pnpm run version

# Review the version commit, then publish
pnpm run release
```

The `version` script runs `changeset version` followed by `scripts/sync-plugin-versions.js` so `plugin.json` and `marketplace.json` are always kept in sync with the changesets-managed `package.json` versions.

## CI

`.github/workflows/sync-check.yml` runs `pnpm run check:plugin-versions` on every PR to fail fast if a plugin's version drifts out of sync across `package.json`, `plugin.json`, and `marketplace.json`.

## Files

- `.changeset/config.json` — Changesets configuration (base branch `main`, private access).
- `.changeset/*.md` — Pending changesets, one per change.
- `package.json` — Root manifest; declares `@changesets/cli` and the `version`/`release`/`sync:plugin-versions`/`check:plugin-versions` scripts.
- `plugins/*/package.json` — Changesets-managed plugin manifests (source of truth for versions).
- `scripts/sync-plugin-versions.js` — Propagates versions to `plugin.json` and `marketplace.json`.
- `scripts/check-plugin-versions.js` — CI guard that fails on version drift.
