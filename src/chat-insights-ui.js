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
  this.syncActivePlacement=()=>KTW.activeCountPlacement.mount(badge,site,root.isConnected&&!root.hidden&&!this.native);
  this.countNodes={k,t};this.countButton=badge;
  const card=el('section','ktw-usercard');card.hidden=true;card.setAttribute('role','dialog');card.setAttribute('aria-label','Chat user details');
  root.append(card);this.userCard=card;this.insightMode=null;this.insightTrigger=null;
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
  this.updateInsightCounts=()=>{const c=this.activeSnapshot();const value=p=>c[p]===null?'—':c[p].toLocaleString();for(const [n,p] of [[k,'kick'],[t,'twitch']]){const next=platform(p)+' '+value(p);if(n.textContent!==next)n.textContent=next;}const label='Active chatters in the last 5 minutes: Kick '+value('kick')+', Twitch '+value('twitch')+'. Dash means feed not live. Observed message authors, not viewers.';if(badge.title!==label){badge.title=label;badge.setAttribute('aria-label',label);}};
  return root;
 };
 proto.closeInsights=function(focus=true){if(!this.userCard)return;this.userCard.hidden=true;this.userCard.replaceChildren();this.insightMode=null;if(focus&&this.insightTrigger?.isConnected)this.insightTrigger.focus();this.insightTrigger=null;};
 proto.renderInsights=function(){
  const mode=this.insightMode,card=this.userCard;if(!mode||!card)return;
  const scroll=card.querySelector('.ktw-usercard-logs')?.scrollTop||0;
  card.replaceChildren();card.hidden=false;
  const head=el('div','ktw-usercard-head'),title=el('strong','',mode.type==='counts'?'Active chatters':mode.user.name);head.append(title,button('×',()=>this.closeInsights()));card.append(head);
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
 const mount=proto.mount;proto.mount=function(host){const ok=mount.call(this,host);if(ok){this.syncActivePlacement?.();if(!this.insightTimer){this.updateInsightCounts?.();this.insightTimer=setInterval(()=>this.refreshInsights(),5000);this.placementTimer=setInterval(()=>this.syncActivePlacement?.(),2000);document.addEventListener('click',this.insightOutside);}}return ok;};
 const detach=proto.detach;proto.detach=function(){clearInterval(this.insightTimer);clearInterval(this.placementTimer);this.insightTimer=null;this.placementTimer=null;this.countButton?.remove();document.removeEventListener('click',this.insightOutside);this.closeInsights(false);return detach.call(this);};
 const reset=proto.reset;proto.reset=function(){this.history=new KTW.chatInsights.ChatHistory();this.closeInsights(false);reset.call(this);this.updateInsightCounts?.();};
 const native=proto.setNativeMode;proto.setNativeMode=function(value){this.closeInsights(false);const result=native.call(this,value);this.syncActivePlacement?.();return result;};
})();
