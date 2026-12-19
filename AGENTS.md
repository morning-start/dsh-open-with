# dsh-open-with

A DeepSeek Harness (DSH) bundle that sends session files, deliverables, and
workspaces to external applications.

## Layout

- `index.js` — Host half. `apply(ctx, config)` runs on the Host; register
  cleanup through `ctx.effect` / `ctx.on`.
- `client.js` — Client half, loaded as a `window.__ModuleLoader__` module.
- `cordis.patch.yml` — bundle patch that inserts the Host row.
- `locale/en.json`, `locale/zh.json` — display metadata (`meta.title`,
  `meta.description`, optional `meta.detail`).
- `icon.svg` — original artwork, exported as `./icon`.
- `src/` — dependency-free Node modules: registry scan, command-line parsing,
  candidate building, launching.
- `test/` — `node --test` suites for the pure modules.
- `docs/DESIGN.md` — the design this code follows.

## Rules

- Keep the Client module's `inject` list in sync with
  `package.json > dsh.client.inject`; only list packages the module uses.
- Keep every runtime file, locale, icon, and document listed in `files`.
- `engines.dsh` pins the DSH version the bundle was written against
  (`^0.3.0-rc.4` while this checkout targets 0.3.0-rc.4). Re-check it against
  the running version before publishing.
- No build step: the files in this directory are shipped as they are.

## Checks

```powershell
npm run check:syntax
npm test
npm run probe        # prints importable folder verbs on this machine
```

## Local install

Plugins > Add plugin > local directory `E:\Workplace\extension\dsh\dsh-open-with`,
or link it from the profile with `link:` the way the sibling plugins do.
