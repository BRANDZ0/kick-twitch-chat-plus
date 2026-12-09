import {readFileSync} from 'node:fs';import vm from 'node:vm';import test from 'node:test';import assert from 'node:assert/strict';
const source=readFileSync(new URL('../src/chat-host.js',import.meta.url),'utf8');
function node(parent=null,{w=320,h=380,connected=true,hidden=false,overflow='hidden',input=false,own=false}={}){return {parentElement:parent,isConnected:connected,getBoundingClientRect:()=>({width:w,height:h}),getClientRects:()=>hidden?[]:[{}],closest:()=>own?{}:null,querySelector:()=>input?{}:null,style:{visibility:hidden?'hidden':'visible',display:hidden?'none':'block',overflowY:overflow}};}
function context(){const items=new Map(),body=node(null,{w:1500,h:900});const document={body,querySelectorAll:s=>items.get(s)||[]};const window={KTW:{}};vm.runInNewContext(source,{window,document,getComputedStyle:n=>n.style});return {items,body,find:window.KTW.findChatHost};}
const twitch="[data-a-target='chat-scroller']", seven=".seventv-chat-list", kick="#chatroom-messages";
test('native Twitch scroller mounts to visible host',()=>{const c=context(),host=node(c.body),list=node(host,{overflow:'auto'});c.items.set(twitch,[list]);assert.equal(c.find('twitch',null),host);});
test('7TV takes over after initial native load; old host is not kept',()=>{const c=context(),old=node(c.body),native=node(old,{overflow:'auto'});c.items.set(twitch,[native]);assert.equal(c.find('twitch',null),old);const next=node(c.body),replacement=node(next,{overflow:'auto'});c.items.set(seven,[replacement]);assert.equal(c.find('twitch',old),next);});
test('ignore hidden or detached 7TV containers',()=>{const c=context(),host=node(c.body),native=node(host,{overflow:'auto'});c.items.set(seven,[node(host,{hidden:true}),node(host,{connected:false})]);c.items.set(twitch,[native]);assert.equal(c.find('twitch',null),host);});
test('do not overlay a parent that also contains the native composer',()=>{const c=context(),unsafe=node(c.body,{input:true}),list=node(unsafe,{overflow:'auto'});c.items.set(kick,[list]);assert.equal(c.find('kick',null),null);});
test('prefer non-scrolling ancestor when immediate wrapper scrolls',()=>{const c=context(),outer=node(c.body),inner=node(outer,{overflow:'auto'}),list=node(inner,{overflow:'auto'});c.items.set(seven,[list]);assert.equal(c.find('twitch',null),outer);});
test('do not select chat nodes inside our own overlay',()=>{const c=context(),host=node(c.body);c.items.set(twitch,[node(host,{own:true})]);assert.equal(c.find('twitch',null),null);});

test('Twitch portal clips oversized chat to scroll viewport and native input',()=>{
 const items=new Map(),body={};const document={body,querySelectorAll:s=>items.get(s)||[]};
 const window={KTW:{},innerWidth:1400,innerHeight:900};
 const rect=(left,top,right,bottom)=>({left,top,right,bottom,width:right-left,height:bottom-top});
 const input={getBoundingClientRect:()=>rect(1050,780,1390,830)};
 const outer={parentElement:body,getBoundingClientRect:()=>rect(1050,100,1400,850),querySelectorAll:()=>[input],style:{overflowX:'hidden',overflowY:'hidden'}};
 const list={parentElement:outer,getBoundingClientRect:()=>rect(1050,-400,1400,2200),contains:()=>false};
 vm.runInNewContext(source,{window,document,getComputedStyle:n=>n.style});
 const r=window.KTW.chatViewport(list);
 assert.equal(r.left,1050);assert.equal(r.top,100);assert.equal(r.width,350);assert.equal(r.height,676);
});
