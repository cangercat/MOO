<p align="center">
  <img src="assets/logo.svg" width="100" height="100" alt="小牧的奶牛图标">
</p>
<h1 align="center">小牧 MOO</h1>
<p align="center"><strong>小牧盯着，你去忙。</strong><br>Multi-agent Operations Overseer</p>
<p align="center">
  <strong>简体中文</strong> · <a href="README.en.md">English</a> · <a href="https://github.com/cangercat/MOO/releases/latest/download/MOO.zip"><strong>下载最新版（ZIP）</strong></a> · <a href="#安装">安装说明</a> · <a href="https://github.com/cangercat/MOO/issues">反馈</a>
</p>

在 Google Antigravity（AGY）里同时跑几个 Codex 任务，回到对话时，先看哪一个？小牧把进行中的任务排在前面。点开一条，运行中看实时事件，完成后直接读回复。返回时，搜索条件和列表位置还在。

**42 秒演示 · v0.2.0 预览版** · [中文字幕](docs/media/MOO-zh.srt)

连点两次，怎么下了两单？用一笔模拟订单，看 Codex 修复重复提交、Claude Code 复核、Gemini CLI 验证。0:21 可以看到具体改了哪几行。

https://github.com/user-attachments/assets/8f1ca13c-c8c7-457f-9b3a-48b04b58fd0d

<p align="center">
  <img src="assets/sessions.png" width="31%" alt="会话列表里的成员、模型、推理强度和服务档位">
  <img src="assets/reply.png" width="31%" alt="独立任务详情中的 Codex 回复和发回对话入口">
  <img src="assets/board.png" width="31%" alt="会话黑板中的置顶信息、提问与交接">
</p>
<p align="center"><sub>会话 · 任务详情 · 黑板　｜　截图使用演示数据，面板颜色跟随 AGY 主题。</sub></p>

## 第一次使用

安装后，在 AGY 的「插件」里打开 **小牧 MOO · 会话**。在有 Git 仓库的工作区试一句只读任务。

> 让 Codex 只读检查当前改动，列出最有可能影响用户的三个问题。给出文件位置和验证方法，不要修改文件。

1. **看进度**　打开「会话」，按任务名或成员搜索。右侧状态下方的耗时每秒更新，任务结束后保留最终用时。左侧标签显示模型、推理强度、Service Tier 和权限。
2. **核对结果**　点开任务，在「实时事件」「Codex 回复」「Git Diff」「派活指令」之间切换。需要补测时，点「发回对话」写下具体要求。
3. **找回旧任务**　点左上角会话名，或按 `Ctrl / ⌘ + K`。新对话里可以直接点「查看全部历史」。已有任务时，从搜索框旁的筛选按钮切换到「全部历史」。
4. **交接工作**　用「黑板」置顶约定、发消息和记录阻塞。不同对话各有一块黑板。浏览其他对话的任务时，先切回对应的 AGY 对话再返工。

在列表或黑板上按 `/` 搜索。按 `Esc` 先收起弹出的控件，再返回列表。宿主提供对话 ID 时小牧会自动跟随。没有收到 ID 时，可以手动选择会话。

## 安装

[**直接下载 MOO.zip**](https://github.com/cangercat/MOO/releases/latest/download/MOO.zip) · [版本说明](https://github.com/cangercat/MOO/releases/latest) · [SHA-256 校验文件](https://github.com/cangercat/MOO/releases/latest/download/MOO.zip.sha256)

Windows、macOS 和 Linux 共用一个安装包。无需登录 GitHub。包内已包含侧栏和运行依赖，解压后即可安装。

准备好 Google Antigravity、Git、Node.js 20 或更高版本，以及已登录、支持 `codex app-server` 的 Codex CLI 或 Desktop。构建环境使用 Node.js 22。若 AGY 找不到 Codex，可在启动 AGY 的环境里将 `CODEX_BINARY_PATH` 设为可执行文件的绝对路径。

在 Windows 上，小牧会先查找当前用户注册的 Codex 商店安装。通常无需将带版本号的 `WindowsApps` 路径加入 `PATH`。若偶尔查询超时，可以立即重试。若手动指定了路径，更新 Codex 后请确认它仍指向 `app\resources\codex.exe`，然后重启 AGY。

**已安装过 agy-whip-codex？** 请先看[迁移说明](#从-codex-监工迁移)，保留原有任务和黑板。

### 使用安装包

1. 解压 `MOO.zip`，找到直接包含 `plugin.json` 的 `moo` 文件夹。
2. 把整个 `moo` 文件夹放进下表对应的 `plugins` 目录。若已有同名目录，请先备份。
3. 重新打开 AGY，在「插件」里选择 **小牧 MOO · 会话**。

| 系统 | 放好后的文件路径 |
| --- | --- |
| Windows | `%USERPROFILE%\.gemini\config\plugins\moo\plugin.json` |
| macOS / Linux | `~/.gemini/config/plugins/moo/plugin.json` |

若找不到小牧，先确认路径中没有多套一层 `moo`。GitHub 的 **Code → Download ZIP** 和 Release 下的 **Source code** 都是源码，需要按下方步骤构建。

### 从源码安装

在 PowerShell、macOS 终端或 Linux shell 里执行以下命令。已有安装目录时请先备份，避免覆盖个人改动。

```sh
git clone https://github.com/cangercat/MOO.git "$HOME/.gemini/config/plugins/moo"
cd "$HOME/.gemini/config/plugins/moo"
npm ci
npm run build:ui
```

### 从 Codex 监工迁移

AGY 按插件的**安装目录名**区分本地数据。全新安装到 `moo` 会使用独立的数据目录。要继续看原来的任务和黑板，请保留原安装目录名。

1. 等现有任务完成，退出 AGY。把原插件目录备份到 `plugins` 之外，另行备份 `~/.gemini/antigravity/plugin_data/agy-whip-codex/`。
2. 把已构建的小牧放到原来的 `~/.gemini/config/plugins/agy-whip-codex/`，确认 `plugin.json` 就在该目录下。只替换程序文件，保留原来的 `plugin_data`。
3. 重新打开 AGY，在「全部历史」中核对旧任务。若原安装使用其他目录名，以上路径也要使用同一个名称。避免同时启用两个读取同一份任务数据的实例。

侧栏空白时，先确认 `dist/monitor.html` 存在。若重载后提示「连接断开」，关闭旧侧栏页再从插件列表打开。历史为空时先核对目录名，不要清空黑板。

## 模型与会话

- **模型设置**　默认沿用保存的模型、推理强度和服务档位。明确要求按任务选择时，随附的 [Skill](skills/codex-overseer/SKILL.md) 会指导 AGY 在已知可用的模型中选择，并根据验证结果安排返工。不会自行开启加速档位。
- **本地 Codex 会话**　「全部历史」列出插件保存的任务。查找其他 Codex 线程时，可明确要求 AGY 用 `codex_list_threads` 查找、用 `codex_read_thread` 分页读取。确认目标后可用 `codex_dispatch` 的 `thread_id` 继续。若其他客户端正在写入该线程，请先在原客户端结束操作。
- **权限与隐私**　只读审查可明确指定 `read-only`。写入任务受侧栏沙箱上限约束。任务、黑板和设置保存在本机。交给 AGY 或 Codex 的内容会进入相应服务的处理流程，请勿在提示词或共享黑板中放入密钥。可设置 `CODEX_OVERSEER_DISABLE_UPDATE_CHECK=1` 关闭 GitHub 版本检查。

## 开发与验证

在源码目录安装依赖后，运行 `npm test` 执行回归测试，运行 `npm run package` 生成可安装的 `artifacts/build-*/moo/`。GitHub Actions 在 Windows、Linux 和两种 Mac 架构上检查构建与测试。原生侧栏的交互还需要 AGY 宿主验证。

## 来源与许可

小牧基于 [kingrichsound/agy-whip-codex](https://github.com/kingrichsound/agy-whip-codex/tree/0d169e38148936af60c74e2dd7146b31221cfb0e) 开发，由 [cangercat](https://github.com/cangercat) 独立维护。感谢原作者提供 Codex 任务执行、黑板和工作树管理功能。小牧增加了原生侧栏、会话跟随、独立任务详情和本地线程接入。

[MIT 许可](LICENSE) · [第三方声明](THIRD_PARTY_NOTICES.md)
