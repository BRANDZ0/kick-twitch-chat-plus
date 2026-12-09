const status=document.querySelector('#status');
async function call(action,data={}){const r=await chrome.runtime.sendMessage({type:'ktw2:'+action,...data});if(!r||r.error)throw Error(r?.error||'Bridge unavailable');return r;}
async function refresh(){try{const r=await call('status');status.textContent=['twitch','kick'].map(p=>`${p}: ${r.accounts[p]||'Not connected'}`).join('\n');}catch(e){status.textContent=e.message;}}
document.querySelector('#pair').onclick=async()=>{try{await call('pair',{key:document.querySelector('#key').value.trim()});document.querySelector('#key').value='';await refresh();}catch(e){status.textContent=e.message;}};
document.querySelector('#refresh').onclick=refresh;
for(const b of document.querySelectorAll('[data-action]'))b.onclick=async()=>{try{const r=await call(b.dataset.action,{platform:b.dataset.platform});if(r.url){const u=new URL(r.url);if(!['https://id.twitch.tv','https://id.kick.com'].includes(u.origin))throw Error('Unexpected login destination');await chrome.tabs.create({url:r.url});status.textContent='Complete authorization in the new tab, then refresh.';}else await refresh();}catch(e){status.textContent=e.message;}};refresh();
