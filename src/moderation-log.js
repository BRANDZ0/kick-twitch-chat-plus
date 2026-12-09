// Session-only moderation metadata and bounded, explicitly revealed local context.
(() => {
 const KTW=window.KTW, kinds=['delete','ban','timeout','unban','clear'];
 const text=(v,n=160)=>typeof v==='string'?v.trim().slice(0,n):'';
 const labels={delete:'Deleted message',ban:'Ban',timeout:'Timeout',unban:'Unban',clear:'Chat cleared'};
 const actionLabel=e=>labels[e.kind]||'Action';
 const duration=n=>{if(!Number.isFinite(n)||n<=0)return '';const d=Math.floor(n/86400),h=Math.floor(n%86400/3600),m=Math.floor(n%3600/60),s=Math.floor(n%60);return [d&&d+'d',h&&h+'h',m&&m+'m',s&&s+'s'].filter(Boolean).join(' ');};
 class ModerationLog{
  constructor({limit=200,contextLimit=20}={}){this.limit=limit;this.contextLimit=contextLimit;this.rows=[];this.next=0;this.version=0;}
  record(e,history,feed,accepted=true){
   if(!kinds.includes(e?.kind)||!['kick','twitch'].includes(e.src))return null;
   const target=e.kind==='delete'?history.get(e.src,e.messageId):null;
   const user={id:text(String(e.userId||target?.user?.id||'')),name:text(e.user||target?.user?.name||''),login:text(target?.user?.login||e.user||''),slug:text(target?.user?.slug||'')};
   const actor=text(e.actor),actorId=text(String(e.actorId||'')),eventId=text(String(e.eventId||'')),messageId=text(String(e.messageId||'')),ts=Number(e.ts)||Date.now();
   const match=this.rows.slice().reverse().find(r=>r.src===e.src&&r.kind===e.kind&&((messageId&&r.messageId===messageId)||(eventId&&r.eventId===eventId)));
   if(match){let changed=false;for(const [key,val] of Object.entries({actor,actorId,reason:text(e.reason,500),duration:e.duration,expiresAt:e.expiresAt})){if(val&&!match[key]){match[key]=val;changed=true;}}if(!match.user.name&&user.name){match.user=user;changed=true;}if(e.automated&&!match.automated){match.automated=true;changed=true;}if(!match.rules.length&&Array.isArray(e.rules)&&e.rules.length){match.rules=e.rules.map(v=>text(v)).filter(Boolean).slice(0,8);changed=true;}if(changed)this.version++;return match;}
   // Rejected fuzzy duplicates have no reliable identity; never guess attribution.
   if(!accepted)return null;
   if(e.kind==='clear'){for(const r of this.rows)if(r.src===e.src){r.context=[];r.deleted=null;}}
   const context=(user.name||user.id)&&e.kind!=='clear'?history.logs(e.src,user).filter(r=>r.ts<=ts&&r.id!==messageId).slice(0,this.contextLimit).map(r=>({id:r.id,ts:r.ts,text:text(r.text,1000),deleted:r.deleted})):[]; 
   const row={key:++this.next,src:e.src,kind:e.kind,ts,user,actor,actorId,eventId,messageId,reason:text(e.reason,500),duration:Number.isFinite(e.duration)&&e.duration>0?e.duration:null,expiresAt:Number.isFinite(e.expiresAt)?e.expiresAt:null,automated:e.automated===true,rules:Array.isArray(e.rules)?e.rules.map(v=>text(v)).filter(Boolean).slice(0,8):[],deleted:target?{ts:target.ts,text:text(target.text,1000)}:null,context,feed};
   this.rows.push(row);while(this.rows.length>this.limit)this.rows.shift();this.version++;return row;
  }
  query({platform='all',kind='all',search=''}={}){const q=search.trim().toLowerCase();return this.rows.filter(r=>(platform==='all'||r.src===platform)&&(kind==='all'||r.kind===kind)&&(!q||[r.user.name,r.user.login,r.user.id,r.actor,r.actorId,r.reason,...r.rules].some(v=>String(v||'').toLowerCase().includes(q)))).slice().reverse();}
 }
 KTW.moderationLog={ModerationLog,kinds,actionLabel,duration};
})();