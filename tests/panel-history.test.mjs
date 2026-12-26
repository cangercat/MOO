import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { pluginDataDir } from "../sidecars/codex_panel/profile.mjs";

const project = fileURLToPath(new URL("../", import.meta.url));
const plugin = (name) => path.resolve("sample", "plugins", name);

test("both AGY directory variables resolve the same shared store, including a legacy installation", () => {
  const profile = path.resolve("profile with spaces");
  for (const folder of ["moo", "agy-whip-codex"]) {
    for (const key of ["ANTIGRAVITY_SIDECAR_APP_DATA_DIR", "ANTIGRAVITY_EXECUTABLE_DATA_DIR"]) {
      for (const id of ["moo", "codex-overseer", folder]) {
        const dir = path.join(profile, "sidecar_data", id, "codex_panel", "data");
        assert.equal(pluginDataDir(plugin(folder), { [key]: dir }), path.join(profile, "plugin_data", folder));
      }
      assert.equal(pluginDataDir(plugin(folder), { [key]: profile }), path.join(profile, "plugin_data", folder));
    }
  }
  assert.throws(() => pluginDataDir(plugin("moo"), { ANTIGRAVITY_EXECUTABLE_DATA_DIR: "relative" }));
});

test("a fresh conversation can browse all saved jobs without changing the file or binding another conversation", async t => {
  const tmp = mkdtempSync(path.join(tmpdir(), "moo-history-"));
  const data = path.join(tmp, "plugin_data", "moo");
  const jobs = path.join(data, "jobs.json");
  mkdirSync(data, { recursive: true });
  t.after(() => rmSync(tmp, { recursive: true, force: true, maxRetries: 3 }));
  const rows = Array.from({ length: 83 }, (_, i) => ({
    jobId: "cx_" + String(i).padStart(24, "0"),
    sessionId: i < 48 ? "first" : "session-" + i,
    status: "completed", title: "Example " + i, cwd: tmp, events: [], prompts: [],
    startedAt: new Date(1700000000000 + i).toISOString(),
    finishedAt: new Date(1700000000100 + i).toISOString(),
  }));
  const original = JSON.stringify(rows);
  writeFileSync(jobs, original);
  const client = new Client({ name: "moo-test", version: "1.0.0" });
  const transport = new StdioClientTransport({
    command: process.execPath, args: [path.join(project, "src/server.mjs"), "--data-dir", data],
    cwd: project, env: { AGY_MONITOR_UI_ONLY: "1", CODEX_OVERSEER_DISABLE_UPDATE_CHECK: "1", CODEX_HOME: tmp },
  });
  try {
    await client.connect(transport);
    const snapshot = async (session_id, scope) => {
      const reply = await client.callTool({name: "app_get_snapshot", arguments: { session_id, scope }});
      assert.ok(!reply.isError, "snapshot failed");
      return reply.structuredContent;
    };
    const empty = await snapshot("empty", "session");
    assert.equal(empty.jobs.length, 0);
    assert.equal(empty.counts.all, 83);
    assert.equal(empty.sessions.length, 36);
    const all = await snapshot("empty", "all");
    assert.equal(all.jobs.length, 83);
    assert.equal(all.activeSessionId, "empty");
    assert.ok(!all.selectedJob);
    assert.ok(all.jobs.every(job => !job.cwd && !job.worktreePath));
    assert.equal((await snapshot("first", "session")).jobs.length, 48);
    assert.equal((await snapshot("empty", "session")).jobs.length, 0);
    assert.equal(readFileSync(jobs, "utf8"), original);
  } finally {
    await client.close();
  }
});
