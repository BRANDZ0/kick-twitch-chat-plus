// Installed after chat-pane.js and before the two page orchestrators.
(() => {
 const KTW=window.KTW, proto=KTW.ChatPane.prototype;
 const nativePlatform=location.hostname.endsWith('kick.com')?'kick':'twitch';
 const title=p=>p==='kick'?'Kick':'Twitch';
 const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e;};
 const button=(text,fn)=>{const b=el('button',text);b.type='button';b.addEventListener('click',e=>{if(e.isTrusted)fn(e);});return b;};
 async function call(action,data={}){const r=await chrome.runtime.sendMessage({type:'ktw2:'+action,...data});if(!r||r.error)throw Error(r?.error||'Local bridge unavailable');return r;}
 const validId=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
 const rowBuilder=KTW.buildMessageRow;
 KTW.buildMessageRow=function(msg,settings){const row=rowBuilder(msg,settings);if(validId(msg.id)){const b=button('↩',()=>{const pane=row.closest('#ktw-pane');if(pane?.__ktw2) pane.__ktw2.reply(msg);});b.className='ktw2-reply-button';b.title=`Reply on ${title(msg.src)} to ${msg.user.name}`;b.setAttribute('aria-label',b.title);row.append(b);}return row;};
 const build=proto.build;
 proto.build=function(){const root=build.call(this),pane=this;let target=nativePlatform,channels={},reply=null,accounts={},bridgeState='checking',busy=false,revision=0,accountRevision=0,emoteRevision=0,expanded=false,collapsed=true,accountTimer=null,suppressed=new Set(),disposed=false,nativeLayout=null;const drafts={kick:'',twitch:''};const selectedKick=new Map(),quick=el('div',null,'ktw2-quick-emotes'),quickLogic=KTW.quickEmotes;let lastEmoteLoad=0,lastSevenMap=null,entries=[],entriesPlatform=null,entriesChannel=null,quickHistory=[],quickScope='',quickRevision=0,loadingKey='',loadedKey='',saveChain=Promise.resolve(),accountKey='';quick.hidden=true;quick.setAttribute('aria-label','Frequently used emotes — click to send immediately');
  const form=el('form',null,'ktw2-composer'),input=el('textarea'),context=el('div',null,'ktw2-context'),status=el('div',null,'ktw2-status'),picker=el('div',null,'ktw2-picker'),search=el('input'),grid=el('div',null,'ktw2-emotes');
  input.rows=1;input.maxLength=2048;input.setAttribute('aria-label','Merged chat message');search.placeholder='Search emotes';search.setAttribute('aria-label','Search emotes');picker.hidden=true;picker.append(search,grid);
  context.hidden=true;status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const send=el('button','Send');send.type='submit';const cancel=button('×',()=>{if(busy)return;reply=null;if(target===nativePlatform){choose(nativePlatform,true);return;}update();});cancel.title='Cancel reply';cancel.setAttribute('aria-label','Cancel reply');const emoteButton=button('☺',()=>{if(busy)return;picker.hidden=!picker.hidden;emoteButton.setAttribute('aria-expanded',String(!picker.hidden));if(!picker.hidden)loadEmotes();});emoteButton.className='ktw2-emote-toggle';emoteButton.title='Open emote picker';emoteButton.setAttribute('aria-label','Toggle emote picker');emoteButton.setAttribute('aria-expanded','false');const accountsButton=button('Accounts',()=>{chrome.runtime.sendMessage({type:'ktw2:open-options'}).catch(()=>{});});accountsButton.title='Open extension account settings';const refresh=button('Refresh',()=>refreshAccounts());refresh.title='Refresh account connection';
  const editor=el('div',null,'ktw2-editor');
  const collapse=button('⌄',()=>setCollapsed(!collapsed));collapse.className='ktw2-collapse';collapse.setAttribute('aria-controls','ktw2-composer-body');
  const body=el('div',null,'ktw2-composer-body');body.id='ktw2-composer-body';
  const ui=KTW.composerUI,footer=root.querySelector('.ktw-bar'),platformButtons={};
  const kickStatus=footer.querySelector('.ktw-status[data-who="kick"]'),twitchStatus=footer.querySelector('.ktw-status[data-who="twitch"]');
  const kickLabel=el('span','Kick','ktw2-native-label');kickStatus.replaceChildren(kickStatus.querySelector('.ktw-dot'),kickLabel);
  for(const [name,node] of [['kick',kickStatus],['twitch',twitchStatus]]){const b=button(title(name),()=>{const next=ui.selectDestination({platform:name,nativePlatform,busy,reply,nativeMode:pane.native});if(!next)return;choose(next.target,next.collapsed);if(!collapsed&&!editor.hidden)input.focus({preventScroll:true});});b.className='ktw2-destination';b.dataset.platform=name;b.setAttribute('aria-label','Send to '+title(name));platformButtons[name]=b;node.append(b);}
  const quickConnect=button('Connect',()=>chrome.runtime.sendMessage({type:'ktw2:open-options'}).catch(()=>{}));quickConnect.className='ktw2-quick-connect';quickConnect.title='Connect Kick and Twitch accounts';quickConnect.hidden=true;footer.insertBefore(quickConnect,footer.querySelector('.ktw-settings-btn'));footer.append(collapse);
  const accountGroup=el('div',null,'ktw-menu-group ktw2-account-menu'),accountInfo=el('div',null,'ktw2-account-info'),connectInline=button('Connect account',()=>chrome.runtime.sendMessage({type:'ktw2:open-options'}).catch(()=>{}));accountGroup.append(accountInfo,accountsButton,refresh);pane.menu.append(accountGroup);connectInline.className='ktw2-connect-inline';connectInline.hidden=true;
  function setCollapsed(value){if(busy)return;collapsed=Boolean(value);if(collapsed){reply=null;expanded=false;picker.hidden=true;emoteRevision++;loadingKey='';if(target!==nativePlatform){choose(nativePlatform,true);if(pane.following)pane.scrollToBottom(false);return;}}else{expanded=true;loadedKey='';}update();if(pane.following)pane.scrollToBottom(false);}
  const labels={checking:'Checking accounts…',unpaired:'Connect accounts to send across platforms.',offline:'Connect a platform account to send messages.',invalid:'Reconnect your account in Accounts.',ready:''};
  function restoreNative(){suppressed=KTW.chatDock.applySuppression(root,[]);}
  function syncNative(){
   // Never append to a fixed-height native column: it can clip the footer and interfere with scrolling.
   if(!root.isConnected||pane.native||root.hidden||collapsed||editor.hidden||!accounts[target]||!channels[target]){restoreNative();nativeLayout=null;return;}
   const host=pane.host;
   if(!host?.isConnected){restoreNative();nativeLayout=null;return;}
   const found=KTW.chatDock.locate(host,nativePlatform,nativeLayout);
   if(!found){restoreNative();nativeLayout=null;return;}
   if(nativeLayout&&nativeLayout.scope!==found.scope)restoreNative();
   nativeLayout=found;
   const next=KTW.chatDock.suppression(found,suppressed,target!==nativePlatform);
   suppressed=KTW.chatDock.applySuppression(root,next);
   pane.syncViewport();
  }
  function update(){const p=target,connected=Boolean(accounts[p]),v=ui.view({collapsed,expanded,reply,connected,nativeMode:pane.native,busy});quickConnect.hidden=pane.native||bridgeState==='checking'||Boolean(accounts.kick&&accounts.twitch);quickConnect.title='Connect '+['kick','twitch'].filter(k=>!accounts[k]).map(title).join(' and ');quickConnect.setAttribute('aria-label',quickConnect.title);accountInfo.textContent=['kick','twitch'].map(k=>title(k)+': '+(accounts[k]||'Not connected')).join(' · ');accountsButton.textContent='Accounts';accountsButton.disabled=busy;refresh.disabled=busy;connectInline.hidden=connected||!v.showBody;emoteButton.setAttribute('aria-expanded',String(!picker.hidden));for(const [name,b] of Object.entries(platformButtons)){b.disabled=v.destinationLocked;b.setAttribute('aria-pressed',String(name===p));const label='Send to '+title(name)+(channels[name]?' #'+channels[name]:' (no linked channel)');b.title=label;}footer.dataset.target=p;footer.classList.toggle('ktw2-reply-locked',Boolean(reply));cancel.disabled=busy;collapse.disabled=busy;input.disabled=busy;for(const b of quick.querySelectorAll('button'))b.disabled=busy;for(const b of grid.querySelectorAll('button'))b.disabled=busy;send.disabled=busy||Boolean(reply?.invalid)||!channels[p]||!connected||!input.value.trim();emoteButton.disabled=busy||!connected;send.textContent='Send';send.title='Send to '+title(p);input.placeholder='Message #'+(channels[p]||'unmapped')+' on '+title(p);context.replaceChildren();context.hidden=!reply;if(reply){context.append(el('span',reply.invalid?'Original message removed. Cancel reply or select another.':'Replying to @'+reply.user+' on '+title(p)+': '+reply.preview),cancel);}editor.hidden=!v.showEditor;status.dataset.platform=p;form.dataset.platform=p;status.hidden=!status.textContent||status.dataset.kind==='quiet';body.hidden=!v.showBody;form.hidden=!v.showBody;form.classList.toggle('ktw2-collapsed',collapsed);collapse.textContent=collapsed?'⌃':'⌄';collapse.title=collapsed?'Expand cross-platform chat controls':'Minimize cross-platform chat controls';collapse.setAttribute('aria-label',collapse.title);collapse.setAttribute('aria-expanded',String(!collapsed));syncNative();syncQuick();if(!editor.hidden)sizeInput();}
  function note(t,kind='info'){status.textContent=t;status.dataset.kind=kind;status.hidden=!t||kind==='quiet';}
  function accountNote(){return accounts[target]?'Connected as '+accounts[target]:'Connect '+title(target)+' for cross-platform sending. Native chat works normally.';}
  async function refreshAccounts(){if(disposed||!root.isConnected)return;const r=++accountRevision;try{const a=await call('status');if(r!==accountRevision||!root.isConnected||disposed)return;accounts=a.accounts||{};const nextAccountKey=accounts[target]||'';if(nextAccountKey!==accountKey){accountKey=nextAccountKey;loadedKey='';loadingKey='';emoteRevision++;}bridgeState=a.bridgeState||'ready';if(!busy)note(accountNote(),accounts[target]?'quiet':'info');}catch(e){if(r!==accountRevision||disposed)return;accounts={};bridgeState='offline';if(!busy)note('Open Accounts to connect for sending.');}update();}
  function choose(p,nextCollapsed=collapsed){if(busy||!['kick','twitch'].includes(p))return;collapsed=nextCollapsed;drafts[target]=input.value;target=p;input.value=drafts[p];reply=null;selectedKick.clear();expanded=!nextCollapsed;picker.hidden=true;search.value='';emoteRevision++;resetEmotes();accountKey=accounts[target]||'';note(accountNote(),accounts[target]?'quiet':'info');update();}
  function sizeInput(){input.style.height='auto';input.style.height=Math.min(78,Math.max(34,input.scrollHeight+2))+'px';}
  input.addEventListener('input',()=>{sizeInput();drafts[target]=input.value;send.disabled=busy||Boolean(reply?.invalid)||!accounts[target]||!input.value.trim()||!channels[target];});
  input.addEventListener('keydown',e=>{if(e.isTrusted&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();sendMessage();}});
  function insert(text){const start=input.selectionStart,end=input.selectionEnd;const before=input.value.slice(0,start),after=input.value.slice(end);const left=before&&!/\s$/.test(before)?' ':'';const right=after&&!/^\s/.test(after)?' ':' ';input.setRangeText(left+text+right,start,end,'end');drafts[target]=input.value;update();input.focus({preventScroll:true});}
  function emoteButtonFor(e,instant=false){const p=target,channel=channels[p],rev=revision;const b=button('',()=>{if(busy||disposed||rev!==revision||target!==p||channels[p]!==channel||!accounts[p]||entriesPlatform!==p||entriesChannel!==channel||!entries.some(v=>quickLogic.key(v)===quickLogic.key(e)))return;if(instant){sendMessage(e);return;}if(e.type==='kick')selectedKick.set(e.name,e.id);insert(e.name);});b.disabled=busy;b.title=(instant?'Send '+e.name+' immediately to '+title(p):'Insert '+e.name)+(e.type==='kick'?' (availability not guaranteed)':'');b.setAttribute('aria-label',b.title);const img=el('img');img.alt=e.name;img.loading='lazy';img.referrerPolicy='no-referrer';img.src=e.type==='kick'?`https://files.kick.com/emotes/${encodeURIComponent(e.id)}/fullsize`:e.type==='twitch'?`https://static-cdn.jtvnw.net/emoticons/v2/${encodeURIComponent(e.id)}/default/dark/2.0`:`https://cdn.7tv.app/emote/${encodeURIComponent(e.id)}/2x.webp`;img.addEventListener('error',()=>{b.remove();if(!quick.children.length)quick.hidden=true;},{once:true});b.append(img);return b;}
  function renderEmotes(){grid.replaceChildren();if(entriesPlatform!==target||entriesChannel!==channels[target])return;const q=search.value.toLowerCase();for(const e of entries.filter(x=>x.name.toLowerCase().includes(q)).slice(0,150))grid.append(emoteButtonFor(e));}
  function renderQuick(){quick.replaceChildren();if(editor.hidden||collapsed||pane.native||entriesPlatform!==target||entriesChannel!==channels[target]){quick.hidden=true;return;}for(const e of quickLogic.rank(entries,quickHistory,target,8))quick.append(emoteButtonFor(e,true));quick.hidden=!quick.children.length;}
  function resetEmotes(){entries=[];entriesPlatform=null;entriesChannel=null;quickHistory=[];quickScope='';loadingKey='';loadedKey='';quickRevision++;grid.replaceChildren();quick.replaceChildren();quick.hidden=true;}
  function syncQuick(){
   if(disposed||editor.hidden||collapsed||pane.native||!channels[target]||!accounts[target]){quick.hidden=true;return;}
   const key=quickLogic.scope(target,channels[target]);
   if(quickScope!==key){quickScope=key;quickHistory=[];const rev=++quickRevision;chrome.storage.local.get(key).then(s=>{if(!disposed&&quickRevision===rev&&quickScope===key){quickHistory=Array.isArray(s[key])?s[key]:[];renderQuick();}}).catch(()=>{});}
   if(loadingKey!==key&&(loadedKey!==key||lastSevenMap!==KTW.sevenTVMaps?.[target]||Date.now()-lastEmoteLoad>60000)){loadEmotes();return;}
   if(quick.hidden&&entries.length)renderQuick();
  }
  search.addEventListener('input',renderEmotes);
  async function loadEmotes(){const p=target,r=++emoteRevision,channel=channels[p],key=quickLogic.scope(p,channel);if(!channel||!accounts[p])return;loadingKey=key;lastEmoteLoad=Date.now();lastSevenMap=KTW.sevenTVMaps?.[p];const map=new Map();
   for(const [name,v] of KTW.sevenTVMaps?.[p]||[]){const e={name,id:v.id,type:'7tv'};if(quickLogic.forPlatform(e,p))map.set(name,e);}
   const observed=new Map();
   for(const row of pane.list.querySelectorAll('.ktw-row[data-src="'+p+'"]')){
    const msg=row.__ktwMsg||{};
    if(p==='kick'){for(const m of (msg.content||'').matchAll(/\[emote:(\d+):([^\]\s]+)\]/g)){const e={name:m[2],id:m[1],type:'kick'};if(quickLogic.forPlatform(e,p)){observed.set(e.name,(observed.get(e.name)||0)+1);map.set(e.name,e);}}}
    else for(const x of msg.emotes||[]){const e={name:(msg.text||'').slice(x.start,x.end+1),id:x.id,type:'twitch'};if(quickLogic.forPlatform(e,p))observed.set(e.name,(observed.get(e.name)||0)+1);}
   }
   const publish=()=>{if(disposed||r!==emoteRevision||target!==p||channel!==channels[p])return false;entries=[...map.values()].map(e=>({...e,observed:observed.get(e.name)||0}));entriesPlatform=p;entriesChannel=channel;renderEmotes();renderQuick();return true;};
   publish();
   if(p==='twitch')try{const data=await call('emotes',{platform:p,channel});if(r!==emoteRevision||target!==p||channel!==channels[p])return;for(const e of data.emotes||[]){const v={...e,type:'twitch'};if(quickLogic.forPlatform(v,p))map.set(v.name,v);}publish();}catch(e){/* Local 7TV emotes remain usable if Twitch emote discovery fails. */}
   if(r===emoteRevision){loadedKey=key;loadingKey='';}
  }
  function rememberSent(p,channel,text,available){const key=quickLogic.scope(p,channel);saveChain=saveChain.catch(()=>{}).then(async()=>{const stored=await chrome.storage.local.get(key),next=quickLogic.record(stored[key],available,text,p);await chrome.storage.local.set({[key]:next});if(!disposed&&quickScope===key){quickHistory=next;renderQuick();}}).catch(()=>{});}
  form.addEventListener('submit',e=>e.preventDefault());send.addEventListener('click',e=>{e.preventDefault();if(e.isTrusted)sendMessage();});
  async function sendMessage(emote=null){
   if(busy||disposed||!root.isConnected||pane.native||collapsed||editor.hidden||!accounts[target]||!channels[target])return;
   const p=target,channel=channels[p],rev=revision,available=entriesPlatform===p&&entriesChannel===channel?[...entries]:[],activeReply=reply;
   const intent=quickLogic.sendIntent({platform:p,channel,draft:input.value,reply:activeReply,emote,entries:available,selectedKick});
   if(!intent.ok){if(intent.error)note(intent.error);return;}
   // Lock before any async operation; no retry, no second click, no destination change.
   busy=true;update();note('Sending to '+title(p)+' #'+channel+'…');
   try{
    await call('send',{platform:p,channel,text:intent.wire,replyId:intent.replyId});
    rememberSent(p,channel,intent.text,available);
    if(rev!==revision||disposed)return;
    if(!emote){drafts[p]='';input.value='';}
    // A shortcut is a standalone message or standalone reply; leave an unsent typed draft intact.
    if(reply===activeReply)reply=null;
    if(activeReply&&p===nativePlatform&&!input.value.trim()){collapsed=true;expanded=false;picker.hidden=true;}
    note('Sent to '+title(p)+' #'+channel+'.','quiet');
   }catch(err){if(rev===revision&&!disposed)note(err.message+' Draft kept; verify before retrying.');}
   finally{busy=false;if(!disposed)update();}
  }
  const inputRow=el('div',null,'ktw2-input-row');inputRow.append(input,emoteButton,send);editor.append(quick,inputRow,picker);body.append(context,editor,status,connectInline);form.append(body);root.append(form);
  const onFocus=()=>{if(document.visibilityState==='visible'){refreshAccounts();syncNative();syncQuick();}};
  root.__ktw2={
    reply(msg){if(busy||!validId(msg.id)||!channels[msg.src])return;choose(msg.src,false);expanded=true;reply={id:msg.id,user:msg.user.name,userId:msg.user.id||null,platform:msg.src,channel:channels[msg.src],preview:String(msg.text||msg.content||'').slice(0,100)};update();if(accounts[target])input.focus({preventScroll:true});else note('Connect '+title(target)+' to reply.');},
    invalidateReply(event){if(!reply||reply.platform!==event.src)return;const user=String(reply.user||'').toLowerCase();if(event.kind==='clear'||event.kind==='delete'&&String(event.messageId)===String(reply.id)||['ban','timeout'].includes(event.kind)&&(event.userId&&reply.userId&&String(event.userId)===String(reply.userId)||event.user&&String(event.user).toLowerCase()===user)){reply={...reply,invalid:true,preview:''};note('Original message removed. Cancel reply or select a new one.');update();}},
    setChannels(next){revision++;emoteRevision++;channels={...next};reply=null;expanded=false;collapsed=true;target=nativePlatform;drafts.kick=drafts.twitch='';selectedKick.clear();input.value='';picker.hidden=true;search.value='';resetEmotes();update();},
    mounted(){if(disposed)return;refreshAccounts();if(!accountTimer){accountTimer=setInterval(onFocus,10000);window.addEventListener('focus',onFocus);document.addEventListener('visibilitychange',onFocus);}},
    detached(){accountRevision++;emoteRevision++;loadingKey='';loadedKey='';restoreNative();nativeLayout=null;clearInterval(accountTimer);accountTimer=null;window.removeEventListener('focus',onFocus);document.removeEventListener('visibilitychange',onFocus);},
    dispose(){disposed=true;revision++;emoteRevision++;this.detached();},
    nativeChanged(){if(pane.native&&!busy)choose(nativePlatform,true);else update();},
    syncNative
  };
  update();return root;
 };
 const setChannel=proto.setChannel;proto.setChannel=function(c){setChannel.call(this,c);this.root.__ktw2?.setChannels({kick:c.kickSlug,twitch:c.twitchSlug});};
})();
