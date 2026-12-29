import { createRequire } from "node:module";
import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const root = process.env.MOO_PACKAGE || ".";
const source = name => import(pathToFileURL(path.resolve(root, "src", name+".mjs")));
const { startViewer } = await source("viewer");
const { profileDir } = await source("hosts");
const { postBoardMessage } = await source("board-store");
const base = path.resolve(tmpdir()), home = await mkdtemp(path.join(base,"moo-view-"));
const profile = "sample", store = profileDir(profile,home), t = Date.now(), now = new Date(t).toISOString();
await mkdir(store,{recursive:true});
await mkdir(".tmp",{recursive:true});
const names = ["核对切换主题后保留的筛选条件","恢复上一轮测试的构建记录","检查评论里提到的空值问题","查找重复的通知","验证导出清单","对比中英文设置页"];
const jobs = Array.from({length:32},(_,i)=>({
  jobId:"cx_"+String(i).padStart(24,"0"), sessionId:"s"+Math.floor(i/4), title:names[i]||"验证项目 #"+(i+1),
  agentName:i%2?"栗子":"小北", status:i===0?"running":"completed",
  provider:["codex","claude","gemini"][i%3],requestedBy:["claude","codex","claude"][i%3],
  ...(i%3===0? {model:"gpt-6.2-sol",reasoningEffort:"high",serviceTier:"priority"}
    : {model:"default",observedModel:i%3===1?"sonnet":"gemini-flash"}),
  sandbox:"read-only",
  startedAt:new Date(t-24000-i*4200).toISOString(),updatedAt:now,finishedAt:i===0?undefined:now,
  prompts:[{whipCount:0,text:"确认历史记录可以恢复",ts:now}],
  events:[{ts:now,type:"done",text:"已核对历史记录"}],lastResponse:"已恢复三份构建记录，列表位置保持不变。",
  diffStat:"1 file changed",diffText:"diff --git a/test.txt b/test.txt\n--- a/test.txt\n+++ b/test.txt\n@@ -1 +1 @@\n-One\n+Two\n"
}));
const initial=JSON.stringify(jobs);
await writeFile(path.join(store,"jobs.json"),initial);
postBoardMessage(store,"s0",{body:"构建结果已交接。",type:"handoff",from:"claude"});
const viewer=await startViewer("gemini",{profile,home});
let browser;
try {
  const executablePath=process.env.CHROME_PATH||["C:/Program Files/Google/Chrome/Application/chrome.exe","C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe","/Applications/Google Chrome.app/Contents/MacOS/Google Chrome","/usr/bin/chromium","/usr/bin/google-chrome"].find(existsSync);
  browser=await chromium.launch({executablePath,headless:true,args:["--disable-background-networking","--no-first-run"]});
  const page=await browser.newPage({locale:"zh-CN",viewport:{width:860,height:780}});
  page.setDefaultTimeout(12000);
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.on("console",m=>{if(m.type()==="error")console.log(m.text().slice(0,148))});
  const origin=new URL(viewer.url).origin;
  const options={method:"POST",headers:{"Content-Type":"application/json","X-MOO-View":"1",origin},body:'{"scope":"all"}'};
  const post=(changes={})=>fetch(viewer.url+"snapshot",{...options,...changes});
  assert.equal((await fetch(viewer.url+"snippet")).status,404);
  assert.equal((await fetch(origin+"/snapshot",options)).status,404);
  assert.equal((await post({headers:{...options.headers,origin:"https://example.invalid"}})).status,404);
  for(const body of ['{"name":"codex_dispatch"}','{"refresh_git":true}','{"action":"app_clear_history"}'])assert.equal((await post({body})).status,400);
  assert.equal((await post({body:"a".repeat(4200)})).status,413);
  await page.goto(viewer.url);
  await page.waitForSelector(".job-item");
  assert.equal(await page.locator(".job-item").count(),32);
  assert.match(await page.locator(".job-item").nth(0).innerText(),/Claude → Codex/);
  assert.match(await page.locator(".job-item").nth(0).innerText(),/Tier/);
  assert.match(await page.locator(".job-item").nth(1).innerText(),/Codex → Claude/);
  assert.doesNotMatch(await page.locator(".job-item").nth(1).innerText(),/Tier/);
  assert.match(await page.locator(".job-item").nth(2).innerText(),/Claude → Gemini/);
  assert.equal(await page.locator("#view-settings").isVisible(),false);
  await page.screenshot({path:".tmp/viewer.png"});
  const elapsed=await page.textContent("[data-running-since]");
  await page.waitForFunction(text=>document.querySelector("[data-running-since]")?.textContent!==text,elapsed);
  await page.click("#viewer-config");
  await page.waitForFunction(()=>document.querySelector("#viewer-dialog textarea").value.includes("mcpServers"));
  assert.equal(JSON.parse(await page.inputValue("#viewer-dialog textarea")).mcpServers.moo.args[2],"gemini");
  await page.selectOption("#viewer-client","codex");
  assert.match(await page.inputValue("#viewer-dialog textarea"),/^\[mcp_servers\.moo\]/);
  await page.selectOption("#viewer-client","dsh");
  const dsh=JSON.parse(await page.inputValue("#viewer-dialog textarea")).servers.moo;
  assert.equal(dsh.transport,"stdio");
  assert.equal(dsh.args[2],"dsh");
  assert((await page.innerText("#viewer-dialog")).includes("MCP Manager"));
  await page.selectOption("#viewer-client","zed");
  const zed=JSON.parse(await page.inputValue("#viewer-dialog textarea")).context_servers.moo;
  assert.equal(zed.args[2],"zed");assert.equal(zed.args[4],store);
  await page.evaluate(()=>Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async text=>window.copied=text}}));
  await page.click("#copy-instructions");
  assert.match(await page.evaluate(()=>window.copied),/moo_session/);
  await page.click("#copy-viewer");assert.equal(await page.evaluate(()=>window.copied),await page.inputValue("#viewer-dialog textarea"));
  await page.keyboard.press("Escape");
  await page.locator(".job-item").nth(1).click();
  await page.waitForSelector("#detail-card");
  await page.click('[data-tab="response"]');
  await page.waitForFunction(()=>document.querySelector("#tab-response").innerText.includes("三份构建记录"));
  assert.equal(await page.locator("#btn-tab-response").textContent(),"Claude 回复");
  assert.doesNotMatch(await page.locator("#detail-meta").innerText(),/Tier/);
  await page.screenshot({path:".tmp/viewer-reply.png"});
  await page.click('[data-tab="prompts"]');
  await page.waitForFunction(()=>document.querySelector("#tab-prompts").innerText.includes("历史记录"));
  await page.click('[data-tab="diff"]');
  assert.match(await page.innerText("#tab-diff"),/Two/);
  assert(!await page.locator("#btn-abort-job").isVisible());
  await page.click("#reader-back");await page.click("#view-board");
  await page.waitForSelector("#board-messages .board-entry");
  assert.match(await page.innerText("#board-messages"),/构建结果已交接/);
  assert(!await page.locator("#board-composer").isVisible());
  await page.emulateMedia({colorScheme:"dark"});
  await page.setViewportSize({width:375,height:800});
  await page.screenshot({path:".tmp/viewer-board.png"});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
  assert.equal(await readFile(path.join(store,"jobs.json"),"utf8"),initial);
  console.log("PASS · local viewer, 32 jobs, timer, config, replies, diff, prompts, board, no writes, isolation, mobile");
} finally {
  await browser?.close();
  await viewer.close();
  if(path.dirname(home)===base&&/^moo-view-[a-z0-9]+$/i.test(path.basename(home)))await rm(home,{recursive:true,force:true,maxRetries:3});
}
