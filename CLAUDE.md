# Facilito Development Plugin

The `facilito-developer` plugin lives in `plugins/facilito-developer` and is registered in the marketplace manifest at `.claude-plugin/marketplace.json`.

## Version management

This repo uses [Changesets](https://github.com/changesets/changesets) to manage plugin versions declaratively.

### Source of truth

Each plugin's version is tracked in its own `package.json` (managed by changesets):

```
plugins/facilito-developer/package.json   ->  version   (source of truth)
```

Two scripts keep the Claude Code plugin manifests in sync with that version:

| Manifest | Path | Kept in sync by |
|----------|------|-----------------|
| Plugin manifest | `plugins/facilito-developer/.claude-plugin/plugin.json` | `scripts/sync-plugin-versions.js` |
| Marketplace | `.claude-plugin/marketplace.json` (`plugins[].version`) | `scripts/sync-plugin-versions.js` |

**Rule:** whenever a plugin's version changes, `plugin.json` **and** the matching entry in `marketplace.json` must be updated to the same version. Never edit `plugin.json` or `marketplace.json` versions by hand — edit `package.json` and run the sync script.

### Bumping a plugin version

1. Make your change in the plugin (e.g. add a skill).
2. Create a changeset:

   ```bash
   pnpm changeset
   # pick "development-tools" and a bump type (patch / minor / major)
   ```

   This writes a Markdown file to `.changeset/`:

   ```markdown
   ---
   "development-tools": patch
   ---

   Added the bdd-gherkin testing skill.
   ```

3. Open a PR with your change + changeset. CI verifies versions stay in sync.

### Releasing

From `main`:

```bash
# Bump versions per pending changesets, then sync plugin.json + marketplace.json
pnpm run version

# Review the version commit, then publish
pnpm run release
```

The `version` script runs `changeset version` followed by `scripts/sync-plugin-versions.js`, so `plugin.json` and `marketplace.json` are always kept in sync with the changesets-managed `package.json` versions.

### CI

`.github/workflows/sync-check.yml` runs `pnpm run check:plugin-versions` on every PR/push to fail fast if a plugin's version drifts across `package.json`, `plugin.json`, and `marketplace.json`.

## Current version

| Plugin | package.json | plugin.json | marketplace.json |
|--------|--------------|-------------|------------------|
| development-tools | `0.0.2` | `0.0.2` | `0.0.2` |

All three manifests must always show the same version.

## Skills

Skills live under `plugins/facilito-developer/skills/<name>/` and follow the `.claude/skills/<name>/SKILL.md` convention:

- `bdd-gherkin` — BDD/Gherkin testing with Cucumber.js + vitest
- `nestjs-best-practices` — NestJS best practices
- `next-best-practices` — Next.js best practices
- `vercel-react-best-practices` — Vercel React best practices
