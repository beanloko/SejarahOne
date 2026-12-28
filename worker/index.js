// Server implementation. The build prepends original web assets and the chapter catalogue.
const JSON_HEADERS={"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"};
const json=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:JSON_HEADERS});
const err=(message,status=400)=>json({error:message},status);
const now=()=>Date.now();
function identity(req){return req.headers.get("oai-authenticated-user-id")||null}
function clean(s,max){return typeof s==="string"?s.trim().slice(0,max):""}
function integer(v){return v===null||v===undefined||v===""?null:Number(v)}
async function hash(s){const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s));return [...new Uint8Array(bytes)].map(x=>x.toString(16).padStart(2,"0")).join("")}
async function sameCode(a,b){if(!a||!b)return false;const [x,y]=await Promise.all([hash(a),hash(b)]);let diff=0;for(let i=0;i<x.length;i++)diff|=x.charCodeAt(i)^y.charCodeAt(i);return diff===0}
async function roleFor(db,id){if(!id)return null;return (await db.prepare("SELECT role FROM teacher_roles WHERE user_id=?").bind(id).first())?.role||null}
async function publicationMode(db){return (await db.prepare("SELECT value FROM app_settings WHERE key='publication'").first())?.value==="direct"?"direct":"review"}
function publicQuestion(row){let options=[];try{options=JSON.parse(row.options_json||"[]")}catch{};return {id:row.id,chapter_id:row.chapter_id,level:row.level,curriculum:row.curriculum,subtopic:row.subtopic,scope:row.scope,exam_set:row.exam_set,kind:row.kind,prompt:row.prompt,options,correct_index:row.correct_index,model_answer:row.model_answer,explanation:row.explanation,status:row.status,created_at:row.created_at}}
async function body(req){if(!req.headers.get("content-type")?.includes("application/json"))throw new Error("Format permintaan tidak sah.");const text=await req.text();if(text.length>18000)throw new Error("Permintaan terlalu panjang.");return JSON.parse(text)}
function validateQuestion(v){
 const chapter=CATALOG[v.chapter_id];if(!chapter)return {error:"Pilih bab yang sah."};
 const subtopic=clean(v.subtopic,120);if(subtopic&&!chapter.points.includes(subtopic))return {error:"Pilih subtopik yang sah."};
 const scope=v.scope;if(!["practice","exam","both"].includes(scope))return {error:"Pilih penggunaan soalan."};
 let set=integer(v.exam_set);if(scope==="practice")set=null;else if(!Number.isInteger(set)||set<1||set>(chapter.level===5?5:3))return {error:"Pilih set kertas ujian."};
 const kind=v.kind;if(!["mcq","structured"].includes(kind))return {error:"Pilih jenis soalan."};
 const prompt=clean(v.prompt,700),explanation=clean(v.explanation,1000);if(prompt.length<8)return {error:"Soalan terlalu pendek."};if(v.attestation!==true)return {error:"Sila sahkan kandungan asal, tepat dan sesuai untuk pelajar."};
 if(kind==="mcq"){const options=Array.isArray(v.options)?v.options.map(o=>clean(o,400)):[];const correct=integer(v.correct_index);if(options.length!==4||options.some(o=>!o)||new Set(options.map(s=>s.toLowerCase())).size!==4||!Number.isInteger(correct)||correct<0||correct>3)return {error:"Masukkan empat pilihan unik dan jawapan betul."};return {chapter,subtopic,scope,set,kind,prompt,options,correct,model:options[correct],explanation};}
 const model=clean(v.model_answer,1200);if(model.length<4)return {error:"Masukkan skema jawapan."};return {chapter,subtopic,scope,set,kind,prompt,options:[],correct:null,model,explanation}
}
async function api(req,env,url){
 const db=env.DB;if(!db)return err("Bank soalan belum bersedia.",503);
 const path=url.pathname,method=req.method,id=identity(req);
 if(method==="POST"){
  const origin=req.headers.get("origin");
  if(origin&&origin!==url.origin)return err("Permintaan rentas laman tidak dibenarkan.",403)
 }
 if(path==="/api/questions"&&method==="GET"){
  const level=integer(url.searchParams.get("level")),scope=url.searchParams.get("scope"),chapterId=url.searchParams.get("chapter"),curriculum=url.searchParams.get("curriculum")||"KSSM",set=integer(url.searchParams.get("set"));
  if(!Number.isInteger(level)||level<1||level>5||!["KSSM","KP2027"].includes(curriculum)||(curriculum==="KP2027"&&level!==1)||!["practice","exam"].includes(scope))return err("Penapis tidak sah.");
  if(chapterId&&(!CATALOG[chapterId]||CATALOG[chapterId].level!==level||CATALOG[chapterId].curriculum!==curriculum))return err("Bab tidak sah.");
  if(scope==="exam"&&(!Number.isInteger(set)||set<1||set>(level===5?5:3)))return err("Set tidak sah.");
  let sql="SELECT * FROM questions WHERE status='approved' AND level=? AND curriculum=? AND (scope=? OR scope='both')";const params=[level,curriculum,scope];if(chapterId){sql+=" AND chapter_id=?";params.push(chapterId)}if(scope==="exam"){sql+=" AND exam_set=?";params.push(set)}sql+=" ORDER BY created_at DESC LIMIT 120";
  const rows=(await db.prepare(sql).bind(...params).all()).results||[];
  return json({questions:rows.map(publicQuestion)})
 }
 if(path==="/api/teacher/status"&&method==="GET"){
  const role=await roleFor(db,id);const hasAdmin=!!(await db.prepare("SELECT user_id FROM teacher_roles WHERE role='admin' LIMIT 1").first());
  return json({authenticated:!!id,role,setupAvailable:!!env.ADMIN_SETUP_CODE&&!hasAdmin,publication:await publicationMode(db)})
 }
 if(!id)return err("Log masuk ChatGPT diperlukan untuk portal guru.",401);
 const role=await roleFor(db,id);
 if(path==="/api/admin/setup"&&method==="POST"){
  if(role==="admin")return json({role:"admin"});
  const v=await body(req);
  if(!env.ADMIN_SETUP_CODE||!(await sameCode(clean(v.code,100),env.ADMIN_SETUP_CODE)))return err("Kod persediaan tidak sah.",403);
  // Single administrator bootstrap, allowed only while no admin exists.
  const result=await db.prepare("INSERT INTO teacher_roles(user_id,role,created_at) SELECT ?,'admin',? WHERE NOT EXISTS (SELECT 1 FROM teacher_roles WHERE role='admin') ON CONFLICT(user_id) DO UPDATE SET role='admin'").bind(id,now()).run();
  if(!result.meta?.changes)return err("Pentadbir sudah didaftarkan.",409);
  return json({role:"admin"})
 }
 if(path==="/api/teacher/claim"&&method==="POST"){
  if(role)return json({role});
  const v=await body(req),code=clean(v.code,100).toUpperCase();if(!code)return err("Masukkan kod jemputan.");
  const digest=await hash(code);
  const claimed=await db.prepare("UPDATE teacher_invites SET used_by=? WHERE code_hash=? AND used_by IS NULL AND expires_at>?").bind(id,digest,now()).run();
  if(!claimed.meta?.changes)return err("Kod jemputan tidak sah, digunakan atau tamat tempoh.",403);
  await db.prepare("INSERT INTO teacher_roles(user_id,role,created_at) VALUES (?,'teacher',?) ON CONFLICT(user_id) DO NOTHING").bind(id,now()).run();
  return json({role:"teacher"})
 }
 if(!role)return err("Akses guru belum disahkan.",403);
 if(path==="/api/teacher/questions"&&method==="GET"){
  let sql="SELECT * FROM questions WHERE created_by=? ORDER BY created_at DESC LIMIT 100";let data=(await db.prepare(sql).bind(id).all()).results||[];return json({questions:data.map(publicQuestion)})
 }
 if(path==="/api/teacher/questions"&&method==="POST"){
  const v=await body(req),q=validateQuestion(v);if(q.error)return err(q.error);
  const recent=await db.prepare("SELECT COUNT(*) AS n FROM questions WHERE created_by=? AND created_at>?").bind(id,now()-86400000).first();if((recent?.n||0)>=50)return err("Had sumbangan harian dicapai. Cuba lagi esok.",429);
  const status=(role==="admin"||await publicationMode(db)==="direct")?"approved":"pending",qid=crypto.randomUUID(),t=now();
  await db.prepare("INSERT INTO questions (id,created_by,chapter_id,level,curriculum,subtopic,scope,exam_set,kind,prompt,options_json,correct_index,model_answer,explanation,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(qid,id,v.chapter_id,q.chapter.level,q.chapter.curriculum,q.subtopic,q.scope,q.set,q.kind,q.prompt,JSON.stringify(q.options),q.correct,q.model,q.explanation,status,t,t).run();
  return json({id:qid,status},201)
 }
 if(role!=="admin")return err("Akses pentadbir diperlukan.",403);
 if(path==="/api/admin/invite"&&method==="POST"){
  const code="GURU-"+[...crypto.getRandomValues(new Uint8Array(10))].map(x=>x.toString(16).padStart(2,"0")).join("").toUpperCase(),t=now();await db.prepare("INSERT INTO teacher_invites(code_hash,created_at,expires_at) VALUES(?,?,?)").bind(await hash(code),t,t+7*86400000).run();return json({code,expires_at:t+7*86400000},201)
 }
 if(path==="/api/admin/questions"&&method==="GET"){
  const status=url.searchParams.get("status")||"pending";if(!["pending","approved","rejected"].includes(status))return err("Status tidak sah.");
  const rows=(await db.prepare("SELECT * FROM questions WHERE status=? ORDER BY created_at DESC LIMIT 200").bind(status).all()).results||[];return json({questions:rows.map(publicQuestion)})
 }
 if(path==="/api/admin/moderate"&&method==="POST"){
  const v=await body(req);if(!["approved","rejected"].includes(v.status)||typeof v.id!=="string")return err("Keputusan tidak sah.");
  const r=await db.prepare("UPDATE questions SET status=?,updated_at=? WHERE id=?").bind(v.status,now(),v.id).run();if(!r.meta?.changes)return err("Soalan tidak dijumpai.",404);return json({status:v.status})
 }
 if(path==="/api/admin/publication"&&method==="POST"){
  const v=await body(req);if(!["review","direct"].includes(v.mode))return err("Pilihan tidak sah.");
  await db.prepare("INSERT INTO app_settings(key,value) VALUES('publication',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(v.mode).run();return json({publication:v.mode})
 }
 return err("Laluan tidak dijumpai.",404)
}
export default {async fetch(req,env){
 const url=new URL(req.url);
 if(url.pathname.startsWith("/api/")){try{return await api(req,env,url)}catch(e){console.error("API error",e?.message||"unknown");return err("Bank soalan tidak dapat memproses permintaan. Cuba semula.",500)}}
 if(req.method!=="GET"&&req.method!=="HEAD")return new Response("Method not allowed",{status:405});
 const key=url.pathname==="/"?"/index.html":url.pathname;
 const a=ASSETS[key];if(!a)return new Response("Halaman tidak dijumpai",{status:404});
 const headers={"content-type":a.type,"cache-control":key.endsWith(".png")?"public, max-age=86400":"no-cache","x-content-type-options":"nosniff","referrer-policy":"same-origin"};
 return new Response(req.method==="HEAD"?null:(a.base64?Uint8Array.from(atob(a.base64),c=>c.charCodeAt(0)):a.text),{headers});
}};
