import { SidecarApp, Response } from 'sidecar_sdk';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { fileURLToPath } from 'node:url';
import { join } from "node:path";
import { readFileSync } from "node:fs";
import { pluginDataDir } from "./profile.mjs";

const app = new SidecarApp();
const root = fileURLToPath(new URL("../../", import.meta.url));
const data = pluginDataDir(root);
const actions=new Set([
  'app_get_snapshot','app_update_settings','app_dismiss_update','app_control_engine','app_refresh_quota',
  'app_board_pin','app_board_unpin','app_board_clear','app_board_post',
  'app_abort_job','app_cleanup_worktree','app_delete_job','app_clear_history'
]);
const globalActions=new Set(['app_update_settings','app_dismiss_update','app_control_engine','app_refresh_quota']);
let connection;
async function connect(){
  // Use the plugin's validated MCP surface and store locks, never a second scheduler.
  const client=new Client({name:'codex-panel',version:'1.0.0'});
  const transport=new StdioClientTransport({
    command:process.execPath,args:[join(root,'src','server.mjs'),'--data-dir',data],
    // In AGY, execPath is the Electron host. MCP deliberately filters the
    // parent environment. Keep the child in Node mode without forwarding secrets.
    env:{AGY_MONITOR_UI_ONLY:'1',...(process.versions.electron?{ELECTRON_RUN_AS_NODE:'1'}:{}),
      ...(process.env.CODEX_BINARY_PATH?{CODEX_BINARY_PATH:process.env.CODEX_BINARY_PATH}:{}),
      ...(process.env.CODEX_HOME?{CODEX_HOME:process.env.CODEX_HOME}:{})},
    cwd:root,stderr:'inherit'
  });
  client.onclose=()=>{if(connection)connection.then(c=>{if(c===client)connection=undefined},()=>{})};
  try{await client.connect(transport,{timeout:8000});return client}
  catch(e){connection=undefined;await transport.close().catch(()=>{});throw e}
}
const fail=(status,message)=>new Response(JSON.stringify({error:message}),{status,contentType:'application/json'});
const valid=s=>typeof s==='string'&&s.trim()===s&&/^[a-z0-9][a-z0-9._:-]{0,179}$/i.test(s);
const page=readFileSync(join(root,'dist','monitor.html'),'utf8')
  .replace('<head>','<head><meta name="agy-host" content="native"><script src="/preload.js"></script>');
app.page('/',()=>page);
app.api('/api/panel',async({name,arguments:params,conversationId})=>{
  // All data, including read-only snapshots, requires the SDK's authenticated POST.
  if(!process.env.ANTIGRAVITY_SIDECAR_UI_TOKEN)return fail(503,'AGY 未提供侧栏授权，请使用原监工入口。');
  if(!actions.has(name)||!params||typeof params!=='object'||Array.isArray(params))return fail(400,'不支持此操作');
  if(conversationId&&!valid(conversationId)||params.session_id&&!valid(params.session_id))return fail(400,'会话标识无效');
  const configured=app.config.conversationId;
  if(configured&&conversationId&&configured!==conversationId)return fail(409,'对话已切换，请重新打开侧栏');
  const host=configured||conversationId||'';
  const request={...params};
  if(!request.session_id&&host)request.session_id=host;
  const read=name==='app_get_snapshot';
  if((!read&&!globalActions.has(name))||request.refresh_git){
    if(!host||request.session_id!==host)return fail(403,'请先切换到对应的 AGY 对话');
    if(name==='app_clear_history'&&request.scope==='all')return fail(403,'此入口仅允许清理当前对话');
  }
  const pending=connection??=connect();
  let result;
  try{
    const client=await pending;
    result=await client.callTool({name,arguments:request,
      ...(host&&request.session_id===host?{_meta:{'com.google.antigravity/conversationId':host}}:{})});
  }catch{
    if(connection===pending){
      connection=undefined;
      pending.then(c=>c.close().catch(()=>{}),()=>{});
    }
    return fail(503,'监工服务没有响应，点击刷新重新连接');
  }
  if(read&&(result.structuredContent?.activeSessionId??null)!==(request.session_id??null)&&!result.isError)return fail(409,'会话已改变');
  return {content:result.content,structuredContent:result.structuredContent,isError:result.isError,hostId:host};
});
app.run();
