// Explicit, local-only DeepSeek Harness bundle generation and desktop setup.
// Printing a snippet and running --check never enter this module.
import path from "node:path";
import { mkdir, lstat, readFile, writeFile } from "node:fs/promises";
import { connection } from "./hosts.mjs";

const NAME = "@local/moo-mcp";
const json = value => JSON.stringify(value, null, 2) + "\n";
const read = async file => JSON.parse(await readFile(file, "utf8"));
const exists = async file => lstat(file).then(()=>true, e=>{ if (e.code!=="ENOENT") throw e; return false; });

export async function bundleFiles(options = {}) {
  const { command, args } = connection("dsh", options);
  const { version } = await read(new URL("../package.json", import.meta.url));
  // JSON strings are also quoted YAML scalars. Local paths never become executable snippets.
  const patch = [
    "- insert:",
    "    - id: moo-mcp",
    "      name: '@deepseek-ai/dsh-mcp-client'",
    "      config:",
    "        serverName: moo",
    "        transport: stdio",
    "        command: " + JSON.stringify(command),
    "        args: " + JSON.stringify(args),
    "        failOnStartupError: false",
    "",
  ].join("\n");
  const meta = (title,description) => json({meta:{title,description}});
  return {
    "package.json": json({name:NAME,version,private:true,type:"module",
      exports:{"./locale/*.json":"./locale/*.json","./icon":"./icon.svg"},
      files:["cordis.patch.yml","locale/*.json","icon.svg"],
      dsh:{bundle:{patch:"./cordis.patch.yml"}}}),
    "cordis.patch.yml": patch,
    "icon.svg": await readFile(new URL("../assets/logo.svg",import.meta.url),"utf8"),
    "locale/en.json": meta("MOO","Connect local agents, inspect jobs and share a board on request."),
    "locale/zh-CN.json": meta("小牧 MOO","连接本地执行器，查看任务和黑板。仅在你要求时派发。"),
  };
}

async function saveBundle(dir,files) {
  if (await exists(dir)) {
    if ((await lstat(dir)).isDirectory() && (await Promise.all(Object.entries(files).map(async ([key,value]) =>
      (await readFile(path.join(dir,key),"utf8").catch(()=>null))===value))).every(Boolean)) return dir;
    throw Error("Bundle destination is already in use. Choose a new folder.");
  }
  await mkdir(path.dirname(dir), {recursive:true,mode:0o700});
  await mkdir(dir,{mode:0o700});
  await mkdir(path.join(dir,"locale"),{mode:0o700});
  for (const [file,value] of Object.entries(files)) await writeFile(path.join(dir,file),value,{flag:"wx",mode:0o600});
  return dir;
}

export async function writeDshBundle(directory, options = {}) {
  if (!directory?.trim()) throw Error("Specify a new local folder for --bundle.");
  return saveBundle(path.resolve(directory),await bundleFiles(options));
}
