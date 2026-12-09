// Mount only into a confirmed native chat column; never relocate native nodes.
(() => {
 const KTW=window.KTW;
 const own=n=>!!n?.closest?.('#ktw-pane,.ktw2-dock');
 const rect=n=>n.getBoundingClientRect();
 const protectedSelector='[data-testid*="point" i],[data-testid*="reward" i],[data-testid*="prediction" i],[data-testid*="poll" i],[data-testid*="subscri" i],[data-a-target*="community-points" i],[data-a-target*="reward" i],[aria-label*="point" i],[aria-label*="reward" i],[aria-label*="prediction" i],[aria-label*="poll" i],[aria-label*="subscri" i],[title*="point" i],[title*="reward" i],[id*="channel-point" i],[class*="channel-point" i]';
 const specific={kick:'#chat-input,[data-testid="chat-input"],[data-placeholder="Send a message" i],[placeholder="Send a message" i],[aria-label="Send a message" i]',twitch:'[data-a-target="chat-input"],[data-test-selector="chat-input"],[data-placeholder="Send a message" i],[placeholder="Send a message" i],[aria-label="Send a message" i]'};
 const generic='textarea,[contenteditable="true"],[role="textbox"]';
 const sendSelector='#send-message-button,[data-testid="send-message-button"],[data-a-target="chat-send-button"],button[aria-label="Send message" i],button[aria-label="Send a message" i],button[title="Send message" i]';
 const emoteSelector='[data-testid*="quick-emote" i],[data-testid*="frequent-emote" i],[data-testid*="recent-emote" i],[id*="quick-emote" i],[class*="quick-emote" i],[class*="quickemote" i],[class*="emote-holder" i],[class*="emote-shortcut" i],[aria-label*="frequent emote" i],[aria-label*="recent emote" i]';
 const safe=n=>!n.matches(protectedSelector)&&!n.querySelector(protectedSelector);
 function fit(a,b){return a.width>=100&&Math.abs(a.left-b.left)<=55&&Math.abs(a.right-b.right)<=55;}
 function branch(node,parent){let n=node;while(n&&n.parentElement!==parent)n=n.parentElement;return n;}
 function locate(host,platform,previous=null){
  if(!host?.isConnected)return null;const h=rect(host);if(h.width<100)return null;
  let input=null,scope=null;
  for(let p=host.parentElement,i=0;p&&p!==document.body&&i<9;p=p.parentElement,i++){
   const b=rect(p);if(!fit(b,h)||b.height>window.innerHeight+120)break;
   const candidates=[...p.querySelectorAll(specific[platform]||generic),...p.querySelectorAll(generic)];
   input=candidates.find(n=>{
    if(own(n)||host.contains(n)||!n.isConnected)return false;
    if(previous?.input===n&&previous.column?.contains(n))return true;
    const q=rect(n),hint=[n.getAttribute('placeholder'),n.getAttribute('data-placeholder'),n.getAttribute('aria-label')].join(' ');
    return q.width>=80&&q.height>0&&q.left>=h.left-20&&q.right<=h.right+20&&q.top>=h.top+40&&(n.matches(specific[platform]||generic)||/send a message|chat message/i.test(hint));
   });
   if(input){scope=p;break;}
  }
  if(!input)return null;
  // Keep the highest narrow, vertically stacked chat column, stopping before page-level layout.
  let column=null;
  for(let p=scope,i=0;p&&p!==document.body&&i<6;p=p.parentElement,i++){
   const b=rect(p),s=getComputedStyle(p);if(!fit(b,h)||b.height>window.innerHeight+120)break;
   if((s.display==='flex'||s.display==='inline-flex')&&s.flexDirection==='column'&&!/auto|scroll/.test(s.overflowY)&&branch(host,p)!==branch(input,p))column=p;
  }
  return {input,scope,column,host,platform};
 }
 function suppression(layout,already=new Set()){
  if(!layout?.input?.isConnected)return [];
  const {input,scope,host}=layout,result=new Set();
  const add=n=>{if(n&&n!==scope&&!own(n)&&!n.contains(host)&&safe(n))result.add(n);};
  // Find the narrow input frame (including picker icons) without requiring a send button:
  // Kick hides that button when the draft is empty.
  const inputRect=rect(input),baseWidth=rect(host).width;
  let frame=input;
  if(already.size&&inputRect.height===0){for(const n of already)if(n.contains(input)){frame=n;break;}}
  else for(let n=input.parentElement,i=0;n&&n!==scope&&i<5;n=n.parentElement,i++){
   if(own(n)||n.contains(host)||!safe(n))break;
   const b=rect(n);if(b.height<=0||b.height>100||b.width>baseWidth+25||b.width<80||b.height>Math.max(70,inputRect.height+38))break;
   // Never hide a wrapper carrying an unrelated labeled control.
   const controls=[...n.querySelectorAll('button,[role="button"],a[href]')];
   if(controls.some(c=>{const label=[c.getAttribute('aria-label'),c.getAttribute('title'),c.textContent].join(' ').trim();return label&&!/^(send( a)? message|send|chat|emotes?|emoji|7tv|open emote picker|toggle emote picker)$/i.test(label.replace(/\s+/g,' '));}))break;
   frame=n;
  }
  add(frame);
  const near=frame.parentElement;
  if(near&&!near.contains(host)){
   for(const n of near.querySelectorAll(sendSelector))add(n);
   for(const n of near.querySelectorAll(emoteSelector)){const b=rect(n);if(b.height<=100)add(n);}
  }
  // A quick emote row may be a sibling of the input frame or one level higher.
  for(let p=frame.parentElement,i=0;p&&p!==scope&&i<3;p=p.parentElement,i++){
   if(p.contains(host))break;
   for(const n of p.children){
    if(n.contains(input)||n.contains(host)||own(n)||!safe(n)||n.querySelector(generic))continue;
    const b=rect(n),imgs=[...n.querySelectorAll('img')];
    if(b.height<12||b.height>90||imgs.length<3||n.textContent.trim().length>12)continue;
    if(imgs.every(img=>/\/emotes?\/|cdn\.7tv\.app|static-cdn\.jtvnw\.net\/emoticons/i.test(img.getAttribute('src')||'')))add(n);
   }
   for(const n of p.querySelectorAll(sendSelector)){const b=rect(n);if(b.height<=70)add(n);}
  }
  // Keep suppression stable across repeated DOM scans of already hidden nodes.
  for(const n of already)if(n.isConnected&&scope.contains(n)&&safe(n))add(n);
  return [...result];
 }
 KTW.chatDock={locate,suppression};
})();
