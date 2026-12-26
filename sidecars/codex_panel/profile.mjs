import { homedir } from "node:os";
import { basename, dirname, isAbsolute, join, relative, resolve } from "node:path";

// The panel's private directory and the MCP server's PLUGIN_DATA are
// siblings in the same AGY profile. Never search another profile for jobs.
export function pluginDataDir(pluginRoot, env = process.env) {
  const dir = env.ANTIGRAVITY_SIDECAR_APP_DATA_DIR || env.ANTIGRAVITY_EXECUTABLE_DATA_DIR
    || join(homedir(), ".gemini", "antigravity");
  if (!isAbsolute(dir)) throw new Error("AGY data path must be absolute");

  const profile = resolve(dir, "../../../..");
  // AGY uses the installation directory for PLUGIN_DATA, but the manifest
  // name for the sidecar. An in-place upgrade can keep the legacy folder.
  const name = basename(dirname(pluginRoot)) === "plugins" ? basename(pluginRoot) : "moo";
  const isPanel = ["moo", "codex-overseer", name].some(id =>
    relative(join(profile, "sidecar_data", id, "codex_panel", "data"), dir) === "");
  const base = isPanel ? profile : dir;
  return join(base, "plugin_data", name);
}
