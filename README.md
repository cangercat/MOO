<p align="center">
  <img src="assets/logo.svg" width="100" height="100" alt="小牧的奶牛图标">
</p>
<h1 align="center">小牧 MOO</h1>
<p align="center"><strong>小牧盯着，你去忙。</strong><br>Multi-agent Operations Overseer</p>
<p align="center">
  <strong>简体中文</strong> · <a href="README.en.md">English</a> · <a href="https://github.com/cangercat/MOO/releases/latest/download/MOO.zip"><strong>下载 v0.3.0 正式版（ZIP）</strong></a> · <a href="#选择接入方式">安装说明</a> · <a href="https://github.com/cangercat/MOO/issues">反馈</a>
</p>

在 Codex 里让 Claude 复核代码，回到 Claude 里让 Codex 修复，再交给 Gemini 检查。小牧把每个任务的发起方、执行器、进度、回复和 Git 差异放在同一个看板里。点开一条任务读完回复，返回时搜索条件和列表位置还在。

## 让 AI 帮你安装

如果你装了多个客户端，复制前把「当前客户端」换成想接入的名称。

```text
请从 https://github.com/cangercat/MOO/releases/latest 下载 MOO.zip，用同版 MOO.zip.sha256 核验后完整解压，按 START-HERE.md 接入当前客户端，保留原配置并做连接自检，不派任务。
```

**42 秒演示**（录制于 v0.2.0 预览阶段） · [中文字幕](docs/media/MOO-zh.srt)

连点两次，怎么下了两单？用一笔模拟订单，看 Codex 修复重复提交、Claude Code 复核、Gemini CLI 验证。0:21 可以看到具体改了哪几行。

https://github.com/user-attachments/assets/8f1ca13c-c8c7-457f-9b3a-48b04b58fd0d

<p align="center">
  <img src="assets/sessions.png" width="31%" alt="会话列表里的成员、模型、推理强度和服务档位">
  <img src="assets/reply.png" width="31%" alt="独立任务详情中的 Codex 回复和发回对话入口">
  <img src="assets/board.png" width="31%" alt="会话黑板中的置顶信息、提问与交接">
</p>
<p align="center"><sub>会话 · 任务详情 · 黑板　｜　截图使用演示数据，面板颜色跟随 AGY 主题。</sub></p>

## 选择接入方式

[**下载 MOO.zip**](https://github.com/cangercat/MOO/releases/latest/download/MOO.zip) · [SHA-256 校验文件](https://github.com/cangercat/MOO/releases/latest/download/MOO.zip.sha256) · [版本说明](https://github.com/cangercat/MOO/releases/latest)

v0.3.0 正式版把各客户端插件和本机看板放在同一个安装包里。准备 Node.js 20+ 和 Git，把安装包完整解压到固定位置，打开根目录的 `START-HERE.md`。为每个客户端选择一种接入方式。

| 使用的客户端 | 接入步骤 |
| --- | --- |
| Codex、Claude Code、Gemini CLI、GitHub Copilot CLI | 在解压根目录运行[对应的插件安装命令](WORKERS.md)，重启客户端。 |
| DeepSeek Harness（DSH） | [复制下方指令](#deepseek-harness)给 DSH。仅作后台执行器时无需安装插件。 |
| Google Antigravity（AGY） | 将完整的 `moo` 子目录复制到 AGY 的插件目录，详见[安装说明](#安装)。 |
| Claude Desktop、Cursor、Windsurf、Cline、VS Code、Zed、OpenCode 等 | 打开看板的「接入配置」，选择客户端，用「复制配置」合并 `moo` 条目，或用「复制给 AI」请本机助手处理。详见[各客户端配置](CONNECT.md)。 |

**打开本机看板**　Windows 双击 `moo/Start MOO.cmd`，macOS 打开 `moo/Start MOO.command`。Linux 或其他系统也可在解压根目录运行 `node moo/scripts/connect.mjs codex --profile local --view`。看板只读，显示任务、计时、回复、Git Diff、指令和黑板。请在客户端对话中派活或返工。要停止看板服务，在终端按 Ctrl+C。

四个预打包插件、下方 DSH 命令和看板启动器默认共享本机 `local` 配置。只在互相信任的客户端之间共享，不要公开看板地址和配置中的本机路径。AGY 的侧栏和数据目录独立。

## DeepSeek Harness

**从 DSH 派活**　把下面这句话发给能管理插件的 DSH 会话。安装前确认来源和安装目录。

```text
请从 https://github.com/cangercat/MOO/releases/latest 下载 MOO.zip，用同版 MOO.zip.sha256 核验后完整解压，在解压根目录运行 node moo/scripts/connect.mjs dsh --profile local --bundle ./moo-dsh，把输出中的 plugin_manager 参数交给 DSH 同名工具安装，保留已有插件，重新加载后只调用 moo_session 和 moo_workers 自检，不派活。
```

**从其他客户端派给 DSH**　说「用小牧让 DSH 只读检查当前改动」。MOO 会调用本机 `dsh` 的 headless 配置。先在该配置中验证模型可用，桌面登录与命令行凭据可能不同。[安装、权限与排错](WORKERS.md#dsh)

## 试一次跨执行器协作

在客户端请助手先调用 `moo_session` 和 `moo_workers` 检查会话和本机程序。可选的执行器有 **Codex、Claude Code、Gemini CLI 和 DeepSeek Harness（DSH）**。Copilot CLI 可以发起任务。只需安装并登录要用的执行器，检测到程序不代表登录成功。

> 用小牧让 Claude 只读复核当前项目里下单按钮的改动。把检查结果交给 Codex 修复，再让 Gemini 只读检查修复后的文件。不要提交。

每次只启动指定的执行器，可能消耗对应账号的额度。需要传递上一条回复时请明确授权。交接不会复制文件，复核时请指定包含改动的目录。

## 第一次使用 AGY

安装后，在 AGY 的「插件」里打开 **小牧 MOO · 会话**。在有 Git 仓库的工作区试一句只读任务。

> 让 Codex 只读检查当前改动，列出最有可能影响用户的三个问题。给出文件位置和验证方法，不要修改文件。

1. **看进度**　打开「会话」，按任务名或成员搜索。右侧状态下方的耗时每秒更新，任务结束后保留最终用时。标签显示发起方、执行器、可用的模型信息和权限。Codex 任务还显示推理强度和 Service Tier。
2. **核对结果**　点开任务，切换查看「实时事件」、执行器回复、「Git Diff」和「派活指令」。需要补测时，点「发回对话」写下具体要求。
3. **找回旧任务**　点左上角会话名，或按 `Ctrl / ⌘ + K`。新对话里可以直接点「查看全部历史」。已有任务时，从搜索框旁的筛选按钮切换到「全部历史」。
4. **交接工作**　用「黑板」置顶约定、发消息和记录阻塞。不同对话各有一块黑板。浏览其他对话的任务时，先切回对应的 AGY 对话再返工。

在列表或黑板上按 `/` 搜索。按 `Esc` 先收起弹出的控件，再返回列表。宿主提供对话 ID 时小牧会自动跟随。没有收到 ID 时，可以手动选择会话。

## 安装

Windows、macOS 和 Linux 共用一个 [MOO.zip](https://github.com/cangercat/MOO/releases/latest/download/MOO.zip)。包内已包含侧栏和运行依赖。以下步骤适用于 Google Antigravity（AGY）。

Codex 的模型目录、额度和线程功能依赖支持 `codex app-server` 的 CLI 或 Desktop。若 AGY 找不到 Codex，可在启动 AGY 的环境里将 `CODEX_BINARY_PATH` 设为可执行文件的绝对路径。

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

## AGY 侧栏中的模型与会话

- **Codex 模型设置**　Codex 默认沿用保存的模型、推理强度和服务档位。Claude Code 和 Gemini CLI 使用各自的默认模型，也可在派活时指定 `model`。DSH 使用 headless 配置中的模型。明确要求按任务选择时，随附的 [Skill](skills/codex-overseer/SKILL.md) 会指导 AGY 在已知可用的模型中选择，并根据验证结果安排返工。不会自行开启加速档位。
- **本地 Codex 会话**　「全部历史」列出插件保存的任务。查找其他 Codex 线程时，可明确要求 AGY 用 `codex_list_threads` 查找、用 `codex_read_thread` 分页读取。确认目标后可用 `codex_dispatch` 的 `thread_id` 继续。若其他客户端正在写入该线程，请先在原客户端结束操作。
- **权限与隐私**　`moo_dispatch` 默认只读。需要改文件时明确请求 `workspace-write`，权限受当前配置的上限约束。Claude、Gemini 和 DSH 通过 CLI 工具权限限制读写，不提供通用 Shell 或系统级隔离。只在可信项目中使用。任务、黑板和设置保存在本机，客户端和执行器可能将项目内容发送给相应服务。请勿在提示词或共享黑板中放入密钥。可设置 `CODEX_OVERSEER_DISABLE_UPDATE_CHECK=1` 关闭 GitHub 版本检查。

## 开发与验证

在源码目录安装依赖后，运行 `npm test` 执行回归测试，运行 `npm run package` 构建 AGY 插件和本机看板，运行 `npm run package:plugins` 构建四个客户端插件。GitHub Actions 在 Windows、Linux 和两种 Mac 架构上检查构建与测试。跨执行器测试使用模拟程序和本地模拟 API，没有调用真实付费模型。原生界面仍需在各客户端中验证，详见[验收范围](CONNECT.md)。

## 来源与许可

小牧基于 [kingrichsound/agy-whip-codex](https://github.com/kingrichsound/agy-whip-codex/tree/0d169e38148936af60c74e2dd7146b31221cfb0e) 开发，由 [cangercat](https://github.com/cangercat) 独立维护。感谢原作者提供 Codex 任务执行、黑板和工作树管理功能。小牧增加了原生侧栏、会话跟随、独立任务详情和本地线程接入。

[MIT 许可](LICENSE) · [第三方声明](THIRD_PARTY_NOTICES.md)
