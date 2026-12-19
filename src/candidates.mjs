/**
 * Turn raw registry rows into importable "open with" candidates.
 *
 * A candidate carries what the settings list needs to render, plus the stable
 * fingerprint that lets a later re-scan update or skip an entry instead of
 * duplicating it.
 */
import { createHash } from 'node:crypto';
import { basename } from 'node:path';
import { isBarePlaceholder, splitCommandLine, substitutePlaceholders } from './command-line.mjs';
import { resolveExecutable } from './registry.mjs';

/** Remove Explorer accelerator markers and collapse whitespace. */
export function cleanLabel(raw, fallback) {
  const text = String(raw ?? '').replace(/&&/g, '\u0000').replace(/&/g, '').replace(/\u0000/g, '&').trim();
  return text === '' ? fallback : text;
}

/**
 * Registry display names can be indirect strings such as `@shell32.dll,-8506`.
 * Without resolving the resource we still know it is not a literal label.
 */
export function isIndirectString(value) {
  return typeof value === 'string' && value.startsWith('@');
}

/**
 * Background verbs append a dot to the folder path ("%V\.") so that open
 * dialogs treat it as a directory. Once the token is a `{path}` placeholder
 * the suffix is noise, and keeping it would break the launch.
 *
 * @param {string} token
 */
function normalizePathToken(token) {
  return token.replace(/^\{path\}\\?\.?$/, '{path}');
}

/** Stable, human-readable id derived from the executable and its argv. */
export function candidateId(executable, args) {
  const base = basename(executable ?? 'app').replace(/\.[^.]+$/, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase();
  const digest = createHash('sha1').update(`${executable}\u0000${(args ?? []).join('\u0000')}`).digest('hex').slice(0, 8);
  return `${base || 'app'}-${digest}`;
}

/**
 * @param {{ verbs: any[], handlers: any[] }} raw
 * @param {string} probePath A folder used to expand placeholders for fingerprinting.
 */
export function buildCandidates(raw, probePath = 'C:\\') {
  /** @type {Map<string, any>} */
  const byCommand = new Map();
  const skipped = [];

  for (const verb of raw.verbs ?? []) {
    if (verb.legacyDisable) {
      skipped.push({ key: verb.key, hive: verb.hive, reason: 'legacy-disable' });
      continue;
    }
    if (verb.hasSubmenu) {
      skipped.push({ key: verb.key, hive: verb.hive, reason: 'submenu' });
      continue;
    }
    if (!verb.command) {
      skipped.push({ key: verb.key, hive: verb.hive, reason: 'no-command' });
      continue;
    }

    const tokens = splitCommandLine(verb.command);
    const executable = resolveExecutable(tokens[0] ?? '');
    if (!executable) {
      skipped.push({ key: verb.key, hive: verb.hive, reason: 'missing-executable' });
      continue;
    }

    const labelSource = verb.display || (isIndirectString(verb.muiVerb) ? verb.displayDefault : verb.muiVerb) || verb.displayDefault;
    const label = cleanLabel(isIndirectString(labelSource) ? '' : labelSource, verb.key);
    // Keep the placeholder form, not a probe path: the entry must work for
    // every folder, so argv keeps `{path}` and is filled in at launch time.
    const template = tokens
      .slice(1)
      .map((token) => (isBarePlaceholder(token) ? '{path}' : normalizePathToken(substitutePlaceholders(token, '{path}'))));
    // "find" on a folder runs Explorer.exe with no argument, which opens the
    // user's home directory; the verb means "show this folder".
    if (template.length === 0 && basename(executable).toLowerCase() === 'explorer.exe') {
      template.push('{path}');
    }

    const fingerprint = `${executable.toLowerCase()}\u0000${template.join('\u0000')}`;
    const existing = byCommand.get(fingerprint);
    const candidate = {
      id: candidateId(executable, template),
      label,
      executable,
      args: template,
      source: 'registry',
      registryKey: verb.key,
      hive: verb.hive,
      target: verb.target,
      needsShell: /\.(cmd|bat)$/i.test(executable),
      indirectLabel: isIndirectString(labelSource),
    };

    if (!existing) {
      byCommand.set(fingerprint, candidate);
    } else if (existing.hive === 'HKLM' && verb.hive === 'HKCU') {
      // The user-level verb wins over the machine-level one.
      byCommand.set(fingerprint, candidate);
    } else if (existing.target === 'folder-background' && verb.target === 'folder') {
      // Prefer the foreground verb when both describe the same command.
      byCommand.set(fingerprint, candidate);
    }
  }

  const comHandlers = (raw.handlers ?? []).map((handler) => ({
    key: handler.key,
    hive: handler.hive,
    clsid: handler.clsid,
    dll: handler.dll,
    importable: false,
    reason: 'com-handler',
  }));

  const candidates = [...byCommand.values()].sort((left, right) => left.label.localeCompare(right.label, 'zh-Hans-CN'));
  return { candidates, comHandlers, skipped };
}
