/**
 * Opt-in integration check, outside node --test. Real CLI binaries talk to a
 * local deterministic fixture. No account, checkout, project or API key needed.
 * Usage: node tests/cli-loopback.mjs claude /absolute/path/to/claude[.exe]
 *        node tests/cli-loopback.mjs gemini /absolute/path/to/bundle/gemini.js
 */
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdirSync, mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { once } from "node:events";
import { cliArgs, createEventReader } from "../src/cli-runtime.mjs";
import { isSession, resolveCli } from "../src/workers.mjs";
import { killProcessTree } from "../src/codex-runtime.mjs";

const [provider, file] = process.argv.slice(2);
assert(["claude", "gemini"].includes(provider) && path.isAbsolute(file || ""), "Specify a CLI and its absolute executable.");
const home = mkdtempSync(path.join(os.tmpdir(), "moo-cli-"));
const cwd = path.join(home, "sample");
for (const dir of [cwd, ".claude", ".gemini", "tmp", "AppData", "Local"]) mkdirSync(path.resolve(home, dir));
execFileSync("git", ["init", "-q", cwd]);
writeFileSync(path.join(cwd, "sample.txt"), "sample\n");
// This fixture owns the new, empty sample. No trust is added to a user's profile.
writeFileSync(path.join(home, ".gemini", "trustedFolders.json"), JSON.stringify({[cwd]:"TRUST_FOLDER"}));
writeFileSync(path.join(home, ".gemini", "settings.json"), JSON.stringify({
  security: {auth:{selectedType:"gemini-api-key"}}, telemetry:{enabled:false}, general:{enableAutoUpdate:false},
}));
let n = 0;
let answer, requestEdit = false;
const editPath = path.join(cwd, "fixture-edited.txt");
const requests = [];
const api = createServer(async (req, res) => {
  const url = req.url.split("?")[0];
  let body = "";
  for await (const chunk of req) body += chunk;
  const send = obj => {
    res.writeHead(200, {"Content-Type":"application/json"});
    res.end(JSON.stringify(obj));
  };
  if (url.endsWith("/models")) return send({data:[], models:[], has_more:false});
  if (/count_tokens|countTokens/.test(url)) return send({input_tokens:20, totalTokens:20});
  const data = JSON.parse(body || "{}");
  if (!/messages$|generateContent|streamGenerateContent/.test(url)) {
    res.writeHead(404); res.end(); return;
  }
  const result = answer;
  const content = JSON.stringify(data.messages || data.contents || []);
  const edit = requestEdit && content.includes("fixture-C") && !content.includes("tool_result") && !content.includes("functionResponse");
  const input = {file_path:editPath,content:"loopback verified\n"};
  if (edit) requestEdit = false;
  requests.push({initial:content.includes("fixture-A"), followup:content.includes("fixture-B"),
    tools:(data.tools || []).flatMap(t => t.functionDeclarations || t).map(t => t.name).filter(Boolean)});
  n++;
  if (n > 15) { res.writeHead(400); res.end(); return; }
  const stream = data.stream || url.includes("streamGenerateContent");
  if (stream) res.writeHead(200, {"Content-Type":"text/event-stream", "Cache-Control":"no-cache"});
  if (provider === "claude") {
    const message = {id:"msg_moo_test_" + n, type:"message", role:"assistant", model:data.model,
      content:[], stop_reason:null, stop_sequence:null, usage:{input_tokens:42, output_tokens:1}};
    if (!stream) return send({...message,content:[{type:"text",text:result}], stop_reason:"end_turn"});
    const event = (type, fields) => res.write("event: " + type + "\ndata: " + JSON.stringify({type, ...fields}) + "\n\n");
    event("message_start",{message});
    event("content_block_start",{index:0,content_block:edit?{type:"tool_use",id:"toolu_mock_1",name:"Write",input:{}}:{type:"text",text:""}});
    event("content_block_delta",{index:0,delta:edit?{type:"input_json_delta",partial_json:JSON.stringify(input)}:{type:"text_delta",text:result}});
    event("content_block_stop",{index:0});
    event("message_delta",{delta:{stop_reason:edit?"tool_use":"end_turn",stop_sequence:null},usage:{output_tokens:5}});
    event("message_stop",{});
  } else {
    const response = {candidates:[{content:{role:"model",parts:edit?[{functionCall:{name:"write_file",args:input}}]:[{text:result}]},finishReason:"STOP", index:0}],
      usageMetadata:{promptTokenCount:42,candidatesTokenCount:5,totalTokenCount:47},modelVersion:"gemini-2.5-flash",responseId:"moo-test-" + n};
    if (!stream) return send(response);
    res.write("data: " + JSON.stringify(response) + "\n\n");
  }
  res.end();
});
api.listen(0, "127.0.0.1");
await once(api, "listening");
const base = "http://127.0.0.1:" + api.address().port;
const env = {};
for (const key of ["PATH", "PATHEXT", "SystemRoot", "WINDIR", "ComSpec", "ProgramFiles", "LANG", "LC_ALL"]) if (process.env[key]) env[key] = process.env[key];
Object.assign(env, {
  HOME:home, USERPROFILE:home, APPDATA:path.join(home,"AppData"), LOCALAPPDATA:path.join(home,"Local"),
  TEMP:path.join(home,"tmp"), TMP:path.join(home,"tmp"), TMPDIR:path.join(home,"tmp"),
  CLAUDE_CONFIG_DIR:path.join(home,".claude"), GEMINI_CLI_HOME:home,
  DISABLE_TELEMETRY:"1", CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC:"1", DISABLE_AUTOUPDATER:"1",
  GEMINI_TELEMETRY_ENABLED:"false", CI:"1", NO_COLOR:"1", MOO_WORKER_PROCESS:"1",
  NO_PROXY:"127.0.0.1,localhost", HTTPS_PROXY:"http://127.0.0.1:1", HTTP_PROXY:"http://127.0.0.1:1",
  [provider === "claude" ? "ANTHROPIC_API_KEY" : "GEMINI_API_KEY"]:"moo-dummy-key",
  [provider === "claude" ? "ANTHROPIC_BASE_URL" : "GOOGLE_GEMINI_BASE_URL"]:base,
  [provider === "claude" ? "MOO_CLAUDE_BIN" : "MOO_GEMINI_BIN"]:file,
});
const spec = resolveCli(provider, env, home);
const job = {provider, sandbox:"read-only", model:provider === "gemini" ? "gemini-2.5-flash" : "sonnet",whipCount:0};
try {
  for (const turn of ["A","B","C"]) {
    if(turn==="C"){
      job.whipCount=0;
      delete job.threadId;
      job.sandbox="workspace-write";
      requestEdit=true;
    }
    job.lastResponse="";
    answer="moo-loopback-" + turn;
    const pos = requests.length;
    const reader = createEventReader(job);
    const child = spawn(spec.command, [...spec.args, ...cliArgs(job)], {
      cwd, env, stdio:["pipe","pipe","pipe"], windowsHide:true, detached:process.platform!=="win32",
    });
    const done = once(child,"close");
    let stdout="",stderr="";
    child.stdout.setEncoding("utf8").on("data",s=>stdout+=s);
    child.stderr.setEncoding("utf8").on("data",s=>stderr+=s);
    child.stdin.on("error",()=>{});
    child.stdin.end("Respond to fixture-" + turn + (turn==="C"?" by creating fixture-edited.txt with the text loopback verified.\n":" in one sentence. Do not use tools.\n"));
    const timer = setTimeout(()=>killProcessTree(child,()=>{},{detachedGroup:process.platform!=="win32"}), 85000);
    const [code] = await done;
    clearTimeout(timer);
    const seen = requests.slice(pos).filter(r=>turn==="A"?r.initial:turn==="B"?r.followup:true);
    try {
      reader.push(stdout);
      reader.finish(code,stderr);
      assert.equal(job.lastResponse.trim(),answer);
      assert(isSession(job.threadId),"did not receive a usable native session ID");
      assert(seen.length,"stdin did not reach the local fixture");
      if (turn==="B") assert(seen.some(r=>r.initial),"native resume did not restore the original prompt");
      if (turn==="C") {
        assert.equal(readFileSync(editPath,"utf8").trim(),"loopback verified");
      } else {
        assert(!seen.some(r=>r.tools.some(t=>/^(Bash|Edit|Write|Agent|PowerShell|mcp__|write_file|replace|run_shell_command)/.test(t))));
      }
      console.log(provider, turn, "PASS", {session:true, requests:seen.length, tools:seen.at(-1).tools.slice(0,20)});
    } catch (err) {
      console.error({code, requests:requests.length, stdout:stdout.slice(-1050), stderr:stderr.slice(-1200)});
      throw err;
    }
    job.whipCount++;
  }
} finally {
  api.closeAllConnections();
  api.close();
  // On Windows the CLI can release the working-directory handle slightly after stdio closes.
  if (path.dirname(home) === path.resolve(os.tmpdir()) && path.basename(home).startsWith("moo-cli-")) {
    rmSync(home,{recursive:true, force:true, maxRetries:12, retryDelay:180});
  }
}
