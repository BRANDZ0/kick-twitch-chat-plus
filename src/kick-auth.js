// Kick authorization: fixed publisher redirect, PKCE, server-side secret exchange.
(() => {
 const CLIENT='01M9E1D8H8WD59KKHQHVHENN01', STORE_ID='anhfaolnigjnmabfkjejpeppicjpobkp', HOST='https://kick-twitch-chat-auth.chatplus-connect.workers.dev', KEY='ktwKickSession';
 const scopes=['chat:write','channel:read','user:read'];
 const b64=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 const random=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
 const read=async()=> (await chrome.storage.session.get(KEY))[KEY];
 const clear=()=>chrome.storage.session.remove(KEY);
 let chain=Promise.resolve(),sending=false,lastSend=0;
 function serial(fn){const next=chain.catch(()=>{}).then(fn);chain=next;return next;}
 async function exchange(fields){
  const r=await fetch(HOST+'/token',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(fields),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000)});
  if(!r.ok){
   let diagnostic='';try{const e=await r.json();const known=['upstream_timeout','upstream_connection','upstream_redirect','upstream_http','upstream_challenge','invalid_client','invalid_grant','invalid_request','unauthorized_client','unsupported_grant_type','invalid_scope','server_error','temporarily_unavailable','access_denied','invalid_response_json','invalid_access_token','invalid_expiry','invalid_refresh_token'];if(known.includes(e?.code))diagnostic=' — '+e.code;if(Number.isInteger(e?.upstream_status)&&e.upstream_status>=100&&e.upstream_status<=599)diagnostic+=' (Kick HTTP '+e.upstream_status+')';}catch{}
   throw Object.assign(Error('Kick authorization service returned HTTP '+r.status+diagnostic+'.'),{status:r.status});
  }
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
 const PENDING='ktwKickPending',RESULT='ktwKickResult',RULE=28743,MAX_AGE=10*60*1000;
 const pending=async()=> (await chrome.storage.session.get(PENDING))[PENDING];
 const callback=()=>chrome.runtime.getURL('kick-callback.html');
 const redirect=()=>chrome.identity.getRedirectURL('kick');
 async function cleanup(){await chrome.declarativeNetRequest.updateSessionRules({removeRuleIds:[RULE]});await chrome.storage.session.remove(PENDING);}
 async function result(text,error=false){await chrome.storage.session.set({[RESULT]:{text,error}});}
 function callbackRule(tabId){
  const regex='^https://'+STORE_ID+'\\.chromiumapp\\.org/kick(?:\\?([^#]*))?$';
  return {id:RULE,priority:1,action:{type:'redirect',redirect:{regexSubstitution:callback()+'#\\1'}},condition:{regexFilter:regex,isUrlFilterCaseSensitive:true,tabIds:[tabId],resourceTypes:['main_frame'],requestMethods:['get']}};
 }
 async function login(){return serial(async()=>{
  if(chrome.runtime.id!==STORE_ID)throw Error('Kick authorization requires the official extension ID.');
  const prev=await pending();if(prev&&Date.now()-prev.started<MAX_AGE){try{await chrome.tabs.get(prev.tabId);await chrome.tabs.update(prev.tabId,{active:true});return {ok:true,pending:true};}catch{}}
  await cleanup();await chrome.storage.session.remove(RESULT);
  const state=random(),verifier=random(),challenge=b64(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
  const q=new URLSearchParams({client_id:CLIENT,response_type:'code',redirect_uri:redirect(),state,scope:scopes.join(' '),code_challenge:challenge,code_challenge_method:'S256'});
  const tab=await chrome.tabs.create({url:'about:blank',active:true});
  try{
   await chrome.storage.session.set({[PENDING]:{tabId:tab.id,state,verifier,started:Date.now()}});
   await chrome.declarativeNetRequest.updateSessionRules({removeRuleIds:[RULE],addRules:[callbackRule(tab.id)]});
   await chrome.tabs.update(tab.id,{url:'https://id.kick.com/oauth/authorize?'+q});
   return {ok:true,pending:true};
  }catch(e){await cleanup();await chrome.tabs.remove(tab.id).catch(()=>{});throw Error('Could not open Kick authorization tab.');}
 });}
 async function complete(query,sender){return serial(async()=>{
  let u;try{u=new URL(sender.url);}catch{throw Error('Invalid callback.');}
  const dest=new URL(callback()),p=await pending();
  if(sender.id!==chrome.runtime.id||sender.frameId!==0||u.origin!==dest.origin||u.pathname!==dest.pathname||!p||sender.tab?.id!==p.tabId)throw Error('No matching Kick authorization request.');
  if(Date.now()-p.started>MAX_AGE){await cleanup();await result('Kick authorization expired. Try again.',true);throw Error('Kick authorization expired. Try again.');}
  if(typeof query!=='string'||query.length>12000)throw Error('Invalid authorization response.');
  const q=new URLSearchParams(query);
  if(q.getAll('state').length!==1||q.get('state')!==p.state){await cleanup();await result('Invalid Kick authorization state. Try again.',true);throw Error('Invalid Kick authorization state. Try again.');}
  await cleanup(); // consume the pending request before exchanging the one-time code
  if(q.has('error')||q.getAll('code').length!==1||!q.get('code')){await result('Kick authorization was declined or cancelled.',true);throw Error('Kick authorization was declined or cancelled.');}
  try{
   let t;try{t=await exchange({grant_type:'authorization_code',code:q.get('code'),code_verifier:p.verifier});}catch(e){throw Error('Kick token exchange failed: '+e.message);}
   let s;try{s=await identify(t);}catch(e){throw Error('Kick account verification failed: '+e.message);}
   await chrome.storage.session.set({[KEY]:s});await result('Kick account connected.');return {ok:true};
  }catch(e){await result(e.message,true);throw e;}
 });}
 chrome.runtime.onMessage.addListener((m,s,reply)=>{if(m?.type!=='ktw-kick-callback')return;complete(m.query,s).then(reply,e=>reply({error:e.message}));return true;});
 chrome.tabs.onRemoved.addListener(tabId=>{serial(async()=>{const p=await pending();if(p?.tabId===tabId){await cleanup();await result('Kick authorization tab closed.',true);}}).catch(()=>{});});
 async function authStatus(){return serial(async()=>{const p=await pending();if(p&&Date.now()-p.started>MAX_AGE){await cleanup();await result('Kick authorization expired. Try again.',true);return {pending:false,message:'Kick authorization expired. Try again.',error:true};}const r=(await chrome.storage.session.get(RESULT))[RESULT];return {pending:!!p,message:r?.text||'',error:!!r?.error};});}
 async function send(m){if(sending||Date.now()-lastSend<1600)throw Error('Wait before sending again.');if(typeof m.channel!=='string'||!/^[a-z0-9_-]{2,50}$/i.test(m.channel))throw Error('Invalid Kick channel.');
 if(typeof m.text!=='string'||!m.text.trim()||/[\r\n\x00]/.test(m.text)||[...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(m.text)].length>500||new TextEncoder().encode(m.text).length>2048)throw Error('Invalid Kick message.');
 if(m.replyId!=null&&(typeof m.replyId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(m.replyId)))throw Error('Invalid reply ID.');
 sending=true;try{const s=await current();if(!s)throw Error('Connect Kick first.');const data=await api(s,'channels?slug='+encodeURIComponent(m.channel)),row=data.data?.[0],id=Number(row?.broadcaster_user_id);
 if(!row||String(row.slug).toLowerCase()!==m.channel.toLowerCase()||!Number.isSafeInteger(id)||id<=0)throw Error('Kick channel not found.');
 lastSend=Date.now();const r=await api(s,'chat',{broadcaster_user_id:id,content:m.text,type:'user',...(m.replyId?{reply_to_message_id:m.replyId}:{})});if(!r.data?.is_sent)throw Error('Kick did not confirm the message.');return {ok:true,messageId:r.data.message_id};
 }catch(e){if(e.status===401)await serial(clear);throw e;}finally{sending=false;}}
 globalThis.KTWKick={login,send,async status(){const s=await current();return {account:s?.name||null,configured:chrome.runtime.id===STORE_ID,...await authStatus()};},async logout(){return serial(async()=>{await cleanup();await chrome.storage.session.remove(RESULT);await clear();return {ok:true};});}};
})();
