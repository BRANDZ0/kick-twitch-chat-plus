// Bounded, per-pane, memory-only history and observed active chatters.
(() => {
 const KTW=window.KTW=window.KTW||{},platform=p=>p==='kick'||p==='twitch';
 const userName=u=>String(u?.login||u?.slug||u?.name||'').toLowerCase();
 const identity=u=>u?.id?'id:'+String(u.id):userName(u)?'name:'+userName(u):'';
 const aliases=u=>[u?.login,u?.slug,u?.name].filter(Boolean).map(v=>String(v).toLowerCase());
 const matches=(a,b)=>a?.id&&b?.id?String(a.id)===String(b.id):aliases(a).some(v=>aliases(b).includes(v));
 const safeUser=u=>({id:u?.id?String(u.id).slice(0,100):null,name:String(u?.name||'').slice(0,100),login:String(u?.login||'').slice(0,100),slug:String(u?.slug||'').slice(0,100)});
 class ChatHistory {
  constructor({limit=2500,activeLimit=20000,windowMs=300000}={}){this.limit=limit;this.activeLimit=activeLimit;this.windowMs=windowMs;this.rows=new Map();this.activity={kick:new Map(),twitch:new Map()};this.nextPruneAt=0;}
  add(m,now=Date.now()){
   if(!platform(m.src)||!m.id||!identity(m.user))return;
   const key=m.src+':'+m.id;if(this.rows.has(key))return;
   const ts=Number(m.ts)||now;
   const row={src:m.src,id:String(m.id),ts,user:safeUser(m.user),text:String(m.src==='kick'?m.content||'':m.text||'').slice(0,2048),deleted:false};
   this.rows.set(key,row);while(this.rows.size>this.limit)this.rows.delete(this.rows.keys().next().value);
   if(ts<now-this.windowMs||ts>now+60000)return;
   const map=this.activity[m.src],k=identity(m.user),alias='name:'+userName(m.user);
   if(k.startsWith('id:')&&map.has(alias))map.delete(alias);
   const existing=map.get(k);if(!existing||existing.ts<ts){map.delete(k);map.set(k,{ts,user:row.user});}
   if(now>=this.nextPruneAt)this.prune(now);
   while(map.size>this.activeLimit)map.delete(map.keys().next().value);
  }
  prune(now=Date.now()){this.nextPruneAt=now+5000;for(const p of ['kick','twitch'])for(const [k,v] of this.activity[p])if(v.ts<now-this.windowMs)this.activity[p].delete(k);}
  counts(now=Date.now()){this.prune(now);return {kick:this.activity.kick.size,twitch:this.activity.twitch.size};}
  get(src,id){return this.rows.get(src+':'+id)||null;}
  logs(src,user){return [...this.rows.values()].filter(r=>r.src===src&&matches(r.user,user)).sort((a,b)=>b.ts-a.ts).slice(0,100);}
  moderate(e){
   if(e.kind==='delete'){const r=this.get(e.src,e.messageId);if(r)r.deleted=true;return r;}
   if(e.kind==='clear'||e.kind==='ban'||e.kind==='timeout'){
    const target={id:e.userId,name:e.user};
    for(const [key,r] of this.rows)if(r.src===e.src&&(e.kind==='clear'||matches(r.user,target)))this.rows.delete(key);
   }
   return null;
  }
 }
 KTW.chatInsights={ChatHistory,matches};
})();
