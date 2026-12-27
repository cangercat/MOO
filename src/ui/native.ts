type Bridge = {
  conversationId?: string;
  fetch: typeof fetch;
  agent?: { sendMessage(text:string,id:string): Promise<unknown> };
  ui?: {toggleAuxPane(args:object):void};
};
const sdk=()=> (window as Window&{sidecar?:Bridge}).sidecar;
const host=()=>sdk()?.conversationId?.trim()||"";
export const viewer=document.querySelector<HTMLMetaElement>('meta[name="moo-viewer"]')?.content;
export const nativePane=!!viewer||!!document.querySelector('meta[name="agy-host"]');
type Result={structuredContent?:unknown;isError?:boolean;hostId?:string;error?:string};
export function asNativePane(session:()=>string|null, onChange:(id:string|null)=>void){
  if(viewer)return {
    getHostCapabilities:()=>({}), getHostContext:()=>({}), connect:async()=>{},
    async callServerTool({name,arguments:args}:{name:string;arguments:Record<string,unknown>}){
      if(name!=="app_get_snapshot")throw new Error("只读面板");
      const response=await fetch("./snapshot",{
        method:"POST",headers:{"Content-Type":"application/json","X-MOO-View":"1"},
        body:JSON.stringify(args),signal:AbortSignal.timeout(18000)
      });
      if(!response.ok)throw new Error("无法读取本机任务");
      return response.json();
    }
  };
  let previous=host(),fallback="",started=false;
  function id(){return host()||fallback}
  function sync(){
    const next=host();
    if(previous===next)return false;
    previous=next;fallback="";onChange(next||null);return true;
  }
  return {
    getHostCapabilities:()=>({message:Boolean(sdk()?.agent?.sendMessage)}),
    getHostContext:()=>({}),
    async connect(){
      if(started)return;
      started=true;
      const bridge=sdk();
      if(!bridge?.fetch)throw new Error("AGY 侧栏没有就绪，请重新打开");
      previous=host();if(previous)onChange(previous);
      const timer=setInterval(sync,850);
      window.addEventListener("pagehide",()=>clearInterval(timer),{once:true});
      document.addEventListener("visibilitychange",()=>{if(!document.hidden)sync()});
    },
    async callServerTool({name,arguments:args}:{name:string;arguments: Record<string,unknown>}){
      if(sync())throw new Error("已切换对话");
      const bridge=sdk(),start=id();
      if(!bridge)throw new Error("AGY 侧栏已断开");
      const response=await bridge.fetch("/api/panel",{
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({name,arguments:args,conversationId:start}),
        signal:AbortSignal.timeout(name==="app_get_snapshot"&&!args.refresh_git?18000:65000)
      });
      if(sync()||start!==id())throw new Error("已切换对话");
      const payload=await response.json() as Result;
      if(!response.ok)throw new Error(payload.error||"请求未完成");
      if(!start&&payload.hostId){fallback=payload.hostId;onChange(fallback)}
      return payload;
    },
    async sendMessage(message:{content:{type:string;text:string}[]}){
      const agent=sdk()?.agent,sid=session(),text=message.content.find(x=>x.type==="text")?.text;
      if(sync()||!sid||!text||sid!==id()||!agent?.sendMessage)throw new Error("请回到该任务的 AGY 会话");
      const result=await agent.sendMessage(text,sid) as {isError?:boolean;error?:unknown;success?:boolean}|undefined;
      if(result?.error||result?.isError||result?.success===false)throw new Error("AGY 没有接收返工请求");
      return {isError:false};
    },
    async request({method,params}:{method:string;params:{uri:string;tabType:string}}){
      const ui=sdk()?.ui;
      if(method!=="com.google.antigravity/toggle-aux-pane"||!params.uri.startsWith("file:")||!ui?.toggleAuxPane)return {isError:true};
      ui.toggleAuxPane({tabType:"fileView",uri:params.uri});return {isError:false};
    }
  };
}
