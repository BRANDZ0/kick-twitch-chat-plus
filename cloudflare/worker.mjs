// Deploy as a Cloudflare Worker. Secrets are injected by Cloudflare, never bundled.
const ORIGIN = 'chrome-extension://anhfaolnigjnmabfkjejpeppicjpobkp';
const REDIRECT = 'https://anhfaolnigjnmabfkjejpeppicjpobkp.chromiumapp.org/kick';
const CLIENT_ID = '01M9E1D8H8WD59KKHQHVHENN01';
const TOKEN_URL = 'https://id.kick.com/oauth/token';
const valid = (x, max) => typeof x === 'string' && x.length > 0 && x.length <= max && !/[\x00-\x20\x7f]/.test(x);
function json(body, status=200, cors=false) {
 return new Response(JSON.stringify(body), {status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',...(cors?{'Access-Control-Allow-Origin':ORIGIN,'Vary':'Origin'}:{})}});
}
async function smallJson(req){
 const reader=req.body?.getReader();if(!reader)throw Error('missing body');
 const decoder=new TextDecoder('utf-8',{fatal:true});let n=0,s='';
 try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>12000){await reader.cancel();throw Error('body too large');}s+=decoder.decode(value,{stream:true});}s+=decoder.decode();return JSON.parse(s);}finally{reader.releaseLock();}
}
export default {async fetch(req,env){
 const u=new URL(req.url);
 if(req.method==='GET'&&['/','/health','/health/'].includes(u.pathname))return json({ok:true,service:'chat-plus-kick-oauth',configured:env.KICK_CLIENT_ID===CLIENT_ID&&Boolean(env.KICK_CLIENT_SECRET)});
 const cors=req.headers.get('Origin')===ORIGIN;
 if(!cors)return json({error:'Origin not permitted'},403);
 if(u.search||u.pathname!=='/token')return json({error:'Not found'},404,true);
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'300','Vary':'Origin'}});
 if(req.method!=='POST'||!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||''))return json({error:'POST JSON required'},405,true);
 if(env.KICK_CLIENT_ID!==CLIENT_ID||!env.KICK_CLIENT_SECRET)return json({error:'Authentication service not configured'},503,true);
 // Origin is a browser restriction, not authentication. A valid Kick code+PKCE
 // verifier or refresh token is still required. No arbitrary grant or redirect.
 if(env.AUTH_LIMIT){const result=await env.AUTH_LIMIT.limit({key:req.headers.get('CF-Connecting-IP')||'unknown'});if(!result.success)return json({error:'Try again later'},429,true);}
 let b;try{b=await smallJson(req);}catch{return json({error:'Invalid request'},400,true);}
 if(!b||typeof b!=='object'||Array.isArray(b))return json({error:'Invalid request'},400,true);
 let fields;
 if(b.grant_type==='authorization_code'&&valid(b.code,4096)&&typeof b.code_verifier==='string'&&/^[A-Za-z0-9._~-]{43,128}$/.test(b.code_verifier)){
 fields={grant_type:'authorization_code',code:b.code,code_verifier:b.code_verifier,redirect_uri:REDIRECT};
 }else if(b.grant_type==='refresh_token'&&valid(b.refresh_token,4096)){
 fields={grant_type:'refresh_token',refresh_token:b.refresh_token};
 }else return json({error:'Invalid grant'},400,true);
 try{
 const r=await fetch(TOKEN_URL,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({...fields,client_id:env.KICK_CLIENT_ID,client_secret:env.KICK_CLIENT_SECRET}),redirect:'error',signal:AbortSignal.timeout(15000)});
 if(!r.ok)return json({error:'Kick rejected the authorization request'},[400,401,403,429].includes(r.status)?r.status:502,true);
 const t=await r.json(),expiry=Number(t.expires_in);
 if(!valid(t.access_token,8192)||!Number.isFinite(expiry)||expiry<=0||expiry>31536000||!valid(t.refresh_token,8192))return json({error:'Invalid token response'},502,true);
 return json({access_token:t.access_token,refresh_token:t.refresh_token,expires_in:expiry},200,true);
 }catch{return json({error:'Kick authorization temporarily unavailable'},502,true);}
}};
