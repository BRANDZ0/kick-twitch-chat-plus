// Normalize public realtime events; never infer a moderation action from ordinary chat text.
(() => {
 const KTW=window.KTW=window.KTW||{};
 const str=v=>typeof v==='string'?v.trim().slice(0,160):'';
 const id=v=>typeof v==='string'||Number.isSafeInteger(v)?String(v).slice(0,160):'';
 const name=v=>str(typeof v==='string'?v:v?.username||v?.slug||v?.name);
 const count=v=>Number.isSafeInteger(Number(v))&&Number(v)>0&&Number(v)<=1000000?Number(v):null;
 const ts=v=>{const n=typeof v==='number'?v:Date.parse(v);return Number.isFinite(n)&&n>0?n:Date.now();};
 function kick(event,p){
  if(typeof event!=='string')return null;
  const type=event.split('\\').pop();
  p=p&&typeof p==='object'?p:{};
  const base={src:'kick',ts:ts(p.created_at||p.timestamp)};
  if(['MessageDeletedEvent','ChatMessageDeletedEvent'].includes(type)){
   const messageId=id(p.message?.id??p.message_id??p.messageId??p.id),actor=p.deleted_by||p.moderator, target=p.message?.sender||p.user;
   return messageId?{...base,kind:'delete',messageId,user:name(target),userId:id(target?.id??target?.user_id),actor:name(actor),actorId:id(actor?.id??actor?.user_id),automated:p.aiModerated===true,rules:Array.isArray(p.violatedRules)?p.violatedRules.slice(0,8).map(v=>str(typeof v==='string'?v:v?.name||v?.rule||v?.reason)).filter(Boolean):[],reason:str(p.reason)}:null;
  }
  if(['ChatroomClearEvent','ChatroomClearChatMessagesEvent'].includes(type))return {...base,kind:'clear',actor:name(p.cleared_by||p.moderator),text:'Chat was cleared'};
  if(['UserBannedEvent','UserUnbannedEvent'].includes(type)){
   const user=name(p.user)||name(p.banned_user)||name(p.username),userId=id(p.user?.id??p.user_id??p.banned_user?.id);
   if(!user&&!userId)return null;
   const actorData=type==='UserUnbannedEvent'?p.unbanned_by||p.moderator:p.banned_by||p.moderator,actor=name(actorData),actorId=id(actorData?.id??actorData?.user_id),label=user||'A user',reason=str(p.reason);
   if(type==='UserUnbannedEvent')return {...base,kind:'unban',user,userId,actor,actorId,reason,eventId:id(p.id),text:label+' was unbanned'+(actor?' by '+actor:'')};
   const expires=Date.parse(p.expires_at),minutes=count(p.duration),duration=minutes?minutes*60:Number.isFinite(expires)&&expires>base.ts?Math.ceil((expires-base.ts)/1000):null;
   const timed=p.permanent===false||(p.permanent!==true&&(Number.isFinite(expires)||minutes!==null));
   return {...base,kind:timed?'timeout':'ban',user,userId,actor,actorId,reason,duration:timed?duration:null,expiresAt:timed&&Number.isFinite(expires)?expires:null,eventId:id(p.id),text:label+(timed?' was timed out'+(duration?' for '+duration+'s':''):' was banned')+(actor?' by '+actor:'')};
  }
  if(['SubscriptionEvent','ChannelSubscriptionEvent'].includes(type)){
   const user=name(p.username)||name(p.user)||name(p.subscriber),months=count(p.months??p.duration);
   return user?{...base,kind:'sub',eventId:id(p.id),user,text:user+(months>1?' subscribed for '+months+' months':' subscribed')}:null;
  }
  if(['GiftedSubscriptionsEvent','LuckyUsersWhoGotGiftSubscriptionsEvent'].includes(type)){
   const user=name(p.gifter_username)||name(p.gifter)||name(p.username);
   const recipients=(Array.isArray(p.gifted_usernames)?p.gifted_usernames:Array.isArray(p.recipients)?p.recipients:[]).map(name).filter(Boolean).slice(0,100);
   const n=count(recipients.length)||count(p.quantity??p.count??p.total);
   if(!user&&!recipients.length&&!n)return null;
   return {...base,kind:'gift',eventId:id(p.id??p.gift_id),user,recipients,text:(user||'Someone')+' gifted '+(n||'')+' subscription'+(n===1?'':'s')+(recipients.length&&recipients.length<=3?' to '+recipients.join(', '):'')};
  }
  if(['StreamHostEvent','StreamHostedEvent'].includes(type)){const user=name(p.host_username)||name(p.user);const n=count(p.number_viewers??p.message?.numberOfViewers);return user?{...base,kind:'raid',user,text:user+' hosted the channel'+(n?' with '+n+' viewers':'')}:null;}
  return null;
 }
 function twitchNotice(tags,trailing){
  const type=tags['msg-id']||'',kind=({sub:'sub',resub:'sub',subgift:'gift',anonsubgift:'gift',submysterygift:'gift',anonsubmysterygift:'gift',raid:'raid',announcement:'announcement',bitsbadgetier:'bits',giftpaidupgrade:'sub',anongiftpaidupgrade:'sub',primepaidupgrade:'sub'})[type]||'notice';
  const text=str(tags['system-msg'])||((type==='announcement')?str(trailing):'');
  if(!text)return null;
  return {src:'twitch',kind,eventId:id(tags.id),ts:Number(tags['tmi-sent-ts'])||Date.now(),text,detail: type!=='announcement'?str(trailing):''};
 }
 function twitchClear(tags,user){const base={src:'twitch',ts:Number(tags['tmi-sent-ts'])||Date.now()};if(!user)return {...base,kind:'clear',text:'Chat was cleared'};const d=count(tags['ban-duration']);return {...base,kind:d?'timeout':'ban',user:str(user),userId:id(tags['target-user-id']),duration:d,text:user+(d?' was timed out for '+d+'s':' was banned')};}
 // Dedupe identical cross-transport notices, without collapsing separate events on one feed.
 class EventMemory{
  constructor(){this.ids=new Map();this.recent=new Map();this.deleted=new Map();this.userCuts=new Map();this.cleared=new Map();}
  prune(map,limit){while(map.size>limit)map.delete(map.keys().next().value);}
  accept(e,feed,now=Date.now()){
   const signature=[e.src,e.kind,e.messageId||'',e.userId||e.user||'',e.text||''].join('|');
   const stable=e.eventId?e.src+':'+e.kind+':'+e.eventId:e.kind==='delete'?e.src+':delete:'+e.messageId:null;
   if(stable&&this.ids.has(stable))return false;
   const prev=this.recent.get(signature);
   if(!stable&&prev&&now-prev.at<3000&&(prev.feed!==feed||e.kind==='clear'))return false;
   if(stable){this.ids.set(stable,now);this.prune(this.ids,4000);}
   this.recent.set(signature,{at:now,feed});this.prune(this.recent,1000);return true;
  }
  apply(e){
   if(e.kind==='delete'){this.deleted.set(e.src+':'+e.messageId,true);this.prune(this.deleted,4000);}
   if(e.kind==='clear')this.cleared.set(e.src,Math.max(this.cleared.get(e.src)||0,e.ts));
   if(e.kind==='ban'||e.kind==='timeout'){for(const k of [e.userId?'id:'+e.userId:'',e.user?'name:'+e.user.toLowerCase():''].filter(Boolean)){this.userCuts.set(e.src+':'+k,Math.max(this.userCuts.get(e.src+':'+k)||0,e.ts));}this.prune(this.userCuts,2000);}
  }
  blocks(m){if(this.deleted.has(m.src+':'+m.id))return true;const time=Number(m.ts)||0;if(this.cleared.has(m.src)&&time<=this.cleared.get(m.src))return true;const u=m.user||{},keys=[u.id?'id:'+u.id:'',...new Set([u.login,u.slug,u.name].filter(Boolean).map(v=>'name:'+String(v).toLowerCase()))].filter(Boolean);return keys.some(k=>this.userCuts.has(m.src+':'+k)&&time<=this.userCuts.get(m.src+':'+k));}
 }
 KTW.chatEvents={kick,twitchNotice,twitchClear,EventMemory};
})();
