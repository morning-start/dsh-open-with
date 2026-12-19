/**
 * Windows shell-verb command parsing.
 *
 * Registry verbs store a single command string such as
 *   "C:\Program Files\Git\git-bash.exe" "--cd=%1"
 * We never hand that string to a shell. It is tokenized here, every path
 * placeholder becomes one argv item, and the resulting program + argv are
 * passed to spawn() without a shell in between.
 */

/**
 * Split a Windows command string into argv tokens.
 * Double quotes group a token; backslash and other escapes are left as-is
 * because registry verbs do not rely on them.
 *
 * @param {string} command
 * @returns {string[]}
 */
export function splitCommandLine(command) {
  if (typeof command !== 'string' || command.trim() === '') return [];
  /** @type {string[]} */
  const tokens = [];
  let current = '';
  let inQuotes = false;
  let started = false;
  for (const char of command) {
    if (char === '"') {
      inQuotes = !inQuotes;
      started = true;
      continue;
    }
    if (!inQuotes && (char === ' ' || char === '\t')) {
      if (started) tokens.push(current);
      current = '';
      started = false;
      continue;
    }
    current += char;
    started = true;
  }
  if (started) tokens.push(current);
  return tokens;
}

/** Placeholders the Explorer shell substitutes inside a verb command. */
const PLACEHOLDER_PATTERNS = [
  /%v\./gi, // Background verbs use "%v." for the folder itself
  /%[1IlVvWwLl]/g,
];

/**
 * True when a token is nothing but one placeholder, so the token is replaced
 * by the path instead of being concatenated with it.
 *
 * @param {string} token
 */
export function isBarePlaceholder(token) {
  return /^%[\s\S]*$/.test(token) && substitutePlaceholders(token, '\u0000') === '\u0000';
}

/**
 * Replace every shell placeholder in a token with `replacement`.
 *
 * @param {string} token
 * @param {string} replacement
 */
export function substitutePlaceholders(token, replacement) {
  let out = token;
  for (const pattern of PLACEHOLDER_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

/**
 * Turn a registry command into a launch recipe for one target path.
 *
 * @param {string} command Raw command string from the `command` subkey.
 * @param {string} targetPath Folder or file the entry should open.
 * @returns {{ executable: string, args: string[] } | null}
 */
export function buildLaunch(command, targetPath) {
  const tokens = splitCommandLine(command);
  if (tokens.length === 0) return null;
  const [executable, ...rest] = tokens;
  const args = rest.map((token) =>
    isBarePlaceholder(token) ? targetPath : substitutePlaceholders(token, targetPath),
  );
  return { executable, args };
}
