window.__ModuleLoader__.load({
  id: '@morning-start/dsh-open-with',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useCallback, useEffect, useMemo, useRef, useState } = React;

    const BASE = '/dsh-open-with';

    /** Read the Host reply once, so a failure always carries a reason. */
    async function api(path, body) {
      const init = body === undefined
        ? { method: 'GET' }
        : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) };
      const response = await fetch(BASE + path, init);
      const text = await response.text();
      let data = {};
      if (text !== '') {
        try {
          data = JSON.parse(text);
        } catch {
          throw new Error(text.slice(0, 200) || `HTTP ${response.status}`);
        }
      }
      if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);
      return data;
    }

    const STRINGS = {
      zh: {
        title: '打开方式',
        intro: '把会话的工作目录交给外部应用打开。可以从系统的文件夹右键菜单导入，也可以自己指定程序。',
        scan: '扫描系统右键菜单',
        scanning: '正在扫描…',
        importSelected: '导入选中',
        candidates: '发现 {count} 项可导入',
        imported: '已添加',
        comHandlers: '系统菜单扩展（由 DLL 生成，无法导入）：{count} 项',
        skipped: '跳过 {count} 项（多级菜单或缺少命令）',
        apps: '启动项',
        empty: '还没有启动项。导入系统菜单项，或手动添加一个程序。',
        add: '添加',
        addTitle: '手动添加',
        label: '名称',
        executable: '程序路径（.exe）',
        args: '参数（用 {path} 代表目录，可留空）',
        save: '保存',
        saving: '保存中…',
        saved: '已保存',
        test: '试一下',
        setDefault: '双击图标时用它打开',
        isDefault: '默认',
        remove: '删除',
        up: '上移',
        down: '下移',
        enabled: '显示',
        openWith: '在应用中打开',
        noApps: '还没有可用的启动项，先去设置里添加。',
        noneEnabled: '启动项都被关掉了。',
        failed: '失败',
        needLabel: '名称和程序路径都要填。',
      },
      en: {
        title: 'Open with',
        intro: 'Send the session working directory to an external application. Import the folder menu of Windows, or point at a program yourself.',
        scan: 'Scan Windows folder menu',
        scanning: 'Scanning…',
        importSelected: 'Import selected',
        candidates: 'Found {count} importable entries',
        imported: 'Added',
        comHandlers: 'Shell extensions built by DLLs (cannot be imported): {count}',
        skipped: 'Skipped {count} entries (submenus or missing commands)',
        apps: 'Entries',
        empty: 'No entries yet. Import from the folder menu or add a program.',
        add: 'Add',
        addTitle: 'Add manually',
        label: 'Name',
        executable: 'Program path (.exe)',
        args: 'Arguments ({path} is the directory, may be empty)',
        save: 'Save',
        saving: 'Saving…',
        saved: 'Saved',
        test: 'Try it',
        setDefault: 'Use this on double-click',
        isDefault: 'Default',
        remove: 'Remove',
        up: 'Move up',
        down: 'Move down',
        enabled: 'Show',
        openWith: 'Open with',
        noApps: 'No entries yet. Add one in Settings.',
        noneEnabled: 'Every entry is turned off.',
        failed: 'Failed',
        needLabel: 'Name and program path are both required.',
      },
    };

    const S = {
      page: { display: 'flex', flexDirection: 'column', gap: 18, padding: '4px 0 32px', maxWidth: 780 },
      h1: { fontSize: 18, fontWeight: 600, margin: 0, color: 'var(--dsw-alias-label-primary, inherit)' },
      intro: { margin: 0, fontSize: 13, lineHeight: 1.6, color: 'var(--dsw-alias-label-secondary, inherit)' },
      group: { display: 'flex', flexDirection: 'column', gap: 8 },
      groupTitle: { fontSize: 13, fontWeight: 600, color: 'var(--dsw-alias-label-primary, inherit)' },
      row: {
        display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px',
        border: '1px solid var(--dsw-alias-border-l1, rgba(128,128,128,0.28))',
        borderRadius: 10,
        background: 'var(--dsw-alias-bg-layer-1, transparent)',
      },
      rowDisabled: { opacity: 0.55 },
      grow: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 },
      name: { fontSize: 13, color: 'var(--dsw-alias-label-primary, inherit)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
      path: { fontSize: 11, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', color: 'var(--dsw-alias-label-tertiary, inherit)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
      button: {
        appearance: 'none', border: '1px solid var(--dsw-alias-border-l1, rgba(128,128,128,0.28))',
        background: 'transparent', color: 'var(--dsw-alias-label-primary, inherit)',
        borderRadius: 8, padding: '5px 10px', fontSize: 12, cursor: 'pointer', lineHeight: 1.3,
      },
      primary: {
        appearance: 'none', border: 'none', background: 'var(--dsw-alias-brand-primary, #3b82f6)',
        color: 'var(--dsw-alias-label-on-color, #fff)', borderRadius: 8, padding: '6px 12px',
        fontSize: 12, cursor: 'pointer', lineHeight: 1.3,
      },
      danger: { color: 'var(--dsw-alias-text-danger, #e5484d)' },
      switch: {
        appearance: 'none', width: 34, height: 20, borderRadius: 10, border: 'none',
        position: 'relative', cursor: 'pointer', flex: 'none', padding: 0,
        background: 'rgba(128,128,128,0.35)', transition: 'background 120ms ease',
      },
      switchOn: { background: 'var(--dsw-alias-brand-primary, #3b82f6)' },
      knob: {
        position: 'absolute', top: 2, left: 2, width: 16, height: 16, borderRadius: 8,
        background: '#fff', transition: 'transform 120ms ease',
      },
      knobOn: { transform: 'translateX(14px)' },
      input: {
        width: '100%', boxSizing: 'border-box', padding: '6px 9px', fontSize: 12,
        borderRadius: 8, color: 'var(--dsw-alias-label-primary, inherit)',
        border: '1px solid var(--dsw-alias-input-border, rgba(128,128,128,0.28))',
        background: 'var(--dsw-alias-input-bg, transparent)',
      },
      hint: { fontSize: 11, color: 'var(--dsw-alias-label-tertiary, inherit)' },
      error: { fontSize: 12, color: 'var(--dsw-alias-text-danger, #e5484d)' },
      ok: { fontSize: 12, color: 'var(--dsw-alias-label-secondary, inherit)' },
      menu: {
        position: 'fixed', minWidth: 176, maxWidth: 264, padding: 6, zIndex: 70,
        borderRadius: 10, border: '1px solid var(--dsw-alias-border-l1, rgba(128,128,128,0.28))',
        background: 'var(--dsw-alias-bg-overlay, var(--dsw-alias-bg-layer-1, #1f2024))',
        boxShadow: '0 12px 32px rgba(0,0,0,0.28)',
        display: 'flex', flexDirection: 'column', gap: 2,
      },
      menuItem: {
        appearance: 'none', border: 'none', background: 'transparent', textAlign: 'left',
        color: 'var(--dsw-alias-label-primary, inherit)', padding: '7px 9px', borderRadius: 7,
        fontSize: 12, cursor: 'pointer', overflow: 'hidden',
        display: 'flex', alignItems: 'center', gap: 8, width: '100%',
      },
      headerButton: {
        appearance: 'none', border: '1px solid transparent', background: 'transparent',
        color: 'var(--dsw-alias-label-secondary, inherit)', borderRadius: 8,
        display: 'inline-flex', alignItems: 'center', gap: 5, padding: '4px 8px',
        fontSize: 12, cursor: 'pointer', lineHeight: 1,
      },
      headerIconButton: {
        appearance: 'none', border: '1px solid transparent', background: 'transparent',
        color: 'var(--dsw-alias-label-secondary, inherit)', borderRadius: 8,
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        width: 28, height: 28, padding: 0, cursor: 'pointer', lineHeight: 1,
      },
    };

    /** Menu rows show the app, not the sentence: drop 通过/在…中打开 wrappers. */
    function shortLabel(label) {
      const text = String(label ?? '').trim();
      const stripped = text
        .replace(/^通过\s*/, '')
        .replace(/^在\s*/, '')
        .replace(/\s*中打开$/, '')
        .replace(/\s*打开$/, '')
        .trim();
      return stripped === '' ? text : stripped;
    }

    function createComponents(ctx) {
      const readLang = () => {
        try {
          const snapshot = ctx.locale?.getLocale?.();
          const id = String(snapshot?.id ?? snapshot?.locale ?? snapshot?.localeId ?? 'zh');
          return id.toLowerCase().startsWith('en') ? 'en' : 'zh';
        } catch {
          return 'zh';
        }
      };

      function useT() {
        const [lang, setLang] = useState(readLang);
        useEffect(() => {
          try {
            const subscribe = ctx.locale?.subscribe;
            if (typeof subscribe !== 'function') return undefined;
            const dispose = subscribe.call(ctx.locale, () => setLang(readLang()));
            return typeof dispose === 'function' ? dispose : undefined;
          } catch {
            return undefined;
          }
        }, []);
        return useCallback((key, values) => {
          const template = (STRINGS[lang] ?? STRINGS.zh)[key] ?? key;
          if (values === undefined) return template;
          return template.replace(/\{(\w+)\}/g, (match, name) => (name in values ? String(values[name]) : match));
        }, [lang]);
      }

      function Button({ kind, children, ...rest }) {
        const style = kind === 'primary' ? S.primary : kind === 'danger' ? { ...S.button, ...S.danger } : S.button;
        return h('button', { type: 'button', style, ...rest }, children);
      }

      function Toggle({ on, onToggle, label }) {
        return h('button', {
          type: 'button',
          title: label,
          'aria-label': label,
          'aria-pressed': on,
          style: on ? { ...S.switch, ...S.switchOn } : S.switch,
          onClick: onToggle,
        }, h('span', { style: on ? { ...S.knob, ...S.knobOn } : S.knob }));
      }

      function SettingsSection() {
        const t = useT();
        const [apps, setApps] = useState(null);
        const [defaultAppId, setDefaultAppId] = useState('');
        const [scan, setScan] = useState(null);
        const [selected, setSelected] = useState({});
        const [busy, setBusy] = useState('');
        const [error, setError] = useState('');
        const [notice, setNotice] = useState('');
        const [draft, setDraft] = useState({ label: '', executable: '', args: '' });

        const load = useCallback(async () => {
          try {
            const state = await api('/state');
            setApps(state.apps ?? []);
            setDefaultAppId(state.defaultAppId ?? '');
            setError('');
          } catch (failure) {
            setError(failure.message);
          }
        }, []);

        useEffect(() => { load(); }, [load]);

        const persist = useCallback(async (nextApps, nextDefault = defaultAppId) => {
          setBusy('save');
          setError('');
          try {
            const result = await api('/save', { apps: nextApps, defaultAppId: nextDefault });
            setApps(result.apps ?? nextApps);
            setDefaultAppId(result.defaultAppId ?? '');
            window.dispatchEvent(new Event('dsh-open-with:changed'));
            setNotice(t('saved'));
            window.setTimeout(() => setNotice(''), 1600);
          } catch (failure) {
            setError(failure.message);
          } finally {
            setBusy('');
          }
        }, [defaultAppId, t]);

        const runScan = useCallback(async () => {
          setBusy('scan');
          setError('');
          try {
            const result = await api('/scan', {});
            setScan(result);
            setSelected({});
          } catch (failure) {
            setError(failure.message);
          } finally {
            setBusy('');
          }
        }, []);

        const importSelected = useCallback(async () => {
          if (!scan || !apps) return;
          const existing = new Set(apps.map((app) => app.id));
          const additions = [];
          for (const candidate of scan.candidates) {
            if (!selected[candidate.id] || existing.has(candidate.id)) continue;
            additions.push({
              id: candidate.id,
              label: candidate.label,
              executable: candidate.executable,
              args: candidate.args ?? ['{path}'],
              enabled: true,
              source: 'registry',
              registryKey: candidate.registryKey ?? '',
              hive: candidate.hive ?? '',
              needsShell: candidate.needsShell === true,
            });
          }
          if (additions.length === 0) return;
          await persist([...apps, ...additions]);
          setSelected({});
        }, [apps, persist, scan, selected]);

        const updateAt = useCallback((index, patch) => {
          if (!apps) return;
          const next = apps.map((app, position) => (position === index ? { ...app, ...patch } : app));
          persist(next);
        }, [apps, persist]);

        const move = useCallback((index, delta) => {
          if (!apps) return;
          const target = index + delta;
          if (target < 0 || target >= apps.length) return;
          const next = [...apps];
          const [item] = next.splice(index, 1);
          next.splice(target, 0, item);
          persist(next);
        }, [apps, persist]);

        const addManual = useCallback(async () => {
          const label = draft.label.trim();
          const executable = draft.executable.trim();
          if (!label || !executable) {
            setError(t('needLabel'));
            return;
          }
          const args = draft.args.trim() === ''
            ? ['{path}']
            : draft.args.split(/\s+/).map((token) => token.replace(/^"(.*)"$/, '$1'));
          const id = `manual-${Date.now().toString(36)}`;
          await persist([...(apps ?? []), {
            id, label, executable, args, enabled: true, source: 'manual',
            registryKey: '', hive: '', needsShell: /\.(cmd|bat)$/i.test(executable),
          }]);
          setDraft({ label: '', executable: '', args: '' });
        }, [apps, draft, persist, t]);

        const tryApp = useCallback(async (app) => {
          setBusy(`test:${app.id}`);
          setError('');
          try {
            const result = await api('/test', {
              app: { ...app, id: 'test', label: app.label },
              sessionId: undefined,
            });
            setNotice(`${t('test')}: ${result.path}`);
            window.setTimeout(() => setNotice(''), 2400);
          } catch (failure) {
            setError(`${t('test')} ${t('failed')}: ${failure.message}`);
          } finally {
            setBusy('');
          }
        }, [t]);

        const body = [];

        body.push(h('div', { key: 'head' },
          h('h2', { style: S.h1 }, t('title')),
          h('p', { style: { ...S.intro, marginTop: 6 } }, t('intro'))));

        const scanControls = [
          h(Button, { key: 'scan', onClick: runScan, disabled: busy === 'scan' },
            busy === 'scan' ? t('scanning') : t('scan')),
        ];
        if (scan) {
          const chosen = Object.values(selected).filter(Boolean).length;
          scanControls.push(h(Button, {
            key: 'import', kind: 'primary', onClick: importSelected, disabled: chosen === 0 || busy === 'save',
          }, `${t('importSelected')}${chosen > 0 ? ` · ${chosen}` : ''}`));
        }
        body.push(h('div', { key: 'scanbar', style: { display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' } }, scanControls));

        if (error) body.push(h('div', { key: 'err', style: S.error }, error));
        if (notice) body.push(h('div', { key: 'ok', style: S.ok }, notice));

        if (scan) {
          const rows = scan.candidates.map((candidate) => h('label', {
            key: `${candidate.hive}:${candidate.registryKey}:${candidate.id}`,
            style: { ...S.row, cursor: candidate.imported ? 'default' : 'pointer', ...(candidate.imported ? S.rowDisabled : {}) },
          },
          h('input', {
            type: 'checkbox',
            disabled: candidate.imported,
            checked: selected[candidate.id] === true || candidate.imported,
            onChange: (event) => setSelected((current) => ({ ...current, [candidate.id]: event.target.checked })),
          }),
          h('div', { style: S.grow },
            h('div', { style: S.name }, candidate.label),
            h('div', { style: S.path }, `${candidate.executable} ${(candidate.args ?? []).join(' ')}`)),
          candidate.imported ? h('span', { style: S.hint }, t('imported')) : null));

          body.push(h('div', { key: 'cand', style: S.group },
            h('div', { style: S.groupTitle }, t('candidates', { count: scan.candidates.length })),
            ...rows,
            scan.comHandlers.length > 0
              ? h('div', { style: S.hint }, t('comHandlers', { count: scan.comHandlers.length }))
              : null,
            scan.skipped.length > 0
              ? h('div', { style: S.hint }, t('skipped', { count: scan.skipped.length }))
              : null));
        }

        if (apps === null) {
          body.push(h('div', { key: 'loading', style: S.hint }, '…'));
        } else if (apps.length === 0) {
          body.push(h('div', { key: 'empty', style: S.hint }, t('empty')));
        } else {
          body.push(h('div', { key: 'apps', style: S.group },
            h('div', { style: S.groupTitle }, t('apps')),
            ...apps.map((app, index) => h('div', {
              key: app.id,
              style: { ...S.row, ...(app.enabled ? {} : S.rowDisabled) },
            },
            h('img', {
              src: `${BASE}/icon/${encodeURIComponent(app.id)}`,
              width: 22,
              height: 22,
              alt: '',
              style: { width: 22, height: 22, flex: 'none', borderRadius: 4 },
              onError: (event) => { event.currentTarget.style.visibility = 'hidden'; },
            }),
            h('div', { style: S.grow },
              h('div', { style: S.name }, app.label),
              h('div', { style: S.path }, `${app.executable} ${(app.args ?? []).join(' ')}`)),
            h(Button, { onClick: () => move(index, -1), title: t('up'), disabled: index === 0 }, '↑'),
            h(Button, { onClick: () => move(index, 1), title: t('down'), disabled: index === apps.length - 1 }, '↓'),
            h(Button, { onClick: () => tryApp(app), disabled: busy === `test:${app.id}` }, t('test')),
            h(Button, {
              onClick: () => persist(apps, defaultAppId === app.id ? '' : app.id),
              title: t('setDefault'),
              'aria-pressed': defaultAppId === app.id,
            }, defaultAppId === app.id ? '★' : '☆'),
            h(Toggle, {
              on: app.enabled,
              label: t('enabled'),
              onToggle: () => updateAt(index, { enabled: !app.enabled }),
            }),
            h(Button, {
              kind: 'danger',
              onClick: () => persist(apps.filter((entry) => entry.id !== app.id)),
            }, t('remove'))))));
        }

        body.push(h('div', { key: 'add', style: S.group },
          h('div', { style: S.groupTitle }, t('addTitle')),
          h('div', { style: { display: 'grid', gridTemplateColumns: '160px 1fr', gap: 8 } },
            h('input', {
              style: S.input, placeholder: t('label'), value: draft.label,
              onChange: (event) => setDraft({ ...draft, label: event.target.value }),
            }),
            h('input', {
              style: S.input, placeholder: t('executable'), value: draft.executable,
              onChange: (event) => setDraft({ ...draft, executable: event.target.value }),
            })),
          h('input', {
            style: S.input, placeholder: t('args'), value: draft.args,
            onChange: (event) => setDraft({ ...draft, args: event.target.value }),
          }),
          h('div', null, h(Button, { kind: 'primary', onClick: addManual, disabled: busy === 'save' }, t('add')))));

        return h('div', { style: S.page }, ...body.filter(Boolean));
      }

      function HeaderButton(props) {
        const t = useT();
        const [open, setOpen] = useState(false);
        const [apps, setApps] = useState(null);
        const [defaultId, setDefaultId] = useState('');
        const [error, setError] = useState('');
        const [rect, setRect] = useState(null);
        const buttonRef = useRef(null);
        const menuRef = useRef(null);
        const clickTimer = useRef(null);

        const load = useCallback(async () => {
          try {
            const state = await api('/state');
            setApps((state.apps ?? []).filter((app) => app.enabled));
            setDefaultId(state.defaultAppId ?? '');
            setError('');
          } catch (failure) {
            setError(failure.message);
          }
        }, []);

        // Measure the button that was actually clicked. A detached ref (React
        // re-mounted the node) reports a zero rect, which used to anchor the
        // menu to the far left of the window.
        const toggle = useCallback((event) => {
          const next = !open;
          setOpen(next);
          if (!next) return;
          const element = event?.currentTarget ?? buttonRef.current;
          const box = element ? element.getBoundingClientRect() : null;
          setRect(box && box.width > 0 && box.height > 0
            ? { top: box.bottom, right: box.right }
            : null);
          load();
        }, [load, open]);

        // A configured default makes the button a one-click launcher; the
        // menu stays available through the click that no second click follows.
        useEffect(() => { void load(); }, [load]);
        useEffect(() => {
          const onChanged = () => { void load(); };
          window.addEventListener('dsh-open-with:changed', onChanged);
          return () => window.removeEventListener('dsh-open-with:changed', onChanged);
        }, [load]);

        const onButtonClick = useCallback((event) => {
          const currentTarget = event.currentTarget;
          if (clickTimer.current) {
            clearTimeout(clickTimer.current);
            clickTimer.current = null;
          }
          clickTimer.current = window.setTimeout(() => {
            clickTimer.current = null;
            toggle({ currentTarget });
          }, 220);
        }, [toggle]);

        const onButtonDoubleClick = useCallback(async (event) => {
          if (clickTimer.current) {
            clearTimeout(clickTimer.current);
            clickTimer.current = null;
          }
          if (!defaultId) {
            toggle({ currentTarget: event.currentTarget });
            return;
          }
          setError('');
          try {
            await api('/launch', { appId: 'default', sessionId: props.sessionId });
          } catch (failure) {
            setError(`${t('failed')}: ${failure.message}`);
            setOpen(true);
          }
        }, [defaultId, props.sessionId, t, toggle]);

        useEffect(() => () => {
          if (clickTimer.current) clearTimeout(clickTimer.current);
        }, []);

        useEffect(() => {
          if (!open) return undefined;
          const onDown = (event) => {
            if (menuRef.current && menuRef.current.contains(event.target)) return;
            if (buttonRef.current && buttonRef.current.contains(event.target)) return;
            setOpen(false);
          };
          const onKey = (event) => { if (event.key === 'Escape') setOpen(false); };
          const onResize = () => {
            const element = buttonRef.current;
            const box = element ? element.getBoundingClientRect() : null;
            if (box && box.width > 0) setRect({ top: box.bottom, right: box.right });
          };
          document.addEventListener('mousedown', onDown, true);
          document.addEventListener('keydown', onKey);
          window.addEventListener('resize', onResize);
          return () => {
            document.removeEventListener('mousedown', onDown, true);
            document.removeEventListener('keydown', onKey);
            window.removeEventListener('resize', onResize);
          };
        }, [open]);

        const run = useCallback(async (app) => {
          setOpen(false);
          setError('');
          try {
            await api('/launch', { appId: app.id, sessionId: props.sessionId });
          } catch (failure) {
            setError(`${app.label}: ${failure.message}`);
            setOpen(true);
          }
        }, [props.sessionId]);

        const MENU_WIDTH = 264;
        const viewportWidth = typeof window === 'undefined' ? 1280 : window.innerWidth;
        const rightEdge = viewportWidth - MENU_WIDTH - 8;
        const menuStyle = rect
          ? {
            ...S.menu,
            top: Math.round(rect.top + 6),
            left: Math.round(Math.min(Math.max(8, rect.right - MENU_WIDTH), Math.max(8, rightEdge))),
          }
          : { ...S.menu, top: 56, left: Math.round(Math.max(8, rightEdge)) };

        const items = [];
        if (error) items.push(h('div', { key: 'err', style: { ...S.error, padding: '6px 9px' } }, error));
        if (apps === null) {
          items.push(h('div', { key: 'loading', style: { ...S.hint, padding: '6px 9px' } }, '…'));
        } else if (apps.length === 0) {
          items.push(h('div', { key: 'none', style: { ...S.hint, padding: '6px 9px' } },
            (apps === null ? t('noApps') : t('noneEnabled'))));
        } else {
          for (const app of apps) {
            items.push(h('button', {
              key: app.id,
              type: 'button',
              style: S.menuItem,
              title: `${app.label}\n${app.executable}`,
              onClick: () => run(app),
              onMouseEnter: (event) => { event.currentTarget.style.background = 'var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.16))'; },
              onMouseLeave: (event) => { event.currentTarget.style.background = 'transparent'; },
            },
            h('img', {
              src: `${BASE}/icon/${encodeURIComponent(app.id)}`,
              width: 16,
              height: 16,
              alt: '',
              style: { width: 16, height: 16, flex: 'none', borderRadius: 3 },
              onError: (event) => { event.currentTarget.style.visibility = 'hidden'; },
            }),
            h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 } }, shortLabel(app.label)),
            app.id === defaultId
              ? h('span', { style: { flex: 'none', fontSize: 10, opacity: 0.7 } }, t('isDefault'))
              : null));
          }
        }

        return h(React.Fragment, null,
          h('button', {
            ref: buttonRef,
            type: 'button',
            style: S.headerIconButton,
            title: t('openWith'),
            'aria-label': t('openWith'),
            'aria-expanded': open,
            onClick: onButtonClick,
            onDoubleClick: onButtonDoubleClick,
          },
          h('svg', { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true },
            h('rect', { x: 3, y: 3, width: 7, height: 7, rx: 2 }),
            h('rect', { x: 14, y: 3, width: 7, height: 7, rx: 2 }),
            h('rect', { x: 3, y: 14, width: 7, height: 7, rx: 2 }),
            h('path', { d: 'M14 21 21 14' }),
            h('path', { d: 'M15.5 14 H21 V19.5' }))),
          open ? h('div', { ref: menuRef, style: menuStyle, role: 'menu' }, ...items) : null);
      }

      function SectionIcon(props) {
        const size = (props && props.size) || 16;
        return h('svg', {
          width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
          strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
        },
        h('rect', { x: 3, y: 3, width: 7, height: 7, rx: 2 }),
        h('rect', { x: 14, y: 3, width: 7, height: 7, rx: 2 }),
        h('rect', { x: 3, y: 14, width: 7, height: 7, rx: 2 }),
        h('path', { d: 'M14 21 21 14' }),
        h('path', { d: 'M15.5 14 H21 V19.5' }));
      }

      /** One row in the file panel's tab menu: "open this workspace with X". */
      function makeMenuRow(app) {
        return function MenuRow(props) {
          const t = useT();
          const [busy, setBusy] = useState(false);
          return h('button', {
            type: 'button',
            role: 'menuitem',
            disabled: busy,
            title: app.executable,
            style: {
              appearance: 'none', border: 'none', background: 'transparent',
              color: 'var(--dsw-alias-label-primary, inherit)', textAlign: 'left',
              padding: '8px 10px', borderRadius: 8, fontSize: 12, cursor: 'pointer',
              width: '100%', display: 'flex', alignItems: 'center', gap: 8,
              opacity: busy ? 0.6 : 1,
            },
            onClick: async () => {
              setBusy(true);
              try {
                await api('/launch', { appId: app.id, sessionId: props.sessionId });
              } catch (failure) {
                window.alert(`${t('failed')}: ${failure.message}`);
              } finally {
                setBusy(false);
              }
            },
          }, app.label);
        };
      }

      return { SettingsSection, HeaderButton, SectionIcon, makeMenuRow };
    }

    const ID = '@morning-start/dsh-open-with';

    return {
      inject: ['slots'],
      apply(ctx) {
        const { SettingsSection, HeaderButton, SectionIcon, makeMenuRow } = createComponents(ctx);
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: 'open-with',
          order: 60,
          label: () => '打开方式',
        }, SettingsSection));
        ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
          name: 'conversation.session.header.utilities',
          id: 'dsh-open-with',
          order: 5,
          label: () => '打开方式',
        }, HeaderButton));
        try {
          ctx.slots.inject('settings.section.icon', () => ctx.slots.register({
            name: 'settings.section.icon',
            id: 'open-with',
            order: 60,
          }, SectionIcon));
        } catch {
          // The icon hole is optional; the page works without it.
        }

        // The file panel's tab menu lists one row per configured app. The row
        // set follows the Host config, so it is re-read whenever the settings
        // page reports a save and whenever the window regains focus.
        const rows = new Map();
        let disposed = false;

        const syncRows = async () => {
          if (disposed) return;
          let apps;
          try {
            const state = await api('/state');
            apps = (state.apps ?? []).filter((app) => app.enabled);
          } catch {
            return;
          }
          if (disposed) return;
          const wanted = new Set(apps.map((app) => app.id));
          for (const [id, dispose] of rows) {
            if (wanted.has(id)) continue;
            try {
              dispose();
            } catch {
              // Already gone with the slot.
            }
            rows.delete(id);
          }
          apps.forEach((app, index) => {
            if (rows.has(app.id)) return;
            try {
              rows.set(app.id, ctx.slots.inject('sidebar.right.tab.menu.item', () => ctx.slots.register({
                name: 'sidebar.right.tab.menu.item',
                id: `dsh-open-with:${app.id}`,
                order: 100 + index,
                label: () => app.label,
              }, makeMenuRow(app))));
            } catch {
              // The panel may not exist in this composition.
            }
          });
        };

        const onFocus = () => { void syncRows(); };
        const onChanged = () => { void syncRows(); };
        window.addEventListener('focus', onFocus);
        window.addEventListener('dsh-open-with:changed', onChanged);
        void syncRows();

        ctx.effect(() => () => {
          disposed = true;
          window.removeEventListener('focus', onFocus);
          window.removeEventListener('dsh-open-with:changed', onChanged);
          for (const dispose of rows.values()) {
            try {
              dispose();
            } catch {
              // Already gone with the slot.
            }
          }
          rows.clear();
        }, 'dsh-open-with menu rows');
        void ID;
      },
    };
  },
});
