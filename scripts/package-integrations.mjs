import assert from "node:assert/strict";
import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const pkg = JSON.parse(fs.readFileSync(path.join(root,"package.json"),"utf8"));
const { version } = pkg;
const author = {name:"cangercat"};
const name = "moo";
const description = "Delegate requested jobs to Codex, Claude Code, Gemini CLI or DeepSeek Harness. Follow replies, diffs and handoffs in one local queue.";
const project = {name,version,author,description,license:"MIT",homepage:pkg.homepage};
const presentation = {displayName:"小牧 MOO",shortDescription:"Delegate and track CLI tasks",developerName:author.name,
  longDescription:description,category:"Productivity",logo:"./assets/logo.svg",composerIcon:"./assets/logo.svg",
  defaultPrompt:"Show the status of my MOO tasks in this session."};
const output = path.join(root,"artifacts");
fs.mkdirSync(output,{recursive:true});
const stage = fs.mkdtempSync(path.join(output,"native-"));
const write = (dir,file,data) => {
  const dest = path.join(dir,file);
  fs.mkdirSync(path.dirname(dest),{recursive:true});
  fs.writeFileSync(dest,typeof data==="string" ? data : JSON.stringify(data,null,2)+"\n");
};
const source = name => fs.readFileSync(path.join(root,name),"utf8");
const code = await build({
  absWorkingDir:root, entryPoints:["src/server.mjs","scripts/job-runner.mjs","scripts/board-mcp.mjs","scripts/wait-job.mjs"],
  bundle:true, outdir:stage, outbase:root, write:false, platform:"node", target:"node20", format:"esm", splitting:true,
  chunkNames:"src/shared-[hash]",outExtension:{".js":".mjs"},metafile:true,
  banner:{js:"import {createRequire as __mooRequire} from 'node:module';const require = __mooRequire(import.meta.url);"},
  legalComments:"inline", minify:true,
});
const notices = [source("THIRD_PARTY_NOTICES.md")];
const dependencyDirs = new Set();
for (const input of Object.keys(code.metafile.inputs)) {
  const match = input.match(/^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//);
  if (match) dependencyDirs.add(match[1]);
}
for (const dep of [...dependencyDirs].sort()) {
  const file=fs.readdirSync(path.join(root,dep)).find(f=>/^licen[cs]e(?:\.(?:txt|md))?$/i.test(f));
  if(file) notices.push("\n## "+dep.replace(/^.*node_modules\//,"")+"\n\n"+source(dep+"/"+file));
}
const mapping={};
const launch=(host,variable)=>({command:"node",args:[variable+"/src/server.mjs","--client",host,"--profile","local"]});
for (const host of ["codex","claude","gemini","copilot"]) {
  const market=path.join(stage,host);
  const dir=path.join(market,...(["codex","claude"].includes(host)?["plugins",name]:[name]));
  mapping[host]=path.relative(stage,dir).split(path.sep).join("/");
  for(const entry of code.outputFiles) {
    const file = path.relative(stage, entry.path);
    assert(!file.startsWith("..") && !path.isAbsolute(file));
    write(dir,file,entry.text);
  }
  write(dir,"package.json",{...project,type:"module",repository:pkg.repository,engines:pkg.engines,private:true});
  for(const file of ["assets/logo.svg","src/gemini-policy.toml","src/dsh-policy.yml","src/dsh-legacy.yml","src/dsh-readonly.yml","LICENSE","skills/moo/SKILL.md","dist/monitor.html"]) write(dir,file,source(file));
  write(dir,"THIRD_PARTY_NOTICES.md",notices.join("\n\n"));
  write(dir,"README.md",[
    "# 小牧 MOO · "+host,"",description,"","Node.js 20+ · Windows / macOS / Linux · MCP stdio · profile `local`",
    "","在客户端请助手先调用 `moo_session` 和 `moo_workers`，确认执行器已安装。需要派活时，明确指定执行器和项目目录。只有可信客户端才应共用同一份本机记录。",
    "","Start with `moo_session` and `moo_workers`. Sign in to the desired CLI separately. Authorize a specific worker and project before dispatch. Shared profiles are for mutually trusted clients. Each job uses the selected provider’s account and may cost money.",
    "","[MOO](https://github.com/cangercat/MOO) · MIT · Includes components of [agy-whip-codex](https://github.com/kingrichsound/agy-whip-codex).",""
  ].join("\n"));
  if(host==="claude"){
    write(market,".claude-plugin/marketplace.json",{name:"moo-local",owner:author,metadata:{description,version},plugins:[{name,source:"./plugins/moo",description,version}]});
    write(dir,".claude-plugin/plugin.json",project);
    write(dir,".mcp.json",{mcpServers:{moo:{type:"stdio",...launch(host,"${CLAUDE_PLUGIN_ROOT}")}}});
  } else if(host==="gemini"){
    write(dir,"gemini-extension.json",{name,version,description,mcpServers:{moo:launch(host,"${extensionPath}")}});
    write(dir,"commands/moo.toml",'description = "Show this conversation’s MOO tasks"\nprompt = "Use moo_session and moo_status to summarize this conversation only. Do not dispatch or modify anything."\n');
  } else {
    write(dir,"plugin.json",{$schema:"https://agent-plugins.org/schemas/1.0.0/plugin.schema.json",...project,
      ...(host==="codex"?{extensions:{"com.openai":{interface:presentation}}}:{})});
    write(dir,"mcp.json",{$schema:"https://agent-plugins.org/schemas/1.0.0/mcp.schema.json",
      mcpServers:{moo:{type:"stdio",...launch(host,"${PLUGIN_ROOT}"),cwd:"${PLUGIN_ROOT}"}}});
    if(host==="copilot") {
      write(market,".github/plugin/marketplace.json",{name:"moo-local",owner:author,metadata:{description,version},
        plugins:[{name,source:"./moo",version,description}]});
    }
    if(host==="codex") {
      write(dir,".codex-plugin/plugin.json",{...project,interface:presentation,skills:"./skills/",mcpServers:"./.mcp.json"});
      write(dir,".mcp.json",{mcpServers:{moo:launch(host,"${PLUGIN_ROOT}")}});
      write(market,".agents/plugins/marketplace.json",{name:"moo-local",plugins:[{name,
        source:{source:"local",path:"./plugins/moo"},policy:{installation:"AVAILABLE",authentication:"ON_INSTALL"},category:"Productivity"}]});
    }
  }
}
write(stage,"skills/moo/SKILL.md",source("skills/moo/SKILL.md"));
write(stage,"packages.json",{version,plugins:mapping});
console.log("MOO "+version+" · "+Object.keys(mapping).join(", ")+" · "+path.relative(root,stage));
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, "stage="+stage+"\n");
