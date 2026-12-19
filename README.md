# dsh-open-with

给 DeepSeek Harness 加一个「用外部应用打开」的入口：把会话里的文件、交付物，
或者当前工作区目录，交给你自己配置的编辑器 / 终端 / 文件管理器打开。

> 当前状态：**项目骨架**。包结构、清单、补丁、文案、图标、Git 仓库都已经就位，
> 但 Host 与 Client 两半都还是空实现 —— 安装后能正常加载，暂时不会出现任何入口。

## 目录

| 路径 | 作用 |
| --- | --- |
| `index.js` | Host 半：`apply(ctx, config)` 在 Host 侧执行 |
| `client.js` | Client 半：`window.__ModuleLoader__` 模块 |
| `cordis.patch.yml` | bundle 补丁，插入 Host 插件行 |
| `locale/en.json` / `locale/zh.json` | 插件页的标题与描述 |
| `icon.svg` | 插件图标（原始绘制） |
| `docs/` | 需要单独渲染的详细说明 |

## 清单要点

- `dsh.bundle.patch` 指向 `cordis.patch.yml`，插件行 id 为 `dsh-open-with`。
- `dsh.client.platform = web`，`immediately: true`，Client 半随页面一起加载。
- `engines.dsh = ^0.3.0-rc.4`，锁定本仓库编写时的运行时版本；升级 DSH 后先改这里。
- 没有构建步骤：仓库里的文件就是发布出去的文件。

## 本地试用

1. 在 DSH 里打开 **插件 > 添加插件**，选择本目录（或按兄弟插件的做法用 `link:` 挂进 profile）。
2. 插件页应显示标题「用其他应用打开」与上面的描述，以及 `icon.svg` 图标。
3. 在**新会话**里确认生效。

## 下一步

- [ ] 定下配置模型：应用列表（id / 名称 / 可执行文件 / 参数模板）。
- [ ] Host 半解析路径并真正启动进程，处理 Windows 与跨平台的引号、空格。
- [ ] Client 半在文件与交付物的动作位注册「用其他应用打开」。
- [ ] 补 `docs/DETAIL.md` 并在 locale 里用 `meta.detail` 指过去。
- [ ] 写一个最小冒烟测试，覆盖配置校验与路径拼接。

## 约定

实现细节与改动规则见 [AGENTS.md](AGENTS.md)。
