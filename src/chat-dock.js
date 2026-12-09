// Identify native input components inside the current chat column; never relocate native nodes.
(() => {
 const KTW=window.KTW;
 const own=n=>!!n?.closest?.('#ktw-pane,.ktw2-dock');
 const rect=n=>n.getBoundingClientRect();
 const protectedSelector='[data-testid*="point" i],[data-testid*="reward" i],[data-testid*="prediction" i],[data-testid*="poll" i],[data-testid*="subscri" i],[data-a-target*="community-points" i],[data-a-target*="reward" i],[aria-label*="point" i],[aria-label*="reward" i],[aria-label*="prediction" i],[aria-label*="poll" i],[aria-label*="subscri" i],[title*="point" i],[title*="reward" i],[id*="channel-point" i],[class*="channel-point" i]';
 const kickWrapper='#chat-input-wrapper,.chat-input-wrapper,[data-testid="chat-input-wrapper"]';
 const kickQuick='#quick-emotes-holder,.quick-emotes-holder,[data-testid="quick-emotes-holder"],[data-testid="quick-emotes"]';
 const kickPicker='#chat-emotes-picker-panel';
 const twitchActions='[data-test-selector="chat-input-buttons-container"],.chat-input__buttons-container';
 // Stable Twitch attributes from the inspected DOM. Find only the action row
 // belonging to the current chat input, not a page-wide points or settings button.
 function twitchActionRow(layout){
  if(layout?.platform!=='twitch'||!layout.host?.isConnected)return null;
  const {host,input}=layout,h=rect(host);
  const eligible=n=>!own(n)&&!host.contains(n)&&!n.contains(host)&&(!input||!n.contains(input))&&n.matches(twitchActions);
  // Prefer the nearest shared chat ancestor. The live 7TV list can be nested
  // inside a narrow or zero-width intermediary, so do not stop on its width.
  for(let p=host.parentElement,i=0;p&&p!==document.body&&i<16;p=p.parentElement,i++){
   const rows=[...p.querySelectorAll(twitchActions)].filter(eligible);
   const aligned=rows.filter(n=>{const r=rect(n);return n===layout.actions||n.classList?.contains('ktw2-native-suppressed')||r.width>=80&&Math.abs(r.left-h.left)<100&&Math.abs(r.right-h.right)<100&&r.top>=h.top-10;});
   if(aligned.length===1)return aligned[0];
   if(aligned.length>1)return null;
  }
  // The composer can be a sibling outside the chat-list branch.
  const rows=[...document.querySelectorAll(twitchActions)].filter(eligible).filter(n=>{const r=rect(n);return n===layout.actions||r.width>=80&&Math.abs(r.left-h.left)<70&&Math.abs(r.right-h.right)<70&&r.top>=h.top&&r.top<=window.innerHeight+100;});
  return rows.length===1?rows[0]:null;
 }
 const kickPoints='[data-testid="channel-points-button"]',kickGift='[data-testid="gift-shop-button"]',kickSettings='button[aria-label="Chat Settings"]';
 // Match the actual native Kick footer structure, not a guessed flex class.
 function kickFooter(layout){
  if(layout?.platform!=='kick'||!layout.wrapper)return null;
  const {wrapper,scope,host}=layout;
  for(let n=wrapper.parentElement,i=0;n&&n!==scope&&i<6;n=n.parentElement,i++){
   if(own(n)||n.contains(host)||host.contains(n)||!scope.contains(n))break;
   if(!n.querySelector(kickQuick)||!n.querySelector(kickPoints)||!n.querySelector(kickGift)||!n.querySelector(kickSettings))continue;
   if([...n.querySelectorAll(generic)].some(x=>!wrapper.contains(x)))continue;
   return n;
  }
  return null;
 }
 // Suppression classes are inert without a connected, visible extension pane.
 // Clear old markers too: an extension reload or native rerender can orphan them.
 function applySuppression(root,nodes){
  const next=new Set(nodes);
  if(!next.size)delete root.dataset.ktwNativeHide;
  for(const n of document.querySelectorAll('.ktw2-native-suppressed'))if(!next.has(n))n.classList.remove('ktw2-native-suppressed');
  for(const n of next)if(n.isConnected&&!n.classList.contains('ktw2-native-suppressed'))n.classList.add('ktw2-native-suppressed');
  if(next.size)root.dataset.ktwNativeHide='true';
  return next;
 }
 const specific={kick:'#chat-input,#message-input,[data-testid="chat-input"],[data-placeholder="Send a message" i],[placeholder="Send a message" i],[aria-label="Send a message" i]',twitch:'[data-a-target="chat-input"],[data-test-selector="chat-input"],[data-placeholder="Send a message" i],[placeholder="Send a message" i],[aria-label="Send a message" i]'};
 const generic='textarea,[contenteditable="true"],[role="textbox"]';
 const sendSelector='#send-message-button,[data-testid="send-message-button"],[data-a-target="chat-send-button"],button[aria-label="Send message" i],button[aria-label="Send a message" i],button[title="Send message" i]';
 const emoteSelector='[data-testid*="quick-emote" i],[data-testid*="frequent-emote" i],[data-testid*="recent-emote" i],[id*="quick-emote" i],[class*="quick-emote" i],[class*="quickemote" i],[class*="emote-holder" i],[class*="emote-shortcut" i],[aria-label*="frequent emote" i],[aria-label*="recent emote" i]';
 const safe=n=>!n.matches(protectedSelector)&&!n.querySelector(protectedSelector);
 function fit(a,b){return a.width>=100&&Math.abs(a.left-b.left)<=55&&Math.abs(a.right-b.right)<=55;}
 function branch(node,parent){let n=node;while(n&&n.parentElement!==parent)n=n.parentElement;return n;}
 function knownKick(host,previous){
  // Exact selectors take precedence over geometry and label heuristics, including after display:none.
  const room=host.closest('#channel-chatroom');
  const h=rect(host);
  for(let scope=host.parentElement,i=0;scope&&scope!==document.body&&i<10;scope=scope.parentElement,i++){
   if(room&&!room.contains(scope))break;
   const b=rect(scope);
   if(!room&&(b.width>h.width+100||b.height>window.innerHeight+120))break;
   const wrappers=[...scope.querySelectorAll(kickWrapper)].filter(n=>!own(n)&&!n.contains(host)&&!host.contains(n));
   const wrapper=wrappers.find(n=>n===previous?.wrapper)||wrappers.find(n=>{const r=rect(n);return room||previous?.scope?.contains(n)&&n.closest('.ktw2-native-suppressed')?true:r.width>0&&r.right>=h.left&&r.left<=h.right&&r.top>=h.top;});
   if(!wrapper)continue;
   const input=wrapper.querySelector(specific.kick)||wrapper.querySelector(generic)||wrapper;
   // Use the verified chatroom when available, otherwise extend only along the narrow footer branch.
   let boundary=room||scope;
   if(!room){for(let q=scope.parentElement,j=0;q&&q!==document.body&&j<2;q=q.parentElement,j++){const r=rect(q);if(r.width>h.width+100||r.height>window.innerHeight+120)break;boundary=q;}}
   return {input,wrapper,scope:boundary,column:null,host,platform:'kick'};
  }
  return null;
 }
 function locate(host,platform,previous=null){
  if(!host?.isConnected)return null;const h=rect(host);if(h.width<100)return null;
  if(platform==='kick'){const known=knownKick(host,previous);if(known)return known;}
  if(platform==='twitch'){
   // Verified Twitch footer may sit in a tall scroll/portal column. Require a
   // matching native input and its own send row, not a viewport-height guess.
   for(let p=host.parentElement,i=0;p&&p!==document.body&&i<10;p=p.parentElement,i++){
    const b=rect(p);const inputs=[...p.querySelectorAll('[data-a-target="chat-input"],[data-test-selector="chat-input"]')].filter(n=>!own(n)&&!host.contains(n)&&!n.contains(host));
    for(const candidate of inputs){
     const r=rect(candidate);
     if(candidate!==previous?.input&&!candidate.contains(previous?.input)&&!(r.width>=80&&r.height>0&&r.right>=h.left&&r.left<=h.right&&r.top>=h.top))continue;
     const input=candidate.matches(generic)?candidate:candidate.querySelector(generic)||candidate;
     const layout={input,scope:p,column:null,host,platform};
     const actions=twitchActionRow(layout);
     if(actions&&p.contains(actions))return {...layout,actions};
    }
   }
  }
  let input=null,scope=null;
  for(let p=host.parentElement,i=0;p&&p!==document.body&&i<9;p=p.parentElement,i++){
   const b=rect(p);if(!fit(b,h)||b.height>window.innerHeight+120)break;
   const candidates=[...p.querySelectorAll(specific[platform]||generic),...p.querySelectorAll(generic)];
   input=candidates.find(n=>{
    if(own(n)||host.contains(n)||!n.isConnected)return false;
    if(previous?.input===n&&previous.scope?.contains(n))return true;
    const q=rect(n),hint=[n.getAttribute('placeholder'),n.getAttribute('data-placeholder'),n.getAttribute('aria-label')].join(' ');
    return q.width>=80&&q.height>0&&q.left>=h.left-20&&q.right<=h.right+20&&q.top>=h.top+40&&(n.matches(specific[platform]||generic)||/send a message|chat message/i.test(hint));
   });
   if(input){scope=p;break;}
  }
  if(!input&&platform==='twitch'){const actions=twitchActionRow({host,platform,actions:previous?.actions});if(actions)return {host,platform,actions,input:null,scope:actions.parentElement};}
  if(!input)return null;
  // Keep the highest narrow, vertically stacked chat column, stopping before page-level layout.
  let column=null;
  for(let p=scope,i=0;p&&p!==document.body&&i<6;p=p.parentElement,i++){
   const b=rect(p),s=getComputedStyle(p);if(!fit(b,h)||b.height>window.innerHeight+120)break;
   if((s.display==='flex'||s.display==='inline-flex')&&s.flexDirection==='column'&&!/auto|scroll/.test(s.overflowY)&&branch(host,p)!==branch(input,p))column=p;
  }
  return {input,scope,column,host,platform};
 }
 function suppression(layout,already=new Set(),crossPlatform=false){
  if(!layout?.host?.isConnected)return [];
  const {input,scope,host}=layout,result=new Set();
  if(crossPlatform){const footer=kickFooter(layout);if(footer)return [footer];const actions=twitchActionRow(layout);if(actions)result.add(actions);}
  if(!input?.isConnected)return [...result];
  const add=n=>{if(n&&n!==scope&&scope.contains(n)&&!own(n)&&!n.contains(host)&&!host.contains(n)&&safe(n))result.add(n);};
  if(layout.platform==='kick'){
   const wrapper=layout.wrapper;
   if(wrapper&&safe(wrapper))add(wrapper);
   // These are independent siblings on Kick. Do not hide their shared parent (rewards/settings live there too).
   for(const n of scope.querySelectorAll(kickQuick+','+kickPicker+','+sendSelector))add(n);
   // Exact wrapper is the primary target; still find image-only quick bars from 7TV or other providers nearby.
   if(wrapper&&result.has(wrapper)){
    for(let q=wrapper.parentElement,i=0;q&&i<4;q=q.parentElement,i++){
     for(const n of q.children){
      if(n.contains(wrapper)||n.contains(host)||host.contains(n)||own(n)||!safe(n)||n.querySelector(generic))continue;
      const b=rect(n),imgs=[...n.querySelectorAll('img')];
      if(b.height>=12&&b.height<=95&&imgs.length>=2&&n.textContent.trim().length<=12&&imgs.every(img=>/\/emotes?\/|cdn\.7tv\.app|static-cdn\.jtvnw\.net\/emoticons|cdn\.betterttv\.net\/emote|cdn\.frankerfacez\.com\/emote/i.test(img.getAttribute('src')||'')))add(n);
     }
     if(q===scope)break;
    }
    for(const n of already)if(n.isConnected&&scope.contains(n)&&safe(n)&&!n.querySelector(kickPoints))add(n);
    return [...result];
   }
  }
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
  for(let p=frame.parentElement,i=0;p&&i<3;p=p.parentElement,i++){
   for(const n of p.children){
    if(n.contains(input)||n.contains(host)||own(n)||!safe(n)||n.querySelector(generic))continue;
    const b=rect(n),imgs=[...n.querySelectorAll('img')];
    if(b.height<12||b.height>90||imgs.length<3||n.textContent.trim().length>12)continue;
    if(imgs.every(img=>/\/emotes?\/|cdn\.7tv\.app|static-cdn\.jtvnw\.net\/emoticons/i.test(img.getAttribute('src')||'')))add(n);
   }
   for(const n of p.querySelectorAll(sendSelector)){const b=rect(n);if(b.height<=70)add(n);}
   if(p===scope)break;
  }
  // Keep suppression stable across repeated DOM scans of already hidden nodes.
  for(const n of already)if(n.isConnected&&scope.contains(n)&&safe(n))add(n);
  return [...result];
 }
 KTW.chatDock={locate,suppression,applySuppression,kickFooter,twitchActionRow};
})();
