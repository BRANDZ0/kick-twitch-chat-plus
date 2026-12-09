// Callback is local to the extension. No remote scripts or credential display.
(async()=>{
 const status=document.querySelector('#status'),query=location.hash.slice(1);
 history.replaceState(null,'',location.pathname);
 try{const r=await chrome.runtime.sendMessage({type:'ktw-kick-callback',query});if(!r||r.error)throw Error(r?.error||'Authorization unavailable.');status.textContent='Kick connected successfully. You can close this tab.';}catch(e){status.textContent=e.message||'Kick authorization failed. Return to Accounts and try again.';}
})();
