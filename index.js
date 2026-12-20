/**
 * Host half of dsh-open-with.
 *
 * Provides the three things the browser half cannot do itself:
 *   1. read the Windows folder context menu (registry, through one PowerShell)
 *   2. start an external application for a folder
 *   3. persist the configured app list through the profile config editor
 *
 * The Client half talks to the prefix route `/dsh-open-with`.
 */
import schema from '@deepseek-ai/schemastery';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { buildCandidates } from './src/candidates.mjs';
import { launchApp } from './src/launch.mjs';
import { readShellMenu } from './src/registry.mjs';

export const name = 'dsh-open-with';
export const inject = ['webServer'];

const AppEntry = schema.object({
  id: schema.string().required(),
  label: schema.string().required(),
  executable: schema.string().required(),
  args: schema.array(schema.string()).default([]),
  enabled: schema.boolean().default(true),
  source: schema.union(['builtin', 'registry', 'manual']).default('manual'),
  registryKey: schema.string().default(''),
  hive: schema.string().default(''),
  needsShell: schema.boolean().default(false),
});

export const Config = schema.object({
  apps: schema.array(AppEntry).default([]),
  /** Id of the entry a double-click on the header button launches directly. */
  defaultAppId: schema.string().default(''),
});

const SYSTEM_ROOT = process.env.SystemRoot ?? 'C:\\Windows';
const run = promisify(execFile);
const ICON_DIR = join(tmpdir(), 'dsh-open-with-icons');

/**
 * Extract the icon Windows shows for one executable and cache it as a PNG.
 * The cache key is the executable path; a stale icon after an upgrade is a
 * cosmetic problem, not a correctness one, so the key ignores mtime.
 *
 * @param {string} executable
 * @returns {Promise<Buffer | null>}
 */
async function iconFile(executable) {
  const key = createHash('sha1').update(executable.toLowerCase()).digest('hex').slice(0, 20);
  const png = join(ICON_DIR, `${key}.png`);
  try {
    return await readFile(png);
  } catch {
    // Not cached yet: extract below.
  }
  await mkdir(ICON_DIR, { recursive: true }).catch(() => {});
  const quote = (value) => String(value).replace(/'/g, "''");
  const script = [
    'Add-Type -AssemblyName System.Drawing',
    '$ErrorActionPreference = "Stop"',
    'try {',
    `  $i = [System.Drawing.Icon]::ExtractAssociatedIcon('${quote(executable)}')`,
    '  if ($i -ne $null) {',
    `    $b = $i.ToBitmap()`,
    `    $b.Save('${quote(png)}', [System.Drawing.Imaging.ImageFormat]::Png)`,
    '    $b.Dispose()',
    '  }',
    '} catch { }',
  ].join('\n');
  const powershell = join(SYSTEM_ROOT, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  try {
    await run(powershell, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')], { windowsHide: true, timeout: 8000 });
  } catch {
    return null;
  }
  try {
    return await readFile(png);
  } catch {
    return null;
  }
}

/** First-run entries: enough to use the feature before scanning anything. */
const BUILTIN_APPS = [
  {
    id: 'builtin-explorer',
    label: '文件资源管理器',
    executable: `${SYSTEM_ROOT}\\explorer.exe`,
    args: ['{path}'],
    enabled: true,
    source: 'builtin',
    needsShell: false,
  },
  {
    id: 'builtin-cmd',
    label: '命令提示符',
    executable: `${SYSTEM_ROOT}\\System32\\cmd.exe`,
    args: ['/s', '/k', 'pushd', '{path}'],
    enabled: true,
    source: 'builtin',
    needsShell: false,
  },
  {
    id: 'builtin-powershell',
    label: 'PowerShell',
    executable: `${SYSTEM_ROOT}\\System32\\WindowsPowerShell\\v1.0\\powershell.exe`,
    args: ['-noexit', '-WorkingDirectory', '{path}'],
    enabled: true,
    source: 'builtin',
    needsShell: false,
  },
];

/** Fill missing fields and drop entries that cannot possibly launch. */
export function normalizeApps(input) {
  if (!Array.isArray(input)) return [];
  return input
    .filter((entry) => entry && typeof entry === 'object')
    .map((entry) => ({
      id: String(entry.id ?? '').trim(),
      label: String(entry.label ?? '').trim(),
      executable: String(entry.executable ?? '').trim(),
      args: Array.isArray(entry.args) ? entry.args.map((arg) => String(arg)) : [],
      enabled: entry.enabled !== false,
      source: ['builtin', 'registry', 'manual'].includes(entry.source) ? entry.source : 'manual',
      registryKey: String(entry.registryKey ?? ''),
      hive: String(entry.hive ?? ''),
      needsShell: entry.needsShell === true,
    }))
    .filter((entry) => entry.id && entry.label && entry.executable);
}

/**
 * Resolve the folder one session works in. The Client only ever sends a
 * session id; it never gets to name an arbitrary path to launch.
 */
function sessionDirectory(ctx, sessionId) {
  if (typeof sessionId !== 'string' || sessionId === '') return undefined;
  try {
    const agent = ctx.get('agents')?.get(sessionId);
    const session = agent?.session ?? agent;
    const directory = ctx.get('workingDirectory');
    if (!session || !directory) return undefined;
    return directory.get(session) ?? undefined;
  } catch {
    return undefined;
  }
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    /** @type {Buffer[]} */
    const chunks = [];
    let size = 0;
    request.on('data', (chunk) => {
      size += chunk.length;
      if (size > 1_000_000) {
        reject(new Error('request body too large'));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8').trim();
      if (text === '') {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(text));
      } catch (error) {
        reject(new Error(`invalid JSON body: ${error.message}`));
      }
    });
    request.on('error', reject);
  });
}

function sendJson(response, status, body) {
  const text = JSON.stringify(body);
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(text),
  });
  response.end(text);
}

/**
 * @param {any} ctx
 * @param {{ apps: any[] }} state
 * @param {any} config
 */
function createHandler(ctx, state, config) {
  const effective = () => (state.apps.length > 0 ? state.apps : BUILTIN_APPS);
  const defaultApp = () => effective().find((app) => app.id === state.defaultAppId);

  const persist = async (apps, defaultAppId) => {
    const entry = ctx.fiber?.entry;
    const editor = ctx.get('configEditor');
    if (!entry || !editor) throw new Error('这个 profile 里无法保存配置');
    await editor.edit(entry, (current) => ({ ...current, apps, defaultAppId }));
  };

  return async function handle(request, response) {
    const url = new URL(request.url ?? '/', 'http://localhost');
    const route = url.pathname.slice('/dsh-open-with'.length) || '/';
    try {
      if (route === '/state' && request.method === 'GET') {
        sendJson(response, 200, {
          apps: effective(),
          configured: state.apps.length > 0,
          defaultAppId: defaultApp()?.id ?? '',
          builtins: BUILTIN_APPS,
        });
        return;
      }

      if (route === '/scan' && request.method === 'POST') {
        const raw = await readShellMenu();
        const known = new Set(effective().map((app) => app.id));
        const result = buildCandidates(raw, process.cwd());
        sendJson(response, 200, {
          candidates: result.candidates.map((candidate) => ({
            ...candidate,
            imported: known.has(candidate.id),
          })),
          comHandlers: result.comHandlers,
          skipped: result.skipped,
        });
        return;
      }

      if (route === '/save' && request.method === 'POST') {
        const body = await readBody(request);
        const apps = normalizeApps(body.apps);
        const requested = String(body.defaultAppId ?? '');
        const defaultAppId = apps.some((app) => app.id === requested) ? requested : '';
        await persist(apps, defaultAppId);
        state.apps = apps;
        state.defaultAppId = defaultAppId;
        sendJson(response, 200, { apps, defaultAppId, saved: true });
        return;
      }

      if (route.startsWith('/icon/') && request.method === 'GET') {
        const id = decodeURIComponent(route.slice('/icon/'.length));
        const app = effective().find((candidate) => candidate.id === id);
        const bytes = app ? await iconFile(app.executable) : null;
        if (!bytes) {
          response.writeHead(404, { 'cache-control': 'no-store' });
          response.end();
          return;
        }
        response.writeHead(200, {
          'content-type': 'image/png',
          'cache-control': 'public, max-age=86400',
          'content-length': bytes.length,
        });
        response.end(bytes);
        return;
      }

      if (route === '/launch' && request.method === 'POST') {
        const body = await readBody(request);
        const app = body.appId === 'default'
          ? defaultApp()
          : effective().find((candidate) => candidate.id === body.appId);
        if (!app) {
          sendJson(response, 404, { error: '这个启动项已经不存在了' });
          return;
        }
        const path = sessionDirectory(ctx, body.sessionId);
        if (!path || !existsSync(path)) {
          sendJson(response, 409, { error: '拿不到这个会话的目录' });
          return;
        }
        try {
          const result = launchApp(app, { path });
          sendJson(response, 200, { ok: true, path, pid: result.pid });
        } catch (error) {
          sendJson(response, 500, { error: error instanceof Error ? error.message : String(error) });
        }
        return;
      }

      if (route === '/test' && request.method === 'POST') {
        const body = await readBody(request);
        const app = normalizeApps([{ ...body.app, id: 'test', label: body.app?.label || 'test' }])[0];
        if (!app) {
          sendJson(response, 400, { error: '程序路径为空' });
          return;
        }
        const path = sessionDirectory(ctx, body.sessionId) ?? process.cwd();
        try {
          launchApp(app, { path });
          sendJson(response, 200, { ok: true, path });
        } catch (error) {
          sendJson(response, 500, { error: error instanceof Error ? error.message : String(error) });
        }
        return;
      }

      sendJson(response, 404, { error: `unknown route ${route}` });
    } catch (error) {
      sendJson(response, 500, { error: error instanceof Error ? error.message : String(error) });
    }
  };
}

/**
 * @param {any} ctx
 * @param {{ apps?: any[] }} config
 */
export function apply(ctx, config) {
  const state = { apps: normalizeApps(config?.apps), defaultAppId: String(config?.defaultAppId ?? '') };
  const handler = createHandler(ctx, state, config);
  ctx.effect(
    () => ctx.webServer.register({ kind: 'prefix', path: '/dsh-open-with', auth: 'required', handler }),
    'dsh-open-with web routes',
  );
}
