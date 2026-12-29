import { parseArgs } from "node:util";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { connection, hosts, renderConnection } from "../src/hosts.mjs";

export async function checkConnection(host, options = {}) {
  // Exercise the real server without opening a user's profile or starting an agent.
  const root = path.resolve(tmpdir());
  const home = await mkdtemp(path.join(root, "moo-check-"));
  const client = new Client({ name: "moo-diagnostics", version: "1.0.0" });
  try {
    const launch = connection(host, { ...options, home });
    await client.connect(new StdioClientTransport({
      ...launch, cwd: path.dirname(launch.args[0]),
      env: { CODEX_HOME: home, CODEX_OVERSEER_DISABLE_UPDATE_CHECK: "1" },
    }));
    const tools = (await client.listTools()).tools.map(t => t.name);
    const call = async (name, args) => {
      const result = await client.callTool({ name, arguments: args });
      if (result.isError) throw Error("Check failed at " + name);
      return result;
    };
    const { session_id, startupRecovery } = (await call("moo_session", {})).structuredContent;
    if (startupRecovery !== "ready") throw Error("Job storage unavailable. Check permissions, free space and hard-link support.");
    if (!session_id || !["moo_dispatch", "moo_workers", "moo_status", "moo_followup", "moo_trace", "moo_abort",
      "codex_dispatch", "codex_status"].every(name => tools.includes(name))) throw Error("Missing MOO tools");
    await call("board_post", { session_id, body: "MOO local check", type: "handoff" });
    const read = await call("board_read", { session_id });
    if (!read.content[0].text.includes("MOO local check")) throw Error("Board round trip failed");
    await call("codex_status", { session_id });
    if (options.apps) {
      const { contents } = await client.readResource({ uri: "ui://moo/monitor.html" });
      if (!contents[0]?.text?.includes('type="module"')) throw Error("Build the panel with npm run build:ui");
    }
    return { ok: true, host, tools: tools.length, session: true, board: true, status: true,
      appResource: Boolean(options.apps), realHostTested: false, modelInvoked: false };
  } finally {
    await client.close().catch(() => {});
    if (path.dirname(home) === root && /^moo-check-[a-z0-9]+$/i.test(path.basename(home))) {
      await rm(home, { recursive: true, force: true, maxRetries: 3 });
    }
  }
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { profile: { type: "string" }, check: { type: "boolean" }, apps: { type: "boolean" }, threads: { type: "boolean" },
      view: { type: "boolean" }, "no-open": { type: "boolean" }, help: { type: "boolean" },
      bundle: { type: "string" } },
  });
  const [host] = positionals;
  const setup = values.bundle !== undefined;
  if (setup && (host !== "dsh" || values.check || values.view || values["no-open"])) throw Error("Use dsh --bundle <new-folder> separately.");
  if (host === "workers") {
    const { listWorkers } = await import("../src/workers.mjs");
    console.log(JSON.stringify(await listWorkers(), null, 2));
    return;
  }
  if (values.help || !host || host === "list") {
    console.log("小牧 MOO · node scripts/connect.mjs <client> [--profile name] [--apps] [--threads] [--check | --view [--no-open]]\n");
    for (const [id, [label, , dest]] of Object.entries(hosts)) console.log(id.padEnd(16) + label + "   →   " + dest);
    console.log("\nThe default output is a configuration snippet. --check uses a temporary profile and no model.");
    console.log("node scripts/connect.mjs workers   →   Check local executables without signing in.");
    console.log("node scripts/connect.mjs dsh --profile local --bundle <new-folder>   →   Generate a local DSH plugin without changing DSH.");
    return;
  }
  if (positionals.length !== 1) throw Error("Choose one client.");
  if (setup) {
    const { writeDshBundle } = await import("../src/dsh-install.mjs");
    await checkConnection(host,values);
    const plugin = await writeDshBundle(values.bundle,values);
    const plugin_manager = {action:"install_bundle",target:"link:" + plugin.split(path.sep).join("/"),enabled:true};
    console.log(JSON.stringify({plugin,plugin_manager,installed:false,connectionChecked:true,modelInvoked:false},null,2));
    return;
  }
  if (values.view && values.check) throw Error("Use --view or --check separately.");
  if (values.view) {
    const { startViewer, openViewer } = await import("../src/viewer.mjs");
    const viewer = await startViewer(host, values);
    console.log("小牧 MOO · 只读面板　" + viewer.url + "\n请勿分享本机地址。按 Ctrl+C 关闭。");
    for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => void viewer.close());
    if (!values["no-open"]) openViewer(viewer.url);
    return;
  }
  console.log(values.check ? JSON.stringify(await checkConnection(host, values), null, 2) : renderConnection(host, values));
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
