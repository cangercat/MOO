import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const PROVIDERS = ["codex", "claude", "gemini", "dsh"];
export const LABELS = Object.freeze({codex: "Codex", claude: "Claude Code", gemini: "Gemini CLI", dsh: "DeepSeek Harness"});
const variables = {claude: "MOO_CLAUDE_BIN", gemini: "MOO_GEMINI_BIN", dsh: "MOO_DSH_BIN"};
const sessionPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const isSession = s => typeof s === "string" && sessionPattern.test(s);
export const isWorkerSession = (provider, id) => provider === "dsh"
  ? typeof id === "string" && id.startsWith("session-") && isSession(id.slice(8))
  : isSession(id);
export const isModel = s => typeof s === "string" && /^[A-Za-z0-9][A-Za-z0-9._/:-]{0,159}$/.test(s);

function executable(file) {
  try {
    if (!path.isAbsolute(file) || !fs.statSync(file).isFile()) return false;
    if (process.platform !== "win32" && !/\.[cm]?js$/i.test(file)) fs.accessSync(file, fs.constants.X_OK);
    return true;
  } catch { return false; }
}

function folders(env, home) {
  const list = (env.PATH || env.Path || "").split(path.delimiter)
    .map(dir => dir.replace(/^"(.*)"$/, "$1")).filter(dir => path.isAbsolute(dir));
  list.push(path.join(home, ".local", "bin"));
  if (process.platform === "win32") {
    if (env.APPDATA) list.push(path.join(env.APPDATA, "npm"));
  } else {
    list.push("/opt/homebrew/bin", "/usr/local/bin");
  }
  return [...new Set(list)];
}

function* candidates(provider, env, home) {
  const override = env[variables[provider]];
  if (override) {
    // A bad explicit override never silently selects a different installation/account.
    yield override;
    return;
  }
  for (const dir of folders(env, home)) {
    yield path.join(dir, provider + (process.platform === "win32" ? ".exe" : ""));
    // npm's .cmd wrappers cannot safely carry arbitrary task data. Resolve the published entry point.
    const npm = path.join(dir, "node_modules");
    if (provider === "dsh") {
      yield path.join(npm, "@deepseek-ai/dsh/lib/bin.js");
      if (process.platform !== "win32") yield path.resolve(dir, "../lib/node_modules/@deepseek-ai/dsh/lib/bin.js");
    } else if (provider === "gemini") {
      yield path.join(npm, "@google/gemini-cli/bundle/gemini.js");
      yield path.join(npm, "@google/gemini-cli/dist/index.js");
    } else {
      yield path.join(npm, "@anthropic-ai/claude-code/bin/claude.exe");
      yield path.join(npm, "@anthropic-ai/claude-code/cli.js");
      if (process.platform === "win32") {
        yield path.join(npm, "@anthropic-ai", "claude-code-win32-" + process.arch, "claude.exe");
      }
    }
  }
  if (provider === "dsh") {
    const cli = "dsh/node_modules/@deepseek-ai/dsh/lib/bin.js";
    if (process.platform === "win32") {
      const local = env.LOCALAPPDATA || path.join(home, "AppData/Local");
      yield path.join(local, "Programs/DeepSeek Harness/resources/app", cli);
    } else if (process.platform === "darwin") {
      for (const base of ["/Applications", path.join(home, "Applications")]) {
        yield path.join(base, "DeepSeek Harness.app/Contents/Resources/app", cli);
      }
    }
  }
}

function dshNode(file, env, home) {
  if (env.MOO_DSH_NODE) {
    const node = env.MOO_DSH_NODE;
    if (!executable(node) || /\.(?:cmd|bat|ps1|[cm]?js)$/i.test(node) || (process.platform === "win32" && !/\.exe$/i.test(node))) {
      throw Error("请把 MOO_DSH_NODE 设为 DSH 支持的 Node.js 可执行文件绝对路径。");
    }
    return node;
  }
  // A desktop installation carries its own supported runtime, independent of MOO's Node.
  if (/[/\\]resources[/\\]app[/\\]dsh[/\\]node_modules[/\\]/i.test(file)) {
    const runtime = path.join(env.DSH_HOME || path.join(home, ".dsh"), "dsh-runtimes/dsh-primary-runtime/dependencies/node/bin",
      process.platform === "win32" ? "node.exe" : "node");
    if (executable(runtime)) return runtime;
  }
  return process.execPath;
}

export function resolveCli(provider, env = process.env, home = os.homedir()) {
  if (!Object.hasOwn(variables, provider)) throw new Error("Unsupported CLI provider");
  for (const file of candidates(provider, env, home)) {
    if (!executable(file) || /\.(cmd|bat|ps1)$/i.test(file)) continue;
    if (/\.[cm]?js$/i.test(file)) return {command: provider === "dsh" ? dshNode(file, env, home) : process.execPath, args: [file]};
    if (process.platform === "win32" && !/\.exe$/i.test(file)) continue;
    return {command: file, args: []};
  }
  throw new Error(`找不到 ${LABELS[provider]}。请安装并登录，或把 ${variables[provider]} 设为可执行文件或官方 JS 入口的绝对路径。`);
}

// DSH 0.2 called its native tool registry the "executor". Prefer the published
// bundle declaration to guessing from the CLI filename. Unknown launchers get
// the current schema. An incompatible CLI must fail, never retry with no policy.
export function dshPolicy(spec) {
  let legacy = false;
  if (spec) {
    try {
      const entry = fs.realpathSync(spec.args[0] || spec.command);
      const root = path.resolve(path.dirname(entry), "..");
      const meta = JSON.parse(fs.readFileSync(path.join(root, "package.json"),"utf8"));
      if (meta.name === "@deepseek-ai/dsh") {
        legacy = /^0\.2\./.test(meta.version);
        for (const base of [path.resolve(root,"../dsh-base"), path.join(root,"node_modules/@deepseek-ai/dsh-base")]) {
          const file = path.join(base,"cordis.patch.yml");
          if (!fs.existsSync(file)) continue;
          const contents = fs.readFileSync(file,"utf8");
          if (contents.includes("tool-registry-native")) legacy = false;
          else if (contents.includes("tool-executor-native")) legacy = true;
          break;
        }
      }
    } catch { /* Executable shims may have no adjacent package metadata. */ }
  }
  return fileURLToPath(new URL(legacy ? "../src/dsh-legacy.yml" : "../src/dsh-policy.yml", import.meta.url));
}

// Discovery never starts a model, reads an account or sends task contents.
export async function listWorkers() {
  return Promise.all(PROVIDERS.map(async provider => {
    const result = {provider, name: LABELS[provider], installed: false, auth: "unchecked",
      override: variables[provider] || "CODEX_BINARY_PATH", modes: ["read-only", "workspace-write"]};
    try {
      if (provider === "codex") {
        const { resolveCodexLaunchSpec } = await import("./codex-runtime.mjs");
        const spec = await resolveCodexLaunchSpec();
        if (spec.command === "codex" && !folders(process.env, os.homedir()).some(d => executable(path.join(d, "codex")))) return result;
      } else resolveCli(provider);
      result.installed = true;
    } catch { /* setup hints use the environment variable name, never the user's path */ }
    return result;
  }));
}

export function checkWorkerOptions(provider, args) {
  if (!PROVIDERS.includes(provider)) return "Unsupported provider. Choose codex, claude, gemini or dsh.";
  if (provider === "codex") return;
  if (args.sandbox === "danger-full-access") return "Claude Code, Gemini CLI and DeepSeek Harness support read-only or workspace-write only.";
  if (provider === "dsh" && args.model !== undefined && args.model !== "default") return "DSH uses the model configured in its headless profile. Omit model.";
  if (args.model !== undefined && !isModel(args.model)) return "Use a valid CLI model name or omit model.";
  for (const name of ["reasoning_effort", "service_tier", "thread_id", "developer_instructions"]) {
    if (args[name] !== undefined) return name + " is only available for Codex. Use moo_followup to resume a job.";
  }
  try { resolveCli(provider); } catch (error) { return error.message; }
}

// Avoid passing unrelated CLI keys to another vendor. This is not an OS sandbox.
export function workerEnv(provider, base = process.env) {
  const env = {...base};
  for (const key of Object.keys(env)) {
    if (/^(?:GH_TOKEN|GITHUB_TOKEN|GITHUB_PAT|CLAUDECODE|NODE_OPTIONS|NODE_PATH|MOO_(?:CLAUDE_BIN|GEMINI_BIN|DSH_BIN|DSH_NODE))$/i.test(key)
      || (provider !== "dsh" && /^(?:DSH_|DEEPSEEK_)/i.test(key))
      || (provider !== "codex" && /^(?:OPENAI_|CODEX_)/i.test(key))
      || (provider !== "claude" && /^(?:ANTHROPIC_|CLAUDE_)/i.test(key))
      || (provider !== "gemini" && /^(?:GEMINI_|GOOGLE_(?:API_KEY|APPLICATION_CREDENTIALS|GEMINI_BASE_URL|VERTEX_BASE_URL))/i.test(key))) delete env[key];
  }
  return {...env, MOO_WORKER_PROCESS: "1", NO_COLOR: "1"};
}
