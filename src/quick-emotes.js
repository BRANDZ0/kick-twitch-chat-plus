// Platform/channel-scoped emote rankings. No message content is stored.
(() => {
 const KTW=window.KTW;
 const key=e=>e.type+':'+String(e.id)+':'+e.name;
 function valid(e){return !!e&&['kick','twitch','7tv'].includes(e.type)&&typeof e.name==='string'&&e.name.length>0&&e.name.length<=100&&!/\s/.test(e.name)&&/^[a-zA-Z0-9_-]{1,100}$/.test(String(e.id));}
 function forPlatform(e,p){return valid(e)&&(e.type==='7tv'||e.type===p);}
 function normalize(rows,p){return (Array.isArray(rows)?rows:[]).filter(e=>forPlatform(e,p)&&Number.isFinite(e.count)&&e.count>0&&Number.isFinite(e.last)).map(e=>({name:e.name,id:String(e.id),type:e.type,count:Math.min(1000000,e.count),last:e.last})).slice(0,80);}
 function rank(entries,history,p,limit=8){const seen=new Set(),scores=new Map(normalize(history,p).map(e=>[key(e),e]));return (Array.isArray(entries)?entries:[]).filter(e=>{if(!forPlatform(e,p)||seen.has(key(e)))return false;seen.add(key(e));return true;}).map((e,i)=>({e,i,score:scores.get(key(e))})).sort((a,b)=>(b.score?.count||0)-(a.score?.count||0)||(b.score?.last||0)-(a.score?.last||0)||(b.e.type===p?1:0)-(a.e.type===p?1:0)||(b.e.observed||0)-(a.e.observed||0)||a.i-b.i).slice(0,limit).map(x=>x.e);}
 function record(history,entries,text,p,now=Date.now()){
  const map=new Map(normalize(history,p).map(e=>[key(e),e])), names=new Map(entries.filter(e=>forPlatform(e,p)).map(e=>[e.name,e]));
  for(const word of String(text).trim().split(/\s+/)){const e=names.get(word);if(!e)continue;const k=key(e),prev=map.get(k);map.set(k,{name:e.name,id:String(e.id),type:e.type,count:Math.min(1000000,(prev?.count||0)+1),last:now});}
  return [...map.values()].sort((a,b)=>b.last-a.last||b.count-a.count).slice(0,80);
 }
 function scope(p,channel){return 'ktwQuickEmotes:'+p+':'+String(channel||'').toLowerCase().slice(0,80);}
 function sendIntent({platform,channel,draft,reply,emote,entries,selectedKick}){
  if(!['kick','twitch'].includes(platform)||typeof channel!=='string'||!channel)return {ok:false,error:'No chat destination.'};
  if(reply&&(reply.invalid||reply.platform!==platform||reply.channel!==channel||typeof reply.id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(reply.id)))return {ok:false,error:'Reply destination changed. Select the message again.'};
  const validEntries=(Array.isArray(entries)?entries:[]).filter(e=>forPlatform(e,platform));
  if(emote&&(!forPlatform(emote,platform)||!validEntries.some(e=>key(e)===key(emote))))return {ok:false,error:'That emote is no longer available in this chat.'};
  const text=emote?emote.name:String(draft||'').trim();
  if(!text)return {ok:false};
  let wire=text;
  if(platform==='kick'){
   const native=new Map(validEntries.filter(e=>e.type==='kick').map(e=>[e.name,String(e.id)]));
   if(emote)wire=emote.type==='kick'?'[emote:'+emote.id+':'+emote.name+']':emote.name;
   else wire=text.replace(/\S+/g,w=>{const id=native.get(w);return id?'[emote:'+id+':'+w+']':w;});
  }
  return {ok:true,text,wire,replyId:reply?.id??null};
 }
 KTW.quickEmotes={key,rank,record,scope,forPlatform,sendIntent};
})();
