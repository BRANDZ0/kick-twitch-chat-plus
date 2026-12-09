// Locate a visible native stream viewer counter without altering its text or chat layout.
(() => {
 const KTW=window.KTW;
 const selectors={
  twitch:['strong[data-a-target="animated-channel-viewers-count"]','[data-a-target="animated-channel-viewers-count"]','[data-test-selector="animated-channel-viewers-count"]'],
  kick:['[data-testid="viewer-count"]','[data-testid="viewers-count"]','[data-testid*="viewer-count" i]','[aria-label*="viewer" i][aria-label*="count" i]']
 };
 const exclude='#ktw-pane,.ktw2-dock,.ktw-stream-active-count,nav,[role="navigation"],[data-a-target="side-nav-card"],[data-testid="livestream-card"],[data-testid="stream-card"]';
 const number=/\d[\d.,\s\u00a0]*(?:[kKmM])?/;
 function visible(n){
  if(!n?.isConnected||n.closest(exclude))return false;
  const r=n.getBoundingClientRect(),s=getComputedStyle(n);
  return r.width>0&&r.height>0&&r.width<550&&r.height<100&&s.visibility!=='hidden'&&s.display!=='none'&&n.getClientRects().length>0;
 }
 function usable(n){
  if(!visible(n))return false;
  const text=(n.textContent||'').trim(),label=n.getAttribute('aria-label')||'';
  return text.length<90&&number.test(text+' '+label);
 }
 function distance(a,b){return Math.abs((a.left+a.right-b.left-b.right)/2)+Math.abs((a.top+a.bottom-b.top-b.bottom)/2);}
 function find(platform){
  const titleSelector=platform==='kick'?'[data-testid="livestream-title"]':'[data-a-target="stream-title"],[data-test-selector="stream-title"]';
  const title=[...document.querySelectorAll(titleSelector)].find(n=>n.isConnected&&n.getClientRects().length>0&&!n.closest(exclude));
  const titleRect=title?.getBoundingClientRect();
  for(const sel of selectors[platform]||[]){
   const candidates=[...document.querySelectorAll(sel)].filter(usable);
   if(!candidates.length)continue;
   if(titleRect)candidates.sort((a,b)=>distance(a.getBoundingClientRect(),titleRect)-distance(b.getBoundingClientRect(),titleRect));
   for(const n of candidates){
    // Never nest our button inside a native interactive element.
    const anchor=n.closest('button,a,[role="button"]')||n;
    if(visible(anchor)&&anchor.parentElement&&!anchor.parentElement.closest(exclude))return anchor;
   }
  }
  return null;
 }
 function mount(badge,platform,enabled){
  if(!enabled){badge.remove();return false;}
  const anchor=find(platform);
  if(!anchor){badge.remove();return false;}
  if(anchor.nextElementSibling!==badge)anchor.after(badge);
  return true;
 }
 KTW.activeCountPlacement={find,mount};
})();
