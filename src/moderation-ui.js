(() => {
 const KTW=window.KTW,{kinds,actionLabel,duration}=KTW.moderationLog;
 const el=(tag,cls,value)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(value!=null)n.textContent=value;return n;};
 const btn=(value,fn)=>{const n=el('button','ktw-insight-button',value);n.type='button';n.addEventListener('click',fn);return n;};
 const platform=p=>p==='kick'?'Kick':'Twitch', fmt=new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit',second:'2-digit'});
 const time=t=>fmt.format(new Date(t)), clean=t=>String(t||'').replace(/\[emote:\d+:([^\]]*)\]/g,'$1');
 const actor=e=>e.actor|| (e.automated?'Kick automated moderation':e.src==='twitch'?'Not provided by Twitch chat':'Not provided by Kick');
 function render(pane,card,mode){
  card.__ktwModMode=mode;
  const controls=el('div','ktw-mod-controls'),platforms=el('div','ktw-mod-filters'),summary=el('div','ktw-mod-summary'),search=el('input','ktw-mod-search'),kind=el('select','ktw-mod-select'),list=el('div','ktw-usercard-logs ktw-mod-list');
  search.type='search';search.placeholder='Search user, moderator or reason';search.value=mode.search;search.setAttribute('aria-label',search.placeholder);
  for(const value of ['all',...kinds]){const opt=el('option','',value==='all'?'All actions':actionLabel({kind:value}));opt.value=value;kind.append(opt);}kind.value=mode.kind;kind.setAttribute('aria-label','Filter moderation action');
  const filters=new Map();for(const p of ['all','kick','twitch']){const b=btn(p==='all'?'All':platform(p),()=>{mode.filter=p;refresh(true);});filters.set(p,b);platforms.append(b);}
  controls.append(platforms,search,kind);card.append(summary,controls,el('div','ktw-insight-note','Session only · local message history · Twitch public chat does not identify moderators.'),list);
  let last=-1;
  function refresh(force=false){
   const log=pane.modLog;if(!force&&last===log.version)return;last=log.version;
   const rows=log.query({platform:mode.filter,kind:mode.kind,search:mode.search}),oldTop=list.scrollTop;
   const all=log.rows,counts=Object.fromEntries(kinds.map(k=>[k,all.filter(e=>e.kind===k).length]));
   summary.textContent=all.length+' actions · '+counts.delete+' deleted · '+counts.timeout+' timeouts · '+counts.ban+' bans';
   for(const [p,b] of filters)b.setAttribute('aria-pressed',String(p===mode.filter));
   // Search and filters stay mounted, preserving focus while events arrive.
   list.replaceChildren();
   if(!rows.length)list.append(el('div','ktw-insight-note',all.length?'No matching actions.':'No moderation actions observed yet.'));
   for(const e of rows){
    const item=el('article','ktw-mod-entry');item.dataset.kind=e.kind;
    const head=el('div','ktw-mod-entry-head'),badge=el('span','ktw-mod-platform ktw-active-'+e.src,platform(e.src)),label=el('strong','ktw-mod-action',actionLabel(e)),clock=el('span','ktw-insight-time',time(e.ts));head.append(badge,label,clock);item.append(head);
    const user=el('div','ktw-mod-person');user.append(el('span','ktw-mod-caption','User '),el('strong','',e.user.name|| (e.user.id?'ID '+e.user.id:e.kind==='clear'?'Entire chat':'Unknown')));item.append(user);
    const by=el('div','ktw-mod-person');by.append(el('span','ktw-mod-caption','By '),el('span',e.actor||e.automated?'':'ktw-mod-unknown',actor(e)));item.append(by);
    if(e.duration)item.append(el('div','ktw-mod-reason','Duration: '+duration(e.duration)));
    if(e.reason)item.append(el('div','ktw-mod-reason','Reason: '+e.reason));
    if(e.rules.length)item.append(el('div','ktw-mod-reason','Rules: '+e.rules.join(', ')));
    if(e.user.name){const a=el('a','ktw-insight-profile','Profile');a.href=(e.src==='kick'?'https://kick.com/':'https://www.twitch.tv/')+encodeURIComponent(e.user.login||e.user.slug||e.user.name);a.target='_blank';a.rel='noopener noreferrer';item.append(a);}
    const has=e.deleted||e.context.length;if(has){
     const b=btn((mode.expanded.has(e.key)?'Hide':'Show')+' context ('+(e.context.length+(e.deleted?1:0))+')',()=>{if(mode.expanded.has(e.key))mode.expanded.delete(e.key);else mode.expanded.add(e.key);refresh(true);});b.setAttribute('aria-expanded',String(mode.expanded.has(e.key)));item.append(b);
     if(mode.expanded.has(e.key)){
      const detail=el('div','ktw-mod-context');if(e.deleted){detail.append(el('strong','ktw-mod-caption','Deleted message'),el('div','ktw-revealed',time(e.deleted.ts)+' · '+clean(e.deleted.text)));}
      if(e.context.length){detail.append(el('strong','ktw-mod-caption','Previous locally observed messages'));for(const r of e.context.slice().reverse()){const line=el('div','ktw-mod-context-line');line.append(el('span','ktw-insight-time',time(r.ts)),el('span','', (r.deleted?'[Deleted] ':'')+clean(r.text)));detail.append(line);}}item.append(detail);
     }
    }else item.append(el('div','ktw-insight-note','No prior local messages available.'));
    list.append(item);
   }
   list.scrollTop=oldTop;
  }
  search.addEventListener('input',()=>{mode.search=search.value;refresh(true);});kind.addEventListener('change',()=>{mode.kind=kind.value;refresh(true);});card.__ktwModRefresh=refresh;refresh(true);
 }
 KTW.renderModerationPanel=render;
})();