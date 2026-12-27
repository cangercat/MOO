<p align="center">
  <img src="assets/logo.svg" width="100" height="100" alt="MOO cow icon">
</p>
<h1 align="center">MOO · 小牧</h1>
<p align="center"><strong>Let MOO watch the herd.</strong><br>Multi-agent Operations Overseer</p>
<p align="center">
  <a href="README.md">简体中文</a> · <strong>English</strong> · <a href="https://github.com/cangercat/MOO/releases/latest/download/MOO.zip"><strong>Download latest (ZIP)</strong></a> · <a href="#install">Install</a> · <a href="https://github.com/cangercat/MOO/issues">Report an issue</a>
</p>

MOO is a sidebar for managing Codex tasks in Google Antigravity (AGY). Running tasks appear first. Open a task to follow live events or read the completed reply. When you go back, the list remembers your search and scroll position.

**42-second demo · v0.2.0 preview** · [English captions](docs/media/MOO-en.srt)

Two clicks, two orders. Follow a sample checkout bug as Codex fixes it, Claude Code reviews the change and Gemini CLI checks the result. Jump to 0:21 for the Git diff.

https://github.com/user-attachments/assets/98d3c85a-2059-4130-8d7f-6ca8cb9a353a

<p align="center">
  <img src="assets/sessions.png" width="31%" alt="Session list with worker, model, effort and service tier">
  <img src="assets/reply.png" width="31%" alt="A Codex reply with a follow-up action">
  <img src="assets/board.png" width="31%" alt="A conversation board with pins and handoffs">
</p>
<p align="center"><sub>Sessions · Task details · Board　｜　Sample data. The panel follows AGY’s theme. Its controls are currently in Chinese.</sub></p>

## Try a first task

Open **小牧 MOO · 会话** in AGY’s Plugins menu. In a workspace with a Git repository, try a read-only review.

> Ask Codex to review my current changes. Identify the three issues most likely to affect users, include file locations and explain how to verify each one. Do not edit files.

1. **Check progress.** In **会话** (Sessions), search by task or worker. Elapsed time appears below the status on the right. It updates every second and stops when the task ends. The tags on the left show the model, reasoning effort, service tier and sandbox.
2. **Review a result.** Open a task to switch between events, the Codex reply, Git Diff and the original instructions. Select **发回对话** to send a follow-up to the conversation.
3. **Find earlier tasks.** Click the conversation name at the top left or press `Ctrl / ⌘ + K`. In an empty conversation, select **查看全部历史** (View all history). Otherwise, open the filter next to search and choose **全部历史**.
4. **Hand work over.** Use **黑板** (Board) to pin decisions, leave messages and flag blockers. Each conversation has its own board. Switch back to the corresponding AGY conversation before sending follow-ups on a historical task.

Press `/` to search the list or board. `Esc` closes the open control first, then takes you back to the list. MOO follows the active conversation when AGY supplies its ID. You can also select a conversation manually.

## Install

[**Download MOO.zip**](https://github.com/cangercat/MOO/releases/latest/download/MOO.zip) · [Release notes](https://github.com/cangercat/MOO/releases/latest) · [SHA-256 checksum](https://github.com/cangercat/MOO/releases/latest/download/MOO.zip.sha256)

Windows, macOS and Linux use the same ZIP. You can download it without signing in to GitHub. The archive includes the built sidebar and its runtime dependencies.

You need Google Antigravity, Git, Node.js 20 or later and a signed-in Codex CLI or Desktop installation that supports `codex app-server`. The build uses Node.js 22. If AGY cannot find Codex, set `CODEX_BINARY_PATH` to the absolute path of the executable in the environment that launches AGY.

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

## Models and conversations

- **Model settings.** MOO uses your saved model, effort and service tier by default. If you ask AGY to choose a model for the task, the bundled [skill](skills/codex-overseer/SKILL.md) guides selection among known available models and uses verification results to plan follow-ups. It leaves accelerated tiers off unless you request them or have configured them.
- **Local Codex threads.** All history lists tasks saved by this plugin. To find other Codex sessions, ask AGY to list them with `codex_list_threads` and read a page with `codex_read_thread`. Once you have identified the thread, `codex_dispatch` accepts its `thread_id` to continue work. Finish any active write in another client first.
- **Access and privacy.** Request `read-only` for a review. Write access is limited by the sandbox selected in the panel. MOO stores tasks, boards and settings locally. Content sent to AGY or Codex is processed by the corresponding service. Keep secrets out of prompts and shared boards. Set `CODEX_OVERSEER_DISABLE_UPDATE_CHECK=1` to disable GitHub update checks.

## Development and verification

After installing dependencies, run `npm test` for the regression suite. Run `npm run package` to produce an installable folder at `artifacts/build-*/moo/`. GitHub Actions builds and tests the project on Windows, Linux and both Mac architectures. Native sidebar interactions also require verification in AGY.

## Credits and license

MOO is independently maintained by [cangercat](https://github.com/cangercat) and builds on [kingrichsound/agy-whip-codex](https://github.com/kingrichsound/agy-whip-codex/tree/0d169e38148936af60c74e2dd7146b31221cfb0e). Thanks to the original author for the Codex task runner, conversation boards and Git worktree management. MOO adds a native sidebar, conversation following, dedicated task views and local thread access.

[MIT license](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.md)
