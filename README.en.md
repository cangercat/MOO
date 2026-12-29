<p align="center">
  <img src="assets/logo.svg" width="100" height="100" alt="MOO cow icon">
</p>
<h1 align="center">MOO · 小牧</h1>
<p align="center"><strong>Let MOO watch the herd.</strong><br>Multi-agent Operations Overseer</p>
<p align="center">
  <a href="README.md">简体中文</a> · <strong>English</strong> · <a href="https://github.com/cangercat/MOO/releases/latest/download/MOO.zip"><strong>Download v0.3.0 (ZIP)</strong></a> · <a href="#choose-how-to-connect">Install</a> · <a href="https://github.com/cangercat/MOO/issues">Report an issue</a>
</p>

Ask Claude to review a change from Codex, send the findings back to Codex for a fix, and let Gemini check the result. MOO shows the requester, worker, progress, replies and Git diff in one place. Running tasks appear first. Return from a reply without losing your search or scroll position.

## Install with an AI assistant

If you have several clients, replace “this client” with the one you want.

```text
Download MOO.zip from https://github.com/cangercat/MOO/releases/latest and verify it against MOO.zip.sha256 from that release, extract the entire archive, follow START-HERE.md for this client, preserve existing settings and check the connection without dispatching a job.
```

**42-second demo** (recorded during the v0.2.0 preview) · [English captions](docs/media/MOO-en.srt)

Two clicks, two orders. Follow a sample checkout bug as Codex fixes it, Claude Code reviews the change and Gemini CLI checks the result. Jump to 0:21 for the Git diff.

https://github.com/user-attachments/assets/98d3c85a-2059-4130-8d7f-6ca8cb9a353a

<p align="center">
  <img src="assets/sessions.png" width="31%" alt="Session list with worker, model, effort and service tier">
  <img src="assets/reply.png" width="31%" alt="A Codex reply with a follow-up action">
  <img src="assets/board.png" width="31%" alt="A conversation board with pins and handoffs">
</p>
<p align="center"><sub>Sessions · Task details · Board　｜　Sample data. The panel follows AGY’s theme. Its controls are currently in Chinese.</sub></p>

## Choose how to connect

[**Download MOO.zip**](https://github.com/cangercat/MOO/releases/latest/download/MOO.zip) · [SHA-256 checksum](https://github.com/cangercat/MOO/releases/latest/download/MOO.zip.sha256) · [Release notes](https://github.com/cangercat/MOO/releases/latest)

The v0.3.0 release includes the client plugins and a local viewer in one ZIP. Install Node.js 20+ and Git, extract the entire archive to a permanent location and open `START-HERE.md` at its root. Choose one method per client.

| Client | Steps |
| --- | --- |
| Codex, Claude Code, Gemini CLI, GitHub Copilot CLI | Run the [plugin commands for your client](WORKERS.md#安装正式版) from the extracted root, then restart the client. |
| DeepSeek Harness (DSH) | [Paste this instruction](#deepseek-harness) into DSH. Skip the plugin if DSH will only receive jobs. |
| Google Antigravity (AGY) | Copy the entire `moo` subfolder into AGY’s plugins directory. See [Install](#install). |
| Claude Desktop, Cursor, Windsurf, Cline, VS Code, Zed, OpenCode and others | In the viewer, open **接入配置** (Connect) and choose your client. Use **复制配置** to merge the `moo` entry yourself or **复制给 AI** to ask a local assistant. See [client configuration](CONNECT.md). |

**Open the local viewer.** Run `moo/Start MOO.cmd` on Windows or `moo/Start MOO.command` on macOS. On Linux or any supported system, run `node moo/scripts/connect.mjs codex --profile local --view` from the extracted root. The viewer shows tasks, timers, replies, Git diffs, prompts and boards. It is read-only. Request work in your client’s chat. Press Ctrl+C in the terminal to stop the viewer.

The four bundled plugins, the DSH command below and the viewer launchers use the same `local` profile. Share only between trusted clients and keep the viewer address and generated paths private. AGY uses its own sidebar and data store.

## DeepSeek Harness

**Send jobs from DSH.** Paste this into a DSH conversation with plugin management enabled. Review the source and folder before installation.

```text
Download MOO.zip from https://github.com/cangercat/MOO/releases/latest, verify MOO.zip.sha256 from the same release, extract it, run node moo/scripts/connect.mjs dsh --profile local --bundle ./moo-dsh at the extracted root, pass the printed plugin_manager arguments to DSH’s tool of the same name, preserve my plugins and check moo_session and moo_workers after reload without dispatching jobs.
```

**Send jobs to DSH.** Ask your current client to “Use MOO to have DSH review the changes read-only.” Check the model in the local `dsh` headless profile first. Desktop sign-in and CLI credentials can differ. [Setup and troubleshooting](WORKERS.md#dsh-setup)

## Try a handoff

Ask your client to call `moo_session` and `moo_workers` first. Choose **Codex, Claude Code, Gemini CLI or DeepSeek Harness (DSH)** as the worker. Copilot CLI can request work. Install and sign in to the workers you want. Discovery checks for an executable only.

> Use MOO to ask Claude for a read-only review of the checkout button in this project. Pass the findings to Codex for a fix, then have Gemini review the changed files. Do not commit.

Each job uses the selected worker’s account and may consume quota. Explicitly authorize any transfer of a previous reply. A handoff does not copy files, so point reviewers to the directory containing the edits.

## Try a first task in AGY

Open **小牧 MOO · 会话** in AGY’s Plugins menu. In a workspace with a Git repository, try a read-only review.

> Ask Codex to review my current changes. Identify the three issues most likely to affect users, include file locations and explain how to verify each one. Do not edit files.

1. **Check progress.** In **会话** (Sessions), search by task or worker. Elapsed time appears below the status on the right. It updates every second and stops when the task ends. Tags show the requester, worker, available model information and permissions. Codex jobs also show reasoning effort and service tier.
2. **Review a result.** Open a task to switch between events, the worker’s reply, Git Diff and the original instructions. Select **发回对话** to send a follow-up to the conversation.
3. **Find earlier tasks.** Click the conversation name at the top left or press `Ctrl / ⌘ + K`. In an empty conversation, select **查看全部历史** (View all history). Otherwise, open the filter next to search and choose **全部历史**.
4. **Hand work over.** Use **黑板** (Board) to pin decisions, leave messages and flag blockers. Each conversation has its own board. Switch back to the corresponding AGY conversation before sending follow-ups on a historical task.

Press `/` to search the list or board. `Esc` closes the open control first, then takes you back to the list. MOO follows the active conversation when AGY supplies its ID. You can also select a conversation manually.

## Install

The same [MOO.zip](https://github.com/cangercat/MOO/releases/latest/download/MOO.zip) works on Windows, macOS and Linux. It includes the built sidebar and runtime dependencies. The following steps apply to Google Antigravity (AGY).

Codex-specific model, quota and thread features require a Codex CLI or Desktop installation with `codex app-server` support. If AGY cannot find Codex, set `CODEX_BINARY_PATH` to its absolute path in the environment that launches AGY.

On Windows, MOO looks up the current user’s registered Codex Store installation. You can usually leave versioned `WindowsApps` folders out of `PATH`. If a lookup times out, you can retry immediately. If you manually set a path for the Store installation, check that it still points to `app\resources\codex.exe` after an update and restart AGY.

**Already using agy-whip-codex?** Read the [migration instructions](#migrate-from-codex-overseer) first to keep your tasks and boards.

### Install from the ZIP

1. Extract `MOO.zip` and locate the `moo` folder with `plugin.json` directly inside it.
2. Copy the entire `moo` folder into the `plugins` directory for your platform below. Back up any existing folder with the same name first.
3. Reopen AGY and select **小牧 MOO · 会话** in the Plugins menu.

| Platform | Expected file after installation |
| --- | --- |
| Windows | `%USERPROFILE%\.gemini\config\plugins\moo\plugin.json` |
| macOS / Linux | `~/.gemini/config/plugins/moo/plugin.json` |

If MOO is missing, check for an extra nested `moo` folder. GitHub’s **Code → Download ZIP** and the **Source code** links on the release page provide source files that require a local build.

### Install from source

Run these commands in PowerShell, Terminal on macOS or a Linux shell. Back up an existing installation first to preserve any local changes.

```sh
git clone https://github.com/cangercat/MOO.git "$HOME/.gemini/config/plugins/moo"
cd "$HOME/.gemini/config/plugins/moo"
npm ci
npm run build:ui
```

### Migrate from Codex Overseer

AGY uses the **installation folder name** to locate plugin data. A fresh `moo` installation gets its own store. To keep your existing tasks and boards, retain the previous folder name.

1. Let active tasks finish and quit AGY. Back up the old plugin outside the `plugins` directory. Separately back up `~/.gemini/antigravity/plugin_data/agy-whip-codex/`.
2. Put the built MOO files in `~/.gemini/config/plugins/agy-whip-codex/` with `plugin.json` directly inside that folder. Replace the program files and leave `plugin_data` in place.
3. Reopen AGY and check **全部历史** (All history). If your original installation used a different directory name, use that same name in both paths. Avoid running two instances against one store.

If the sidebar is blank, check for `dist/monitor.html`. If it reports **连接断开** (Disconnected) after a reload, close the stale panel and reopen it from Plugins. If history is empty, check the installation folder name before changing any data.

## Models and conversations in the AGY sidebar

- **Codex model settings.** Codex uses your saved model, effort and service tier by default. Claude Code and Gemini CLI use their own defaults unless you specify a `model` for the job. DSH uses the model from its headless profile. If you ask AGY to choose a model for the task, the bundled [skill](skills/codex-overseer/SKILL.md) guides selection among known available models and uses verification results to plan follow-ups. It leaves accelerated tiers off unless you request them or have configured them.
- **Local Codex threads.** All history lists tasks saved by this plugin. To find other Codex sessions, ask AGY to list them with `codex_list_threads` and read a page with `codex_read_thread`. Once you have identified the thread, `codex_dispatch` accepts its `thread_id` to continue work. Finish any active write in another client first.
- **Access and privacy.** `moo_dispatch` defaults to `read-only`. Request `workspace-write` for edits, subject to the active profile’s permission limit. Claude, Gemini and DSH restrict tools through their CLIs, without a general shell or OS isolation. Use trusted projects only. MOO stores tasks, boards and settings locally. Clients and workers may send project content to their services. Keep secrets out of prompts and shared boards. Set `CODEX_OVERSEER_DISABLE_UPDATE_CHECK=1` to disable GitHub update checks.

## Development and verification

After installing dependencies, run `npm test` for the regression suite. Run `npm run package` to build the AGY plugin and local viewer, and `npm run package:plugins` for the four client plugins. GitHub Actions checks builds and tests on Windows, Linux and both Mac architectures. Cross-worker tests used simulated workers and a local API fixture. They did not call paid models. Native UI behavior still needs verification in each client. See [verification notes](CONNECT.md).

## Credits and license

MOO is independently maintained by [cangercat](https://github.com/cangercat) and builds on [kingrichsound/agy-whip-codex](https://github.com/kingrichsound/agy-whip-codex/tree/0d169e38148936af60c74e2dd7146b31221cfb0e). Thanks to the original author for the Codex task runner, conversation boards and Git worktree management. MOO adds a native sidebar, conversation following, dedicated task views and local thread access.

[MIT license](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.md)
