import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile, readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { connection, hosts, profileDir, renderConnection } from "../src/hosts.mjs";

async function fixture(t) {
  const root = path.resolve(os.tmpdir());
  const home = await mkdtemp(path.join(root, "moo 临时 "));
  assert.equal(path.dirname(home), root);
  t.after(() => rm(home, { recursive: true, force: true, maxRetries: 3 }));
  return home;
}
async function start(t, host, options, binary = path.join(options.home,"no-model","codex.exe"), overrides={}) {
  const client = new Client({ name: "portable-check", version: "1.0.0" });
  const launch = connection(host, options);
  const transport = new StdioClientTransport({
    ...launch, env: { CODEX_HOME: options.home, CODEX_BINARY_PATH:binary, CODEX_OVERSEER_DISABLE_UPDATE_CHECK: "1",
      MOO_CLAUDE_BIN:path.join(options.home,"absent.cjs"), MOO_GEMINI_BIN:path.join(options.home,"absent.cjs"),
      MOO_DSH_BIN:path.join(options.home,"absent.cjs"), ...overrides },
  });
  await client.connect(transport);
  t.after(() => client.close());
  return {
    client,
    tools: (await client.listTools()).tools.map(t => t.name),
    call: (name, args = {}, meta) => client.callTool({ name, arguments: args, ...(meta && { _meta: meta }) }),
  };
}

test("all client fragments preserve executable and arguments even with spaces and Unicode", () => {
  const home = path.resolve("MOO 本机 profile");
  for (const [id, [, kind]] of Object.entries(hosts)) {
    const options = { home, profile: "shared-dev", apps: true, threads: true };
    const text = renderConnection(id, options);
    const expected = connection(id, options);
    let command, args;
    if (kind === "toml") {
      assert.match(text, /^\[mcp_servers\.moo\]\n/);
      [, command, args] = text.split("\n").map((line, i) => i ? JSON.parse(line.split(" = ").slice(1).join(" = ")) : line);
    } else {
      const doc = JSON.parse(text);
      const entry = (doc.mcpServers || doc.servers || doc.mcp || doc.context_servers).moo;
      if (kind === "opencode") [command, ...args] = entry.command;
      else ({command, args} = entry);
      if (kind === "vscode") assert.equal(entry.type, "stdio");
      if (kind === "copilot") assert.deepEqual(entry.tools, ["*"]);
    }
    assert.deepEqual({ command, args }, expected);
    assert.equal(args[args.indexOf("--data-dir") + 1], profileDir("shared-dev", home));
    assert.ok(path.isAbsolute(args[0]));
    assert(!text.includes("PLUGIN_DATA") && !text.includes("~"));
  }
  for (const bad of ["..", "a/b", "..\\foo", " --job", "nul", "LPT1", ".hidden", ""]) {
    assert.throws(() => connection("codex", { profile: bad }));
  }
  assert.throws(() => renderConnection("unknown-client"));
});

test("portable sessions follow conversation metadata, stay separate per chat and do not expose app or thread tools", async t => {
  const home = await fixture(t);
  const { tools, call } = await start(t, "claude", { home });
  assert(tools.includes("moo_session") && tools.includes("codex_dispatch"));
  assert(!tools.some(name => name.startsWith("app_") || name.endsWith("_thread") || name.endsWith("_threads")));
  const first = (await call("moo_session")).structuredContent;
  assert.equal(first.startupRecovery, "ready");
  assert((await call("codex_status")).isError);
  assert(first.generated);
  const id = first.session_id;
  assert.notEqual((await call("moo_session", {}, {sessionId:"transport"})).structuredContent.session_id, id);
  assert.equal((await call("moo_session", {}, {conversationId:"chat-a"})).structuredContent.session_id, "chat-a");
  assert((await call("board_post", {session_id:id,body:"wrong conversation"}, {conversationId:"chat-b"})).isError);
  // Invalid input is rejected before any runner can start.
  assert((await call("codex_dispatch", {prompt:"sample", cwd:"relative"})).isError);
  assert((await call("codex_dispatch", {prompt:"sample", session_id:id, cwd:"relative"})).isError);
  assert((await call("codex_dispatch", {prompt:"sample", session_id:id, cwd:home, thread_id:"unavailable"})).isError);
  const summary = await call("open_codex_monitor", {session_id:id});
  assert.match(summary.content[0].text, /0 job/);
  assert.equal(summary.structuredContent.counts.all, 0);
});

test("two real stdio connections hand off a session only when both profile and session match", async t => {
  const home = await fixture(t), profile = "spring";
  const a = await start(t, "claude", {home,profile});
  const b = await start(t, "gemini", {home,profile,apps:true});
  const other = await start(t, "gemini", {home});
  assert(b.tools.includes("app_get_snapshot"));
  const session_id = (await a.call("moo_session")).structuredContent.session_id;
  const key = { session_id };
  await a.call("board_post", {...key, body:"one handoff", type:"handoff"});
  const handoff = (await b.call("app_get_snapshot", key)).structuredContent.board.messages;
  assert.equal(handoff.length, 1);
  assert.equal(handoff[0].body, "one handoff");assert.equal(handoff[0].from, "claude");
  await b.call("board_pin", {...key, key:"plan", title:"Acceptance", content:"one check"});
  const read = await a.call("board_read", key);
  assert.match(read.content[0].text,/one check/);
  for (const [client, sid] of [[b,"new-chat"],[other, session_id]]) {
    const result = (await client.call("board_read", {session_id:sid})).content[0].text;
    assert(!result.includes("one handoff") && !result.includes("one check"));
  }
});

test("a portable text client reads a saved job and its events without the AGY sidecar", async t => {
  const home = await fixture(t), dir = profileDir("opencode", home);
  await mkdir(dir,{recursive:true});
  const id="cx_123456789012345678901234", now=new Date().toISOString();
  await writeFile(path.join(dir,"jobs.json"), JSON.stringify([{
    jobId:id,sessionId:"demo",status:"completed",agentName:"worker",title:"Sample reply",
    events:[{ts:now,type:"done",text:"sample completed"}],prompts:[],lastResponse:"three tests passed",startedAt:now,finishedAt:now,updatedAt:now
  }]));
  const { call,tools } = await start(t, "opencode", {home,threads:true});
  assert(tools.includes("codex_read_thread"));
  const key = {session_id:"demo",job_id:id};
  assert.match((await call("codex_status", key)).content[0].text,/three tests passed/);
  assert.match((await call("codex_trace", key)).content[0].text,/sample completed/);
  assert.match((await call("open_codex_monitor", key)).content[0].text,/Sample reply/);
  assert((await call("codex_status", {...key,session_id:"wrong"})).isError);
  assert((await call("codex_status", {job_id:id})).isError);
  assert((await call("codex_status", {job_id:id}, {sessionId:"demo"})).isError);
  assert.match((await call("codex_status", {job_id:id}, {conversationId:"demo"})).content[0].text,/three tests passed/);
});

async function mockCodex(home) {
  const windows = process.platform === "win32";
  const binary = path.join(home, windows ? "codex.cmd" : "codex");
  const stub = path.join(home, "fixture.cjs");
  await writeFile(stub, `
    const send = obj => process.stdout.write(JSON.stringify({jsonrpc:'2.0',...obj})+'\\n');
    let resumed = false;
    if (process.env.GEMINI_API_KEY || process.env.ANTHROPIC_API_KEY || process.env.GH_TOKEN) process.exit(17);
    require('node:readline').createInterface({input:process.stdin}).on('line',line=>{
      const {id,method,params}=JSON.parse(line);
      if(id===undefined)return;
      if(method==='thread/start'||method==='thread/resume'){
        resumed=method==='thread/resume';
        if(!params.config.mcp_servers.overseer_board.enabled||params.sandbox!=='read-only')process.exit(4);
        send({id,result:{thread:{id:'fixture-thread'}}});
      }else if(method==='turn/start'){
        const text=resumed?'mock follow-up':'mock initial';
        const turn={id:'turn-fixture',status:'completed',items:[{type:'agentMessage',text}]};
        send({id,result:{turn:{id:turn.id}}});
        send({method:'item/agentMessage/delta',params:{threadId:params.threadId,turnId:turn.id,delta:text}});
        send({method:'turn/completed',params:{threadId:params.threadId,turn}});
      }else send({id,result:{data:[],config:{}}});
    });`);
  assert(!/["%\r\n]/.test(binary));
  const wrapper = windows ? `@echo off\r\n"${process.execPath}" "%~dp0fixture.cjs"\r\n` :
    '#!/bin/sh\nexec "' + process.execPath + '" "$(dirname "$0")/fixture.cjs"\n';
  await writeFile(binary,wrapper,{mode:0o700});
  return binary;
}

test("dispatch and follow-up use two independent clients, one shared job, and a simulated app-server", {timeout:120000}, async t => {
  const home = await fixture(t), profile = "handoff", binary = await mockCodex(home);
  const a=await start(t,"claude",{home,profile},binary);
  const b=await start(t,"gemini",{home,profile},binary);
  const {session_id}= (await a.call("moo_session")).structuredContent;
  const begin=await a.call("codex_dispatch",{session_id,cwd:home,prompt:"fixture step one",sandbox:"read-only",wait_seconds:0});
  const output=begin.content[0].text;
  const job_id=/job_id: (cx_[a-f0-9]+)/.exec(output)?.[1];
  assert(job_id,output);assert(!output.includes("run_command"));
  const key={job_id,session_id};
  const finished=await b.call("codex_status",{...key,wait_seconds:40});
  assert.match(finished.content[0].text,/status: completed/);
  assert.match(finished.content[0].text,/mock initial/);
  const follow=await b.call("codex_whip",{...key,prompt:"fixture step two",wait_seconds:40});
  assert.match(follow.content[0].text,/mock follow-up/);
  const result=await a.call("codex_status",key);
  assert.match(result.content[0].text,/whip_count: 1/);
  assert.match(result.content[0].text,/mock follow-up/);
  const trace=await a.call("codex_trace",key);
  assert.match(trace.content[0].text,/mock follow-up/);
});

async function mockWorkers(home) {
  const file = path.join(home,"worker 临时.cjs");
  await writeFile(file, String.raw`
const fs = require('node:fs');
const args = process.argv.slice(2), claude=args.includes('-p'), dsh=args.includes('--json');
const uuid = claude ? '00000000-1101-4333-8aaa-000000000001' : '00000000-1101-4333-8aaa-000000000002';
const send = (event) => process.stdout.write(JSON.stringify(event)+'\n');
let input = '';
process.stdin.setEncoding('utf8').on('data',s=>input+=s).on('end',()=>{
  if (process.env.GH_TOKEN || process.env.OPENAI_API_KEY || !process.env.MOO_WORKER_PROCESS ||
    (claude ? process.env.GEMINI_API_KEY : process.env.ANTHROPIC_API_KEY)) process.exit(77);
  const flag=dsh?'--session-id':'--resume', resume=args.includes(flag);
  const sessionId='session-00000000-1101-4333-8aaa-000000000003';
  if (resume && args[args.indexOf(flag)+1]!==(dsh?sessionId:uuid)) process.exit(9);
  if (args.some(arg=>arg.includes('private prompt')||arg.includes('gpt-')))process.exit(10);
  const who=dsh?'dsh':claude?'claude':'gemini';
  const edit=dsh ? args.includes('workspace-write') : claude ? args.includes('Read,Glob,Grep,Edit,Write') : args.includes('auto_edit');
  const text = [who,resume?'resumed':'started',input.includes('mock initial')?'relay':'direct',
    input.includes('board-sentinel')?'with-board':'no-board','中文✓'].join(' ');
  if (dsh) {
    if (args.filter(a=>a==='--patch').length!==(edit?1:2)) process.exit(16);
    if (!args.includes('headless') || !args.includes('--json') || args.includes('--model') ||
        args[args.indexOf('--permission-mode')+1]!==process.env.DSH_PERMISSION_MODE ||
        args[args.indexOf('--approval-policy')+1]!=='never' || process.env.GEMINI_API_KEY ||
        !process.env.DEEPSEEK_API_KEY || !input.includes('Task\n')) process.exit(17);
    send({type:'session',sessionId,cwd:process.cwd()});
    send({type:'thinking',text:'do-not-echo'});
    send({type:'tool_call',tool:'read',input:'do-not-echo'});
    if(edit) fs.writeFileSync('sample.txt','new value\n');
    send({type:'tool_result',status:'completed',result:'do-not-echo'});
    send({type:'text',text:'partial'});
    send({type:'final',reason:{kind:'completed'},sessionId,text});
    return;
  }
  if (process.env.DEEPSEEK_API_KEY) process.exit(19);
  if (!input.includes('no-session')) send({type:claude?'system':'init',subtype:'init',session_id:uuid,model:who+'-fixture'});
  if (input.includes('hang-sentinel')) {fs.writeFileSync('pid',String(process.pid));setInterval(()=>{}, 500);return}
  if (input.includes('fail-sentinel')) {process.stderr.write('api key example-secret-value');process.exit(3)}
  if (edit) fs.writeFileSync('sample.txt','new value\n');
  if(claude) {
    send({type:'assistant',message:{content:[{type:'tool_use',name:'Read',input:{secret:'do-not-echo'}},{type:'text',text}]}});
    send({type:'result',subtype:'success',is_error:false,result:text});
  } else {
    send({type:'tool_use',tool_name:'read_file',parameters:{secret:'do-not-echo'}});
    send({type:'message',role:'user',content:'do-not-echo'});
    for(const sub of [text.slice(0,4),text.slice(4)])send({type:'message',role:'assistant',delta:true,content:sub});
    send({type:'result',status:'success'});
  }
});
`);
  return {MOO_CLAUDE_BIN:file, MOO_GEMINI_BIN:file, MOO_DSH_BIN:file, MOO_DSH_NODE:process.execPath,
    DEEPSEEK_API_KEY:"fake-dsh", GH_TOKEN:"fake-gh", OPENAI_API_KEY:"fake-openai",
    ANTHROPIC_API_KEY:"fake-claude", GEMINI_API_KEY:"fake-gemini"};
}

test("twelve cross-provider routes share an explicit session, keep CLI/turn identity, and relay only on opt-in", {timeout:300000}, async t => {
  const home=await fixture(t), binary=await mockCodex(home), env=await mockWorkers(home);
  const clients={};
  for(const id of ["claude","gemini","codex","dsh"]) clients[id]=await start(t,id,{home,profile:"local"},binary,env);
  const {session_id}=(await clients.codex.call("moo_session")).structuredContent;
  const setup=(await clients.codex.call("moo_workers")).structuredContent;
  assert.equal(setup.workers.length,4);
  assert(setup.workers.every(w=>w.installed && w.auth==="unchecked"));
  await clients.gemini.call("board_post",{session_id,body:"board-sentinel"});
  const ids=[];
  const routes=[["claude","codex"],["codex","claude"],["gemini","codex"],["codex","gemini"],["claude","gemini"],["gemini","claude"]];
  for(const peer of ["codex","gemini","claude"]) routes.push(["dsh",peer],[peer,"dsh"]);
  for(const [from,provider] of routes){
    const relay=ids.length===1 || (provider==="dsh" && from==="claude");
    const board=ids.length===3 || (provider==="dsh" && from==="codex");
    const a=clients[from], b=clients[provider];
    const send=await a.call("moo_dispatch",{provider,session_id,cwd:home,prompt:"private prompt %$中文",
      ...(relay?{source_job_id:ids[0]}:{}),...(board?{enable_board:true}:{})});
    const handle=send.structuredContent;
    assert(handle?.job_id,send.content[0].text);
    assert.equal(handle.provider,provider);
    assert.equal(handle.requested_by,from);
    assert.equal(handle.sandbox,"read-only");
    const key={session_id,job_id:handle.job_id};
    ids.push(key.job_id);
    const done=await b.call("moo_status",{...key,wait_seconds:35});
    assert.equal(done.structuredContent.status,"completed",done.content[0].text);
    assert.equal(done.structuredContent.source_job_id,relay ? ids[0] : undefined);
    if (provider!=="codex"){
      assert(done.content[0].text.includes([provider,"started",relay?"relay":"direct",board?"with-board":"no-board","中文✓"].join(" ")),done.content[0].text);
      assert.doesNotMatch(done.content[0].text,/reasoning_effort|service_tier|gpt-/);
      assert.equal(done.structuredContent.model,provider==="dsh"?"default":provider+"-fixture");
      const log=(await a.call("moo_trace",key)).content[0].text;
      assert.doesNotMatch(log,/do-not-echo/);
      assert.match(log,/\[tool\]/);
      assert((await a.call("moo_followup",{...key,prompt:"x",service_tier:"fast"})).isError);
      if (from==="codex") {
        if (provider==="dsh") {
          const reject=await b.call("moo_followup",{...key,prompt:"continue",sandbox:"workspace-write"});
          assert(reject.isError && reject.content[0].text.includes("Permission changes"));
        }
        const turn=await b.call("moo_followup",{...key,prompt:"continue",wait_seconds:35});
        assert.equal(turn.structuredContent.turn,1);
        assert.match(turn.content[0].text,/resumed/);
        assert.match(turn.content[0].text,/no-board/);
        assert((await b.call("moo_followup",{...key,prompt:"wrong",provider:"codex"})).isError);
      }
    } else assert.match(done.content[0].text,/mock initial/);
  }
  assert.equal((await clients.codex.call("moo_status",{session_id})).structuredContent.jobs.length,12);
  const wrong={session_id:"a-different-chat",job_id:ids[0]};
  assert((await clients.gemini.call("moo_status",wrong)).isError);
  assert((await clients.gemini.call("moo_dispatch",{provider:"gemini",session_id:wrong.session_id,source_job_id:ids[0],cwd:home,prompt:"x"})).isError);
});

test("unavailable worker, nested launch, invalid arguments and cross-provider mistakes cannot dispatch",async t=>{
  const home=await fixture(t);
  const c=await start(t,"codex",{home});
  const spec={session_id:"sample",cwd:home,prompt:"x",provider:"claude"};
  const missing=await c.call("moo_dispatch",spec);
  assert(missing.isError && missing.content[0].text.includes("MOO_CLAUDE_BIN"));
  for(const override of [{provider:"other"},{model:"--flag"},{thread_id:"wrong"},{sandbox:"danger-full-access"},{reasoning_effort:"high"}]){
    assert((await c.call("moo_dispatch",{...spec,...override})).isError);
  }
  assert((await c.call("codex_dispatch",spec)).isError);
  assert.equal((await c.call("moo_session",{session_id:"sample"})).structuredContent.jobs,0);
  const nested=await start(t,"claude",{home},undefined,{MOO_WORKER_PROCESS:"1"});
  assert(!nested.tools.some(t=>/dispatch|whip|followup/.test(t)));
});

test("CLI workers freeze diffs, fail closed and honour cancellation", {timeout:120000}, async t=>{
  const home=await fixture(t), overrides=await mockWorkers(home), cwd=path.join(home,"project");
  await mkdir(cwd);
  const git=(...args)=>execFileSync("git",args,{cwd,stdio:"pipe"});
  git("init","-q");await writeFile(path.join(cwd,"sample.txt"),"old value\n");
  git("add","sample.txt");git("-c","user.email=moo@example.invalid","-c","user.name=MOO","-c","commit.gpgsign=false","commit","-qm","fixture");
  const a=await start(t,"codex",{home,apps:true},undefined,overrides);
  const session_id="cli-test";
  const doTask=(prompt,extra={})=>a.call("moo_dispatch",{session_id,provider:"gemini",cwd,prompt,wait_seconds:35,...extra});
  const edit=await doTask("update sample",{sandbox:"workspace-write"});
  assert.equal(edit.structuredContent.status,"completed",edit.content[0].text);
  assert.match(edit.content[0].text,/sample.txt/);
  assert.equal(await readFile(path.join(cwd,"sample.txt"),"utf8"),"new value\n");
  const failure=await doTask("fail-sentinel",{provider:"claude"});
  assert.equal(failure.structuredContent.status,"failed");
  assert.doesNotMatch(failure.content[0].text,/example-secret-value/);
  const outside=path.join(home,"plain-folder");
  await mkdir(outside);
  const isolated=await doTask("never edit here",{cwd:outside,worktree:true,sandbox:"workspace-write"});
  assert.equal(isolated.structuredContent.status,"failed",isolated.content[0].text);
  assert.match(isolated.content[0].text,/worktree/);
  await assert.rejects(readFile(path.join(outside,"sample.txt")),{code:"ENOENT"});
  const noSession=await doTask("no-session");
  const follow=await a.call("moo_followup",{session_id,job_id:noSession.structuredContent.job_id,prompt:"x"});
  assert(follow.isError);
  const running=await doTask("hang-sentinel",{wait_seconds:0});
  const key={session_id,job_id:running.structuredContent.job_id};
  let pid;
  for(let i=0;i<150 && !pid;i++) {
    pid=Number(await readFile(path.join(cwd,"pid"),"utf8").catch(()=>""));
    if(!pid) await new Promise(r=>setTimeout(r,100));
  }
  assert(pid>0);
  assert(!(await a.call("moo_abort",key)).isError);
  const stopped=await a.call("moo_status",{...key,wait_seconds:25});
  assert.equal(stopped.structuredContent.status,"aborted",stopped.content[0].text);
  assert.throws(()=>process.kill(pid,0),/ESRCH/);
});
