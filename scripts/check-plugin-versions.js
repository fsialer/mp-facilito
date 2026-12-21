// scripts/check-plugin-versions.js
//
// CI guard: fails if any plugin's version is out of sync across:
//   - plugins/<name>/package.json        (changesets source of truth)
//   - plugins/<name>/.claude-plugin/plugin.json
//   - .claude-plugin/marketplace.json    (plugins[].version matched by plugin name)
//
// Usage:
//   node scripts/check-plugin-versions.js
//   # exits 0 when in sync, 1 when drift is detected

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const PLUGINS_DIR = join(ROOT, 'plugins');
const MARKETPLACE_PATH = join(ROOT, '.claude-plugin', 'marketplace.json');

function readJson(filePath) {
    return JSON.parse(readFileSync(filePath, 'utf8'));
}

function discoverPlugins() {
    if (!existsSync(PLUGINS_DIR)) {
        return [];
    }
    return readdirSync(PLUGINS_DIR)
        .map((dir) => join(PLUGINS_DIR, dir))
        .filter((dir) => existsSync(join(dir, 'package.json')));
}

function findMarketplacePlugin(marketplace, pluginName, source) {
    return (marketplace.plugins || []).find((p) => {
        if (p.name === pluginName) return true;
        if (source && p.source === `./plugins/${source}`) return true;
        return false;
    });
}

function main() {
    const pluginDirs = discoverPlugins();
    const marketplace = readJson(MARKETPLACE_PATH);
    let failed = false;

    for (const dir of pluginDirs) {
        const pkg = readJson(join(dir, 'package.json'));
        const name = pkg.name;
        const expectedVersion = pkg.version;
        const source = dir.split(join(ROOT, 'plugins', '/').replace('$', '')).pop() || dir.split('/').pop();

        const pluginJsonPath = join(dir, '.claude-plugin', 'plugin.json');
        let pluginJsonVersion = null;
        let pluginJsonExists = existsSync(pluginJsonPath);
        if (pluginJsonExists) {
            pluginJsonVersion = readJson(pluginJsonPath).version;
        }

        const entry = findMarketplacePlugin(marketplace, name, source);
        const marketplaceVersion = entry ? entry.version : null;

        const problems = [];
        if (!pluginJsonExists) {
            problems.push(`missing ${pluginJsonPath}`);
        } else if (pluginJsonVersion !== expectedVersion) {
            problems.push(`plugin.json version ${pluginJsonVersion} != package.json version ${expectedVersion}`);
        }
        if (!entry) {
            problems.push(`no marketplace entry for plugin "${name}"`);
        } else if (marketplaceVersion !== expectedVersion) {
            problems.push(
                `marketplace.json version ${marketplaceVersion} != package.json version ${expectedVersion}`
            );
        }

        if (problems.length > 0) {
            failed = true;
            console.log(`[OUT OF SYNC] ${name}@${expectedVersion}`);
            for (const p of problems) {
                console.log(`      - ${p}`);
            }
        } else {
            console.log(`[OK] ${name}@${expectedVersion}`);
        }
    }

    if (failed) {
        console.log('\nPlugin versions are out of sync. Run: pnpm run sync:plugin-versions');
        return 1;
    }

    console.log(`\nAll ${pluginDirs.length} plugin(s) in sync.`);
    return 0;
}

process.exit(main());
