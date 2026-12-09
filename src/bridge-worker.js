// Only the extension account page can authorize; top-level stream content can send.
(() => {
 chrome.runtime.onMessage.addListener((m,s,reply)=>{
  if(typeof m?.type!=='string'||!m.type.startsWith('ktw2:'))return;
  const action=m.type.slice(5),options=s.url===chrome.runtime.getURL('ktw2-options.html');
  let stream=false;try{stream=s.frameId===0&&['https://kick.com','https://www.kick.com','https://www.twitch.tv'].includes(new URL(s.url).origin);}catch{}
  if(!options&&!stream)return;
  (async()=>{
   if(action==='open-options'&&stream){await chrome.runtime.openOptionsPage();return {ok:true};}
   if(action==='status'){
    const [t,k]=await Promise.allSettled([KTWDirect.status(),KTWKick.status()]);
    const twitch=t.status==='fulfilled'?t.value:{account:null,configured:true},kick=k.status==='fulfilled'?k.value:{account:null,configured:chrome.runtime.id==='anhfaolnigjnmabfkjejpeppicjpobkp'};
    return {accounts:{twitch:twitch.account,kick:kick.account},configured:{twitch:twitch.configured,kick:kick.configured},errors:{twitch:t.status==='rejected',kick:k.status==='rejected'},kickAuth:{pending:!!kick.pending,message:kick.message||'',error:!!kick.error}};
   }
   if(!['kick','twitch'].includes(m.platform))throw Error('Invalid platform.');
   const api=m.platform==='twitch'?KTWDirect:KTWKick;
   if(options&&['login','logout'].includes(action))return api[action]();
   if(stream&&action==='send'){if(m.platform==='kick')return KTWKick.send(m);const r=await KTWDirect.route(action,m);if(!r)throw Error('Connect Twitch first.');return r;}
   if(stream&&action==='emotes'&&m.platform==='twitch'){const r=await KTWDirect.route(action,m);if(!r)throw Error('Connect Twitch first.');return r;}
   throw Error('Action not allowed.');
  })().then(reply,e=>reply({error:e.message||'Account connection unavailable'}));return true;
 });
})();
