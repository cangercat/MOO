import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { appendFileSync, chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const read = name => JSON.parse(readFileSync(join(root, name), "utf8"));
const pkg = read("package.json");
const plugin = read("plugin.json");
const lock = read("package-lock.json");
assert.equal(plugin.version, pkg.version);
assert.equal(lock.version, pkg.version);
assert.equal(lock.packages[""].version, pkg.version);
assert.equal(plugin.name, "moo");
assert.ok(process.env.npm_execpath, "Run npm run package to build the plugin");

// A new, explicit staging directory keeps local credentials, test profiles,
// caches, and earlier builds out of the distributable.
const out = join(root, "artifacts");
mkdirSync(out, { recursive: true });
const stage = mkdtempSync(join(out, "build-"));
const dest = join(stage, "moo");
const files = [
  "LICENSE", "THIRD_PARTY_NOTICES.md", "README.md", "README.en.md",
  "CONNECT.md", "src/hosts.mjs", "src/viewer.mjs", "scripts/connect.mjs", "Start MOO.cmd", "Start MOO.command",
  "src/dsh-install.mjs", "src/dsh-policy.yml", "src/dsh-legacy.yml","src/dsh-readonly.yml",
  "WORKERS.md", "src/workers.mjs", "src/cli-runtime.mjs", "src/gemini-policy.toml", "skills/moo/SKILL.md",
  "scripts/package-integrations.mjs", "scripts/archive.py",
  "docs/media/MOO-zh.srt", "docs/media/MOO-en.srt",
  "plugin.json", "mcp_config.json", "package.json", "package-lock.json",
  "assets/logo.svg", "assets/sessions.png", "assets/board.png", "assets/reply.png",
  "dist/monitor.html", "scripts/job-runner.mjs", "scripts/board-mcp.mjs", "scripts/wait-job.mjs",
  "scripts/build-ui.mjs", "scripts/package.mjs",
  "sidecars/codex_panel/main.mjs", "sidecars/codex_panel/sidecar.json", "sidecars/codex_panel/profile.mjs",
  "skills/codex-overseer/SKILL.md", "skills/codex-overseer/references/dragon-speak-corpus.md",
  "src/board-store.mjs", "src/codex-runtime.mjs", "src/dragon-speak.mjs", "src/job-store.mjs",
  "src/rate-limits.mjs", "src/server-polling.mjs", "src/server.mjs", "src/update-check.mjs",
  "src/workspace.mjs", "src/worktree-cleanup.mjs",
  "src/ui/app.ts", "src/ui/diff-state.ts", "src/ui/diff.ts", "src/ui/html.ts",
  "src/ui/index.html", "src/ui/markdown.ts", "src/ui/native.ts", "src/ui/pane.ts",
];
for (const file of files) {
  const target = join(dest, file);
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(join(root, file), target);
  if (file.endsWith(".command")) chmodSync(target, 0o755);
}

const packages = Object.entries(lock.packages).filter(([name, entry]) => name && !entry.dev);
for (const [name, entry] of packages) {
  assert.ok(!entry.cpu && !entry.os && !entry.hasInstallScript && !entry.link, `Not a portable runtime dependency: ${name}`);
}

execFileSync(process.execPath, [process.env.npm_execpath, "ci", "--omit=dev", "--ignore-scripts",
  "--no-bin-links", "--no-audit", "--no-fund", "--prefer-offline"], { cwd: dest, stdio: "inherit" });
for (const [name, entry] of packages) {
  const installed = JSON.parse(readFileSync(join(dest, name, "package.json"), "utf8"));
  assert.equal(installed.version, entry.version, name);
}
for (const entry of [plugin.logo, "dist/monitor.html", "sidecars/codex_panel/main.mjs", "src/server.mjs"]) {
  assert.ok(statSync(join(dest, entry)).size > 0, entry);
}
console.log(`MOO ${pkg.version} · ${packages.length} production dependencies · ${relative(root, dest)}`);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `stage=${stage}\n`);
