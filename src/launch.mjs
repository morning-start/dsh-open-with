/**
 * Start an external application for one folder.
 *
 * The target path is passed as one argv item; nothing is concatenated into a
 * shell string, so spaces and quotes in the path cannot change the command.
 */
import { spawn } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';

/**
 * @param {{ executable: string, args?: string[], needsShell?: boolean }} app
 * @param {{ path: string, cwd?: string }} target
 * @returns {{ pid: number | undefined }}
 */
export function launchApp(app, target) {
  if (!app?.executable) throw new Error('no executable configured');
  if (!existsSync(app.executable)) throw new Error(`executable not found: ${app.executable}`);
  if (!existsSync(target.path)) throw new Error(`target not found: ${target.path}`);

  const args = (app.args ?? []).map((token) => token.replaceAll('{path}', target.path));
  const cwd = target.cwd && statSync(target.cwd, { throwIfNoEntry: false })?.isDirectory() ? target.cwd : undefined;
  const base = { detached: true, stdio: 'ignore', cwd };
  // A GUI program asked to start with a hidden window can stay hidden: the
  // window exists but never shows. Console helpers are the opposite case —
  // they would flash a console, so only those get windowsHide.
  const child = app.needsShell || /\.(cmd|bat)$/i.test(app.executable)
    ? spawn(process.env.ComSpec ?? 'cmd.exe', ['/c', app.executable, ...args], { ...base, windowsHide: true })
    : spawn(app.executable, args, base);

  child.unref();
  return { pid: child.pid };
}
