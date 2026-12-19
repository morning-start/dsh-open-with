/**
 * Syntax-check every shipped JavaScript file with `node --check`.
 * Node does not expand globs on Windows, so the file list comes from disk.
 */
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

/** @param {string} dir @returns {string[]} */
function listModules(dir) {
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.(mjs|js)$/.test(entry.name))
    .map((entry) => join(dir, entry.name));
}

const files = ['index.js', 'client.js', ...listModules('src'), ...listModules('test'), ...listModules('scripts')];
for (const file of files) {
  execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
}
console.log(`syntax ok: ${files.length} files`);