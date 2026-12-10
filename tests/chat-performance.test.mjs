import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=p=>fs.readFileSync(new URL('../src/'+p,import.meta.url),'utf8');
test('active chatter pruning is not proportional to messages times users',()=>{
 const window={};vm.runInNewContext(read('chat-insights.js'),{window});
 const h=new window.KTW.chatInsights.ChatHistory();let calls=0;const prune=h.prune.bind(h);h.prune=(n)=>{calls++;return prune(n)};
 for(let i=0;i<12000;i++)h.add({src:'twitch',id:String(i),ts:1000000,user:{id:String(i)},text:'hi'},1000000+i%1000);
 assert.equal(calls,1);assert.equal(h.rows.size,2500);assert.equal(h.activity.twitch.size,12000);
 assert.equal(h.counts(1301000).twitch,0);
});
test('bursts are batched, bounded, deduplicated and cancelled',()=>{
 const window={KTW:{buildMessageRow:m=>({id:m.id}),chatEvents:{}}};let timer=0,cleared=0,appends=0,scrolls=0;let queued;
 const doc={createDocumentFragment:()=>({rows:[],appendChild(row){this.rows.push(row)}})};
 vm.runInNewContext(read('chat-pane.js'),{window,document:doc,setTimeout(fn){queued=fn;return ++timer},clearTimeout(){cleared++}});
 const p=Object.create(window.KTW.ChatPane.prototype);let history=0;
 Object.assign(p,{disposed:false,pendingRows:[],batchTimer:null,maxRows:350,hardMaxRows:500,seen:new Set(),seenQueue:[],following:true,events:{blocks:()=>false},history:{add(){history++}},list:{appendChild(f){appends++;assert.ok(f.rows.length<=350);assert.equal(f.rows.at(-1).id,'999')}},trim(){},scrollToBottom(){scrolls++}});
 for(let i=0;i<1000;i++)p.add({src:'twitch',id:String(i)},{});
 p.add({src:'twitch',id:'999'},{});assert.equal(history,1000);assert.equal(timer,1);assert.equal(appends,0);assert.equal(p.pendingRows.length,350);
 queued();assert.equal(appends,1);assert.equal(scrolls,1);assert.equal(p.pendingRows.length,0);
 p.add({src:'twitch',id:'1001'},{});p.cancelPending();assert.equal(p.pendingRows.length,0);assert.equal(p.batchTimer,null);assert.ok(cleared>=2);
});
test('trimming live rows avoids geometry reads',()=>{
 const window={};vm.runInNewContext(read('chat-pane.js'),{window});
 const p=Object.create(window.KTW.ChatPane.prototype);let rows=Array.from({length:500},()=>({getBoundingClientRect(){throw Error('unexpected layout read')},remove(){rows.splice(rows.indexOf(this),1)}}));
 Object.assign(p,{maxRows:350,hardMaxRows:500,following:true,list:{get childElementCount(){return rows.length},get children(){return rows}}});
 p.trim();assert.equal(rows.length,350);
});
