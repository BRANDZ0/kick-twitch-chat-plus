const $=s=>document.querySelector(s);
const status=$('#status'), key=$('#key'), buttons=[...document.querySelectorAll('button')];let state='checking',busy=false,revision=0,authPending=null,pendingAt=0;
const descriptions={
 checking:['Checking…','Looking for the local companion.'],
 unpaired:['Not paired','Start the companion and paste its temporary pairing key.'],
 offline:['Companion offline','The companion is not reachable. Start Node and refresh. If you restarted it, use the new pairing key.'],
 invalid:['Pair again','The saved pairing key is no longer valid. Paste the current key from the companion terminal.'],
 ready:['Paired','Local companion verified. You can connect your platform accounts below.']
};
async function call(action,data={}){const r=await chrome.runtime.sendMessage({type:'ktw2:'+action,...data});if(!r||r.error)throw Error(r?.error||'Companion unavailable');return r;}
function note(t,error=false){status.textContent=t;status.dataset.error=String(error);}
function render(r){state=r.bridgeState||'ready';const [label,detail]=descriptions[state]||descriptions.offline;$('#bridge-state').textContent=label;$('#bridge-state').dataset.state=state;$('#bridge-detail').textContent=detail;$('#pair-form').hidden=state==='ready';$('#unpair').hidden=!['ready','invalid','offline'].includes(state);$('#pair').disabled=busy||key.value.trim().length!==64;$('#refresh').disabled=busy;
 for(const p of ['twitch','kick']){const account=r.accounts?.[p],configured=r.configured?.[p]!==false;const log=document.querySelector('[data-action=login][data-platform='+p+']'),out=document.querySelector('[data-action=logout][data-platform='+p+']');$('#'+p+'-state').textContent=state!=='ready'?'Pair companion first':account?'Connected as '+account:!configured?'Developer app not configured':authPending===p?'Authorization pending…':'Not connected';log.hidden=!!account;log.disabled=busy||state!=='ready'||!configured||authPending===p;out.hidden=!account;out.disabled=busy||state!=='ready';if(account&&authPending===p){authPending=null;note('Account connected successfully.');}}
}
async function refresh(){const r=++revision;try{const data=await call('status');if(r!==revision)return;if(authPending&&Date.now()-pendingAt>600000){authPending=null;note('Authorization expired. Connect again.',true);}render(data);}catch(e){if(r!==revision)return;render({bridgeState:'offline',accounts:{}});note(e.message,true);}}
async function perform(fn){if(busy)return;busy=true;revision++;buttons.forEach(b=>b.disabled=true);try{await fn();}catch(e){note(e.message,true);}finally{busy=false;await refresh();}}
key.addEventListener('input',()=>{$('#pair').disabled=busy||!(/^[a-f0-9]{64}$/.test(key.value.trim()));});
$('#pair').onclick=()=>perform(async()=>{await call('pair',{key:key.value.trim()});key.value='';note('Companion paired successfully.');});
$('#unpair').onclick=()=>perform(async()=>{await call('unpair');authPending=null;note('Pairing forgotten.');});
$('#refresh').onclick=()=>{if(authPending){authPending=null;}refresh();};
for(const b of document.querySelectorAll('[data-action]'))b.onclick=()=>perform(async()=>{const p=b.dataset.platform,r=await call(b.dataset.action,{platform:p});if(r.url){const u=new URL(r.url);if(!['https://id.twitch.tv','https://id.kick.com'].includes(u.origin))throw Error('Unexpected authorization destination');await chrome.tabs.create({url:r.url});authPending=p;pendingAt=Date.now();note('Complete authorization in the new tab. This page will refresh automatically.');}else{authPending=null;note('Account disconnected.');}});
window.addEventListener('focus',()=>{if(!busy)refresh();});document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!busy)refresh();});setInterval(()=>{if(!document.hidden&&!busy&&authPending)refresh();},3000);refresh();
