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
 proto.build=function(){const root=build.call(this),pane=this;let target=nativePlatform,channels={},reply=null,accounts={},bridgeState='checking',busy=false,revision=0,accountRevision=0,emoteRevision=0,expanded=false,collapsed=false,collapseRevision=0,accountTimer=null,suppressed=null,disposed=false;const drafts={kick:'',twitch:''};const selectedKick=new Map();
  const form=el('form',null,'ktw2-composer'),bar=el('div',null,'ktw2-tools'),selector=el('select'),input=el('textarea'),context=el('div',null,'ktw2-context'),status=el('div',null,'ktw2-status'),picker=el('div',null,'ktw2-picker'),search=el('input'),grid=el('div',null,'ktw2-emotes');
  for(const p of ['kick','twitch']){const o=el('option',title(p));o.value=p;selector.append(o);}selector.value=target;selector.setAttribute('aria-label','Message destination');
  input.rows=2;input.maxLength=2048;input.setAttribute('aria-label','Merged chat message');search.placeholder='Search emotes';search.setAttribute('aria-label','Search emotes');picker.hidden=true;picker.append(search,grid);
  context.hidden=true;status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const send=el('button','Send');send.type='submit';const cancel=button('Cancel reply',()=>{reply=null;update();});const emoteButton=button('Emotes',()=>{picker.hidden=!picker.hidden;if(!picker.hidden)loadEmotes();});const accountsButton=button('Accounts',()=>{chrome.runtime.sendMessage({type:'ktw2:open-options'}).catch(()=>{});});accountsButton.title='Open extension account settings';const refresh=button('Refresh',()=>refreshAccounts());refresh.title='Refresh account connection';
  const composeToggle=button('Write',()=>{expanded=!expanded;if(!expanded){reply=null;picker.hidden=true;}update();if(expanded&&accounts[target])input.focus();});
  const editor=el('div',null,'ktw2-editor');
  const collapseKey='ktwComposerCollapsed:'+nativePlatform;
  const collapse=button('⌄',()=>setCollapsed(!collapsed,true));collapse.className='ktw2-collapse';collapse.setAttribute('aria-controls','ktw2-composer-body');
  const body=el('div',null,'ktw2-composer-body');body.id='ktw2-composer-body';
  const collapsedLabel=el('span','Cross-platform chat','ktw2-collapsed-label');
  function setCollapsed(value,persist=false){collapsed=Boolean(value);if(persist){collapseRevision++;chrome.storage.local.set({[collapseKey]:collapsed}).catch(()=>{});}if(collapsed){picker.hidden=true;emoteRevision++;}update();if(pane.following)pane.scrollToBottom(false);}
  const initialRevision=collapseRevision;chrome.storage.local.get(collapseKey).then(s=>{if(!disposed&&collapseRevision===initialRevision&&s[collapseKey]!==undefined)setCollapsed(s[collapseKey]);}).catch(()=>{});
  const labels={checking:'Checking accounts…',unpaired:'Connect accounts to send across platforms.',offline:'Connect a platform account to send messages.',invalid:'Reconnect your account in Accounts.',ready:''};
  function restoreNative(){if(suppressed){suppressed.classList.remove('ktw2-native-suppressed');suppressed=null;}}
  function syncNative(){if(!root.isConnected||pane.native||collapsed||editor.hidden){restoreNative();return;}if(suppressed?.isConnected)return;restoreNative();
    const inputSel=nativePlatform==='kick'?'#chat-input,[data-testid="chat-input"]':'[data-a-target="chat-input"]';
    const sendSel=nativePlatform==='kick'?'#send-message-button':'[data-a-target="chat-send-button"]';
    // Only hide a confirmed, small native composer containing both controls. Never hide the entire chat.
    if(pane.portal)return; // Portal geometry must not resize native Twitch controls.
    const host=pane.host;let area=host;for(let i=0;area&&i<6;i++,area=area.parentElement){if(area===document.body)break;const native=[...area.querySelectorAll(inputSel)].find(n=>!root.contains(n)&&n.getBoundingClientRect().width>0);if(!native)continue;let candidate=native.parentElement;for(let j=0;candidate&&j<6;j++,candidate=candidate.parentElement){if(candidate.contains(root)||candidate.contains(host)||!area.contains(candidate))break;const r=candidate.getBoundingClientRect();if(r.height>0&&r.height<=220&&candidate.querySelector(sendSel)){suppressed=candidate;candidate.classList.add('ktw2-native-suppressed');return;}}break;}
  }
  function update(){const p=target,connected=Boolean(accounts[p]);selector.value=p;selector.disabled=busy||Boolean(reply);input.disabled=busy;send.disabled=busy||!channels[p]||!connected||!input.value.trim();emoteButton.disabled=busy||!connected;send.textContent='Send';send.title='Send to '+title(p);input.placeholder='Message #'+(channels[p]||'unmapped')+' on '+title(p);context.replaceChildren();context.hidden=!reply;if(reply){context.append(el('span','Replying to @'+reply.user+' on '+title(p)+': '+reply.preview),cancel);}editor.hidden=!(connected&&(expanded||reply));composeToggle.hidden=!connected;composeToggle.textContent=editor.hidden?'Write':'Close';composeToggle.disabled=busy;accountsButton.textContent=connected?'Accounts':'Connect';accountsButton.title=connected?'Manage accounts':'Set up '+title(p)+' account';status.dataset.platform=p;form.dataset.platform=p;status.hidden=!status.textContent;body.hidden=collapsed;form.classList.toggle('ktw2-collapsed',collapsed);collapse.textContent=collapsed?'⌃':'⌄';collapse.title=collapsed?'Expand cross-platform chat controls':'Minimize cross-platform chat controls';collapse.setAttribute('aria-label',collapse.title);collapse.setAttribute('aria-expanded',String(!collapsed));syncNative();}
  function note(t){status.textContent=t;status.hidden=!t;}
  function accountNote(){return accounts[target]?'Connected as '+accounts[target]:'Connect '+title(target)+' for cross-platform sending. Native chat works normally.';}
  async function refreshAccounts(){if(disposed||!root.isConnected)return;const r=++accountRevision;try{const a=await call('status');if(r!==accountRevision||!root.isConnected||disposed)return;accounts=a.accounts||{};bridgeState=a.bridgeState||'ready';if(!busy)note(accountNote());}catch(e){if(r!==accountRevision||disposed)return;accounts={};bridgeState='offline';if(!busy)note('Open Accounts to connect for sending.');}update();}
  function choose(p){if(busy)return;drafts[target]=input.value;target=p;input.value=drafts[p];reply=null;expanded=p!==nativePlatform;picker.hidden=true;emoteRevision++;note(accountNote());update();}
  selector.addEventListener('change',e=>{if(e.isTrusted)choose(selector.value);});
  input.addEventListener('input',()=>{drafts[target]=input.value;send.disabled=busy||!accounts[target]||!input.value.trim()||!channels[target];});
  input.addEventListener('keydown',e=>{if(e.isTrusted&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();sendMessage();}});
  function insert(text){const start=input.selectionStart,end=input.selectionEnd;const before=input.value.slice(0,start),after=input.value.slice(end);const left=before&&!/\s$/.test(before)?' ':'';const right=after&&!/^\s/.test(after)?' ':' ';input.setRangeText(left+text+right,start,end,'end');drafts[target]=input.value;update();input.focus();}
  let entries=[];
  function renderEmotes(){grid.replaceChildren();const q=search.value.toLowerCase();for(const e of entries.filter(x=>x.name.toLowerCase().includes(q)).slice(0,150)){const b=button('',()=>{if(e.type==='kick')selectedKick.set(e.name,e.id);insert(e.name);});b.title=e.name+(e.type==='kick'?' (seen in chat; availability not verified)':'');b.setAttribute('aria-label',b.title);const img=el('img');img.alt=e.name;img.loading='lazy';img.referrerPolicy='no-referrer';img.src=e.type==='kick'?`https://files.kick.com/emotes/${encodeURIComponent(e.id)}/fullsize`:e.type==='twitch'?`https://static-cdn.jtvnw.net/emoticons/v2/${encodeURIComponent(e.id)}/default/dark/2.0`:`https://cdn.7tv.app/emote/${encodeURIComponent(e.id)}/2x.webp`;b.append(img);grid.append(b);}}
  search.addEventListener('input',renderEmotes);
  async function loadEmotes(){const p=target,r=++emoteRevision,channel=channels[p];const map=new Map();for(const [name,v] of KTW.sevenTVMaps?.[p]||[])map.set(name,{name,id:v.id,type:'7tv'});if(p==='kick'){for(const row of pane.list.querySelectorAll('.ktw-row[data-src="kick"]')){const raw=row.__ktwMsg?.content||'';for(const m of raw.matchAll(/\[emote:(\d+):([^\]\s]+)\]/g))map.set(m[2],{name:m[2],id:m[1],type:'kick'});}}entries=[...map.values()];renderEmotes();if(p==='twitch'&&accounts[p])try{const data=await call('emotes',{platform:p,channel});if(r!==emoteRevision||target!==p||channel!==channels[p])return;for(const e of data.emotes||[])map.set(e.name,{...e,type:'twitch'});entries=[...map.values()];renderEmotes();}catch(e){if(r===emoteRevision)note(e.message);}}
  form.addEventListener('submit',e=>e.preventDefault());send.addEventListener('click',e=>{e.preventDefault();if(e.isTrusted)sendMessage();});
  async function sendMessage(){if(busy||disposed||!root.isConnected||pane.native||collapsed||editor.hidden||!accounts[target]||!channels[target]||!input.value.trim())return;const p=target,channel=channels[p],text=input.value,rev=revision;let wire=text.trim();if(p==='kick')wire=wire.replace(/\S+/g,w=>selectedKick.has(w)?`[emote:${selectedKick.get(w)}:${w}]`:w);if(reply&&(reply.platform!==p||reply.channel!==channel)){note('Reply destination changed. Select the message again.');return;}busy=true;update();note(`Sending to ${title(p)} #${channel}…`);try{await call('send',{platform:p,channel,text:wire,replyId:reply?.id??null});if(rev!==revision||disposed)return;drafts[p]='';input.value='';reply=null;note(`Sent to ${title(p)} #${channel}.`);}catch(err){if(rev===revision&&!disposed)note(`${err.message} Draft kept; verify before retrying.`);}finally{busy=false;update();}}
  bar.append(selector,composeToggle,accountsButton,refresh,collapsedLabel,collapse);
  const inputRow=el('div',null,'ktw2-input-row');inputRow.append(input,send);editor.append(inputRow,emoteButton,picker);body.append(context,editor,status);form.append(bar,body);root.append(form);
  const onFocus=()=>{if(document.visibilityState==='visible')refreshAccounts();};
  root.__ktw2={
    reply(msg){if(busy||!validId(msg.id)||!channels[msg.src])return;setCollapsed(false,true);choose(msg.src);expanded=true;reply={id:msg.id,user:msg.user.name,platform:msg.src,channel:channels[msg.src],preview:String(msg.text||msg.content||'').slice(0,100)};update();if(accounts[target])input.focus();else note('Connect '+title(target)+' to reply.');},
    setChannels(next){revision++;emoteRevision++;channels={...next};reply=null;expanded=false;target=nativePlatform;drafts.kick=drafts.twitch='';selectedKick.clear();input.value='';picker.hidden=true;grid.replaceChildren();update();},
    mounted(){if(disposed)return;refreshAccounts();if(!accountTimer){accountTimer=setInterval(onFocus,30000);window.addEventListener('focus',onFocus);document.addEventListener('visibilitychange',onFocus);}},
    detached(){accountRevision++;restoreNative();clearInterval(accountTimer);accountTimer=null;window.removeEventListener('focus',onFocus);document.removeEventListener('visibilitychange',onFocus);},
    dispose(){disposed=true;revision++;emoteRevision++;this.detached();},
    nativeChanged(){syncNative();},
    syncNative
  };
  update();return root;
 };
 const setChannel=proto.setChannel;proto.setChannel=function(c){setChannel.call(this,c);this.root.__ktw2?.setChannels({kick:c.kickSlug,twitch:c.twitchSlug});};
})();
