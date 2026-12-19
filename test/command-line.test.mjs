import assert from 'node:assert/strict';
import test from 'node:test';
import { buildLaunch, splitCommandLine, substitutePlaceholders } from '../src/command-line.mjs';

test('splits quoted and bare tokens', () => {
  assert.deepEqual(splitCommandLine('"C:\\Program Files\\Git\\git-bash.exe" "--cd=%1"'), [
    'C:\\Program Files\\Git\\git-bash.exe',
    '--cd=%1',
  ]);
  assert.deepEqual(splitCommandLine('cmd.exe /s /k pushd "%V"'), ['cmd.exe', '/s', '/k', 'pushd', '%V']);
  assert.deepEqual(splitCommandLine('   '), []);
});

test('replaces placeholders inside a token', () => {
  assert.equal(substitutePlaceholders('--cd=%1', 'E:\\work'), '--cd=E:\\work');
  assert.equal(substitutePlaceholders('%V.', 'E:\\work'), 'E:\\work');
});

test('a quoted placeholder becomes one argv item with the raw path', () => {
  const launch = buildLaunch('"C:\\APP\\agent\\Trae CN\\Trae CN.exe" "%V"', 'E:\\work\\with space');
  assert.deepEqual(launch, {
    executable: 'C:\\APP\\agent\\Trae CN\\Trae CN.exe',
    args: ['E:\\work\\with space'],
  });
});

test('keeps literal arguments in order', () => {
  const launch = buildLaunch('"C:\\Program Files\\Git\\cmd\\git-gui.exe" "--working-dir" "%1"', 'D:\\repo');
  assert.deepEqual(launch.args, ['--working-dir', 'D:\\repo']);
});
