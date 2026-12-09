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
 proto.build=function(){const root=build.call(this),pane=this;let target=nativePlatform,channels={},reply=null,accounts={},bridgeState='checking',busy=false,revision=0,accountRevision=0,emoteRevision=0,expanded=false,collapsed=true,accountTimer=null,suppressed=new Set(),disposed=false;const drafts={kick:'',twitch:''};const selectedKick=new Map(),quick=el('div',null,'ktw2-quick-emotes'),quickLogic=KTW.quickEmotes;let entries=[],entriesPlatform=null,entriesChannel=null,quickHistory=[],quickScope='',quickRevision=0,loadingKey='',loadedKey='',saveChain=Promise.resolve(),accountKey='';quick.hidden=true;quick.setAttribute('aria-label','Frequently used emotes — click to send immediately');
  const form=el('form',null,'ktw2-composer'),bar=el('div',null,'ktw2-tools'),selector=el('select'),input=el('textarea'),context=el('div',null,'ktw2-context'),status=el('div',null,'ktw2-status'),picker=el('div',null,'ktw2-picker'),search=el('input'),grid=el('div',null,'ktw2-emotes');
  for(const p of ['kick','twitch']){const o=el('option',title(p));o.value=p;selector.append(o);}selector.value=target;selector.setAttribute('aria-label','Message destination');
  input.rows=2;input.maxLength=2048;input.setAttribute('aria-label','Merged chat message');search.placeholder='Search emotes';search.setAttribute('aria-label','Search emotes');picker.hidden=true;picker.append(search,grid);
  context.hidden=true;status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const send=el('button','Send');send.type='submit';const cancel=button('Cancel reply',()=>{if(busy)return;reply=null;update();});const emoteButton=button('Emotes',()=>{picker.hidden=!picker.hidden;if(!picker.hidden)loadEmotes();});const accountsButton=button('Accounts',()=>{chrome.runtime.sendMessage({type:'ktw2:open-options'}).catch(()=>{});});accountsButton.title='Open extension account settings';const refresh=button('Refresh',()=>refreshAccounts());refresh.title='Refresh account connection';
  const composeToggle=button('Write',()=>{expanded=!expanded;if(!expanded){reply=null;picker.hidden=true;}update();if(expanded&&accounts[target])input.focus();});
  const editor=el('div',null,'ktw2-editor');
  const collapse=button('⌄',()=>setCollapsed(!collapsed));collapse.className='ktw2-collapse';collapse.setAttribute('aria-controls','ktw2-composer-body');
  const body=el('div',null,'ktw2-composer-body');body.id='ktw2-composer-body';
  const collapsedLabel=el('span','Cross-platform chat','ktw2-collapsed-label');
  function setCollapsed(value){if(busy)return;collapsed=Boolean(value);if(collapsed){picker.hidden=true;emoteRevision++;loadingKey='';}else{loadedKey='';}update();if(pane.following)pane.scrollToBottom(false);}
  const labels={checking:'Checking accounts…',unpaired:'Connect accounts to send across platforms.',offline:'Connect a platform account to send messages.',invalid:'Reconnect your account in Accounts.',ready:''};
  function restoreNative(){for(const n of suppressed)n.classList.remove('ktw2-native-suppressed');suppressed.clear();}
  function syncNative(){
    // The merged pane owns its footer. Never move or hide native rewards,
    // prediction, poll, subscription or moderation controls.
    if(!root.isConnected||pane.native||collapsed||editor.hidden||pane.portal||nativePlatform!=='kick'){restoreNative();return;}
    for(const n of suppressed)if(!n.isConnected){n.classList.remove('ktw2-native-suppressed');suppressed.delete(n);}
    const host=pane.host;if(!host?.isConnected)return;
    const inputSel='#chat-input,[data-testid="chat-input"]';
    const sendSel='#send-message-button,[data-testid="send-message-button"],button[aria-label="Send message" i]';
    const protectedSel='[data-testid*="point" i],[data-testid*="reward" i],[data-testid*="prediction" i],[data-testid*="poll" i],[data-testid*="subscri" i],[aria-label*="point" i],[aria-label*="reward" i],[aria-label*="prediction" i],[aria-label*="poll" i],[aria-label*="subscri" i],[title*="point" i],[title*="reward" i],[id*="channel-point" i],[class*="channel-point" i]';
    let area=host,native=null;
    for(let i=0;area&&area!==document.body&&i<6;i++,area=area.parentElement){native=[...area.querySelectorAll(inputSel)].find(n=>!root.contains(n)&&(n.getBoundingClientRect().width>0||[...suppressed].some(s=>s.contains(n))));if(native)break;}
    if(!native||!area)return;
    const hide=n=>{if(!n||n===area||n.contains(root)||n.contains(host)||root.contains(n)||suppressed.has(n)||n.matches(protectedSel)||n.querySelector(protectedSel))return;const b=n.getBoundingClientRect();if(b.height>0&&b.height<=180&&b.width>12){n.classList.add('ktw2-native-suppressed');suppressed.add(n);}};
    let candidate=native.parentElement,composer=null;
    for(let j=0;candidate&&j<6;j++,candidate=candidate.parentElement){if(candidate.contains(root)||candidate.contains(host)||!area.contains(candidate))break;if(candidate.querySelector(sendSel)){composer=candidate;break;}}
    if(!composer)return;
    // Hide the confirmed textbox and send button, not their parent.
    // An unrecognized native control stays visible rather than risking loss of rewards.
    const buttons=[...composer.querySelectorAll(sendSel)];
    const explicit='[data-testid*="quick-emote" i],[data-testid*="frequent-emote" i],[data-testid*="recent-emote" i],[id*="quick-emote" i],[class*="quick-emote" i],[class*="quickemote" i],[class*="emote-holder" i],[class*="emote-shortcut" i],[aria-label*="frequent emote" i],[aria-label*="recent emote" i]';
    const scope=composer.parentElement;
    if(scope&&!scope.contains(host)&&!scope.contains(root)){
      for(const n of scope.querySelectorAll(explicit))hide(n);
      for(const n of scope.children){if(n===composer||n.contains(native)||n.querySelector('textarea,input,[contenteditable=true],video')||n.contains(host)||n.contains(root)||n.matches(protectedSel)||n.querySelector(protectedSel))continue;const b=n.getBoundingClientRect(),imgs=[...n.querySelectorAll('img')];if(b.height<12||b.height>90||imgs.length<3||n.textContent.trim().length>12)continue;const emoteImages=imgs.filter(img=>/\/emotes?\/|cdn\.7tv\.app|static-cdn\.jtvnw\.net\/emoticons/i.test(img.getAttribute('src')||''));if(emoteImages.length===imgs.length)hide(n);}
    }
    // Prefer hiding only the text entry and send button; leave surrounding native UI intact.
    hide(native);for(const b of buttons)hide(b);
  }
  function update(){const p=target,connected=Boolean(accounts[p]);selector.value=p;selector.disabled=busy||Boolean(reply);cancel.disabled=busy;collapse.disabled=busy;input.disabled=busy;for(const b of quick.querySelectorAll('button'))b.disabled=busy;for(const b of grid.querySelectorAll('button'))b.disabled=busy;send.disabled=busy||Boolean(reply?.invalid)||!channels[p]||!connected||!input.value.trim();emoteButton.disabled=busy||!connected;send.textContent='Send';send.title='Send to '+title(p);input.placeholder='Message #'+(channels[p]||'unmapped')+' on '+title(p);context.replaceChildren();context.hidden=!reply;if(reply){context.append(el('span',reply.invalid?'Original message removed. Cancel reply or select another.':'Replying to @'+reply.user+' on '+title(p)+': '+reply.preview),cancel);}editor.hidden=!(connected&&(expanded||reply));composeToggle.hidden=!connected;composeToggle.textContent=editor.hidden?'Write':'Close';composeToggle.disabled=busy;accountsButton.textContent=connected?'Accounts':'Connect';accountsButton.title=connected?'Manage accounts':'Set up '+title(p)+' account';status.dataset.platform=p;form.dataset.platform=p;status.hidden=!status.textContent;body.hidden=collapsed;form.classList.toggle('ktw2-collapsed',collapsed);collapse.textContent=collapsed?'⌃':'⌄';collapse.title=collapsed?'Expand cross-platform chat controls':'Minimize cross-platform chat controls';collapse.setAttribute('aria-label',collapse.title);collapse.setAttribute('aria-expanded',String(!collapsed));syncNative();syncQuick();}
  function note(t){status.textContent=t;status.hidden=!t;}
  function accountNote(){return accounts[target]?'Connected as '+accounts[target]:'Connect '+title(target)+' for cross-platform sending. Native chat works normally.';}
  async function refreshAccounts(){if(disposed||!root.isConnected)return;const r=++accountRevision;try{const a=await call('status');if(r!==accountRevision||!root.isConnected||disposed)return;accounts=a.accounts||{};const nextAccountKey=accounts[target]||'';if(nextAccountKey!==accountKey){accountKey=nextAccountKey;loadedKey='';loadingKey='';emoteRevision++;}bridgeState=a.bridgeState||'ready';if(!busy)note(accountNote());}catch(e){if(r!==accountRevision||disposed)return;accounts={};bridgeState='offline';if(!busy)note('Open Accounts to connect for sending.');}update();}
  function choose(p){if(busy||!['kick','twitch'].includes(p))return;drafts[target]=input.value;target=p;input.value=drafts[p];reply=null;selectedKick.clear();expanded=p!==nativePlatform;picker.hidden=true;search.value='';emoteRevision++;resetEmotes();accountKey=accounts[target]||'';note(accountNote());update();}
  selector.addEventListener('change',e=>{if(e.isTrusted)choose(selector.value);});
  input.addEventListener('input',()=>{drafts[target]=input.value;send.disabled=busy||Boolean(reply?.invalid)||!accounts[target]||!input.value.trim()||!channels[target];});
  input.addEventListener('keydown',e=>{if(e.isTrusted&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();sendMessage();}});
  function insert(text){const start=input.selectionStart,end=input.selectionEnd;const before=input.value.slice(0,start),after=input.value.slice(end);const left=before&&!/\s$/.test(before)?' ':'';const right=after&&!/^\s/.test(after)?' ':' ';input.setRangeText(left+text+right,start,end,'end');drafts[target]=input.value;update();input.focus();}
  function emoteButtonFor(e,instant=false){const p=target,channel=channels[p],rev=revision;const b=button('',()=>{if(busy||disposed||rev!==revision||target!==p||channels[p]!==channel||!accounts[p]||entriesPlatform!==p||entriesChannel!==channel||!entries.some(v=>quickLogic.key(v)===quickLogic.key(e)))return;if(instant){sendMessage(e);return;}if(e.type==='kick')selectedKick.set(e.name,e.id);insert(e.name);});b.disabled=busy;b.title=(instant?'Send '+e.name+' immediately to '+title(p):'Insert '+e.name)+(e.type==='kick'?' (availability not guaranteed)':'');b.setAttribute('aria-label',b.title);const img=el('img');img.alt=e.name;img.loading='lazy';img.referrerPolicy='no-referrer';img.src=e.type==='kick'?`https://files.kick.com/emotes/${encodeURIComponent(e.id)}/fullsize`:e.type==='twitch'?`https://static-cdn.jtvnw.net/emoticons/v2/${encodeURIComponent(e.id)}/default/dark/2.0`:`https://cdn.7tv.app/emote/${encodeURIComponent(e.id)}/2x.webp`;img.addEventListener('error',()=>{b.remove();if(!quick.children.length)quick.hidden=true;},{once:true});b.append(img);return b;}
  function renderEmotes(){grid.replaceChildren();if(entriesPlatform!==target||entriesChannel!==channels[target])return;const q=search.value.toLowerCase();for(const e of entries.filter(x=>x.name.toLowerCase().includes(q)).slice(0,150))grid.append(emoteButtonFor(e));}
  function renderQuick(){quick.replaceChildren();if(editor.hidden||collapsed||pane.native||entriesPlatform!==target||entriesChannel!==channels[target]){quick.hidden=true;return;}for(const e of quickLogic.rank(entries,quickHistory,target,8))quick.append(emoteButtonFor(e,true));quick.hidden=!quick.children.length;}
  function resetEmotes(){entries=[];entriesPlatform=null;entriesChannel=null;quickHistory=[];quickScope='';loadingKey='';loadedKey='';quickRevision++;grid.replaceChildren();quick.replaceChildren();quick.hidden=true;}
  function syncQuick(){
   if(disposed||editor.hidden||collapsed||pane.native||!channels[target]||!accounts[target]){quick.hidden=true;return;}
   const key=quickLogic.scope(target,channels[target]);
   if(quickScope!==key){quickScope=key;quickHistory=[];const rev=++quickRevision;chrome.storage.local.get(key).then(s=>{if(!disposed&&quickRevision===rev&&quickScope===key){quickHistory=Array.isArray(s[key])?s[key]:[];renderQuick();}}).catch(()=>{});}
   if(loadedKey!==key&&loadingKey!==key){loadEmotes();return;}
   if(quick.hidden)renderQuick();
  }
  search.addEventListener('input',renderEmotes);
  async function loadEmotes(){const p=target,r=++emoteRevision,channel=channels[p],key=quickLogic.scope(p,channel);if(!channel||!accounts[p])return;loadingKey=key;const map=new Map();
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
    note('Sent to '+title(p)+' #'+channel+'.');
   }catch(err){if(rev===revision&&!disposed)note(err.message+' Draft kept; verify before retrying.');}
   finally{busy=false;if(!disposed)update();}
  }
  bar.append(selector,composeToggle,accountsButton,refresh,collapsedLabel,collapse);
  const inputRow=el('div',null,'ktw2-input-row');inputRow.append(input,send);editor.append(quick,inputRow,emoteButton,picker);body.append(context,editor,status);form.append(body,bar);root.append(form);
  const onFocus=()=>{if(document.visibilityState==='visible'){loadedKey='';refreshAccounts();}};
  root.__ktw2={
    reply(msg){if(busy||!validId(msg.id)||!channels[msg.src])return;choose(msg.src);setCollapsed(false);expanded=true;reply={id:msg.id,user:msg.user.name,userId:msg.user.id||null,platform:msg.src,channel:channels[msg.src],preview:String(msg.text||msg.content||'').slice(0,100)};update();if(accounts[target])input.focus();else note('Connect '+title(target)+' to reply.');},
    invalidateReply(event){if(!reply||reply.platform!==event.src)return;const user=String(reply.user||'').toLowerCase();if(event.kind==='clear'||event.kind==='delete'&&String(event.messageId)===String(reply.id)||['ban','timeout'].includes(event.kind)&&(event.userId&&reply.userId&&String(event.userId)===String(reply.userId)||event.user&&String(event.user).toLowerCase()===user)){reply={...reply,invalid:true,preview:''};note('Original message removed. Cancel reply or select a new one.');update();}},
    setChannels(next){revision++;emoteRevision++;channels={...next};reply=null;expanded=false;collapsed=true;target=nativePlatform;drafts.kick=drafts.twitch='';selectedKick.clear();input.value='';picker.hidden=true;search.value='';resetEmotes();update();},
    mounted(){if(disposed)return;refreshAccounts();if(!accountTimer){accountTimer=setInterval(onFocus,30000);window.addEventListener('focus',onFocus);document.addEventListener('visibilitychange',onFocus);}},
    detached(){accountRevision++;emoteRevision++;loadingKey='';loadedKey='';restoreNative();clearInterval(accountTimer);accountTimer=null;window.removeEventListener('focus',onFocus);document.removeEventListener('visibilitychange',onFocus);},
    dispose(){disposed=true;revision++;emoteRevision++;this.detached();},
    nativeChanged(){syncNative();syncQuick();},
    syncNative
  };
  update();return root;
 };
 const setChannel=proto.setChannel;proto.setChannel=function(c){setChannel.call(this,c);this.root.__ktw2?.setChannels({kick:c.kickSlug,twitch:c.twitchSlug});};
})();
