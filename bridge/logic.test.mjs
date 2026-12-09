import test from 'node:test';import assert from 'node:assert/strict';import {buildPayload,validateTarget} from './logic.mjs';
const id='aabbccdd-1234-5678-9abc-123456789abc';
test('Twitch replies use official parent ID and sender',()=>assert.deepEqual(buildPayload('twitch','123','456','Kappa',id),{broadcaster_id:'123',sender_id:'456',message:'Kappa',reply_parent_message_id:id}));
test('Kick replies use official parent ID and broadcaster user ID',()=>assert.deepEqual(buildPayload('kick','123','456','[emote:9:Hi]',id),{broadcaster_user_id:123,content:'[emote:9:Hi]',type:'user',reply_to_message_id:id}));
test('normal sends omit reply field',()=>assert.equal(Object.hasOwn(buildPayload('kick','123','456','hi',null),'reply_to_message_id'),false));
test('reject invalid or synthetic message IDs',()=>assert.throws(()=>buildPayload('twitch','123','456','hi','fake')));
test('reject injection and invalid destinations',()=>{assert.throws(()=>validateTarget('kick','../other'));assert.throws(()=>buildPayload('twitch','123','456','hi\nother',null));assert.throws(()=>buildPayload('kick','abc','456','hi',null));});
test('limits and grapheme counting',()=>{assert.throws(()=>buildPayload('kick','123','456','a'.repeat(501),null));assert.throws(()=>buildPayload('kick','123','456','👩‍💻'.repeat(300),null));assert.doesNotThrow(()=>buildPayload('kick','123','456','e\u0301'.repeat(500),null));});
