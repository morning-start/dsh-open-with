import assert from 'node:assert/strict';
import test from 'node:test';
import { buildCandidates, cleanLabel, candidateId, isIndirectString } from '../src/candidates.mjs';

test('strips Explorer accelerators', () => {
  assert.equal(cleanLabel('Open Git &GUI here', 'fallback'), 'Open Git GUI here');
  assert.equal(cleanLabel('&&escaped', 'fallback'), '&escaped');
  assert.equal(cleanLabel('   ', 'fallback'), 'fallback');
});

test('detects indirect display strings', () => {
  assert.equal(isIndirectString('@shell32.dll,-8506'), true);
  assert.equal(isIndirectString('Command prompt'), false);
});

test('ids stay stable for the same executable and args', () => {
  const first = candidateId('C:\\Windows\\system32\\cmd.exe', ['/s', '/k', 'pushd', '{path}']);
  const second = candidateId('C:\\Windows\\system32\\cmd.exe', ['/s', '/k', 'pushd', '{path}']);
  assert.equal(first, second);
  assert.match(first, /^cmd-[0-9a-f]{8}$/);
});

test('user-level verbs replace machine-level duplicates', () => {
  const raw = {
    verbs: [
      {
        key: 'winc',
        hive: 'HKLM',
        target: 'folder',
        displayDefault: 'Open in Winc',
        muiVerb: '',
        command: '"C:\\APP\\Geek\\winc\\winc.exe" "%V"',
      },
      {
        key: 'winc',
        hive: 'HKCU',
        target: 'folder',
        displayDefault: '在 Winc 中打开',
        muiVerb: '',
        command: '"C:\\APP\\Geek\\winc\\winc.exe" "%V"',
      },
    ],
    handlers: [],
  };
  const { candidates } = buildCandidates(raw, 'C:\\probe');
  assert.equal(candidates.length, 1);
  assert.equal(candidates[0].hive, 'HKCU');
  assert.equal(candidates[0].label, '在 Winc 中打开');
});

test('entries without a command or executable are reported, not dropped silently', () => {
  const raw = {
    verbs: [
      { key: 'PebrelWslMenu', hive: 'HKCU', target: 'folder', displayDefault: '', muiVerb: '在 Pebrel 中打开（WSL）', command: '', hasSubmenu: true },
      { key: 'ghost', hive: 'HKCU', target: 'folder', displayDefault: 'Ghost', muiVerb: '', command: '"C:\\nope\\ghost.exe" "%1"' },
    ],
    handlers: [],
  };
  const { candidates, skipped } = buildCandidates(raw, 'C:\\probe');
  assert.equal(candidates.length, 0);
  assert.deepEqual(skipped.map((entry) => entry.reason).sort(), ['missing-executable', 'submenu']);
});
