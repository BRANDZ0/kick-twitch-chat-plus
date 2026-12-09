// Windows-only, private development updater. Never included in Web Store packages.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir,rename,rm,copyFile,readdir} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const exec=promisify(execFile);
if(process.platform!=='win32'||!process.env.LOCALAPPDATA||!process.env.APPDATA)throw Error('Run on Windows with Node.js 22+.');
const REPO='BRANDZ0/kick-twitch-chat-plus',PORT=18744,ROOT=join(process.env.LOCALAPPDATA,'KickTwitchChatPlusDev'),LIVE=join(ROOT,'extension'),BACKUP=join(ROOT,'previous'),STAGE=join(ROOT,'staging'),DL=join(ROOT,'download');
const autoTabs=process.argv.includes('--refresh-tabs'),startup=process.argv.includes('--startup');
const allowedHosts=new Set(['https://gql.twitch.tv/*','https://7tv.io/*','https://kick.com/*','https://web.kick.com/*','http://127.0.0.1:18743/*','https://www.twitch.tv/*','https://www.kick.com/*']);
const allowedPermissions=new Set(['storage']);
await mkdir(ROOT,{recursive:true});
let installed=null;
try{installed=JSON.parse(await readFile(join(LIVE,'dev-build.json'),'utf8'));}catch{}
if(!installed&&existsSync(BACKUP)&&!existsSync(LIVE)){await rename(BACKUP,LIVE);try{installed=JSON.parse(await readFile(join(LIVE,'dev-build.json'),'utf8'));}catch{}}
const server=createServer((req,res)=>{
 if(req.headers.host!=='127.0.0.1:'+PORT||req.method!=='GET'||req.url!=='/version'){res.writeHead(404);return res.end();}
 res.writeHead(200,{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'});res.end(JSON.stringify({sha:installed?.sha||null}));
});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(PORT,'127.0.0.1',resolve);});
async function gh(args){const {stdout}=await exec('gh',args,{timeout:120000,maxBuffer:8*1024*1024,windowsHide:true});return stdout;}
try{await gh(['auth','status','--hostname','github.com']);}catch{server.close();throw Error('Install GitHub CLI and sign in with gh auth login --hostname github.com --web.');}
if(startup){
 const dest=join(ROOT,'update.mjs'),src=fileURLToPath(import.meta.url);
 if(resolve(src)!==resolve(dest))await copyFile(src,dest);
 const startupDir=join(process.env.APPDATA,'Microsoft','Windows','Start Menu','Programs','Startup');
 await mkdir(startupDir,{recursive:true});
 const cmd='@echo off\r\ntitle Kick Twitch Chat Plus updater\r\n"'+process.execPath+'" "'+dest+'"'+(autoTabs?' --refresh-tabs':'')+'\r\npause\r\n';
 await writeFile(join(startupDir,'Kick Twitch Chat Plus Updater.cmd'),cmd,'utf8');
 console.log('Updater will start automatically at Windows sign-in. Remove the shortcut from shell:startup to disable that.');
}
function worker(sha,refresh){
 return 'const DEV_SHA='+JSON.stringify(sha)+';\nconst DEV_REFRESH='+JSON.stringify(refresh)+';\n'+
 'async function devCheck(){try{const r=await fetch("http://127.0.0.1:18744/version",{cache:"no-store",signal:AbortSignal.timeout(2500)});const j=await r.json();if(r.ok&&/^[a-f0-9]{40}$/.test(j.sha)&&j.sha!==DEV_SHA)chrome.runtime.reload();}catch{}}\n'+
 'chrome.alarms.onAlarm.addListener(a=>{if(a.name==="ktw-dev-update")devCheck();});\n'+
 'async function devInit(){await chrome.alarms.create("ktw-dev-update",{periodInMinutes:1});}\n'+
 'chrome.runtime.onStartup.addListener(devInit);chrome.runtime.onInstalled.addListener(async()=>{await devInit();const {ktwDevSha}=await chrome.storage.local.get("ktwDevSha");await chrome.storage.local.set({ktwDevSha:DEV_SHA});if(DEV_REFRESH&&ktwDevSha&&ktwDevSha!==DEV_SHA){const tabs=await chrome.tabs.query({url:["https://kick.com/*","https://www.kick.com/*","https://www.twitch.tv/*"]});for(const t of tabs){if(t.id!=null)chrome.tabs.reload(t.id).catch(()=>{});}}});devInit().catch(()=>{});\n';
}
async function check(){
 const runs=JSON.parse(await gh(['run','list','--repo',REPO,'--workflow','build-chrome.yml','--branch','main','--status','success','--limit','10','--json','databaseId,headSha,number,conclusion,headBranch']));
 const run=runs.filter(x=>x.conclusion==='success'&&x.headBranch==='main'&&/^[a-f0-9]{40}$/.test(x.headSha)&&Number.isSafeInteger(x.number)&&Number.isSafeInteger(x.databaseId)).sort((a,b)=>b.number-a.number)[0];
 if(!run){console.log('No successful builds yet.');return;}
 if(installed&&run.number<=installed.number)return;
 await rm(DL,{recursive:true,force:true});await rm(STAGE,{recursive:true,force:true});await mkdir(DL,{recursive:true});await mkdir(STAGE,{recursive:true});
 await gh(['run','download',String(run.databaseId),'--repo',REPO,'--name','chrome-extension-test-package','--dir',DL]);
 const zips=(await readdir(DL)).filter(x=>/^kick-twitch-chat-plus-[0-9.]+\.zip$/.test(x));if(zips.length!==1)throw Error('Unexpected build artifact.');
 const archive=join(DL,zips[0]);
 // Validate the archive names and reject paths outside the browser package before extracting.
 const {stdout}=await exec('tar.exe',['-tf',archive],{timeout:30000,windowsHide:true});
 const paths=stdout.trim().split(/\r?\n/);
 if(!paths.length||paths.some(p=>!(/^(manifest\.json|ktw2-options\.(html|css|js)|(?:src|popup|icons)\/[a-zA-Z0-9_.-]+)$/.test(p))||p.includes('..')))throw Error('Unexpected path in build artifact.');
 const {stdout:details}=await exec('tar.exe',['-tvf',archive],{timeout:30000,windowsHide:true});
 if(details.split(/\r?\n/).some(line=>line&&/^[lh]/.test(line)))throw Error('Links are not allowed in build artifact.');
 await exec('tar.exe',['-xf',archive,'-C',STAGE],{timeout:30000,windowsHide:true});
 const m=JSON.parse(await readFile(join(STAGE,'manifest.json'),'utf8'));
 if(m.manifest_version!==3||m.name!=='Kick + Twitch Chat Plus'||m.update_url||m.key||!m.background?.service_worker||m.background.service_worker!=='src/background.js')throw Error('Unexpected manifest; review the build manually.');
 if((m.permissions||[]).some(p=>!allowedPermissions.has(p))||(m.host_permissions||[]).some(p=>!allowedHosts.has(p))||(m.optional_permissions||[]).length||(m.optional_host_permissions||[]).length)throw Error('New permissions detected. Review them before updating the dev updater.');
 const matches=(m.content_scripts||[]).flatMap(s=>s.matches||[]);
 if(matches.some(p=>!['https://kick.com/*','https://www.kick.com/*','https://www.twitch.tv/*'].includes(p)))throw Error('New content-script scope detected; manual review required.');
 m.permissions=[...new Set([...(m.permissions||[]),'alarms'])];m.host_permissions=[...new Set([...(m.host_permissions||[]),'http://127.0.0.1:'+PORT+'/*','https://www.twitch.tv/*','https://www.kick.com/*'])];
 m.name+=' (Dev)';m.description='Private development installation. Updates from successful GitHub builds.';
 await writeFile(join(STAGE,'manifest.json'),JSON.stringify(m,null,2)+'\n');
 const bg=join(STAGE,'src','background.js');await writeFile(bg,'importScripts("dev-update.js");\n'+await readFile(bg,'utf8'));
 await writeFile(join(STAGE,'src','dev-update.js'),worker(run.headSha,autoTabs));
 const revision={sha:run.headSha,number:run.number,version:m.version};
 await writeFile(join(STAGE,'dev-build.json'),JSON.stringify(revision));
 await rm(BACKUP,{recursive:true,force:true});
 const hadLive=existsSync(LIVE);if(hadLive)await rename(LIVE,BACKUP);
 try{await rename(STAGE,LIVE);}catch(e){if(hadLive&&!existsSync(LIVE))await rename(BACKUP,LIVE);throw e;}
 installed=revision;
 console.log('Installed dev build '+m.version+' (#'+run.number+').');
 console.log('Load this folder in Chrome once: '+LIVE);
}
console.log('Checking successful private GitHub builds every 60 seconds.');
console.log('Extension folder: '+LIVE);
console.log(autoTabs?'Kick/Twitch tabs will refresh automatically after updates.':'Refresh Kick/Twitch tabs when convenient after updates.');
for(;;){try{await check();}catch(e){console.error('Update skipped; keeping installed build:',e.message);}await new Promise(r=>setTimeout(r,60000));}
