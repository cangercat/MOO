import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { connection, hosts, renderConnection } from "./hosts.mjs";

export function openViewer(url) {
  const [command, ...args] = process.platform === "win32"
    ? ["rundll32.exe", "url.dll,FileProtocolHandler", url]
    : [process.platform === "darwin" ? "open" : "xdg-open", url];
  const child = spawn(command, args, { shell: false, windowsHide: true, detached: true, stdio: "ignore" });
  child.on("error", () => console.error("请手动打开上面的本机地址。"));
  child.unref();
}

// A capability URL for the local user. Never provide a browser-to-MCP tool proxy.
export async function startViewer(host, options = {}) {
  const launch = connection(host, { ...options, apps: true, threads: false });
  const profile = options.profile || host;
  // A client added from this window needs to use the same profile as the viewer.
  const snippet = JSON.stringify(Object.entries(hosts).map(([id,[label,,target]]) => ({
    id, label, target, profile, text: renderConnection(id, { ...options, profile }),
  })));
  const template = await readFile(new URL("../dist/monitor.html", import.meta.url), "utf8");
  if (!template.includes('<script type="module">')) throw Error("Build monitor.html first.");
  const prefix = "/" + randomBytes(24).toString("hex") + "/";
  const nonce = randomBytes(18).toString("base64");
  const html = template.replace("<head>", '<head><meta name="moo-viewer" content="' + host + '"><link rel="icon" href="data:,">')
    .replace('<script type="module">', '<script nonce="' + nonce + '" type="module">');
  const client = new Client({ name: "moo-local-viewer", version: "1.0.0" });
  const transport = new StdioClientTransport({
    ...launch,
    env: { AGY_MONITOR_UI_ONLY: "1", CODEX_OVERSEER_DISABLE_UPDATE_CHECK: "1",
      ...(options.home ? { CODEX_HOME: options.home } : {}) },
  });
  const allowed = new Set(["scope", "session_id", "job_id", "include_responses", "include_prompts"]);
  let authority;
  const server = createServer(async (req, res) => {
    const send = (status, data = "", type = "text/plain") => {
      res.writeHead(status, {
        "Content-Type": type + "; charset=utf-8", "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer",
        "Cross-Origin-Resource-Policy": "same-origin",
        "Content-Security-Policy": "default-src 'none'; script-src 'nonce-" + nonce +
          "'; style-src 'unsafe-inline'; img-src data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
      });
      res.end(data);
    };
    const origin = "http://" + authority;
    if (req.headers.host !== authority || req.headers["sec-fetch-site"] === "cross-site" ||
        (req.headers.origin && req.headers.origin !== origin)) return send(404);
    if (req.method === "GET" && req.url === prefix) return send(200, html, "text/html");
    if (req.headers["x-moo-view"] !== "1") return send(404);
    if (req.method === "GET" && req.url === prefix + "snippet") return send(200, snippet, "application/json");
    if (req.method !== "POST" || req.url !== prefix + "snapshot" || req.headers.origin !== origin ||
        req.headers["content-type"] !== "application/json") return send(404);
    try {
      let raw = "";
      req.setEncoding("utf8");
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 4096) return send(413);
      }
      const args = JSON.parse(raw);
      if (!args || typeof args !== "object" || Array.isArray(args) ||
          Object.keys(args).some(key => !allowed.has(key))) return send(400);
      const result = await client.callTool({ name: "app_get_snapshot", arguments: args });
      if (result.isError || !result.structuredContent) return send(400);
      return send(200, JSON.stringify({ structuredContent: result.structuredContent }), "application/json");
    } catch {
      return send(400);
    }
  });
  async function close() {
    server.close();
    server.closeAllConnections();
    await client.close();
  }
  try {
    await client.connect(transport);
    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });
    authority = "127.0.0.1:" + server.address().port;
    return { url: "http://" + authority + prefix, close };
  } catch (error) {
    await close();
    throw error;
  }
}
