import assert from "node:assert/strict";
import {mkdtemp, mkdir, readFile, rm, writeFile} from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const stage=path.resolve(process.argv[2]);
const json=async file=>JSON.parse(await readFile(file,"utf8"));
const {plugins,version}=await json(path.join(stage,"packages.json"));
const home=await mkdtemp(path.join(os.tmpdir(),"moo-plugin test "));
const fixture=path.join(home,"worker.cjs");
await writeFile(fixture,`
  let data="";
  process.stdin.setEncoding("utf8").on("data",x=>data+=x).on("end",()=>{
    if(!data.includes("hello from test")) process.exit(7);
    console.log(JSON.stringify({type:"init",session_id:"3abb0000-4d4d-4666-8888-112233445566",model:"fixture"}));
    console.log(JSON.stringify({type:"message",role:"assistant",content:"fixture result",delta:true}));
    console.log(JSON.stringify({type:"result",status:"success"}));
  });
`);
const clients=[];
const checks=[];
try {
  for(const [host,subdir] of Object.entries(plugins)){
    const dir=path.resolve(stage,subdir);
    assert(dir.startsWith(stage+path.sep));
    const file = host==="claude"?".claude-plugin/plugin.json":host==="gemini"?"gemini-extension.json":"plugin.json";
    const manifest=await json(path.join(dir,file));
    assert.equal(manifest.name,"moo");
    assert.equal(manifest.version,version);
    assert.match(await readFile(path.join(dir,"skills/moo/SKILL.md"),"utf8"),/^---\r?\nname: moo/);
    const info=host==="gemini"?manifest:await json(path.join(dir,host==="claude"?".mcp.json":"mcp.json"));
    const server=info.mcpServers.moo;
    assert.equal(server.command,"node");
    const args=server.args.map(x=>x.replace(/^\$\{(?:extensionPath|CLAUDE_PLUGIN_ROOT|PLUGIN_ROOT)\}/,dir));
    assert.equal(path.resolve(args[0]),path.join(dir,"src/server.mjs"));
    assert.deepEqual(args.slice(1),["--client",host,"--profile","local"]);
    const client=new Client({name:"moo-package-test",version:"1.0.0"});
    clients.push(client);
    await client.connect(new StdioClientTransport({
      command:process.execPath,args,cwd:home,env:{USERPROFILE:home,HOME:home,CODEX_HOME:home,
        MOO_GEMINI_BIN:fixture,MOO_CLAUDE_BIN:fixture,CODEX_OVERSEER_DISABLE_UPDATE_CHECK:"1"},
    }));
    const tools=(await client.listTools()).tools.map(t=>t.name);
    for (const name of ["session","workers","dispatch","status","trace","abort","followup"]) assert(tools.includes("moo_"+name));
    const call=async(name,args={})=>{
      const res=await client.callTool({name,arguments:args});
      assert(!res.isError,res.content[0].text);
      return res;
    };
    const session=(await call("moo_session",{session_id:"fixture"})).structuredContent;
    assert.equal(session.client,host);assert.equal(session.startupRecovery,"ready");
    if(!checks.length) await call("board_post",{session_id:"fixture",body:"bridge-sentinel"});
    assert.match((await call("board_read",{session_id:"fixture"})).content[0].text,/bridge-sentinel/);
    const job=await call("moo_dispatch",{session_id:"fixture",cwd:home,prompt:"hello from test",provider:"gemini",wait_seconds:35});
    assert.equal(job.structuredContent.status,"completed",job.content[0].text);
    assert.match(job.content[0].text,/fixture result/);
    checks.push({host,tools:tools.length,session:true,board:true,worker:"mock-gemini"});
  }
  const jobs=await clients[0].callTool({name:"moo_status",arguments:{session_id:"fixture"}});
  assert.equal(jobs.structuredContent.jobs.length,4);
  const data=await json(path.join(home,".moo","profiles","local","jobs.json"));
  assert.equal(data.length,4);
  console.log(JSON.stringify(checks));
}finally{
  await Promise.all(clients.map(c=>c.close().catch(()=>{})));
  if(path.dirname(home)===path.resolve(os.tmpdir())) await rm(home,{recursive:true,force:true,maxRetries:3});
}
