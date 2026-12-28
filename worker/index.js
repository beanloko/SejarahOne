// Server implementation. The build prepends original web assets and the chapter catalogue.
const JSON_HEADERS={"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"};
const json=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:JSON_HEADERS});
const err=(message,status=400)=>json({error:message},status);
const now=()=>Date.now();
const PAGES_ORIGIN="https://beanloko.github.io";
function getCorsOrigin(req,url){
 const origin=req.headers.get("origin");
 return !origin||origin===url.origin||origin===PAGES_ORIGIN;
}
function addCors(response,req){
 const origin=req.headers.get("origin");
 const headers=new Headers(response.headers);
 headers.set("Vary","Origin");
 if(origin===PAGES_ORIGIN){
  headers.set("Access-Control-Allow-Origin",PAGES_ORIGIN);
  headers.set("Access-Control-Allow-Methods","GET, POST, OPTIONS");
  headers.set("Access-Control-Allow-Headers","Authorization, Content-Type");
  headers.set("Access-Control-Max-Age","600");
 }
 return new Response(response.body,{status:response.status,headers});
}
function clean(s,max){return typeof s==="string"?s.trim().slice(0,max):""}
function integer(v){return v===null||v===undefined||v===""?null:Number(v)}
function tokenClaims(token){
 try{
  const parts=token.split(".");
  if(parts.length!==3||parts.some(x=>!x||!/^[A-Za-z0-9_-]+$/.test(x)))return null;
  const decode=s=>JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0))));
  const h=decode(parts[0]),p=decode(parts[1]),t=Math.floor(now()/1000);
  if(h.alg!=="RS256"||typeof h.kid!=="string"||p.aud!==FIREBASE_CONFIG.projectId||p.iss!=="https://securetoken.google.com/"+FIREBASE_CONFIG.projectId||typeof p.sub!=="string"||!p.sub||p.sub.length>128||!Number.isFinite(p.exp)||p.exp<=t||!Number.isFinite(p.iat)||p.iat>t+60||!Number.isFinite(p.auth_time)||p.auth_time>t+60||p.email_verified!==true||p.firebase?.sign_in_provider!=="google.com")return null;
  return p;
 }catch{return null}
}
async function googleIdentity(req){
 const token=req.headers.get("authorization")?.match(/^Bearer ([A-Za-z0-9_.-]+)$/i)?.[1];
 if(!token||token.length>12000)return null;
 const claims=tokenClaims(token);
 if(!claims)return null;
 // Google validates the signed ID token and returns the associated Firebase account.
 // Never accept client identity headers, decoded claims alone, or user-supplied UIDs.
 const res=await fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key="+encodeURIComponent(FIREBASE_CONFIG.apiKey),{
  method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({idToken:token})
 });
 if(res.status===400||res.status===401||res.status===403)return null;
 if(!res.ok)throw Error("Firebase authentication unavailable");
 const user=(await res.json()).users?.[0];
 if(!user||user.localId!==claims.sub||user.emailVerified!==true||user.disabled===true||!user.providerUserInfo?.some(x=>x.providerId==="google.com"))return null;
 if(Number.isFinite(Number(user.validSince))&&claims.auth_time<Number(user.validSince))return null;
 return "firebase:"+user.localId;
}
function safeText(v,max,optional=false){
 if(typeof v!=="string"||v.length>max||(!optional&&!v.trim()))return false;
 return !/(?:https?:|www\.|@|<\s*[a-z/!]|\b(?:porn|porno|lucah|whatsapp|telegram|bunuh diri|judi)\b)/i.test(v);
}
function publicQuestion(row){let options=[];try{options=JSON.parse(row.options_json||"[]")}catch{};return {id:row.id,chapter_id:row.chapter_id,level:row.level,curriculum:row.curriculum,subtopic:row.subtopic,scope:row.scope,exam_set:row.exam_set,kind:row.kind,prompt:row.prompt,options,correct_index:row.correct_index,model_answer:row.model_answer,explanation:row.explanation,status:row.status,created_at:row.created_at}}
async function body(req){if(!req.headers.get("content-type")?.includes("application/json"))throw new Error("Format permintaan tidak sah.");const text=await req.text();if(text.length>18000)throw new Error("Permintaan terlalu panjang.");return JSON.parse(text)}
function validateQuestion(v){
 const chapter=Object.hasOwn(CATALOG,v.chapter_id)?CATALOG[v.chapter_id]:null;if(!chapter)return {error:"Pilih bab yang sah."};
 const subtopic=clean(v.subtopic,120);if(subtopic&&!chapter.points.includes(subtopic))return {error:"Pilih subtopik yang sah."};
 const scope=v.scope;if(!["practice","exam","both"].includes(scope))return {error:"Pilih penggunaan soalan."};
 let set=integer(v.exam_set);if(scope==="practice")set=null;else if(!Number.isInteger(set)||set<1||set>(chapter.level===5?5:3))return {error:"Pilih set kertas ujian."};
 const kind=v.kind;if(!["mcq","structured"].includes(kind))return {error:"Pilih jenis soalan."};
 if(!safeText(v.prompt,700)||!safeText(v.explanation??"",1000,true))return {error:"Kandungan tidak sah: elakkan pautan, maklumat peribadi atau kandungan tidak sesuai."};
 const prompt=clean(v.prompt,700),explanation=clean(v.explanation,1000);if(prompt.length<8)return {error:"Soalan terlalu pendek."};if(v.attestation!==true)return {error:"Sila sahkan kandungan asal, tepat dan sesuai untuk pelajar."};
 if(kind==="mcq"){const options=Array.isArray(v.options)&&v.options.every(o=>safeText(o,400))?v.options.map(o=>clean(o,400)):[];const correct=integer(v.correct_index);if(options.length!==4||options.some(o=>!o)||new Set(options.map(s=>s.toLowerCase())).size!==4||!Number.isInteger(correct)||correct<0||correct>3)return {error:"Masukkan empat pilihan unik dan jawapan betul."};return {chapter,subtopic,scope,set,kind,prompt,options,correct,model:options[correct],explanation};}
 if(!safeText(v.model_answer,1200))return {error:"Skema jawapan tidak sah atau mengandungi kandungan tidak sesuai."};
 const model=clean(v.model_answer,1200);if(model.length<4)return {error:"Masukkan skema jawapan."};return {chapter,subtopic,scope,set,kind,prompt,options:[],correct:null,model,explanation}
}
async function api(req,env,url){
 const db=env.DB;if(!db)return err("Bank soalan belum bersedia.",503);
 const path=url.pathname,method=req.method;
 if(path==="/api/questions"&&method==="GET"){
  const level=integer(url.searchParams.get("level")),scope=url.searchParams.get("scope"),chapterId=url.searchParams.get("chapter"),curriculum=url.searchParams.get("curriculum")||"KSSM",set=integer(url.searchParams.get("set"));
  if(!Number.isInteger(level)||level<1||level>5||!["KSSM","KP2027"].includes(curriculum)||(curriculum==="KP2027"&&level!==1)||!["practice","exam"].includes(scope))return err("Penapis tidak sah.");
  if(chapterId&&(!CATALOG[chapterId]||CATALOG[chapterId].level!==level||CATALOG[chapterId].curriculum!==curriculum))return err("Bab tidak sah.");
  if(scope==="exam"&&(!Number.isInteger(set)||set<1||set>(level===5?5:3)))return err("Set tidak sah.");
  let sql="SELECT * FROM questions WHERE status='approved' AND level=? AND curriculum=? AND (scope=? OR scope='both')";const params=[level,curriculum,scope];if(chapterId){sql+=" AND chapter_id=?";params.push(chapterId)}if(scope==="exam"){sql+=" AND exam_set=?";params.push(set)}sql+=" ORDER BY created_at DESC LIMIT 120";
  const rows=(await db.prepare(sql).bind(...params).all()).results||[];
  return json({questions:rows.map(publicQuestion)})
 }
 if(!path.startsWith("/api/teacher/"))return err("Laluan tidak dijumpai.",404);
 let id;try{id=await googleIdentity(req)}catch{return err("Perkhidmatan Google Login belum dapat dihubungi. Cuba semula.",503)}
 if(path==="/api/teacher/status"&&method==="GET")return json({authenticated:!!id,publication:"direct"});
 if(!id)return err("Log masuk Google diperlukan untuk sumbangan soalan.",401);
 if(path==="/api/teacher/questions"&&method==="GET"){
  const rows=(await db.prepare("SELECT * FROM questions WHERE created_by=? ORDER BY created_at DESC LIMIT 100").bind(id).all()).results||[];
  return json({questions:rows.map(publicQuestion)})
 }
 if(path==="/api/teacher/questions"&&method==="POST"){
  let v;try{v=await body(req)}catch{return err("Format permintaan tidak sah.")}
  if(!v||typeof v!=="object")return err("Format permintaan tidak sah.");
  const q=validateQuestion(v);if(q.error)return err(q.error);
  const status="approved",qid=crypto.randomUUID(),t=now();
  const inserted=await db.prepare("INSERT INTO questions (id,created_by,chapter_id,level,curriculum,subtopic,scope,exam_set,kind,prompt,options_json,correct_index,model_answer,explanation,status,created_at,updated_at) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM questions WHERE created_by=? AND created_at>?)<50").bind(qid,id,v.chapter_id,q.chapter.level,q.chapter.curriculum,q.subtopic,q.scope,q.set,q.kind,q.prompt,JSON.stringify(q.options),q.correct,q.model,q.explanation,status,t,t,id,t-86400000).run();
  if(!inserted.meta?.changes)return err("Had sumbangan harian dicapai. Cuba lagi esok.",429);
  return json({id:qid,status},201)
 }
 if(path==="/api/teacher/withdraw"&&method==="POST"){
  let v;try{v=await body(req)}catch{return err("Format permintaan tidak sah.")}
  if(typeof v?.id!=="string"||v.id.length>100)return err("ID soalan tidak sah.");
  const r=await db.prepare("UPDATE questions SET status='rejected',updated_at=? WHERE id=? AND created_by=? AND status='approved'").bind(now(),v.id,id).run();
  if(!r.meta?.changes)return err("Soalan tidak dijumpai atau bukan sumbangan anda.",404);
  return json({status:"rejected"})
 }
 return err("Laluan tidak dijumpai.",404)
}
export default {async fetch(req,env){
 const url=new URL(req.url);
 if(url.pathname.startsWith("/api/")){
  if(!getCorsOrigin(req,url))return addCors(err("Permintaan rentas laman tidak dibenarkan.",403),req);
  if(req.method==="OPTIONS"){
   const requestedMethod=req.headers.get("Access-Control-Request-Method");
   const requestedHeaders=(req.headers.get("Access-Control-Request-Headers")||"").split(",").map(x=>x.trim().toLowerCase()).filter(Boolean);
   if(!["GET","POST"].includes(requestedMethod)||requestedHeaders.some(h=>!["authorization","content-type"].includes(h)))return addCors(err("Permintaan rentas laman tidak sah.",403),req);
   return addCors(new Response(null,{status:204}),req);
  }
  try{return addCors(await api(req,env,url),req)}
  catch(e){console.error("API error",e?.message||"unknown");return addCors(err("Bank soalan tidak dapat memproses permintaan. Cuba semula.",500),req)}
 }
 if(req.method!=="GET"&&req.method!=="HEAD")return new Response("Method not allowed",{status:405});
 const key=url.pathname==="/"?"/index.html":url.pathname;
 const a=ASSETS[key];if(!a)return new Response("Halaman tidak dijumpai",{status:404});
 const headers={"content-type":a.type,"cache-control":key.endsWith(".png")?"public, max-age=86400":"no-cache","x-content-type-options":"nosniff","referrer-policy":"same-origin"};
 return new Response(req.method==="HEAD"?null:(a.base64?Uint8Array.from(atob(a.base64),c=>c.charCodeAt(0)):a.text),{headers});
}};
