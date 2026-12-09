// Account state and message requests remain in the extension worker.
(() => {
 const url='http://127.0.0.1:18743';
 async function bridge(action,key,m={}){
   const r=await fetch(url+'/'+action,{method:'POST',headers:{'Content-Type':'application/json','X-KTW-Key':key},body:JSON.stringify({platform:m.platform,channel:m.channel,text:m.text,replyId:m.replyId}),redirect:'error',signal:AbortSignal.timeout(action==='status'?3500:45000)});
   const j=await r.json();if(!r.ok)throw Object.assign(Error(j.error||'Bridge HTTP '+r.status),{status:r.status});return j;
 }
 chrome.runtime.onMessage.addListener((m,s,reply)=>{
  if(typeof m?.type!=='string'||!m.type.startsWith('ktw2:'))return;
  const action=m.type.slice(5),options=s.url===chrome.runtime.getURL('ktw2-options.html');
  let stream=false;try{const u=new URL(s.url);stream=s.frameId===0&&['https://kick.com','https://www.kick.com','https://www.twitch.tv'].includes(u.origin);}catch{}
  if(!options&&!stream)return;
  (async()=>{
   if(action==='open-options'){if(!stream)throw Error('Action not allowed');await chrome.runtime.openOptionsPage();return {ok:true};}
   if(action==='configure-twitch'){if(!options)throw Error('Action not allowed');return KTWDirect.configure(m.clientId);}
   if(action==='login'&&m.platform==='twitch'&&m.mode!=='companion'){if(!options)throw Error('Action not allowed');return KTWDirect.login();}
   if(action==='logout'&&m.platform==='twitch'&&m.mode!=='companion'){if(!options)throw Error('Action not allowed');return KTWDirect.logout();}
   if(action==='pair'){if(!options||!(/^[a-f0-9]{64}$/.test(m.key)))throw Error('Enter the 64-character key from your companion terminal.');try{await bridge('status',m.key);}catch(e){throw Error(e.status===403?'That key is invalid or expired. Copy the current key from the terminal.':'Cannot reach the local companion. Start it first.');}await chrome.storage.session.set({ktw2Key:m.key});return {ok:true};}
   if(action==='unpair'){if(!options)throw Error('Action not allowed');await chrome.storage.session.remove('ktw2Key');return {ok:true};}
   if(!['status','login','logout','send','emotes'].includes(action)||(!options&&['login','logout'].includes(action))||(options&&['send','emotes'].includes(action)))throw Error('Action not allowed');
   const {ktw2Key}=await chrome.storage.session.get('ktw2Key');
   if(action==='status'){
     let direct={account:null,configured:false,redirect:''};try{direct=await KTWDirect.status();}catch{}
     let result={bridgeState:'unpaired',accounts:{}};
     if(ktw2Key){try{result={...await bridge('status',ktw2Key),bridgeState:'ready'};}catch(e){result.bridgeState=e.status===403?'invalid':'offline';}}
     return {...result,directTwitch:direct,accounts:{kick:result.accounts?.kick||null,twitch:direct.account||null}};
   }
   if(stream&&m.platform==='twitch'&&['send','emotes'].includes(action)){const direct=await KTWDirect.route(action,m);if(direct)return direct;throw Error('Connect Twitch in Accounts first.');}
   if(!ktw2Key)throw Error('Pair the local companion in Accounts first.');
   return await bridge(action,ktw2Key,m);
  })().then(reply,e=>reply({error:e.message||'Companion unavailable'}));return true;
 });
})();
