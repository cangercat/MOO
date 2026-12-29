import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const server = fileURLToPath(new URL("./server.mjs", import.meta.url));
export const hosts = Object.freeze({
  codex: ["Codex CLI / Desktop", "toml", "config.toml"],
  claude: ["Claude Code", "json", ".mcp.json"],
  "claude-desktop": ["Claude Desktop", "json", "claude_desktop_config.json"],
  gemini: ["Gemini CLI", "json", "settings.json"],
  dsh: ["DeepSeek Harness", "dsh", "MCP Manager → config.servers"],
  cursor: ["Cursor", "json", ".cursor/mcp.json"],
  windsurf: ["Windsurf / Cascade", "json", "mcp_config.json"],
  cline: ["Cline", "json", "MCP settings"],
  copilot: ["GitHub Copilot CLI / VS Code Copilot", "copilot", "mcp-config.json"],
  vscode: ["VS Code editor-managed MCP", "vscode", ".vscode/mcp.json"],
  zed: ["Zed", "zed", "settings.json"],
  opencode: ["OpenCode", "opencode", "opencode.json"],
  stdio: ["Other local MCP clients", "json", "mcpServers"],
});

export function profileDir(profile, home = os.homedir()) {
  if (typeof profile !== "string" || !/^[a-z0-9][a-z0-9_-]{0,63}$/.test(profile) ||
      /^(?:con|prn|aux|nul|com\d|lpt\d)$/.test(profile)) {
    throw Error("Use a short profile name with lower-case letters, numbers, _ or -.");
  }
  return path.join(home, ".moo", "profiles", profile);
}

export function connection(host, { profile = host, apps = false, threads = false, home } = {}) {
  if (!Object.hasOwn(hosts, host)) throw Error("Unknown client. Run node scripts/connect.mjs list.");
  const dataDir = profileDir(profile, home);
  return {
    command: process.execPath,
    args: [server, "--client", host, "--data-dir", dataDir, ...(apps ? ["--apps"] : []), ...(threads ? ["--threads"] : [])],
  };
}

// Render a mergeable snippet only. The caller's other integrations remain untouched.
export function renderConnection(host, options = {}) {
  const launch = connection(host, options);
  const { command, args } = launch;
  let doc;
  switch (hosts[host][1]) {
    case "toml":
      return ["[mcp_servers.moo]", "command = " + JSON.stringify(command), "args = " + JSON.stringify(args)].join("\n");
    case "opencode":
      doc = { mcp: { moo: { type: "local", command: [command, ...args], enabled: true } } };
      break;
    case "zed":
      doc = { context_servers: { moo: launch } };
      break;
    case "vscode":
      doc = { servers: { moo: { type: "stdio", ...launch } } };
      break;
    case "dsh":
      doc = { servers: { moo: { transport: "stdio", ...launch, enabled: true } } };
      break;
    case "copilot":
      doc = { mcpServers: { moo: { type: "stdio", ...launch, tools: ["*"] } } };
      break;
    default:
      doc = { mcpServers: { moo: launch } };
  }
  return JSON.stringify(doc, null, 2);
}
