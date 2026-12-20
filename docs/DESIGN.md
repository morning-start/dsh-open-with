# 打开方式 —— 设计稿

给 DSH 加一条「把这个文件夹/文件用某个程序打开」的通道。用户提出的两条路
（读取系统右键菜单自动导入、手动指定 EXE）都保留，下面是补齐后的方案。

## 1. 范围

- v1 只处理**目录**：会话工作区、会话 cwd、侧边栏里的文件夹。
- 文件走同一套模型，区别只在 `{path}` 填的是文件路径，后续加。
- **不写注册表、不改右键菜单**：本插件只读系统菜单，写的是自己的配置。
- 不接管 Explorer 的默认打开方式，也不改文件关联。

## 2. 入口

| 位置 | 形态 | 说明 |
| --- | --- | --- |
| 会话标题旁 `…` 菜单 | 「在应用中打开 ›」二级菜单 | 目标 = 当前会话的工作区；没有配置时该项不渲染 |
| 设置 › 打开方式 | 启动项列表 | 发现、导入、手动添加、排序、启停、删除 |

菜单里只列 `enabled` 的项；`enabled: false` 的项留在设置页，不出现菜单。

## 3. 数据模型

```jsonc
{
  "apps": [
    {
      "id": "trae-cn-1a2b3c4d",       // 稳定 id：exe + argv 指纹
      "label": "通过 TRAE 打开",        // 菜单里的文字
      "executable": "C:\\APP\\agent\\Trae CN\\Trae CN.exe",
      "args": ["{path}"],              // 模板，逐项替换，不拼字符串
      "enabled": true,                 // 是否出现在菜单
      "source": "registry",            // builtin | registry | manual
      "registryKey": "Trae CN",        // 仅 registry 来源，用于重扫比对
      "hive": "HKCU",                  // HKCU | HKLM
      "needsShell": false              // .bat/.cmd 需要 cmd.exe /c
    }
  ]
}
```

两个概念分开，不要合并：

- `enabled` —— 菜单里出不出现。
- 设置页的「隐藏/折叠」只是展示，不影响启动项是否生效。

`id` 由 `exe + 归一化 argv` 哈希得到，因此重扫、改参数、换机器都能对上同一条。

## 4. 发现层（想法 1）

### 读什么

| 来源 | 注册表位置 | 能否导入 |
| --- | --- | --- |
| 目录动词 | `HKCU/HKLM\Software\Classes\Directory\shell\*` | 能 |
| 目录背景动词 | `HKCU/HKLM\Software\Classes\Directory\Background\shell\*` | 能（与上面去重） |
| Folder 类动词 | `HKLM\Software\Classes\Folder\shell\*` | 能 |
| COM 右键菜单处理程序 | `…\Directory\shellex\ContextMenuHandlers\*` | **不能**，只读展示 |

读注册表通过一次 PowerShell 进程（`-EncodedCommand`，UTF-8 输出，JSON 回传），
插件本身不加原生依赖。实现见 `src/registry.mjs`。

### 解析规则

1. 显示名优先 `MUIVerb`，其次键的默认值，再其次键名。
2. `@shell32.dll,-8506` 这类间接字符串用 `SHLoadIndirectString` 解析成
   「在此处打开命令窗口」；解析失败才退回键名。
3. 去掉 `&` 加速键标记。
4. `command` 子键按 Windows 命令行规则切成 argv；`%1 / %V / %v / %L / %W` 一律
   归一成 `{path}`。`%v.` 与 `%V\.` 都是「目录本身」，后缀丢弃。
5. `%VAR%` 展开，裸命令名（`cmd.exe`、`wsl.exe`）按 PATH 解析成绝对路径。
6. `HasSubmenu`（多级菜单）不导入：子项参数不可见，猜不如不猜，只在 skipped 里报告。
7. `LegacyDisable` 跳过。
8. 同一 `exe + argv` 多处注册时保留一条：HKCU 优先于 HKLM，前台动词优先于背景动词。
9. `explorer.exe` 无参数时要补 `{path}`，否则它打开的是「文档」目录。

### 导入流程

1. 设置页首次打开显示「发现 N 项可导入」，逐条列出：名称 / EXE / 参数模板 / 来源。
2. 用户勾选后导入 —— **不是把发现结果直接当配置**：默认全不选，或全选但一键取消。
3. 已导入过的（`id` 命中）显示「已添加」，不重复插入。
4. 重扫时只更新 `label`、`executable`（路径变了）、`args`，保留用户的 `enabled` 与顺序。
5. EXE 已不存在的旧项标「失效」，菜单里灰掉或隐藏，不静默删除。

### COM 处理程序

`ContextMenuHandlers` 的菜单文字和参数由 DLL 运行时生成，静态读不到。方案：

- 只列出名字 + CLSID + DLL 路径，标注「系统菜单扩展，无法导入」。
- 用户想用其中某个（例如 Bandizip 的解压），就走手动添加，指向该 EXE。
- 不去调 `IContextMenu` 实现枚举：崩一个第三方 DLL 就够把设置页拖垮。

## 5. 手动添加（想法 2）

三步表单：

1. **程序**：文件选择器选 `.exe`，或粘贴路径。校验存在性、是否可执行。
2. **参数**：三选一
   - 直接传路径（默认，等价于 `["{path}"]`）；
   - 自定义模板，如 `["--working-directory", "{path}"]`，支持拖入占位符；
   - 不传参数（少数程序只需要被唤起）。
3. **名称**：默认取 EXE 文件名，可改。

提供「试一下」按钮：用当前会话目录真的启动一次，失败把 stderr/退出码显示出来。
`.bat/.cmd` 勾选 `needsShell`，走 `cmd.exe /c`。

## 6. 启动语义

```js
spawn(executable, args.map(a => a.replaceAll('{path}', target)), {
  detached: true, stdio: 'ignore', windowsHide: true, cwd,
});
```

- **不经过 shell、不拼字符串**：路径里的空格、引号、`&`、`^` 都不会变成命令。
- `cwd` 只在目标本身是目录且存在时才设置为工作区，否则继承。
- `detached + unref`：DSH 关掉不影响已启动的程序。
- 失败要可见：EXE 不存在、目标不存在、spawn 的 `error` 事件，都进 toast。

### 默认应用与双击

- 配置里多一个 `defaultAppId`；设置页每行的 ☆ 设置/取消它。
- 单击标题栏图标 → 展开菜单；**双击** → 直接用默认应用打开当前目录（`POST /launch {appId:'default'}`）。
- 没有配置默认项时，双击退化成展开菜单，不会静默失败。
- 单击用 220ms 定时器与双击区分；菜单打开后按钮显示默认项徽标「默认」。

## 7. 设置页 UI

```
发现 12 项可导入  [重新扫描] [全部导入]
┌──────────────────────────────────────────┐
│ ≡  ☐ Explorer        C:\WINDOWS\explorer.exe   [已添加] │
│ ≡  ☐ 命令提示符        C:\WINDOWS\system32\…           │
│ …                                                       │
└──────────────────────────────────────────┘
启动项
┌──────────────────────────────────────────┐
│ ≡  Explorer      C:\WINDOWS\explorer.exe     ●──  ✎  ✕ │
│ ≡  VS Code       D:\Microsoft VS Code\code.exe ●──  ✎  ✕ │
│ + 添加                                                   │
└──────────────────────────────────────────┘
[恢复默认]
```

- 拖动排序 → `order` 数字，菜单按升序。
- 开关就是 `enabled`，关掉后菜单立即消失（不需要重启）。
- 编辑改名称与参数；改 EXE 视为新条目。
- 「恢复默认」= 清空后回到内置集合（Explorer / Command / PowerShell），不动注册表导入项。

## 8. 持久化

走插件自身的 Config（`cordis.patch.yml` 里那一行的 `config`），不自己写文件：
DSH 负责落盘、迁移和热更新。密钥类东西这里没有，不涉及 credentials。

## 9. 已知限制

- 多级菜单动词（`…\shell\<verb>\shell\*`）不导入。
- COM 菜单扩展不导入，只能手填 EXE。
- UWP / Store 应用只有 AppUserModelID，没有 EXE 路径，v1 不支持。
- 需要管理员权限的动词（带 `HasLUAShield`）直接拉起会失败，报告清楚即可。
- 网页以 `file://` 或 Web 版运行时，启动进程必须由 Host 侧完成，Client 只发意图。

## 10. 验收标准

- [x] 扫描本机文件夹菜单，解析出可导入项，多级菜单/无命令/EXE 缺失都有明确原因。
- [x] `%1`、`%V`、`%v.`、带引号路径、含空格的 EXE 都能正确切成 argv。
- [x] 同一命令在 HKCU/HKLM 重复注册时只留一条。
- [x] 设置页扫描并导入右键菜单项，配置写入 profile 后仍然生效。
- [x] Host 侧 `/test` 用 `cmd.exe /c exit` 验证过 spawn 链路。
- [x] 直接启动 GUI 程序时不再传 `windowsHide`（否则窗口被创建但不显示）。
- [x] 每个启动项都能拿到自己的图标（`/dsh-open-with/icon/<id>`，EXE 提取 + 缓存）。
- [ ] 导入后在**带会话**的界面里点一次，确认目标目录正确。
- [ ] 关闭启动项后菜单立即消失，重新开启后恢复。
- [ ] 手动添加一个 EXE 并能带参数启动。

## 11. 实施顺序

1. **发现与解析（已完成）**：`src/registry.mjs`、`src/command-line.mjs`、
   `src/candidates.mjs`、`src/launch.mjs`，9 个单测，`node scripts/probe-apps.mjs` 可在真机跑。
2. **Host 通道（已完成）**：`index.js` 注册 `/dsh-open-with` 前缀路由，负责扫描、
   保存、启动与试跑；配置走 `configEditor.edit`。
3. **设置页（已完成）**：`settings.section` 里的一页，扫描 → 勾选 → 导入 → 排序/启停/删除。
4. **会话入口**：只保留 `conversation.session.header.utilities` 里那一个按钮。
   标签页 `…` 菜单（`sidebar.right.tab.menu.item`）的行已经移除——宿主菜单里混入
   一串应用会让「关闭标签页」这类动作和启动应用挤在一起，得不偿失。
5. 待办：配置变更后即时刷新菜单行；文件与 UWP 应用。
