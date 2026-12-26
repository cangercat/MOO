import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import {
  createWindowsAppResolver, parseWindowsAppPackages, pickNewestCodexBinary,
  resolveWindowsCli, resolveCodexLaunchSpec,
} from "../src/codex-runtime.mjs";

test("a failed cold start can retry immediately, concurrent callers share one probe", async () => {
  let probes = 0;
  const resolve = createWindowsAppResolver(async () => ++probes === 1 ? null : "recovered.exe");
  assert.deepEqual(await Promise.all(Array.from({ length: 9 }, () => resolve())), Array(9).fill(null));
  assert.equal(probes, 1);
  assert.equal(await resolve(), "recovered.exe");
  assert.equal(probes, 2);
});

test("a registered executable survives a timed-out refresh and upgrades after the next refresh", async () => {
  let time = 1, calls = 0;
  const results = ["original.exe", null, "upgrade.exe"];
  const resolve = createWindowsAppResolver(async () => results[calls++], {
    now: () => time, isFile: async () => true,
  });
  assert.equal(await resolve(), "original.exe");
  time += 59_999;
  assert.equal(await resolve(), "original.exe");
  assert.equal(calls, 1);
  time++;
  assert.equal(await resolve(), "original.exe");
  assert.equal(calls, 2);
  time += 60_001;
  assert.equal(await resolve(), "upgrade.exe");
  assert.equal(calls, 3);
});

test("a missing cached binary is never returned, even within the cache TTL", async () => {
  const results = ["removed.exe", null, "fresh.exe"];
  const resolve = createWindowsAppResolver(async () => results.shift(), { isFile: async () => false });
  assert.equal(await resolve(), "removed.exe");
  assert.equal(await resolve(), null);
  assert.equal(await resolve(), "fresh.exe");
});

test("registry discovery accepts official package names only and constructs paths under WindowsApps", () => {
  const x64 = "OpenAI.Codex_1.2.3.4_x64__2p2nqsd0c76g0";
  const arm = "OpenAI.Codex_2.3.4.5_arm64__2p2nqsd0c76g0";
  const root = "D:\\Program Files";
  const output = [x64, arm, "OpenAI.CodexPrimaryRuntime.v1", x64 + "\\app", x64.replace("2p2nqsd0c76g0", "other"),
    "..\\bad.exe", "OpenAI.Codex_.._x64__2p2nqsd0c76g0"].map(key => "HKEY_CURRENT_USER\\Packages\\" + key).join("\r\n");
  assert.deepEqual(parseWindowsAppPackages(output, root), [x64, arm].map(key => root + "\\WindowsApps\\" + key));
  assert.deepEqual(parseWindowsAppPackages(output, "."), []);
});

test("missing CLI reports the supported override instead of running an unresolved command", async () => {
  await assert.rejects(resolveWindowsCli(null, ["app-server", "--stdio"]), /CODEX_BINARY_PATH/);
  const exe = path.resolve("Codex Desktop", "codex.exe");
  const spec = await resolveWindowsCli(exe, ["app-server", "--stdio"]);
  assert.equal(spec.command, exe);
  assert.deepEqual(spec.args, ["app-server", "--stdio"]);
});

test("newest usable package wins even when the newest registered version is missing", async t => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "moo-codex-"));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const dirs = ["1.9", "1.10", "1.11"].map(ver => path.join(root, "OpenAI.Codex_" + ver + "_x64__example"));
  const bin = dir => path.join(dir, "app", "resources", "codex.exe");
  for (const dir of dirs.slice(0, 2)) {
    await fs.mkdir(path.dirname(bin(dir)), { recursive: true });
    await fs.writeFile(bin(dir), "");
  }
  assert.equal(await pickNewestCodexBinary(dirs), bin(dirs[1]));
});

test("explicit override bypasses Windows package discovery", async t => {
  const before = process.env.CODEX_BINARY_PATH;
  t.after(() => {
    if (before == null) delete process.env.CODEX_BINARY_PATH;
    else process.env.CODEX_BINARY_PATH = before;
  });
  process.env.CODEX_BINARY_PATH = process.execPath;
  assert.equal((await resolveCodexLaunchSpec()).command, process.execPath);
});

test("Windows npm shim runs by absolute path with spaces", { skip: process.platform !== "win32" }, async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "moo CLI & test "));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const shim = path.join(dir, "codex.cmd");
  await fs.writeFile(shim, "@echo %1 %2\r\n");
  const spec = await resolveWindowsCli(shim, ["app-server", "--stdio"]);
  const { stdout } = await promisify(execFile)(spec.command, spec.args, {
    windowsVerbatimArguments: spec.windowsVerbatimArguments, windowsHide: true, timeout: 10_000,
  });
  assert.equal(stdout.trim(), "app-server --stdio");
});
