import test from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { mkdtemp, rm, writeFile, mkdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { cliArgs, createEventReader } from "../src/cli-runtime.mjs";
import { workerEnv, resolveCli, isWorkerSession, checkWorkerOptions, dshPolicy } from "../src/workers.mjs";
import { writeDshBundle } from "../src/dsh-install.mjs";
import { connection, renderConnection } from "../src/hosts.mjs";

const sessionId = "session-68da0171-8b6a-4102-b58a-8db9d252616a";
const init = {type:"session", sessionId};
const final = {type:"final", sessionId, reason:{kind:"completed"}, text:"会话已继续"};
const job = (settings = {}) => ({provider:"dsh",sandbox:"read-only",model:"default",lastResponse:"",events:[], ...settings});
const line = event => JSON.stringify(event) + "\n";
function read(events, settings = {}, code = 0, stderr = "") {
  const state = job(settings);
  const reader = createEventReader(state);
  const json = events.map(line).join("").trim();
  for (let i = 0; i < json.length; i += 7) reader.push(json.slice(i, i + 7));
  reader.finish(code,stderr);
  return state;
}

test("DSH uses explicit headless permissions on every turn and never places tasks on argv", () => {
  for (const sandbox of ["read-only","workspace-write"]) {
    const args = cliArgs(job({sandbox,prompt:"sensitive task",whipCount:1,threadId:sessionId}));
    assert.deepEqual(args.slice(0,2),["--profile","headless"]);
    assert(args.includes("--json"));
    assert.equal(args[args.indexOf("--permission-mode")+1],sandbox);
    assert.equal(args[args.indexOf("--approval-policy")+1],"never");
    assert.equal(args[args.indexOf("--session-id")+1],sessionId);
    assert(!args.join(" ").includes("sensitive") && !args.includes("--add-dir") && !args.includes("danger-full-access"));
  }
  assert(!cliArgs(job()).includes("--session-id"));
  assert.throws(()=>cliArgs(job({sandbox:"danger-full-access"})),/permission/);
  assert.throws(()=>cliArgs(job({whipCount:1})),/resumable/);
  assert.throws(()=>cliArgs(job({threadId:"--help"})),/Invalid session/);
  assert.throws(()=>cliArgs(job({model:"other"})),/headless/);
  assert.match(checkWorkerOptions("dsh",{model:"other"}),/headless/);
  assert.match(checkWorkerOptions("dsh",{service_tier:"priority"}),/Codex/);
  assert(isWorkerSession("dsh",sessionId));
  assert(!isWorkerSession("claude",sessionId));
  assert(!isWorkerSession("dsh",sessionId.slice(8)));
});

test("DSH streaming keeps only assistant text and public tool names, final answer wins", () => {
  const state = read([init,{type:"thinking",text:"reasoning-secret"},
    {type:"text",text:"partial"},
    {type:"tool_call",tool:"read",input:{path:"arg-secret"}},
    {type:"tool_result",status:"completed",result:"data-secret"},
    {type:"status",phase:"turn_end"},{type:"usage",reasoningTokens:7},final],
    {whipCount:1,threadId:sessionId},0,"stderr-secret");
  assert.equal(state.lastResponse,final.text);
  assert.equal(state.threadId,sessionId);
  assert.match(JSON.stringify(state.events),/read/);
  assert.doesNotMatch(JSON.stringify(state),/secret|partial/);
  assert.equal(read([init,final]).threadId,sessionId);
});

test("DSH cannot report success on tool denials, incomplete runs, unverified sessions or nonzero exits", () => {
  const denied={type:"tool_result",status:"error",error:{code:"FS_SANDBOX_DENIED",message:"private"},result:"private"};
  assert.throws(()=>read([init,denied,final]),/权限/);
  const invalid = [
    [init,{type:"text",text:"partial"}], [final], [init,init,final], [init,final,final],
    [init,{...final,reason:null}], [init,{...final,reason:{kind:"interrupted"}}],
    [init,{type:"text",text:"old answer"},{...final,text:" "}],
    [init,{type:"error",message:"private"},final],
    [{...init,sessionId:"../../other"},final],
    [init,{...final,sessionId:sessionId.replace("68da","ceef")}],
    [init,{...denied,status:"completed"},final],
    [init,{...denied,error:undefined},final],
  ];
  for (const events of invalid) assert.throws(()=>read(events), e=>!e.message.includes("private"));
  assert.throws(()=>read([init,final],{whipCount:1,threadId:sessionId.replace("68da","ceef")}),/不一致/);
  assert.throws(()=>read([init,final],{},1,"private key information"), e=>!e.message.includes("private"));
});

test("DSH runtime and API key are confined to the right worker", () => {
  const file = fileURLToPath(import.meta.url);
  assert.deepEqual(resolveCli("dsh",{MOO_DSH_BIN:file,MOO_DSH_NODE:process.execPath}),{command:process.execPath,args:[file]});
  assert.throws(()=>resolveCli("dsh",{MOO_DSH_BIN:file,MOO_DSH_NODE:"node.cmd"}),/MOO_DSH_NODE/);
  assert.throws(()=>resolveCli("dsh",{MOO_DSH_BIN:"dsh.exe"}),/MOO_DSH_BIN/);
  const env={DEEPSEEK_API_KEY:"d",DSH_HOME:"abc",MOO_DSH_BIN:file,MOO_DSH_NODE:"n",CLAUDE_API_KEY:"c",
    GOOGLE_API_KEY:"g",GEMINI_API_KEY:"g",OPENAI_API_KEY:"o",GH_TOKEN:"gh",NODE_OPTIONS:"no",ANTHROPIC_API_KEY:"a"};
  for (const name of ["claude","gemini","codex","dsh"]) {
    const target=workerEnv(name,env);
    assert(!target.MOO_DSH_BIN && !target.MOO_DSH_NODE && !target.GH_TOKEN && !target.NODE_OPTIONS);
    assert.equal(target.DEEPSEEK_API_KEY,name==="dsh"?"d":undefined);
    assert.equal(target.DSH_HOME,name==="dsh"?"abc":undefined);
    if (name==="dsh") assert(!target.OPENAI_API_KEY && !target.ANTHROPIC_API_KEY && !target.GOOGLE_API_KEY);
  }
});

test("MCP Manager receives an enabled stdio server, respecting the selected MOO profile", () => {
  const config={home:path.resolve("a b 中文"), profile:"local"};
  const entry=JSON.parse(renderConnection("dsh",config)).servers.moo;
  assert.deepEqual(entry,{transport:"stdio",enabled:true,...connection("dsh",config)});
  assert.equal(entry.args[2],"dsh");
  assert.equal(entry.args[4],path.join(config.home,".moo/profiles/local"));
  assert(!JSON.stringify(entry).includes("API_KEY"));
});

async function newHome(t) {
  const home=await mkdtemp(path.join(os.tmpdir(),"moo dsh 测试-"));
  t.after(()=>rm(home,{recursive:true,force:true,maxRetries:3}));
  return home;
}

test("bundles are local, repeatable and cannot overwrite other plugins", async t => {
  const home=await newHome(t), dir=path.join(home,"DSH 插件");
  const opts={profile:"local",home};
  const {command,args}=connection("dsh",opts);
  await writeDshBundle(dir,opts);
  await writeDshBundle(dir,opts);
  const pkg=JSON.parse(await readFile(path.join(dir,"package.json"),"utf8"));
  assert.equal(pkg.name,"@local/moo-mcp");
  assert.equal(pkg.dsh.bundle.patch,"./cordis.patch.yml");
  assert(!pkg.scripts && !pkg.dependencies);
  const config=await readFile(path.join(dir,"cordis.patch.yml"),"utf8");
  assert.match(config,/name: '@deepseek-ai\/dsh-mcp-client'/);
  assert.match(config,/serverName: moo/);
  assert.match(config,/transport: stdio/);
  assert.equal(JSON.parse(config.match(/command: (.+)/)[1]),command);
  assert.deepEqual(JSON.parse(config.match(/args: (.+)/)[1]),args);
  assert.doesNotMatch(config,/API_KEY|!!js/);
  await assert.rejects(writeDshBundle(dir,{...opts,profile:"other"}),/already in use/);
  await assert.rejects(writeDshBundle(home,opts),/already in use/);
});

test("DSH 0.2 and current overlays turn off shell, delegation, and opaque tool execution", async t => {
  const home=await newHome(t);
  const entry=path.join(home,"lib","bin.js");
  await mkdir(path.dirname(entry));
  await writeFile(entry,"");
  const spec={command:process.execPath,args:[entry]};
  for (const [version,kind] of [["0.2.2-rc.5","executor"],["0.4.0-rc.2","registry"]]) {
    await writeFile(path.join(home,"package.json"),JSON.stringify({name:"@deepseek-ai/dsh",version}));
    const file=dshPolicy(spec);
    const args=cliArgs(job(),spec);
    assert.equal(args[args.indexOf("--patch")+1],file);
    assert.equal(args.filter(a=>a==="--patch").length,2);
    const readOnly=await readFile(args[args.lastIndexOf("--patch")+1],"utf8");
    for (const mutation of ["write","edit","applyPatch"]) assert(readOnly.includes(mutation+": false"));
    const edit=cliArgs(job({sandbox:"workspace-write"}),spec);
    assert.equal(edit.filter(a=>a==="--patch").length,1);
    const config=await readFile(file,"utf8");
    for(const name of ["bash","pwsh","plugin-manager","web","subagent","agent-team",kind+"-ptc"]) {
      assert(config.includes("id: tool-"+name+"\n  disabled: true"),name);
    }
    assert(config.includes("id: tool-"+kind+"-native\n  disabled: false"));
    assert(!config.includes("danger-full-access"));
  }
});
