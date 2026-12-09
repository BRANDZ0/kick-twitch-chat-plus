// Runs in the extension's service worker. Never returns credentials to a web page.
(() => {
 const url='http://127.0.0.1:18743';
 chrome.runtime.onMessage.addListener((m,s,reply)=>{
  if(typeof m?.type!=='string'||!m.type.startsWith('ktw2:'))return;
  const action=m.type.slice(5); const options=s.url===chrome.runtime.getURL('ktw2-options.html');
  let stream=false;try{const u=new URL(s.url);stream=s.frameId===0&&['https://kick.com','https://www.kick.com','https://www.twitch.tv'].includes(u.origin);}catch{}
  if(!options&&!stream)return;
  (async()=>{
    if(action==='open-options'){if(!stream)throw Error('Action not allowed');await chrome.runtime.openOptionsPage();return {ok:true};}
    if(action==='pair'){if(!options||!(/^[a-f0-9]{64}$/.test(m.key)))throw Error('Invalid pairing key');await chrome.storage.session.set({ktw2Key:m.key});return {ok:true};}
    if(!['status','login','logout','send','emotes'].includes(action)||(!options&&['login','logout'].includes(action))||(options&&['send','emotes'].includes(action)))throw Error('Action not allowed');
    const {ktw2Key}=await chrome.storage.session.get('ktw2Key');if(!ktw2Key)throw Error('Pair the local bridge in extension options first.');
    const r=await fetch(`${url}/${action}`,{method:'POST',headers:{'Content-Type':'application/json','X-KTW-Key':ktw2Key},body:JSON.stringify({platform:m.platform,channel:m.channel,text:m.text,replyId:m.replyId}),redirect:'error',signal:AbortSignal.timeout(45000)});const j=await r.json();if(!r.ok)throw Error(j.error||`Bridge HTTP ${r.status}`);return j;
  })().then(reply,e=>reply({error:e.message||'Bridge unavailable'}));return true;
 });
})();
