// Resolve the actual visible message area, not the chat header or native input.
(() => {
  const KTW=window.KTW;
  const selectors={twitch:[".seventv-chat-list","seventv-chat-list","[data-a-target='chat-scroller']",".chat-scrollable-area__message-container","[data-test-selector='chat-scrollable-area__message-container']"],kick:["#chatroom-messages"]};
  const inputSelector=":is(textarea,input[type=text],[contenteditable=true],[role=textbox],[data-a-target='chat-input']):not(#ktw-pane *, .ktw2-dock *)";
  function visible(node){if(!node?.isConnected||node.closest("#ktw-pane"))return false;const r=node.getBoundingClientRect(),s=getComputedStyle(node);return r.width>=100&&r.height>=60&&node.getClientRects().length>0&&s.visibility!=="hidden"&&s.display!=="none";}
  function scrolls(node){return /^(auto|scroll|overlay)$/.test(getComputedStyle(node).overflowY);}
  function safeParent(node){const a=node.getBoundingClientRect();let p=node.parentElement;for(let i=0;p&&i<3;i++,p=p.parentElement){if(!visible(p)||p===document.body||p.querySelector(inputSelector))return null;const b=p.getBoundingClientRect();if(b.width>a.width+90||b.height>a.height+110||b.height<a.height*.85)return null;if(!scrolls(p))return p;}return null;}
  KTW.chatViewport=function(host){
    const box=host.getBoundingClientRect();let left=Math.max(0,box.left),top=Math.max(0,box.top),right=Math.min(window.innerWidth,box.right),bottom=Math.min(window.innerHeight,box.bottom);
    for(let p=host.parentElement;p&&p!==document.body;p=p.parentElement){const s=getComputedStyle(p),r=p.getBoundingClientRect();if(/auto|scroll|hidden|clip|overlay/.test(s.overflowY)){top=Math.max(top,r.top);bottom=Math.min(bottom,r.bottom);}if(/auto|scroll|hidden|clip|overlay/.test(s.overflowX)){left=Math.max(left,r.left);right=Math.min(right,r.right);}}
    // The native composer is the lower boundary, even when 7TV uses an oversized inner list.
    for(let p=host.parentElement,i=0;p&&p!==document.body&&i<7;p=p.parentElement,i++){const controls=[...p.querySelectorAll(inputSelector)].filter(n=>!host.contains(n));for(const n of controls){const r=n.getBoundingClientRect();if(r.width>80&&r.height>0&&r.left<right&&r.right>left&&r.top>top+60)bottom=Math.min(bottom,r.top-4);}if(controls.length)break;}
    return {left,top,width:Math.max(0,right-left),height:Math.max(0,bottom-top)};
  };
  const layers=".seventv-chat-list,seventv-chat-list,.chat-scrollable-area__message-container,[data-test-selector='chat-scrollable-area__message-container'],[data-a-target='chat-scroller']";
  KTW.syncNativeMessages=function(pane,enabled){
   const {host,root}=pane,next=new Set();
   if(enabled&&host?.isConnected&&root.isConnected){const h=host.getBoundingClientRect();const add=n=>{if(n.isConnected&&!n.closest('#ktw-pane')&&!n.contains(root)&&!n.querySelector(inputSelector)&&!n.querySelector('[data-test-selector="chat-input-buttons-container"],[data-a-target*="pinned" i],[data-test-selector*="pinned" i]'))next.add(n);};
    if(host.matches(layers))add(host);for(const n of host.querySelectorAll(layers))add(n);
    for(let p=host.parentElement,i=0;p&&p!==document.body&&i<6;p=p.parentElement,i++){if(p.getBoundingClientRect().width>h.width+100)break;for(const n of p.querySelectorAll(layers)){const r=n.getBoundingClientRect();if(r.width>=80&&Math.abs(r.left-h.left)<65&&Math.abs(r.right-h.right)<65&&r.bottom>h.top&&r.top<h.bottom+120)add(n);}}
   }
   if(!next.size)delete root.dataset.ktwHideNativeMessages;
   for(const n of pane.nativeMessageLayers||[])if(!next.has(n))n.classList.remove('ktw-native-message-layer');
   for(const n of next)if(!n.classList.contains('ktw-native-message-layer'))n.classList.add('ktw-native-message-layer');
   pane.nativeMessageLayers=next;if(next.size)root.dataset.ktwHideNativeMessages='true';
  };
  KTW.findChatHost=function(platform,current){
    for(const sel of selectors[platform]||[]){
      const nodes=[...document.querySelectorAll(sel)].filter(visible);
      if(!nodes.length)continue;
      nodes.sort((a,b)=>b.getBoundingClientRect().height-a.getBoundingClientRect().height);
      for(const node of nodes){const parent=safeParent(node);
      if(parent&&parent===current)return current;
      if(parent)return parent;
      // A list can itself be the safest anchor when its parent contains the composer.
      // Do not mount inside a scroll container that scrolls with messages.
      if((platform==="twitch"||!scrolls(node))&&!node.querySelector(inputSelector))return node;
      }
    }
    return null;
  };
})();
