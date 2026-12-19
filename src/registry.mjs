/**
 * Read the folder context-menu verbs and COM handlers that Explorer knows
 * about, without touching the registry. All reads go through one PowerShell
 * process that returns JSON, so the plugin itself stays dependency-free and
 * works on a locked-down Windows install.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, isAbsolute, delimiter } from 'node:path';

const READ_SCRIPT = String.raw`
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

# Explorer stores some menu labels as indirect strings ("@shell32.dll,-8506").
# Resolve them so the settings list shows the same words Explorer shows.
$interop = @'
using System;
using System.Runtime.InteropServices;
using System.Text;
public static class IndirectString {
  [DllImport("shlwapi.dll", CharSet = CharSet.Unicode, PreserveSig = false)]
  public static extern void SHLoadIndirectString(string source, StringBuilder buffer, uint length, IntPtr reserved);
}
'@
$canResolve = $false
try { Add-Type -TypeDefinition $interop -ErrorAction Stop; $canResolve = $true } catch { $canResolve = $false }

function Resolve-Display([string]$value) {
  if (-not $value) { return '' }
  if (-not $value.StartsWith('@')) { return $value }
  if (-not $canResolve) { return '' }
  try {
    $buffer = New-Object System.Text.StringBuilder 512
    [IndirectString]::SHLoadIndirectString($value, $buffer, 512, [IntPtr]::Zero)
    return $buffer.ToString()
  } catch { return '' }
}

$roots = @(
  @{ P = 'HKCU:\Software\Classes\Directory\shell';            H = 'HKCU'; T = 'folder' },
  @{ P = 'HKLM:\Software\Classes\Directory\shell';            H = 'HKLM'; T = 'folder' },
  @{ P = 'HKCU:\Software\Classes\Directory\Background\shell'; H = 'HKCU'; T = 'folder-background' },
  @{ P = 'HKLM:\Software\Classes\Directory\Background\shell'; H = 'HKLM'; T = 'folder-background' },
  @{ P = 'HKLM:\Software\Classes\Folder\shell';               H = 'HKLM'; T = 'folder-class' }
)

$verbs = @()
foreach ($root in $roots) {
  if (-not (Test-Path -LiteralPath $root.P)) { continue }
  foreach ($key in Get-ChildItem -LiteralPath $root.P) {
    $props = Get-ItemProperty -LiteralPath $key.PSPath
    $command = ''
    $commandKey = Join-Path $key.PSPath 'command'
    if (Test-Path -LiteralPath $commandKey) {
      $command = [string](Get-ItemProperty -LiteralPath $commandKey).'(default)'
    }
    $muiVerb = [string]$props.MUIVerb
    $displayDefault = [string]$props.'(default)'
    $displaySource = if ($muiVerb) { $muiVerb } else { $displayDefault }
    $verbs += [pscustomobject]@{
      key             = $key.PSChildName
      hive            = $root.H
      target          = $root.T
      displayDefault  = $displayDefault
      muiVerb         = $muiVerb
      display         = Resolve-Display $displaySource
      icon            = [string]$props.Icon
      extended        = [bool](Test-Path -LiteralPath (Join-Path $key.PSPath 'Extended'))
      legacyDisable   = [bool](Test-Path -LiteralPath (Join-Path $key.PSPath 'LegacyDisable'))
      hasSubmenu      = [bool](Test-Path -LiteralPath (Join-Path $key.PSPath 'shell'))
      command         = $command
    }
  }
}

$handlers = @()
$seenHandlers = @{}
foreach ($root in @(
  @{ P = 'HKCU:\Software\Classes\Directory\shellex\ContextMenuHandlers'; H = 'HKCU' },
  @{ P = 'HKLM:\Software\Classes\Directory\shellex\ContextMenuHandlers'; H = 'HKLM' }
)) {
  if (-not (Test-Path -LiteralPath $root.P)) { continue }
  foreach ($key in Get-ChildItem -LiteralPath $root.P) {
    $clsid = [string](Get-ItemProperty -LiteralPath $key.PSPath).'(default)'
    if (-not $clsid) { continue }
    if ($seenHandlers.ContainsKey("$($key.PSChildName)|$clsid")) { continue }
    $seenHandlers["$($key.PSChildName)|$clsid"] = $true
    $dll = ''
    foreach ($hive in @('HKLM', 'HKCU')) {
      if ($dll) { continue }
      $dll = [string](Get-ItemProperty -LiteralPath "$($hive):\Software\Classes\CLSID\$clsid\InprocServer32").'(default)'
    }
    $handlers += [pscustomobject]@{
      key   = $key.PSChildName
      hive  = $root.H
      clsid = $clsid
      dll   = $dll
    }
  }
}

[pscustomobject]@{ verbs = $verbs; handlers = $handlers } | ConvertTo-Json -Depth 5 -Compress
`;

/**
 * Run one PowerShell process and parse its JSON answer.
 *
 * @returns {Promise<{ verbs: any[], handlers: any[] }>}
 */
export function readShellMenu() {
  return new Promise((resolve, reject) => {
    const powershell = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    const encoded = Buffer.from(READ_SCRIPT, 'utf16le').toString('base64');
    const child = spawn(
      powershell,
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded],
      { windowsHide: true },
    );
    /** @type {Buffer[]} */
    const out = [];
    /** @type {Buffer[]} */
    const err = [];
    child.stdout.on('data', (chunk) => out.push(chunk));
    child.stderr.on('data', (chunk) => err.push(chunk));
    child.on('error', reject);
    child.on('close', (code) => {
      const text = Buffer.concat(out).toString('utf8').trim();
      if (!text) {
        reject(new Error(`registry scan produced no output (exit ${code}): ${Buffer.concat(err).toString('utf8').trim()}`));
        return;
      }
      try {
        const parsed = JSON.parse(text);
        resolve({ verbs: parsed.verbs ?? [], handlers: parsed.handlers ?? [] });
      } catch (error) {
        reject(new Error(`registry scan returned unparseable JSON: ${error.message}`));
      }
    });
  });
}

/** Expand %VAR% references the way the shell does. */
export function expandEnvironment(value) {
  return String(value ?? '').replace(/%([^%]+)%/g, (match, name) => {
    const key = Object.keys(process.env).find((candidate) => candidate.toLowerCase() === String(name).toLowerCase());
    return key ? process.env[key] : match;
  });
}

/**
 * Turn a bare executable name into an absolute path: registry verbs rely on
 * PATH for cmd.exe, powershell.exe, wsl.exe and similar.
 *
 * @param {string} executable
 * @returns {string | null}
 */
export function resolveExecutable(executable) {
  const expanded = expandEnvironment(executable).replace(/^"/, '').replace(/"$/, '');
  if (!expanded) return null;
  if (isAbsolute(expanded)) return existsSync(expanded) ? expanded : null;
  const pathValue = process.env.PATH ?? '';
  for (const dir of pathValue.split(delimiter)) {
    if (!dir) continue;
    const candidate = join(dir, expanded);
    if (existsSync(candidate)) return candidate;
    if (!/\.[a-z0-9]+$/i.test(expanded)) {
      for (const extension of ['.exe', '.cmd', '.bat', '.com']) {
        const withExtension = candidate + extension;
        if (existsSync(withExtension)) return withExtension;
      }
    }
  }
  return null;
}
