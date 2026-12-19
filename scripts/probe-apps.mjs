/**
 * Print the folder verbs this machine exposes, and how they were parsed.
 * Run with `node scripts/probe-apps.mjs [folder]`; it changes nothing.
 */
import { buildCandidates } from '../src/candidates.mjs';
import { readShellMenu } from '../src/registry.mjs';

const probePath = process.argv[2] ?? process.cwd();
const raw = await readShellMenu();
const { candidates, comHandlers, skipped } = buildCandidates(raw, probePath);

console.log(`folder: ${probePath}`);
console.log(`importable verbs: ${candidates.length}`);
for (const candidate of candidates) {
  const args = candidate.args.length > 0 ? candidate.args.join(' ') : '(no args)';
  console.log(`  ${candidate.label.padEnd(24)} ${candidate.registryKey.padEnd(18)} ${candidate.executable}`);
  console.log(`    args: ${args}${candidate.needsShell ? '  [needs shell]' : ''}`);
}

console.log(`com handlers (read-only, not importable): ${comHandlers.length}`);
for (const handler of comHandlers) {
  console.log(`  ${handler.key.padEnd(28)} ${handler.clsid}  ${handler.dll}`);
}

console.log(`skipped: ${skipped.length}`);
for (const entry of skipped) {
  console.log(`  ${entry.key.padEnd(24)} ${entry.hive}  ${entry.reason}`);
}
