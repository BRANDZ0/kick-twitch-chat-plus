// Kick authorization: fixed publisher redirect, PKCE, server-side secret exchange.
(() => {
 const CLIENT='01M9E1D8H8WD59KKHQVHENN01', STORE_ID='anhfaolnigjnmabfkjejpeppicjpobkp', HOST='https://kick-twitch-chat-auth.chatplus-connect.workers.dev', KEY='ktwKickSession';
 const scopes=['chat:write','channel:read','user:read'];
 const b64=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 const random=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
 const read=async()=> (await chrome.storage.session.get(KEY))[KEY];
 const clear=()=>chrome.storage.session.remove(KEY);
 let chain=Promise.resolve(),busy=false,epoch=0,sending=false,lastSend=0;
 function serial(fn){const next=chain.catch(()=>{}).then(fn);chain=next;return next;}
 async function exchange(fields){
  const r=await fetch(HOST+'/token',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(fields),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000)});
  if(!r.ok)throw Object.assign(Error('Kick authorization service returned HTTP '+r.status+'.'),{status:r.status});
  const t=await r.json(),n=Number(t.expires_in);
  if(typeof t.access_token!=='string'||typeof t.refresh_token!=='string'||!Number.isFinite(n)||n<=0)throw Error('Invalid Kick token response.');
  return {token:t.access_token,refresh:t.refresh_token,expires:Date.now()+n*1000};
 }
 async function api(s,path,body){
  const r=await fetch('https://api.kick.com/public/v1/'+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+s.token,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),redirect:'error',signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Object.assign(Error('Kick API HTTP '+r.status),{status:r.status});
  return r.json();
 }
 async function identify(s){const r=await api(s,'users'),u=r.data?.[0];if(!Number.isSafeInteger(Number(u?.user_id))||!u?.user_id||typeof (u.name||u.username)!=='string')throw Error('Kick account identity unavailable.');return {...s,id:String(u.user_id),name:u.name||u.username};}
 async function current(){return serial(async()=>{let s=await read();if(!s)return null;if(s.expires<=Date.now()+60000){try{const t=await exchange({grant_type:'refresh_token',refresh_token:s.refresh});const next=await identify(t);if(next.id!==s.id){await clear();throw Error('Kick account changed; reconnect.');}s=next;await chrome.storage.session.set({[KEY]:s});}catch(e){if([400,401,403].includes(e.status)){await clear();return null;}throw e;}}return s;});}
 async function login(){
  if(chrome.runtime.id!==STORE_ID)throw Error('Kick authorization requires the Chrome Web Store extension ID. Use a development build with the official public manifest key.');
  if(busy)throw Error('Authorization already open.');busy=true;const gen=++epoch;
  try{
   const redirect=chrome.identity.getRedirectURL('kick'),state=random(),verifier=random(),challenge=b64(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
   const q=new URLSearchParams({client_id:CLIENT,response_type:'code',redirect_uri:redirect,state,scope:scopes.join(' '),code_challenge:challenge,code_challenge_method:'S256'});
   const result=await chrome.identity.launchWebAuthFlow({url:'https://id.kick.com/oauth/authorize?'+q,interactive:true});
   if(!result)throw Error('Authorization cancelled.');
   const u=new URL(result),expected=new URL(redirect);
   if(u.origin!==expected.origin||u.pathname!==expected.pathname||u.searchParams.get('state')!==state)throw Error('Invalid authorization response.');
   const code=u.searchParams.get('code');if(!code)throw Error('Kick authorization not granted.');
   return await serial(async()=>{if(gen!==epoch)throw Error('Authorization cancelled.');const s=await identify(await exchange({grant_type:'authorization_code',code,code_verifier:verifier}));if(gen!==epoch)throw Error('Authorization cancelled.');await chrome.storage.session.set({[KEY]:s});return {ok:true};});
  }finally{busy=false;}
 }
 async function send(m){if(sending||Date.now()-lastSend<1600)throw Error('Wait before sending again.');if(typeof m.channel!=='string'||!/^[a-z0-9_-]{2,50}$/i.test(m.channel))throw Error('Invalid Kick channel.');
 if(typeof m.text!=='string'||!m.text.trim()||/[\r\n\x00]/.test(m.text)||[...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(m.text)].length>500||new TextEncoder().encode(m.text).length>2048)throw Error('Invalid Kick message.');
 if(m.replyId!=null&&(typeof m.replyId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(m.replyId)))throw Error('Invalid reply ID.');
 sending=true;try{const s=await current();if(!s)throw Error('Connect Kick first.');const data=await api(s,'channels?slug='+encodeURIComponent(m.channel)),row=data.data?.[0],id=Number(row?.broadcaster_user_id);
 if(!row||String(row.slug).toLowerCase()!==m.channel.toLowerCase()||!Number.isSafeInteger(id)||id<=0)throw Error('Kick channel not found.');
 lastSend=Date.now();const r=await api(s,'chat',{broadcaster_user_id:id,content:m.text,type:'user',...(m.replyId?{reply_to_message_id:m.replyId}:{})});if(!r.data?.is_sent)throw Error('Kick did not confirm the message.');return {ok:true,messageId:r.data.message_id};
 }catch(e){if(e.status===401)await serial(clear);throw e;}finally{sending=false;}}
 globalThis.KTWKick={login,send,async status(){const s=await current();return {account:s?.name||null,configured:chrome.runtime.id===STORE_ID};},async logout(){epoch++;return serial(async()=>{await clear();return {ok:true};});}};
})();
