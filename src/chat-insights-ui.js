// Local user cards and click-to-reveal individually deleted messages.
(() => {
 const KTW=window.KTW,proto=KTW.ChatPane.prototype;
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
 const button=(label,fn)=>{const b=el('button','ktw-insight-button',label);b.type='button';b.addEventListener('click',fn);return b;};
 const format=new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit'});
 const platform=p=>p==='kick'?'Kick':'Twitch';
 function textFor(r){return r.text.replace(/\[emote:\d+:([^\]]*)\]/g,'$1');}
 const build=proto.build;
 proto.build=function(){
  const root=build.call(this);this.history=new KTW.chatInsights.ChatHistory();
  const badge=el('button','ktw-stream-active-count');badge.type='button';badge.title='Active chatters (last 5 minutes): unique message authors observed by this extension, not viewers or all connected users.';
  badge.setAttribute('aria-label',badge.title);
  const k=el('span','ktw-active-kick','Kick —'),t=el('span','ktw-active-twitch','Twitch —');badge.append(el('span','ktw-active-label','Active 5m'),k,t);
  const site=location.hostname.endsWith('kick.com')?'kick':'twitch';badge.dataset.site=site;
  const other=site==='kick'?'twitch':'kick',viewers=el('span','ktw-other-viewers ktw-active-'+other,platform(other)+' viewers —');badge.prepend(viewers);let channel='',twitchChannel='',epoch=0,pending=false,lastFetch=0,lastCheer=0,cheerPending=false,snapshot=null;
  const paint=()=>{const n=snapshot?.state==='live'&&Number.isSafeInteger(snapshot.count)&&snapshot.count>=0?snapshot.count:null;const label=platform(other)+' viewers '+(n!==null?new Intl.NumberFormat(undefined,{notation:'compact',maximumFractionDigits:1}).format(n):snapshot?.state==='offline'?'Offline':'—');if(viewers.textContent!==label)viewers.textContent=label;viewers.title=n!==null?platform(other)+' live viewers: '+n.toLocaleString():label;};
  this.invalidateViewerCount=()=>{epoch++;pending=false;cheerPending=false;lastFetch=0;lastCheer=0;snapshot=null;paint();};
  this.setMetricChannels=next=>{const c=String(next[other+'Slug']||'').toLowerCase(),t=String(next.twitchSlug||'').toLowerCase();if(channel===c&&twitchChannel===t)return;channel=c;twitchChannel=t;this.invalidateViewerCount();KTW.cheerCatalog={};this.refreshViewerCount?.();};
  this.refreshViewerCount=()=>{if(!root.isConnected||root.hidden||this.native||document.visibilityState==='hidden')return;const e=epoch;if(channel&&!pending&&Date.now()-lastFetch>=60000){pending=true;lastFetch=Date.now();chrome.runtime.sendMessage({type:'ktw:viewer-count',platform:other,channel}).then(r=>{if(e===epoch){snapshot=r?.ok?r:null;paint();}}).catch(()=>{if(e===epoch){snapshot=null;paint();}}).finally(()=>{if(e===epoch)pending=false;});}if(twitchChannel&&!cheerPending&&Date.now()-lastCheer>=300000){cheerPending=true;lastCheer=Date.now();chrome.runtime.sendMessage({type:'ktw:cheermotes',channel:twitchChannel}).then(r=>{if(e!==epoch||!r?.catalog)return;KTW.cheerCatalog=r.catalog;for(const row of this.list.querySelectorAll('.ktw-row.ktw-has-bits')){const msg=row.__ktwMsg,body=row.querySelector('.ktw-text');if(msg&&body)body.replaceChildren(KTW.renderMessageText(msg));}}).catch(()=>{}).finally(()=>{if(e===epoch)cheerPending=false;});}};
  this.syncActivePlacement=()=>KTW.activeCountPlacement.mount(badge,site,root.isConnected&&!root.hidden&&!this.native);
  this.countNodes={k,t};this.countButton=badge;
  const card=el('section','ktw-usercard');card.hidden=true;card.setAttribute('role','dialog');card.setAttribute('aria-label','Chat user details');
  root.append(card);this.userCard=card;this.insightMode=null;this.insightTrigger=null;this.modLog=[];
  const mod=button('Moderation activity',()=>{this.menu.hidden=true;this.insightTrigger=this.settingsButton;this.insightMode={type:'mod',filter:'all'};this.renderInsights();});mod.classList.add('ktw-mod-menu');this.menu.append(mod);
  this.recordModeration=entry=>{if(!['delete','ban','timeout','unban','clear'].includes(entry.kind))return;const prior=entry.kind==='delete'?this.history.get(entry.src,entry.messageId):null;this.modLog.push({src:entry.src,kind:entry.kind,ts:entry.ts||Date.now(),text:entry.text||(entry.kind==='delete'?'Message deleted'+(prior?.user?.name?' from '+prior.user.name:entry.user?' from '+entry.user:''):'Moderation event')});if(this.modLog.length>200)this.modLog.shift();};
  badge.addEventListener('click',()=>{if(this.insightMode?.type==='counts')this.closeInsights();else{this.insightTrigger=badge;this.insightMode={type:'counts'};this.renderInsights();}});
  root.addEventListener('click',e=>{
   if(e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
   const link=e.target.closest?.('.ktw-user');if(!link||!root.contains(link))return;
   const row=link.closest('.ktw-row'),msg=row?.__ktwMsg;if(!msg?.user)return;
   e.preventDefault();e.stopPropagation();this.insightTrigger=link;this.insightMode={type:'user',src:msg.src,user:msg.user};this.renderInsights();
  });
  root.addEventListener('keydown',e=>{if(e.key==='Escape'&&!card.hidden){e.stopPropagation();this.closeInsights();}});
  this.insightOutside=e=>{if(!card.hidden&&!card.contains(e.target)&&!badge.contains(e.target)&&!e.target.closest?.('#ktw-pane .ktw-user'))this.closeInsights(false);};
  this.activeSnapshot=()=>{const c=this.history.counts();return Object.fromEntries(['kick','twitch'].map(p=>{const state=root.querySelector('.ktw-status[data-who="'+p+'"]')?.dataset.state;return [p,state==='live'?c[p]:null];}));};
  this.updateInsightCounts=()=>{const c=this.activeSnapshot();const value=p=>c[p]===null?'—':c[p].toLocaleString();for(const [n,p] of [[k,'kick'],[t,'twitch']]){const next=platform(p)+' '+value(p);if(n.textContent!==next)n.textContent=next;}const label=viewers.title+' · Active chatters in the last 5 minutes: Kick '+value('kick')+', Twitch '+value('twitch')+'. Dash means feed not live. Observed message authors, not viewers.';if(badge.title!==label){badge.title=label;badge.setAttribute('aria-label',label);}};
  return root;
 };
 proto.closeInsights=function(focus=true){if(!this.userCard)return;this.userCard.hidden=true;this.userCard.replaceChildren();this.insightMode=null;if(focus&&this.insightTrigger?.isConnected)this.insightTrigger.focus();this.insightTrigger=null;};
 proto.renderInsights=function(){
  const mode=this.insightMode,card=this.userCard;if(!mode||!card)return;
  const scroll=card.querySelector('.ktw-usercard-logs')?.scrollTop||0;
  card.replaceChildren();card.hidden=false;
  const head=el('div','ktw-usercard-head'),title=el('strong','',mode.type==='counts'?'Active chatters':mode.type==='mod'?'Moderation activity':mode.user.name);head.append(title,button('×',()=>this.closeInsights()));card.append(head);
  if(mode.type==='mod'){
   const filters=el('div','ktw-mod-filters');for(const value of ['all','kick','twitch']){const b=button(value==='all'?'All':platform(value),()=>{mode.filter=value;this.renderInsights();});b.setAttribute('aria-pressed',String(mode.filter===value));filters.append(b);}card.append(filters,el('div','ktw-insight-note','Observed actions in this session only. Not a private moderator audit log.'));const logs=el('div','ktw-usercard-logs');const entries=this.modLog.filter(e=>mode.filter==='all'||e.src===mode.filter).slice().reverse();if(!entries.length)logs.append(el('div','ktw-insight-note','No moderation events observed.'));for(const e of entries){const r=el('div','ktw-usercard-log');r.append(el('span','ktw-insight-time',format.format(new Date(e.ts))),el('strong','ktw-active-'+e.src,platform(e.src)+' · '),el('span','',e.text));logs.append(r);}card.append(logs);logs.scrollTop=scroll;return;
  }
  if(mode.type==='counts'){
   const c=this.activeSnapshot();card.append(el('div','ktw-insight-note','Unique people observed sending messages in the past 5 minutes. Counts are estimates from the loaded chat feeds, not viewer counts. A dash indicates an unavailable feed.'));
   for(const p of ['kick','twitch']){const r=el('div','ktw-insight-countline');r.append(el('span','',platform(p)),el('strong','',c[p]===null?'—':c[p].toLocaleString()));card.append(r);}return;
  }
  const meta=el('div','ktw-usercard-meta',platform(mode.src)+' · Current channel only');
  const link=el('a','ktw-insight-profile','Open profile');link.target='_blank';link.rel='noopener noreferrer';link.href=(mode.src==='kick'?'https://kick.com/':'https://www.twitch.tv/')+encodeURIComponent(mode.user.login||mode.user.slug||mode.user.name);meta.append(link);card.append(meta);
  const rows=this.history.logs(mode.src,mode.user),logs=el('div','ktw-usercard-logs');
  card.append(el('div','ktw-insight-note',rows.length+' recent messages loaded in this tab. No external logs or permanent storage.'));
  if(!rows.length)logs.append(el('div','ktw-insight-note','No messages available.'));
  for(const r of rows){
   const item=el('div','ktw-usercard-log');item.append(el('span','ktw-insight-time',format.format(new Date(r.ts))));
   if(r.deleted){item.append(el('span','ktw-deleted-tag','Deleted message'));const toggle=button('Show',()=>{const body=item.querySelector('.ktw-revealed');if(body){body.remove();toggle.textContent='Show';}else{const latest=this.history.get(r.src,r.id);if(latest?.deleted){item.append(el('div','ktw-revealed',textFor(latest)));toggle.textContent='Hide';}}});item.append(toggle);}
   else item.append(el('span','ktw-insight-message',textFor(r)));
   logs.append(item);
  }
  card.append(logs);logs.scrollTop=scroll;
 };
 proto.refreshInsights=function(){this.updateInsightCounts?.();if(this.insightMode)this.renderInsights();};
 proto.deletedPlaceholder=function(entry){
  const r=this.history.get(entry.src,entry.messageId),row=KTW.buildSystemRow({...entry,text:'Message deleted'});
  if(!r?.deleted)return row;
  row.dataset.deletedId=r.id;
  const main=row.querySelector('.ktw-main');if(!main)return row;
  const toggle=button('Show',()=>{const body=main.querySelector('.ktw-revealed');if(body){body.remove();toggle.textContent='Show';return;}const latest=this.history.get(entry.src,entry.messageId);if(!latest?.deleted){toggle.remove();return;}main.append(el('div','ktw-revealed',latest.user.name+': '+textFor(latest)));toggle.textContent='Hide';});
  toggle.title='Reveal a message already received locally before it was deleted';main.append(toggle);return row;
 };
 const mount=proto.mount;proto.mount=function(host){const ok=mount.call(this,host);if(ok){this.syncActivePlacement?.();if(!this.insightTimer){this.updateInsightCounts?.();this.insightTimer=setInterval(()=>this.refreshInsights(),5000);this.placementTimer=setInterval(()=>{this.syncActivePlacement?.();this.refreshViewerCount?.();},2000);this.refreshViewerCount?.();document.addEventListener('click',this.insightOutside);}}return ok;};
 const detach=proto.detach;proto.detach=function(){clearInterval(this.insightTimer);clearInterval(this.placementTimer);this.insightTimer=null;this.placementTimer=null;this.countButton?.remove();this.invalidateViewerCount?.();document.removeEventListener('click',this.insightOutside);this.closeInsights(false);return detach.call(this);};
 const reset=proto.reset;proto.reset=function(){this.history=new KTW.chatInsights.ChatHistory();this.modLog=[];this.closeInsights(false);reset.call(this);this.updateInsightCounts?.();};
 const setChannel=proto.setChannel;proto.setChannel=function(channels){setChannel.call(this,channels);this.setMetricChannels?.(channels);};
 const native=proto.setNativeMode;proto.setNativeMode=function(value){this.closeInsights(false);const result=native.call(this,value);this.syncActivePlacement?.();this.refreshViewerCount?.();return result;};
})();
