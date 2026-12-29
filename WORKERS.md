# 小牧 MOO v0.3.0 · 安装与派活 / Setup and delegation

[English](#english) · [客户端配置](CONNECT.md) · [简体中文首页](README.md) · [MOO.zip](https://github.com/cangercat/MOO/releases/latest/download/MOO.zip) · [SHA-256](https://github.com/cangercat/MOO/releases/latest/download/MOO.zip.sha256)

在接入 MOO 的任意客户端，可以让 **Codex、Claude Code、Gemini CLI 或 DeepSeek Harness** 接手具体任务。发起方与执行器分开选择。Copilot CLI、AGY 等可以发起任务。

## 安装正式版

先安装 Node.js 20+、Git 和想用的 CLI，分别在终端登录。将 `MOO.zip` 完整解压到固定位置。**在含 `START-HERE.md` 的解压根目录中，按下表选择客户端，只运行对应的命令**。安装完成后重新打开客户端。保留所用目录，部分客户端直接读取本地文件。不要同时为同一客户端安装插件和手动添加同名 MCP。

| 客户端 / Client | 第一步 / Step 1 | 第二步 / Step 2 |
| --- | --- | --- |
| [Codex](https://developers.openai.com/plugins/build/plugins) | `codex plugin marketplace add ./codex` | `codex plugin add moo@moo-local` |
| [Claude Code](https://code.claude.com/docs/en/plugin-marketplaces) | `claude plugin marketplace add ./claude` | `claude plugin install moo@moo-local` |
| [Gemini CLI](https://geminicli.com/docs/extensions/reference/) | `gemini extensions link ./gemini/moo` | 检查扩展内容并按提示确认，重新打开会话 |
| [GitHub Copilot CLI](https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-plugin-reference) | `copilot plugin marketplace add ./copilot` | `copilot plugin install moo@moo-local` |
| [DSH Desktop](https://github.com/deepseek-ai/deepseek-harness) | `node moo/scripts/connect.mjs dsh --profile local --bundle ./moo-dsh` | 从插件页安装生成的本地目录 · Install the new local folder in Plugins |
| AGY | 按[安装说明](README.md#安装)复制完整的 `moo` 子目录 | 保留原插件数据目录 |
| 其他本机客户端 | 打开 `moo/Start MOO.cmd` 或 `moo/Start MOO.command` | 点「接入配置」复制 MCP 片段 |

**查看任务**　Windows 双击 `moo/Start MOO.cmd`，macOS 打开 `moo/Start MOO.command`。Linux 或其他系统也可以在解压根目录运行 `node moo/scripts/connect.mjs codex --profile local --view`。本机看板只读，在客户端对话中派活或返工。终端按 Ctrl+C 停止看板服务。

四个预打包插件、DSH 示例命令和启动器默认使用 `local` 配置。只有彼此信任的客户端才应共享数据。AGY 原有存储独立。若要分项目隔离，请改用[手动配置](CONNECT.md)，在解压根目录运行 `node moo/scripts/connect.mjs claude --profile team-a` 生成配置，再用 `node moo/scripts/connect.mjs claude --profile team-a --view` 打开对应看板。插件包与手动配置二选一。

## DSH

只接收任务时先确认 `dsh --profile headless --help` 列出 `--json`、`--permission-mode`、`--approval-policy` 和 `--session-id`。使用 DSH 支持的 Node.js 版本，按 [DSH headless 文档](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/bundle/headless/README.md) 为该配置准备凭据。桌面端的登录可能不会传给 headless。找不到程序时，启动宿主前用 `MOO_DSH_BIN` 指向官方程序或 `@deepseek-ai/dsh/lib/bin.js`。JS 入口可通过 `MOO_DSH_NODE` 指定配套的 Node.js 绝对路径。

从 DSH 发起任务时，在含 `START-HERE.md` 的目录执行下方命令。它会先在临时目录自检，生成一个只含配置与图标的本地插件，保留原有的 DSH 配置。

```sh
node moo/scripts/connect.mjs dsh --profile local --bundle ./moo-dsh
```

在 DSH 的插件页选择添加本地目录，选中生成的 `moo-dsh`。也可让 DSH 用 `plugin_manager` 的 `install_bundle` 安装该目录，参数由命令输出。若提示重启，重启后请它仅用 `mcp__moo__moo_session` 和 `mcp__moo__moo_workers` 检查连接。保留解压目录和插件目录。移动后请生成新的目录，再通过 DSH 替换旧插件。要断开连接，从 DSH 插件页停用或移除 `@local/moo-mcp`。

派给 DSH 时使用 `provider: "dsh"`，省略 `model`。每次执行和续接都显式选择权限。默认只读，允许改文件时才用 `workspace-write`。MOO 使用临时启动参数关闭命令行、子任务和网页工具。用可信项目及标准的 headless 配置，额外安装的工具可能有自己的权限。

## 试一次

1. 新开会话，说「用小牧检查四个执行器是否已安装，不要派活」。`moo_session` 建立会话，`moo_workers` 只查程序。也可以在 `moo` 目录运行 `node scripts/connect.mjs workers`。检测到程序不代表登录有效。
2. 在可信项目中说「让 Claude 只读检查这次改动，返回文件和行号」。工具会立即给出任务编号。可以在看板搜索 Claude，或请助手用 `moo_status` 看进度。
3. 说「把刚才的检查结论交给 Codex，只改提到的问题」。这会建立新任务。加上 `source_job_id` 时只附上原任务最多 8,000 字符的回复。需要限制范围时，让助手只传你认可的摘要。
4. 说「让原执行器再改一次」会用 `moo_followup` 续接准确的会话。可用 `moo_trace` 查事件、`moo_abort` 请求停止。停止不会回滚已写入的内容。

## 使用边界

- 每个执行器使用本机对应的登录与额度。小牧不会自动切换供应商或重复派单。执行器可能把提示词、代码和其他项目内容发送给指定供应商。请先核对哪些内容可以分享。
- `moo_dispatch` 默认只读。需要改文件时明确要求 `workspace-write`。Claude、Gemini 和 DSH 依赖 CLI 工具权限，限于读文件、搜索及获准的编辑，不提供系统级隔离或通用 Shell。只在可信项目中运行。需要执行测试命令时，交给获准使用命令行的宿主或 Codex，并单独核对输出。
- 暂不支持 Claude、Gemini 或 DSH 的任意历史导入。使用原任务的本机 ID 续接。找不到 ID 时会停止。AGY 侧栏保存的模型、推理强度和 Service Tier 只用于 Codex。Claude 和 Gemini 支持 `model`，DSH 沿用 headless 的模型。
- Claude、Gemini 和 DSH 默认不附带黑板。主动开启 `enable_board` 时，仅首轮加入当前会话的有限快照，内容会留在原生会话上下文。Codex 保留原会话黑板工具。其他客户端接手时要使用相同配置和会话 ID，并遵循宿主的会话范围。
- 并行改代码时建议对独立任务开启 `worktree`。每份工作区从 Git HEAD 开始，不含其他工作区的未提交改动。复核未提交的修复时请指定修复所在目录。
- 找不到程序可在启动宿主的环境里设置绝对路径 `CODEX_BINARY_PATH`、`MOO_CLAUDE_BIN`、`MOO_GEMINI_BIN`。后两者使用原生可执行文件或官方 JS 入口。若 Gemini 提示目录未受信任，请在该目录交互启动 Gemini，自行审核后决定是否信任。

## English

MOO lets a connected client ask Codex, Claude Code, Gemini CLI or DeepSeek Harness to handle a specific job. Install Node.js 20+, Git and the workers you want. Sign in to each worker separately. Extract the entire `MOO.zip` to a permanent location. From the root containing `START-HERE.md`, run the commands in the row for your client in the table above. Copilot CLI can request tasks. For Gemini, review the extension before confirming the link. Reopen the client. Keep the source directories in place.

The four prebuilt plugins, DSH example command and viewer launchers use the `local` profile. Run `moo/Start MOO.cmd` on Windows or `moo/Start MOO.command` on macOS. On Linux or any supported system, run `node moo/scripts/connect.mjs codex --profile local --view` from the extracted root. Press Ctrl+C in the terminal to stop the viewer. The standalone viewer is read-only. Request jobs and follow-ups in your client. For AGY, copy the entire `moo` subfolder into the AGY plugins directory. AGY keeps its own storage. To isolate projects or hosts, use [manual configuration](CONNECT.md) with separate profiles instead of a plugin. Do not register the same MCP server twice. Share profiles only between trusted clients.

### DSH setup

To accept work, use a DSH-supported version of Node and check `dsh --profile headless --help` for `--json`, `--permission-mode`, `--approval-policy` and `--session-id`. Configure credentials for [headless](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/bundle/headless/README.md) separately if needed. Set `MOO_DSH_BIN` to an absolute native executable or the official `@deepseek-ai/dsh/lib/bin.js` entry. For a JS entry, `MOO_DSH_NODE` can select its Node executable. Dispatch with `provider: "dsh"` and omit `model`. MOO reapplies permissions on every turn and disables shell, subagent and web tools with a per-run overlay. Use a trusted project and the stock headless profile. Custom plugins can have their own permissions.

To send jobs from Desktop, run the DSH command in the table from the folder with `START-HERE.md`. It checks MOO in a temporary profile and generates a local configuration bundle. Use Plugins to add the new `moo-dsh` directory, or ask DSH to install that directory using the printed `plugin_manager` arguments. Reload as prompted and check `mcp__moo__moo_session` and `mcp__moo__moo_workers`. Keep both folders in place. After moving MOO, generate a fresh directory and replace the old bundle in DSH. Disable or remove `@local/moo-mcp` in Plugins to disconnect.

### First job

Ask for a read-only installation check first. `moo_session` returns a conversation ID and `moo_workers` checks local executables without signing in. Keep the ID in the current conversation. Here is a typical request after replacing both placeholders.

```json
{
  "provider": "claude",
  "session_id": "<ID returned by moo_session>",
  "cwd": "<absolute trusted project directory>",
  "title": "Review checkout",
  "sandbox": "read-only",
  "prompt": "Review checkout changes. Report file names and line numbers."
}
```

Call `moo_dispatch` with that object. Keep the returned `job_id`. Use both IDs for `moo_status`, `moo_trace`, `moo_abort` and `moo_followup`. A follow-up uses the same worker and its exact native session. To hand work to another provider, start a new job. With explicit permission, `source_job_id` attaches up to 8,000 characters of a completed reply in the same session. A handoff does not copy working files. Point reviewers to the directory that contains the edits. A fresh `worktree` starts from Git HEAD.

**Scope and costs**　`moo_dispatch` defaults to `read-only`. Request `workspace-write` for edits, subject to the active profile’s permission limit. Each CLI uses its own account and may transmit project context to the chosen service. No automatic fallback or recursive delegation. Claude, Gemini and DSH use CLI tool restrictions for reading, searching and approved file edits, without a general shell. These restrictions do not isolate the OS. Use trusted workspaces only. Run tests separately on an authorized host or Codex. Cancellation does not undo edits. Optional `enable_board` supplies a limited first-turn snapshot to Claude, Gemini or DSH. Codex keeps scoped board tools. Model effort, service tiers and local thread browsing apply to Codex only.

For discovery problems, set `CODEX_BINARY_PATH`, `MOO_CLAUDE_BIN` or `MOO_GEMINI_BIN` to an absolute path before launching your host. Use a native binary or the official JS entry point for Claude and Gemini. Review Gemini's workspace trust prompt interactively. Do not disable trust checks.

## Skill 与其他宿主 / Other hosts

Copy the bundled `skills/moo` folder into the matching location below, then connect the MCP server using [the client preset](CONNECT.md). The skill explains when to call MOO. It adds no process by itself. Native packages already include it.

| Host | Project skill directory | MCP preset |
| --- | --- | --- |
| [Cursor](https://cursor.com/docs/context/skills) | `.cursor/skills/moo` | `cursor` |
| [VS Code / GitHub Copilot](https://code.visualstudio.com/docs/copilot/customization/agent-skills) | `.github/skills/moo` | `vscode` or `copilot` |
| [OpenCode](https://opencode.ai/docs/skills/) | `.opencode/skills/moo` | `opencode` |
| [Cline](https://docs.cline.bot/customization/skills) | `.cline/skills/moo` | `cline` |
| Codex and compatible clients | `.agents/skills/moo` | `codex` or `stdio` |
| Claude Desktop, Windsurf, Zed | Use MCP directly | `claude-desktop`, `windsurf`, `zed` |

Earlier Windows checks covered isolated installation of the four packages, MCP connections, six dispatch directions with simulated workers, and native Claude Code and Gemini CLI against a loopback API fixture. These checks did not exercise paid models, physical Macs or every native client interface. See [verification notes](CONNECT.md).
