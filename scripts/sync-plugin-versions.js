// scripts/sync-plugin-versions.js
//
// Keeps the Claude Code plugin manifests in sync after a changesets version bump.
//
// Source of truth (managed by changesets): plugins/<name>/package.json  ->  version
// Targets updated by this script:
//   - plugins/<name>/.claude-plugin/plugin.json   (version)
//   - .claude-plugin/marketplace.json            (plugins[].version matched by plugin name)
//
// Usage:
//   node scripts/sync-plugin-versions.js
//
// It is wired to run automatically after `changeset version` via the
// "version" npm script (`changeset version && node scripts/sync-plugin-versions.js`).

import { existsSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const PLUGINS_DIR = join(ROOT, 'plugins');
const MARKETPLACE_PATH = join(ROOT, '.claude-plugin', 'marketplace.json');

// Match existing file style: 4-space indent, no trailing newline.
function writeJson(filePath, value) {
    writeFileSync(filePath, JSON.stringify(value, null, 4));
}

function readJson(filePath) {
    return JSON.parse(readFileSync(filePath, 'utf8'));
}

// Discover every plugin directory that ships a package.json (changesets-managed).
function discoverPlugins() {
    if (!existsSync(PLUGINS_DIR)) {
        return [];
    }
    return readdirSync(PLUGINS_DIR)
        .map((dir) => join(PLUGINS_DIR, dir))
        .filter((dir) => existsSync(join(dir, 'package.json')))
        .map((dir) => {
            const pkg = readJson(join(dir, 'package.json'));
            return { dir, name: pkg.name, version: pkg.version, description: pkg.description };
        });
}

function findMarketplacePlugin(marketplace, pluginName, source) {
    return (marketplace.plugins || []).find((p) => {
        if (p.name === pluginName) return true;
        // Fall back to matching the source path to the plugin directory name.
        if (source && p.source === `./plugins/${source}`) return true;
        return false;
    });
}

function main() {
    const plugins = discoverPlugins();
    if (plugins.length === 0) {
        console.log('No plugins found under plugins/*');
        return 0;
    }

    let marketplace = readJson(MARKETPLACE_PATH);
    let changed = false;

    for (const { dir, name, version, description } of plugins) {
        const source = dir.split(join(ROOT, 'plugins', '/').replace('$', '')).pop() || dir.split('/').pop();
        const pluginJsonPath = join(dir, '.claude-plugin', 'plugin.json');

        // 1) Sync plugin.json (version, name, description)
        const pluginJson = {
            name,
            version,
            description
        };
        writeJson(pluginJsonPath, pluginJson);

        // 2) Sync the matching entry in marketplace.json
        const entry = findMarketplacePlugin(marketplace, name, source);
        if (entry) {
            entry.name = name;
            entry.version = version;
            entry.description = description;
            changed = true;
        } else {
            console.warn(
                `Warning: no marketplace entry found for plugin "${name}" ` +
                `(source ${source}); marketplace.json not updated for this plugin.`
            );
        }

        console.log(`Synced ${name}@${version}`);
    }

    if (changed) {
        writeJson(MARKETPLACE_PATH, marketplace);
    }

    console.log(`Synced ${plugins.length} plugin(s).`);
    return 0;
}

process.exit(main());
