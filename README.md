# dsh-open-with

给 DeepSeek Harness 加一个「用外部应用打开」的入口：把会话里的文件、交付物，
或者当前工作区目录，交给你自己配置的编辑器 / 终端 / 文件管理器打开。

> 当前状态：**设置页可用**。能扫描系统文件夹菜单、导入候选、手动添加、启停与排序，
> Host 侧真正拉起进程；会话标题旁与文件面板菜单的入口已注册，但还没有会话可以实测。
> 设计见 [docs/DESIGN.md](docs/DESIGN.md)。

## 已经能做的事

```powershell
npm test                          # 9 个单测：命令行解析、占位符、去重、指纹
node scripts/probe-apps.mjs .     # 打印本机文件夹菜单里能导入的动词
```

在 DSH 里（沙盒 profile 已验证）：

- 设置 › 打开方式：扫描出 12 项可导入、勾选导入、启停、上下移、删除、手动添加、试一下。
- 扫描结果保留占位符（`{path}`），导入后按会话目录替换，不经 shell 拼接。
- 配置存进 profile 的那一行 `config`，改动由 DSH 落盘。
- 标题栏按钮是纯图标，下拉里每个应用带自己的图标、只显示短名（去掉「通过 / 在…中打开」）。
- 设置里点某一行的 ☆ 把它设为默认：**双击标题栏图标**直接用这个应用打开当前工作目录；单击仍然展开下拉。
- 设置页的启动项也带图标；设置页在导航里有自己的图标，不跟齿轮撞。

`probe` 的真实输出（本机）节选：

```
  在此处打开 Powershell 窗口(S)   Powershell  C:\WINDOWS\System32\WindowsPowerShell\v1.0\powershell.exe
    args: -noexit -WorkingDirectory {path}
  Open Git Bash here               git_shell   C:\Program Files\Git\git-bash.exe
    args: --cd={path}
  WSL                              WSL         C:\WINDOWS\system32\wsl.exe
    args: --cd {path}
com handlers (read-only, not importable): 11
skipped: 8   (submenu / no-command)
```

这条链路已经处理：`MUIVerb` 与 `@shell32.dll,-8506` 间接字符串、`&` 加速键、
`%1 / %V / %v.` 占位符归一、裸命令名按 PATH 解析、HKCU 覆盖 HKLM、重复命令去重、
多级菜单与无命令动词的显式跳过。

## 目录

| 路径 | 作用 |
| --- | --- |
| `index.js` | Host 半：`apply(ctx, config)` 在 Host 侧执行 |
| `client.js` | Client 半：`window.__ModuleLoader__` 模块 |
| `cordis.patch.yml` | bundle 补丁，插入 Host 插件行 |
| `locale/en.json` / `locale/zh.json` | 插件页的标题与描述 |
| `icon.svg` | 插件图标（原始绘制） |
| `docs/` | 需要单独渲染的详细说明 |
| `src/` | 发现、解析、启动的纯 Node 实现（无第三方依赖） |
| `test/` | `node --test` 单测 |

## 清单要点

- `dsh.bundle.patch` 指向 `cordis.patch.yml`，插件行 id 为 `dsh-open-with`。
- `dsh.client.platform = web`，`immediately: true`，Client 半随页面一起加载。
- `engines.dsh = ^0.3.0-rc.4`，锁定本仓库编写时的运行时版本；升级 DSH 后先改这里。
- 没有构建步骤：仓库里的文件就是发布出去的文件。

## 本地试用

1. 在 DSH 里打开 **插件 > 添加插件**，选择本目录（或按兄弟插件的做法用 `link:` 挂进 profile）。
2. 插件页应显示标题「用其他应用打开」与上面的描述，以及 `icon.svg` 图标。
3. 在**新会话**里确认生效。

## 安装

```powershell
# 从 npm 装
dsh plugin --profile desktop add @morning-start/dsh-open-with

# 本地开发：把仓库挂进 profile
dsh plugin --profile desktop add E:\Workplace\extension\dsh\dsh-open-with
```

也可以从 GitHub 装未发布的分支：`dsh plugin --profile desktop add github:morning-start/dsh-open-with`。

装完在 **设置 › 打开方式** 里扫描并导入系统右键菜单项，会话标题旁的图标按钮即可使用。

## 许可

[MIT](LICENSE)

## 下一步

- [x] 配置模型：应用列表（id / 名称 / 可执行文件 / 参数模板 / 启停）。
- [x] 右键菜单读取与导入候选（`src/registry.mjs`、`src/candidates.mjs`）。
- [x] 启动语义：argv 直传、不拼 shell 字符串（`src/launch.mjs`）。
- [x] Host 通道：`/dsh-open-with` 前缀路由（state / scan / save / launch / test）。
- [x] Client UI：设置页「打开方式」，以及会话标题旁、文件面板菜单的入口注册。
- [x] 标题栏按钮在真实会话里实测通过（图标、菜单、启动）。
- [x] 默认应用 + 双击直开：`defaultAppId` 存进配置，`/launch` 支持 `appId: 'default'`。
- [x] 配置改动后菜单行即时刷新（保存后广播 `dsh-open-with:changed`，窗口重新获得焦点也同步）。
- [ ] 文件面板 `…` 菜单行在真实会话里实测（该插槽当前无占用者，未能验证渲染位置）。

## 约定

实现细节与改动规则见 [AGENTS.md](AGENTS.md)。
