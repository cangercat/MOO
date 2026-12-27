# 小牧 MOO v0.2.0 · 安装与派活 / Setup and delegation

[English](#english) · [客户端配置](CONNECT.md) · [简体中文首页](README.md) · [MOO.zip](https://github.com/cangercat/MOO/releases/latest/download/MOO.zip) · [SHA-256](https://github.com/cangercat/MOO/releases/latest/download/MOO.zip.sha256)

在接入 MOO 的任意客户端，可以让 **Codex、Claude Code 或 Gemini CLI** 接手具体任务。发起方与执行器分开选择。Copilot CLI、AGY 等可以发起任务。后台执行器目前只有这三个。

## 安装正式版

先安装 Node.js 20+、Git 和想用的 CLI，分别在终端登录。将 `MOO.zip` 完整解压到固定位置。**在含 `START-HERE.md` 的解压根目录中，按下表选择客户端，只运行对应的命令**。安装完成后重新打开客户端。保留所用目录，部分客户端直接读取本地文件。不要同时为同一客户端安装插件和手动添加同名 MCP。

| 客户端 / Client | 第一步 / Step 1 | 第二步 / Step 2 |
| --- | --- | --- |
| [Codex](https://developers.openai.com/plugins/build/plugins) | `codex plugin marketplace add ./codex` | `codex plugin add moo@moo-local` |
| [Claude Code](https://code.claude.com/docs/en/plugin-marketplaces) | `claude plugin marketplace add ./claude` | `claude plugin install moo@moo-local` |
| [Gemini CLI](https://geminicli.com/docs/extensions/reference/) | `gemini extensions link ./gemini/moo` | 检查扩展内容并按提示确认，重新打开会话 |
| [GitHub Copilot CLI](https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-plugin-reference) | `copilot plugin marketplace add ./copilot` | `copilot plugin install moo@moo-local` |
| AGY | 按[安装说明](README.md#安装)复制完整的 `moo` 子目录 | 保留原插件数据目录 |
| 其他本机客户端 | 打开 `moo/Start MOO.cmd` 或 `moo/Start MOO.command` | 点「接入配置」复制 MCP 片段 |

**查看任务**　Windows 双击 `moo/Start MOO.cmd`，macOS 打开 `moo/Start MOO.command`。Linux 或其他系统也可以在解压根目录运行 `node moo/scripts/connect.mjs codex --profile local --view`。本机看板只读，在客户端对话中派活或返工。终端按 Ctrl+C 停止看板服务。

四个插件和启动器默认使用 `local` 配置。只有彼此信任的客户端才应共享数据。AGY 原有存储独立。若要分项目隔离，请改用[手动配置](CONNECT.md)，在解压根目录运行 `node moo/scripts/connect.mjs claude --profile team-a` 生成配置，再用 `node moo/scripts/connect.mjs claude --profile team-a --view` 打开对应看板。插件包与手动配置二选一。

## 试一次

1. 新开会话，说「用小牧检查三个执行器是否已安装，不要派活」。`moo_session` 建立会话，`moo_workers` 只查程序。也可以在 `moo` 目录运行 `node scripts/connect.mjs workers`。检测到程序不代表登录有效。
2. 在可信项目中说「让 Claude 只读检查这次改动，返回文件和行号」。工具会立即给出任务编号。可以在看板搜索 Claude，或请助手用 `moo_status` 看进度。
3. 说「把刚才的检查结论交给 Codex，只改提到的问题」。这会建立新任务。加上 `source_job_id` 时只附上原任务最多 8,000 字符的回复。需要限制范围时，让助手只传你认可的摘要。
4. 说「让原执行器再改一次」会用 `moo_followup` 续接准确的会话。可用 `moo_trace` 查事件、`moo_abort` 请求停止。停止不会回滚已写入的内容。

## 使用边界

- 每个执行器使用本机对应的登录与额度。小牧不会自动切换供应商或重复派单。执行器可能把提示词、代码和其他项目内容发送给指定供应商。请先核对哪些内容可以分享。
- `moo_dispatch` 默认只读。需要改文件时明确要求 `workspace-write`。Claude 和 Gemini 依赖 CLI 工具权限，限于读文件、搜索及获准的编辑，不提供系统级隔离或通用 Shell。只在可信项目中运行。需要执行测试命令时，交给获准使用命令行的宿主或 Codex，并单独核对输出。
- 暂不支持 Claude 或 Gemini 的任意历史导入。使用原任务的本机 ID 续接。找不到 ID 时会停止。AGY 侧栏保存的模型、推理强度和 Service Tier 只用于 Codex。其他执行器使用自己的默认模型，也可在派活时设置 `model`。
- Claude 和 Gemini 默认不附带黑板。主动开启 `enable_board` 时，仅首轮加入当前会话的有限快照，内容会留在原生会话上下文。Codex 保留原会话黑板工具。其他客户端接手时要使用相同配置和会话 ID，并遵循宿主的会话范围。
- 并行改代码时建议对独立任务开启 `worktree`。每份工作区从 Git HEAD 开始，不含其他工作区的未提交改动。复核未提交的修复时请指定修复所在目录。
- 找不到程序可在启动宿主的环境里设置绝对路径 `CODEX_BINARY_PATH`、`MOO_CLAUDE_BIN`、`MOO_GEMINI_BIN`。后两者使用原生可执行文件或官方 JS 入口。若 Gemini 提示目录未受信任，请在该目录交互启动 Gemini，自行审核后决定是否信任。

## English

MOO lets a connected client ask Codex, Claude Code or Gemini CLI to handle a specific job. Install Node.js 20+, Git and the workers you want. Sign in to each worker separately. Extract the entire `MOO.zip` to a permanent location. From the root containing `START-HERE.md`, run the commands in the row for your client in the table above. Copilot CLI can request tasks. The three workers are Codex, Claude Code and Gemini CLI. For Gemini, review the extension before confirming the link. Reopen the client. Keep the source directories in place.

The four plugins and launchers use the `local` profile. Run `moo/Start MOO.cmd` on Windows or `moo/Start MOO.command` on macOS. On Linux or any supported system, run `node moo/scripts/connect.mjs codex --profile local --view` from the extracted root. Press Ctrl+C in the terminal to stop the viewer. The standalone viewer is read-only. Request jobs and follow-ups in your client. For AGY, copy the entire `moo` subfolder into the AGY plugins directory. AGY keeps its own storage. To isolate projects or hosts, use [manual configuration](CONNECT.md) with separate profiles instead of a plugin. Do not register the same MCP server twice. Share profiles only between trusted clients.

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

**Scope and costs**　`moo_dispatch` defaults to `read-only`. Request `workspace-write` for edits, subject to the active profile’s permission limit. Each CLI uses its own account and may transmit project context to the chosen service. No automatic fallback or recursive delegation. Claude and Gemini use CLI tool restrictions for reading, searching and approved file edits, without a general shell. These restrictions do not isolate the OS. Use trusted workspaces only. Run tests separately on an authorized host or Codex. Cancellation does not undo edits. Optional `enable_board` supplies a limited first-turn snapshot to Claude or Gemini. Codex keeps scoped board tools. Model effort, service tiers and local thread browsing apply to Codex only.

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
