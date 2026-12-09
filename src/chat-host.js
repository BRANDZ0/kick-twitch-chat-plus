// Resolve the actual visible message area, not the chat header or native input.
(() => {
  const KTW=window.KTW;
  const selectors={twitch:[".seventv-chat-list","seventv-chat-list","[data-a-target='chat-scroller']",".chat-scrollable-area__message-container","[data-test-selector='chat-scrollable-area__message-container']"],kick:["#chatroom-messages"]};
  const inputSelector=":is(textarea,input[type=text],[contenteditable=true],[role=textbox],[data-a-target='chat-input']):not(#ktw-pane *)";
  function visible(node){if(!node?.isConnected||node.closest("#ktw-pane"))return false;const r=node.getBoundingClientRect(),s=getComputedStyle(node);return r.width>=100&&r.height>=60&&node.getClientRects().length>0&&s.visibility!=="hidden"&&s.display!=="none";}
  function scrolls(node){return /^(auto|scroll|overlay)$/.test(getComputedStyle(node).overflowY);}
  function safeParent(node){const a=node.getBoundingClientRect();let p=node.parentElement;for(let i=0;p&&i<3;i++,p=p.parentElement){if(!visible(p)||p===document.body||p.querySelector(inputSelector))return null;const b=p.getBoundingClientRect();if(b.width>a.width+90||b.height>a.height+110||b.height<a.height*.85)return null;if(!scrolls(p))return p;}return null;}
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
      if(!scrolls(node)&&!node.querySelector(inputSelector))return node;
      }
    }
    return null;
  };
})();
