import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import worker from '../dist/server/index.js';
import {FIREBASE_CONFIG} from '../web/firebase-config.js';

const database=new DatabaseSync(':memory:');
database.exec(fs.readFileSync('drizzle/0000_question_bank.sql','utf8'));
const DB={prepare(sql){let params=[];return {bind(...p){params=p;return this},async first(){return database.prepare(sql).get(...params)||null},async all(){return {results:database.prepare(sql).all(...params)}},async run(){const r=database.prepare(sql).run(...params);return {meta:{changes:r.changes}}}}}};
const env={DB};
const payload=uid=>({sub:uid,aud:FIREBASE_CONFIG.projectId,iss:"https://securetoken.google.com/"+FIREBASE_CONFIG.projectId,iat:Math.floor(Date.now()/1000)-10,auth_time:Math.floor(Date.now()/1000)-60,exp:Math.floor(Date.now()/1000)+3600,email_verified:true,firebase:{sign_in_provider:"google.com"}});
const segment=x=>Buffer.from(JSON.stringify(x)).toString("base64url");
const token=(uid,override={})=>segment({alg:"RS256",kid:"mock-test-key"})+"."+segment({...payload(uid),...override})+".mockSignature";
const alice=token("alice-test"),bob=token("bob-test"),disabled=token("disabled-test"),wrongProject=token("alice-test",{aud:"wrong-project"}),password=token("alice-test",{firebase:{sign_in_provider:"password"}}),fake=token("forged-user");
const allowed=new Map([
 [alice,{localId:"alice-test",emailVerified:true,providerUserInfo:[{providerId:"google.com"}]}],
 [bob,{localId:"bob-test",emailVerified:true,providerUserInfo:[{providerId:"google.com"}]}],
 [disabled,{localId:"disabled-test",emailVerified:true,disabled:true,providerUserInfo:[{providerId:"google.com"}]}]
]);
let calls=0;
globalThis.fetch=async(url,init)=>{
 assert.ok(String(url).startsWith("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key="));
 assert.equal(init.method,"POST");
 calls++;
 const u=allowed.get(JSON.parse(init.body).idToken);
 return new Response(JSON.stringify(u?{users:[u]}:{error:{message:"INVALID_ID_TOKEN"}}),{status:u?200:400,headers:{"content-type":"application/json"}});
};
async function req(path,body,auth,extra={}){
 const headers={...extra};if(body!==undefined){headers["content-type"]="application/json";headers.origin="https://sejarah.test"}if(auth)headers.authorization="Bearer "+auth;
 const res=await worker.fetch(new Request("https://sejarah.test"+path,{method:body===undefined?"GET":"POST",headers,body:body===undefined?undefined:JSON.stringify(body)}),env);
 return path.startsWith("/api/")?{status:res.status,...(await res.json())}:{status:res.status,text:await res.text()};
}
let r=await req("/");assert.equal(r.status,200);assert.ok(r.text.includes("studentLogin"));
assert.equal((await req("/firebase-auth.js")).status,200);
assert.equal((await req("/firebase-config.js")).status,200);
assert.equal((await req("/api/teacher/status")).authenticated,false);
assert.equal((await req("/api/teacher/status",undefined,alice)).authenticated,true);
assert.equal((await req("/api/teacher/status",undefined,disabled)).authenticated,false);
assert.equal((await req("/api/teacher/status",undefined,wrongProject)).authenticated,false);
assert.equal((await req("/api/teacher/status",undefined,password)).authenticated,false);
assert.equal((await req("/api/teacher/status",undefined,fake)).authenticated,false);
assert.equal((await req("/api/teacher/status",undefined,undefined,{"oai-authenticated-user-id":"forged-user"})).authenticated,false);
assert.equal((await req("/api/admin/setup",{code:"anything"},alice)).status,404);
assert.equal((await req("/api/teacher/claim",{code:"anything"},alice)).status,404);
const q={chapter_id:"t1b1",subtopic:"",scope:"both",exam_set:1,kind:"mcq",prompt:"Apakah maksud sumber primer?",options:["Bukti asal","Tafsiran kemudian","Cerita rekaan","Tajuk buku"],correct_index:0,explanation:"Sumber primer ialah bukti asal.",attestation:true};
assert.equal((await req("/api/teacher/questions",q)).status,401);
assert.equal((await req("/api/teacher/questions",q,fake)).status,401);
assert.equal((await req("/api/teacher/questions",{...q,correct_index:5},alice)).status,400);
assert.equal((await req("/api/teacher/questions",{...q,prompt:"Sila buka https://example.com"},alice)).status,400);
assert.equal((await req("/api/teacher/questions",{...q,attestation:false},alice)).status,400);
const practice="/api/questions?level=1&curriculum=KSSM&scope=practice&chapter=t1b1";
assert.equal((await req(practice)).questions.length,0);
const created=await req("/api/teacher/questions",q,alice);assert.equal(created.status,"approved");assert.ok(created.id);
assert.equal((await req(practice)).questions.length,1);
assert.equal((await req("/api/questions?level=1&curriculum=KSSM&scope=exam&set=1")).questions.length,1);
assert.equal((await req("/api/questions?level=1&curriculum=KSSM&scope=exam&set=2")).questions.length,0);
assert.equal((await req("/api/teacher/questions",undefined,bob)).questions.length,0);
assert.equal((await req("/api/teacher/questions",undefined,alice)).questions.length,1);
assert.ok(!("created_by" in (await req(practice)).questions[0]));
assert.equal((await req("/api/teacher/withdraw",{id:created.id},bob)).status,404);
assert.equal((await req("/api/teacher/withdraw",{id:created.id},alice)).status,"rejected");
assert.equal((await req(practice)).questions.length,0);
assert.ok(calls>0);
console.log("PASS: assets, Firebase account lookup, project/provider checks, rejected forged identity, direct publishing, validation, bank filters, ownership and withdrawal");

// Cross-origin GitHub Pages requests: exact origin only, no cookies or wildcard.
const pages="https://beanloko.github.io",unknown="https://untrusted.example";
const makeRequest=(path,method,headers,body)=>worker.fetch(new Request("https://sejarah.test"+path,{method,headers,body}),env);
let cross=await makeRequest("/api/teacher/status","OPTIONS",{"origin":pages,"access-control-request-method":"POST","access-control-request-headers":"authorization,content-type"});
assert.equal(cross.status,204);
assert.equal(cross.headers.get("access-control-allow-origin"),pages);
assert.ok(cross.headers.get("access-control-allow-headers").includes("Authorization"));
cross=await makeRequest(practice,"GET",{origin:pages});
assert.equal(cross.status,200);assert.equal(cross.headers.get("access-control-allow-origin"),pages);
cross=await makeRequest("/api/teacher/status","GET",{origin:pages,authorization:"Bearer "+alice});
assert.equal(cross.status,200);assert.equal((await cross.json()).authenticated,true);
cross=await makeRequest("/api/teacher/questions","POST",{origin:pages,"content-type":"application/json",authorization:"Bearer "+bob},JSON.stringify(q));
assert.equal(cross.status,201);assert.equal(cross.headers.get("access-control-allow-origin"),pages);
cross=await makeRequest("/api/teacher/questions","POST",{origin:unknown,"content-type":"application/json",authorization:"Bearer "+bob},JSON.stringify(q));
assert.equal(cross.status,403);assert.equal(cross.headers.get("access-control-allow-origin"),null);
cross=await makeRequest("/api/teacher/questions","POST",{origin:pages,"content-type":"application/json"},JSON.stringify(q));
assert.equal(cross.status,401);assert.equal(cross.headers.get("access-control-allow-origin"),pages);
cross=await makeRequest("/api/teacher/questions","OPTIONS",{"origin":unknown,"access-control-request-method":"POST","access-control-request-headers":"authorization,content-type"});
assert.equal(cross.status,403);
console.log("PASS: GitHub Pages preflight, exact allowed origin, public read, Google-authenticated cross-origin publish, denied unknown origin and unauthenticated writes");
