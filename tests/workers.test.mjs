import test from "node:test";
import assert from "node:assert/strict";
import { cliArgs, createEventReader } from "../src/cli-runtime.mjs";
import { workerEnv, resolveCli } from "../src/workers.mjs";
import { sanitizeJob } from "../src/job-store.mjs";

const uuid = "55df6da9-109b-4d5c-a546-b602aa524410";
const finished = JSON.stringify({type:"result",status:"success"}) + "\n";
const assistant = JSON.stringify({type:"message",role:"assistant",content:"好 ✓",delta:true})+"\n";
const job = () => ({provider:"gemini",sandbox:"read-only",model:"default",lastResponse:"",events:[]});

test("CLI permissions, resume IDs and model arguments are explicit", () => {
  for (const provider of ["claude","gemini"]) {
    const props = {...job(),provider,whipCount:1,threadId:uuid};
    const args = cliArgs(props);
    assert.equal(args[args.indexOf("--resume")+1],uuid);
    assert(!args.includes("--model"));
    assert(!args.join(" ").match(/bypass|--yolo|Bash|PowerShell|\bEdit\b|auto_edit|latest/));
    const edit = cliArgs({...props,sandbox:"workspace-write",model:"example"});
    assert(edit.includes("example"));
    assert.match(edit.join(" "),/Edit,Write|auto_edit/);
    for (const threadId of ["latest","1","--params",null,undefined]) assert.throws(()=>cliArgs({...props,threadId}));
    assert.throws(()=>cliArgs({...props,model:"--bad"}));
    assert.throws(()=>cliArgs({...props,sandbox:"danger-full-access"}));
    assert.throws(()=>resolveCli(provider,{["MOO_"+provider.toUpperCase()+"_BIN"]:"relative.exe"}));
  }
});

test("cross-provider environment keeps the selected credential, strips unrelated keys and nested CLI state",()=>{
  const keys = {codex:"OPENAI_API_KEY",claude:"ANTHROPIC_API_KEY",gemini:"GEMINI_API_KEY"};
  const base = {PATH:"bin",GH_TOKEN:"example",CLAUDECODE:"1",NODE_OPTIONS:"x",...Object.fromEntries(Object.values(keys).map(k=>[k,"key"]))};
  for (const [provider,selected] of Object.entries(keys)) {
    const env = workerEnv(provider,base);
    assert.equal(env.PATH,"bin");
    assert.equal(env.MOO_WORKER_PROCESS,"1");
    for (const k of [...Object.values(keys),"GH_TOKEN","CLAUDECODE","NODE_OPTIONS"]) assert.equal(env[k],k===selected?"key":undefined);
  }
  assert.equal(base.GH_TOKEN,"example");
});

test("native streaming is chunk safe and requires an authoritative terminal event",()=>{
  const target = job();
  const reader = createEventReader(target);
  for (const ch of "Loading...\r\n"+assistant+finished.trim()) reader.push(ch);
  reader.finish(0);
  assert.equal(target.lastResponse,"好 ✓");
  for (const bad of [
    "",assistant,finished,assistant+"{broken\n",assistant+finished+finished,
    assistant+JSON.stringify({type:"result",status:"error",error:"fake-private-key"})+"\n",
  ]) {
    const r=createEventReader(job());
    assert.throws(()=>{r.push(bad);r.finish(0)},e=>!e.message.includes("fake-private-key"));
  }
  const nonzero=createEventReader(job());nonzero.push(assistant+finished);
  assert.throws(()=>nonzero.finish(1,"api key example"),/登录/);
});

test("a resumed CLI turn must positively identify the same native session",()=>{
  for (const actual of [null,"latest",uuid.replace("55df","f5df"),uuid]){
    const reader=createEventReader({...job(),threadId:uuid,whipCount:1});
    const read=()=>{reader.push(JSON.stringify({type:"init",session_id:actual})+"\n"+assistant+finished);reader.finish(0)};
    if(actual===uuid)assert.doesNotThrow(read);else assert.throws(read,/会话/);
  }
});

test("legacy records keep Codex and unsupported providers cannot downgrade to Codex",()=>{
  const record={jobId:"cx_0123456789abcdef01234567",status:"completed",title:"before upgrade"};
  assert.equal(sanitizeJob(record).provider,"codex");
  assert.equal(sanitizeJob({...record,provider:"other"}).provider,"unknown");
});
