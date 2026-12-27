import { escapeHtml as esc } from "./html.ts";

type Task = { jobId: string; sessionId?: string; agentName: string; provider?:string; requestedBy?:string; observedModel?:string; status: string; title: string; model: string; updatedAt?: string; startedAt: string; finishedAt?: string; workspace?: {label?: string} };
type Session = { sessionId: string; label: string; jobCount: number; messageCount: number; updatedAt?: string };
type Message = { id: string; from: string; to: string; body: string; ts: string; type: string };
type State = {jobs: Task[]; sessions: Session[]; board?: {sessionId:string; messages:Message[]; pins: {title:string;content:string}[]}|null; selectedJob?: Task|null};
type Hooks = {
  session:()=>string|null; host:()=>string|null; scope:()=>string;
  pick:(sid:string)=>void; open:(job:Task,tab:string)=>void; list:()=>void;
  view:(v:"board"|"jobs")=>void;
};
const $ = <T extends HTMLElement=HTMLElement>(key:string) => document.getElementById(key) as T;
const q = (sel:string) => document.querySelector<HTMLElement>(sel)!;
const control = (id:string) => $<HTMLInputElement>(id);
const icon = (path:string) => `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
const arrow = icon('<path d="m6 9 6 6 6-6"/>');
const back = icon('<path d="m11 5-7 7 7 7M5 12h15"/>');
const refresh = icon('<path d="M20 6v5h-5M20 11a8 8 0 1 0-1.8 6.2"/>');
const search = icon('<circle cx="10.5" cy="10.5" r="6.7"/><path d="m16 16 4 4"/>');
const filter = icon('<path d="M4 7h5m4 0h7M4 17h9m4 0h3"/><circle cx="11" cy="7" r="2"/><circle cx="15" cy="17" r="2"/>');
const more = icon('<path d="M5 12h.1M12 12h.1M19 12h.1" stroke-width="3.4"/>');
const check = icon('<path d="m5 12 4 4L19 6"/>');
const reply = icon('<path d="m9 5-6 6 6 6v-4c6 0 9 1 12 6-1-8-4-11-12-11z"/>');
const pin = icon('<path d="m14 3 7 7-3 1-4 4-1 4-8-8 4-1 4-4zM9 15l-6 6"/>');
const arrowUp = icon('<path d="M12 20V4m-7 7 7-7 7 7"/>');
const names:Record<string,string>={running:"运行中",completed:"已完成",failed:"失败",aborted:"已停止"};
const kinds:Record<string,string>={note:"留言",contract:"约定",question:"提问",blocker:"阻塞",handoff:"交接",review:"复核"};
const pad=(n:number)=>String(n).padStart(2,"0");
function stamp(value?:string,day=false){
  const dt=new Date(value||""), now=new Date();
  if(!Number.isFinite(+dt))return "";
  if(now.toDateString()===dt.toDateString())return day?"今天":pad(dt.getHours())+":"+pad(dt.getMinutes());
  now.setDate(now.getDate()-1);
  if(now.toDateString()===dt.toDateString())return "昨天";
  return (dt.getFullYear()===new Date().getFullYear()?"":dt.getFullYear()+"/")+(dt.getMonth()+1)+"/"+dt.getDate();
}
function match(query:string,...parts:(string|undefined)[]){
  const text=parts.join(" ").toLowerCase();
  return query.trim().toLowerCase().split(/\s+/).every(t=>text.includes(t));
}
const field=(id:string,label:string)=>`<label class="find">${search}<input type="search" autocomplete="off" id="${id}" aria-label="${label}" placeholder="${label}"></label>`;
const toggle=(id:string,title:string,svg:string)=>`<button type="button" class="icon" id="${id}" title="${title}" aria-label="${title}" aria-expanded="false">${svg}</button>`;
function elapsed(start:number,end:number){
  if(!Number.isFinite(start)||!Number.isFinite(end))return "—";
  const sec=Math.max(0,Math.floor((end-start)/1000));
  const hours=Math.floor(sec/3600);
  return (hours ? hours+":" : "")+pad(Math.floor(sec/60)%60)+":"+pad(sec%60);
}

// The current second never becomes part of the cached row markup.
export function durationTag(job:Pick<Task,"status"|"startedAt"|"updatedAt"|"finishedAt">){
  const start=Date.parse(job.startedAt);
  if(job.status==="running"&&Number.isFinite(start)){
    return `<time role="timer" data-running-since="${start}" title="已运行"></time>`;
  }
  const end=Date.parse(job.finishedAt||job.updatedAt||"");
  return `<time title="任务耗时">${elapsed(start,end)}</time>`;
}

// Different jobs start at different fractions of a second. Wake at the
// earliest actual boundary so snapshots and slow callbacks never shift it.
export function paintDurations(clocks:HTMLElement[],now:number){
  let next=Infinity;
  for(const clock of clocks){
    const start=Number(clock.dataset.runningSince);
    if(!Number.isFinite(start))continue;
    const text=elapsed(start,now);
    if(clock.textContent!==text)clock.textContent=text;
    next=Math.min(next,now+1000-(Math.max(0,now-start)%1000));
  }
  return next;
}

export function jobRow(job:Task,tags:string){
  const st=Object.hasOwn(names,job.status)?job.status:"failed";
  const time=job.updatedAt||job.startedAt;
  return `<button type="button" class="job-item" data-job-id="${esc(job.jobId)}" title="${esc(job.title)}">
    <span class="task-icon ${st}">${st==="completed"?check:st==="running"?'<i></i>':st==="failed"?"!":"–"}</span>
    <span class="task-name">${esc(job.title||job.agentName)}</span>
    <span class="task-meta badges">${tags}</span>
    <span class="task-progress"><span class="task-state ${st}" title="${stamp(time)}">${names[st]}</span>
      ${durationTag(job)}</span></button>`;
}
// AGY's preload updates CSS variables in place. Native controls also need color-scheme.
function observePalette(){
  const root=document.documentElement;
  const canvas=document.createElement("canvas");canvas.width=canvas.height=1;
  const ctx=canvas.getContext("2d",{willReadFrequently:true});
  if(!ctx)return;
  const light=(color:string)=>{
    ctx.fillStyle=color;ctx.fillRect(0,0,1,1);
    const [r,g,b]=[...ctx.getImageData(0,0,1,1).data].slice(0,3).map(n=>n/255).map(v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4));
    return .2126*r+.7152*g+.0722*b;
  };
  function sync(){
    const style=getComputedStyle(root);
    const value=(key:string)=>style.getPropertyValue(key).trim();
    const bg=light(getComputedStyle(document.body).backgroundColor),fg=light(getComputedStyle(document.body).color);
    if(value("--background")||value("--color-background-primary")){
      const mode=bg<fg?"dark":"light";
      if(root.dataset.theme!==mode)root.dataset.theme=mode;
    }
    for(const [name,token] of [["--panel-accent-text","--accent"],["--panel-muted-text","--ink-2"]]){
      const c=light(value(token)),contrast=(Math.max(c,bg)+.05)/(Math.min(c,bg)+.05);
      const next=contrast>=4.8?"var("+token+")":"var(--ink-1)";
      if(root.style.getPropertyValue(name)!==next)root.style.setProperty(name,next);
    }
  }
  new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:["style","class","data-theme"]});
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change",sync);
  sync();
}
export function mountPanel(h:Hooks){
  observePalette();
  const app=$("app"), jobs=$("jobs-list"), board=$("board-bound"), stream=$("board-messages");
  const settings=$("settings-toggle").parentElement!, list=jobs.parentElement!, head=q(".topbar"), tabs=q(".view-switcher");
  let snap:State|null=null, screen:"jobs"|"board"|"settings"|"detail"="jobs";
  let opened="", previousScroll=0, focusId="", currentBoard="", previousSignature="", previousJobs="", boardScroll=0, lastSession="";
  const collapsed=new Set<string>(), expanded=new Set<string>(), drafts=new Map<string,{text:string;to:string;kind:string}>();
  const tabMemory = new Map<string,string>();
  let follow=true, initialized=false;
  let restoreRecipient="";
  settings.id="preferences";list.id="records";
  head.insertAdjacentHTML("afterbegin",`<button type="button" id="pick-session" aria-haspopup="dialog" aria-expanded="false" title="切换会话"><span id="session-title">小牧 MOO</span>${arrow}</button>`);
  head.insertAdjacentHTML("afterend",`<section role="dialog" aria-label="切换会话" id="picker" hidden>
    <div class="row">${field("pick-find","搜索会话、成员或任务")}<button id="close-picker">取消</button></div>
    <div id="options"></div></section><button id="go-current" hidden>返回当前对话</button>`);
  $("session-select").hidden=true;
  $("btn-refresh").innerHTML=refresh;$("btn-refresh").classList.add("icon");$("btn-refresh").setAttribute("aria-label","刷新");
  head.append($("engine-pill"),$("btn-refresh"));
  tabs.insertAdjacentHTML("beforeend",'<button type="button" id="view-settings" aria-controls="preferences" aria-pressed="false">模型设置</button>');
  $("view-jobs").textContent="会话";$("view-board").textContent="黑板";
  settings.append(q(".dragon-dock"),q(".status-strip"));
  $("settings-body").prepend($("btn-engine"));
  const toolbar=q(".jobs-toolbar");
  toolbar.insertAdjacentHTML("beforebegin",`<div class="row tools">${field("job-find","搜索任务或成员")}${toggle("job-filter","筛选任务",filter)}</div>`);
  toolbar.hidden=true; toolbar.id="job-options";
  toolbar.insertAdjacentHTML("afterbegin",`<select id="job-status" aria-label="任务状态"><option value="">所有状态</option>${Object.entries(names).map(([k,v])=>`<option value="${k}">${v}</option>`).join("")}</select>`);
  jobs.insertAdjacentHTML("afterend",'<div id="no-jobs" class="empty" hidden>没有匹配的任务</div>');
  const detail=$("detail-card"),actions=q(".action-bar"), actionRow=actions.firstElementChild as HTMLElement;
  detail.insertAdjacentHTML("afterbegin",`<div class="reader-head"><button id="reader-back" class="icon" aria-label="返回会话列表" title="返回会话列表 (Esc)">${back}</button><div class="reader-copy"></div>${toggle("options-btn","任务操作",more)}</div>`);
  q(".reader-copy").append($("detail-title"),$("detail-meta"));
  const menu=document.createElement("div");menu.id="task-options";menu.hidden=true;
  q(".reader-head").after(menu);menu.append($("detail-markdown"),$("detail-workspace"),actionRow,$("cleanup-confirm"));
  actions.prepend($("btn-abort-job"));
  const whip=$("whip-box");
  whip.insertAdjacentHTML("afterbegin",`<button id="reply-toggle" aria-expanded="false">${reply}<span>发回对话</span></button>`);
  control("whip-note").placeholder="写下验收意见或返工要求…";$("btn-send-whip").textContent="发送返工要求";
  const pins=$("board-pins").parentElement!,feed=stream.parentElement!;
  pins.id="pins-wrap";feed.id="feed-wrap";
  board.insertAdjacentHTML("afterbegin",`<div class="row tools">${field("feed-find","搜索留言或置顶")}${toggle("feed-filter","筛选留言",filter)}</div>
    <div id="feed-options" class="row" hidden><select id="who" aria-label="按成员筛选"><option value="">所有成员</option></select>
    <select id="kind" aria-label="按类型筛选"><option value="">全部类型</option>${Object.entries(kinds).map(([k,v])=>`<option value="${k}">${v}</option>`).join("")}</select></div>
    <button id="pins-toggle" aria-expanded="false">${pin}<span>置顶</span>${arrow}</button>`);
  pins.hidden=true;
  feed.insertAdjacentHTML("beforeend",'<div id="no-posts" class="empty" hidden>没有匹配的留言</div><button id="jump-new" hidden>查看新留言 ↓</button>');
  const compose=$("board-composer");compose.insertAdjacentHTML("afterbegin",toggle("compose-toggle","留言选项",more));
  $("btn-board-post").innerHTML=arrowUp;$("btn-board-post").title="发送留言";$("btn-board-post").setAttribute("aria-label","发送留言");
  control("board-body").placeholder="写留言…";control("board-body").rows=1;
  const opts=$("options");
  toolbar.append($("clear-history-hint"));
  function setToggle(id:string,shown:boolean){$(id).setAttribute("aria-expanded",String(shown))}
  function flip(key:string,body:string){
    $(key).onclick=()=>{const show=$(body).hidden;$(body).hidden=!show;setToggle(key,show)};
  }
  flip("job-filter","job-options");flip("feed-filter","feed-options");flip("options-btn","task-options");flip("pins-toggle","pins-wrap");
  for(const [id,box] of [["reply-toggle",whip],["compose-toggle",compose]] as const){
    $(id).onclick=()=>{const show=box.classList.toggle("expanded");setToggle(id,show);if(show&&box===whip)$("whip-note").focus()};
  }
  function closePopovers(){
    menu.hidden=true;setToggle("options-btn",false);whip.classList.remove("expanded");setToggle("reply-toggle",false);
    $("picker").hidden=true;setToggle("pick-session",false);
  }
  function updateTitle(){
    const sid=h.session(), host=h.host(),s=snap?.sessions.find(x=>x.sessionId===sid);
    const label=s?.label||(!sid?(app.classList.contains("local-viewer")?"小牧 MOO · 全部会话":"选择会话"):sid===host?"当前对话":"会话 "+sid.slice(0,8));
    $("session-title").textContent=label;$("pick-session").title=label+" · 切换会话";
    $("go-current").hidden=!host||host===sid;
    if(snap){
      const items=h.scope()==="session"&&sid?snap.jobs.filter(j=>j.sessionId===sid):snap.jobs;
      $("view-jobs").innerHTML="会话 <small>"+items.length+"</small>";
      const n=snap.board?.messages.length||0;
      $("view-board").innerHTML="黑板"+(n?" <small>"+n+"</small>":"");
    }
  }
  function directory(){
    const query=control("pick-find").value,host=h.host();
    const rows=[...(snap?.sessions||[])];
    if(host&&!rows.some(r=>r.sessionId===host))rows.unshift({sessionId:host,label:"当前对话",jobCount:0,messageCount:0});
    const hits=new Set((snap?.jobs||[]).filter(j=>match(query,j.title,j.agentName,j.provider,j.requestedBy,j.observedModel||j.model,query.startsWith("cx_")?j.jobId:"",j.workspace?.label)).map(j=>j.sessionId));
    rows.sort((a,b)=>Number(b.sessionId===host)-Number(a.sessionId===host));
    const html=rows.filter(s=>match(query,s.label,query.length>=8&&!query.includes(" ")?s.sessionId:"")||hits.has(s.sessionId)).map(s=>
      `<button class="option" data-sid="${esc(s.sessionId)}" aria-pressed="${s.sessionId===h.session()}"><b>${esc(s.label||s.sessionId.slice(0,10))}</b>
      <small>${s.sessionId===host?"当前对话 · ":""}${s.jobCount} 个任务 · ${s.messageCount} 条留言</small><time>${stamp(s.updatedAt)}</time></button>`).join("");
    const next=html||'<p class="empty">没有匹配的会话</p>';
    if(opts.dataset.signature!==undefined && previousSignature===next)return;
    previousSignature=next;opts.dataset.signature="yes";opts.innerHTML=next;
  }
  function pick(sid:string){
    closePopovers(); if(!sid||sid===h.session())return;
    if(screen==="detail")route("jobs");
    control("job-find").value=control("job-status").value="";
    jobs.scrollTop=previousScroll=0;h.pick(sid);
  }
  $("pick-session").onclick=()=>{
    if(!$("picker").hidden){closePopovers();return}
    $("picker").hidden=false;setToggle("pick-session",true);control("pick-find").value="";directory();control("pick-find").focus();
  };
  $("close-picker").onclick=()=>{closePopovers();$("pick-session").focus()};
  $("pick-find").oninput=directory;
  opts.onclick=e=>{const id=(e.target as Element).closest<HTMLElement>("[data-sid]")?.dataset.sid;if(id)pick(id)};
  $("go-current").onclick=()=>{if(h.host())pick(h.host()!)};
  document.addEventListener("pointerdown",e=>{
    const t=e.target as Node;
    if(!$("picker").hidden&&!$("picker").contains(t)&&!$("pick-session").contains(t)){ $("picker").hidden=true;setToggle("pick-session",false) }
    if(!menu.hidden&&!menu.contains(t)&&!$("options-btn").contains(t)&&$("cleanup-confirm").hidden){menu.hidden=true;setToggle("options-btn",false)}
  });
  function route(to:typeof screen){
    if(screen==="jobs"&&to!=="jobs")previousScroll=jobs.scrollTop;
    if(screen==="board"&&to!=="board")boardScroll=stream.scrollTop;
    if(to!=="detail")opened="";
    const old=screen;screen=to;app.dataset.screen=screen;closePopovers();
    h.view(to==="board"?"board":"jobs");
    const pair=[["view-jobs","jobs"],["view-board","board"],["view-settings","settings"]];
    for(const [id,view] of pair){$(id).classList.toggle("active",to===view);$(id).setAttribute("aria-pressed",String(to===view))}
    settings.hidden=screen!=="settings";list.hidden=screen!=="jobs";
    if(screen==="jobs"){
      jobs.scrollTop=previousScroll;
      if(old==="detail"){
        jobs.querySelector<HTMLElement>(`[data-job-id="${CSS.escape(focusId)}"]`)?.focus({preventScroll:true});
        h.list();
      }
    }
    if(screen==="board")stream.scrollTop=follow?stream.scrollHeight:boardScroll;
    updateTitle();
  }
  for(const [id,v] of [["view-jobs","jobs"],["view-board","board"],["view-settings","settings"],["reader-back","jobs"]] as const)$(id).onclick=()=>route(v);
  function open(job:Task){
    opened=focusId=job.jobId;route("detail");app.classList.add("loading-task");
    h.open(job,tabMemory.get(opened)||(job.status==="completed"?"response":"events"));
    $("reader-back").focus({preventScroll:true});
  }
  q(".tabs").addEventListener("click",event=>{
    const name=(event.target as HTMLElement).closest<HTMLElement>("[data-tab]")?.dataset.tab;
    if(name&&opened)tabMemory.set(opened,name);
  });
  function groupJobs(force=false){
    if(!snap)return;
    const query=control("job-find").value,st=control("job-status").value,all=h.scope()==="all";
    const signature=JSON.stringify([snap.jobs.map(j=>[j.jobId,j.title,j.agentName,j.status,j.updatedAt]),query,st,all]);
    if(!force&&signature===previousJobs&&jobs.querySelector("[data-group]"))return;
    previousJobs=signature;
    $("job-filter").classList.toggle("has-filter",!!st||all);
    $("job-filter").title=all?"全部历史 · 筛选任务":"当前会话 · 筛选任务";

    const nodes=new Map([...jobs.querySelectorAll<HTMLElement>("[data-job-id]")].map(n=>[n.dataset.jobId,n]));
    if(!nodes.size){$("no-jobs").hidden=true;return}
    const groups=new Map<string,{label:string;jobs:Task[]}>();
    for(const job of snap.jobs){
      if(!nodes.has(job.jobId))continue;
      const key=all?(job.sessionId||"old"):(job.status==="running"?"running":stamp(job.updatedAt||job.startedAt,true));
      const label=all?(snap.sessions.find(x=>x.sessionId===key)?.label||"其他会话"):(key==="running"?"进行中":key);
      if(!groups.has(key))groups.set(key,{label,jobs:[]});
      groups.get(key)!.jobs.push(job);
    }
    const frag=document.createDocumentFragment();let n=0;const top=jobs.scrollTop,focus=(document.activeElement as HTMLElement)?.dataset.jobId;
    for(const [key,g] of [...groups].sort(([a],[b])=>Number(b==="running")-Number(a==="running"))){
      const matches=new Set(g.jobs.filter(j=>(!st||j.status===st)&&match(query,j.title,j.agentName,j.provider,j.requestedBy,j.observedModel||j.model,query.startsWith("cx_")?j.jobId:"",j.workspace?.label,g.label)));
      const groupId=String(h.session())+"|"+String(all)+"|"+key+"|"+query+"|"+st;
      const folded=collapsed.has(groupId);
      const btn=document.createElement("button");btn.type="button";btn.className="section-label";btn.dataset.group=key;btn.hidden=!matches.size;
      btn.innerHTML=`<span>${esc(g.label)}</span><small>${matches.size}</small>${arrow}`;
      btn.setAttribute("aria-expanded",String(!folded));
      btn.onclick=()=>{collapsed.has(groupId)?collapsed.delete(groupId):collapsed.add(groupId);groupJobs(true)};
      frag.append(btn);n+=matches.size;
      for(const j of g.jobs){
        const node=nodes.get(j.jobId)!;node.hidden=folded||!matches.has(j);frag.append(node);
      }
    }
    jobs.replaceChildren(frag);jobs.scrollTop=top; if(focus)nodes.get(focus)?.focus({preventScroll:true});
    $("no-jobs").hidden=n>0;
  }
  $("job-find").oninput=()=>groupJobs();$("job-status").onchange=()=>groupJobs();
  function filterFeed(scroll=true){
    const current=snap?.board;if(!current||current.sessionId!==h.session())return;
    const a=control("who").value,k=control("kind").value,query=control("feed-find").value;
    $("feed-filter").classList.toggle("has-filter",!!a||!!k);
    let found=0,pinCount=0;
    stream.querySelectorAll<HTMLElement>(".board-entry").forEach((n,i)=>{
      const m=current.messages[i];n.hidden=!m||!!(a&&a!==m.from||k&&k!==m.type)||!match(query,m.body,m.from,m.to,kinds[m.type]);
      if(!n.hidden)found++;
    });
    $("board-pins").querySelectorAll<HTMLElement>(".board-entry").forEach((n,i)=>{
      const t=current.pins[i];n.hidden=!t||!match(query,t.title,t.content);if(!n.hidden)pinCount++;
    });
    if(scroll&&query){pins.hidden=!pinCount;setToggle("pins-toggle",!pins.hidden)}
    $("pins-toggle").hidden=pinCount===0;
    q("#pins-toggle span").textContent="置顶 "+pinCount;
    $("no-posts").hidden=!!found||!current.messages.length;
    if(scroll){stream.scrollTop=query||a||k?0:stream.scrollHeight;follow=!a&&!k&&!query}
  }
  $("feed-find").oninput=()=>filterFeed();$("who").onchange=$("kind").onchange=()=>filterFeed();
  stream.onscroll=()=>{if(screen!=="board"||!stream.clientHeight)return;boardScroll=stream.scrollTop;follow=stream.scrollHeight-stream.scrollTop-stream.clientHeight<36;if(follow)$("jump-new").hidden=true};
  $("jump-new").onclick=()=>{stream.scrollTop=stream.scrollHeight;follow=true;$("jump-new").hidden=true};
  stream.onclick=e=>{
    const btn=(e.target as HTMLElement).closest<HTMLButtonElement>("button");if(!btn)return;
    if(btn.dataset.sender){control("who").value=btn.dataset.sender;$("feed-options").hidden=false;setToggle("feed-filter",true);filterFeed()}
    if(btn.dataset.expand){
      const id=btn.dataset.expand,fold=expanded.has(id);
      if(fold)expanded.delete(id);else expanded.add(id);
      btn.parentElement!.classList.toggle("folded",fold);btn.textContent=fold?"展开全文":"收起";
      btn.setAttribute("aria-expanded",String(!fold));
    }
  };
  function boardRendered(){
    const b=snap?.board;if(!b||b.sessionId!==h.session()||b.sessionId!==currentBoard)return;
    if(restoreRecipient){
      const field=$<HTMLSelectElement>("board-target");
      if([...field.options].some(o=>o.value===restoreRecipient))field.value=restoreRecipient;
      else if(control("board-body").value){
        field.add(new Option("@"+restoreRecipient,restoreRecipient));field.value=restoreRecipient;
      }
      restoreRecipient="";
    }
    const authors=[...new Set(b.messages.map(m=>m.from))],who=control("who"),author=who.value;
    who.innerHTML='<option value="">所有成员</option>'+authors.map(a=>`<option value="${esc(a)}">${esc(a)}</option>`).join("");
    who.value=authors.includes(author)?author:"";
    stream.querySelectorAll<HTMLElement>(".board-entry").forEach((node,i)=>{
      const m=b.messages[i];if(!m)return;
      const from=node.querySelector<HTMLElement>(".board-role");
      if(!from)return;
      const by=document.createElement("button");by.type="button";by.className="by";by.dataset.sender=m.from;by.textContent=m.from;by.title="只看此成员";
      from.replaceWith(by);node.dataset.message=m.id;
      node.querySelector<HTMLElement>(".board-type")!.textContent=m.type==="note"?"":kinds[m.type]||m.type;
      const when=node.querySelector("time")!;when.textContent=stamp(m.ts);when.title=new Date(m.ts).toLocaleString();
      if(m.to==="all")node.querySelector<HTMLElement>(".board-meta")!.hidden=true;
      if(m.body.length>200||m.body.split("\n").length>5){
        const fold=!expanded.has(m.id);node.classList.toggle("folded",fold);
        const btn=document.createElement("button");btn.className="read-more";btn.dataset.expand=m.id;btn.textContent=fold?"展开全文":"收起";btn.setAttribute("aria-expanded",String(!fold));node.append(btn);
      }
    });
    filterFeed(false);
    if(screen==="board"){
      stream.scrollTop=follow?stream.scrollHeight:boardScroll;
      $("jump-new").hidden=follow||!!control("feed-find").value;
    }
  }
  function reset(sid:string|null){
    if(lastSession===sid)return;
    if(lastSession&&currentBoard===lastSession)drafts.set(lastSession,{text:control("board-body").value,to:restoreRecipient||control("board-target").value,kind:control("board-type").value});
    restoreRecipient="";
    lastSession=sid||"";snap=null;currentBoard="";previousJobs="";follow=true;boardScroll=0;
    expanded.clear();$("jump-new").hidden=pins.hidden=true;setToggle("pins-toggle",false);
    for(const input of ["who","kind","feed-find"])control(input).value="";
    if(screen!=="detail"){previousScroll=0;jobs.scrollTop=0}
    updateTitle();
  }
  function beforeBoard(data:State){
    snap=data;
    if(data.board&&currentBoard!==data.board.sessionId){
      currentBoard=data.board.sessionId;
      const saved=drafts.get(currentBoard);if(saved){control("board-body").value=saved.text;control("board-type").value=saved.kind;restoreRecipient=saved.to}
    }
  }
  function sync(data:State){
    snap=data;updateTitle();if(!$("picker").hidden)directory();
    groupJobs();
    if(screen==="detail"&&opened){
      if(data.selectedJob?.jobId===opened)app.classList.remove("loading-task");
      else if(!data.jobs.some(j=>j.jobId===opened))route("jobs");
    }
    if(!initialized){initialized=true;if(!h.session()&&!data.jobs.length&&!app.classList.contains("local-viewer")) $("pick-session").click()}
  }
  document.addEventListener("keydown",ev=>{
    if(ev.isComposing||document.querySelector("#viewer-dialog[open]"))return;
    if(ev.key==="Escape"){
      if(!$("picker").hidden){$("close-picker").click();return}
      if(!menu.hidden){$("options-btn").click();return}
      if(whip.classList.contains("expanded")){$("reply-toggle").click();return}
      if(screen==="detail"){ev.preventDefault();route("jobs");return}
      if(ev.target instanceof HTMLInputElement&&ev.target.value)return;
    }
    if((ev.metaKey||ev.ctrlKey)&&ev.key.toLowerCase()==="k"){ev.preventDefault();$("pick-session").click()}
    if(ev.key==="/"&&!(ev.target as Element).closest("textarea,input,select,[contenteditable]")&&["jobs","board"].includes(screen)){
      ev.preventDefault();$(screen==="board"?"feed-find":"job-find").focus();
    }
  });
  route("jobs");
  return {beforeBoard,boardRendered,reset,sync,open,closeDetail:()=>{if(screen==="detail")route("jobs")},isDetail:()=>screen==="detail"};
}
