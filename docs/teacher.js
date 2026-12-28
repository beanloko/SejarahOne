const all=[...notes,...kpNotes],chapterMap=Object.fromEntries(all.map(n=>[n.id,n]));
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const statusText={preview:"Pratonton",pending:"Belum diterbitkan",approved:"Diterbitkan",rejected:"Ditarik balik"};
let signedInUser=null,verified=false,teacherList=[],currentTab="form",authError="",watchStop=null,authModule=null;
function say(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");clearTimeout(say.timer);say.timer=setTimeout(()=>t.classList.remove("show"),3500)}
async function api(path,body){
 if(!signedInUser)throw Error("Log masuk Google terlebih dahulu.");
 const token=await signedInUser.getIdToken();
 const opt={headers:{Authorization:"Bearer "+token}};
 if(body!==undefined){opt.method="POST";opt.headers["Content-Type"]="application/json";opt.body=JSON.stringify(body)}
 const res=await fetch(sejarahApi(path),opt);let d;try{d=await res.json()}catch{throw Error("Bank soalan tidak dapat dihubungi.")}
 if(!res.ok)throw Error(d.error||"Permintaan gagal.");return d;
}
function errorText(err){say(err?.message||"Permintaan gagal.")}
function loggedOut(){return `<section class="teacher-access-card panel"><h2>Log masuk guru</h2><p class="subtext">Gunakan akaun Google untuk menyumbang soalan. Tiada kod jemputan atau kelulusan pentadbir diperlukan.</p><button class="primary" id="googleSignIn">Log masuk dengan Google</button>${authError?`<p role="alert" class="privacy-note">${esc(authError)}</p>`:""}<p class="privacy-note">Soalan yang memenuhi syarat akan diterbitkan terus. Sila pastikan kandungan tepat, asli dan sesuai untuk pelajar.</p></section>`}
function titleFor(q){const n=chapterMap[q.chapter_id];return n?`Tingkatan ${n.level} · ${n.curriculum} · ${n.title}`:"Bab tidak diketahui"}
function questionCard(q,canWithdraw=false){return `<article class="panel teacher-question"><div class="teacher-card-meta"><span class="status-label ${q.status}">${statusText[q.status]||esc(q.status)}</span><span>${esc(titleFor(q))}</span></div><h3>${esc(q.prompt)}</h3><p class="subtext">${q.kind==="mcq"?"Objektif (4 pilihan)":"Respons berstruktur"} · ${q.scope==="both"?"Latihan & ujian":q.scope==="exam"?"Kertas ujian":"Latihan"}${q.exam_set?" · Set "+q.exam_set:""}${q.subtopic?" · "+esc(q.subtopic):""}</p>${q.kind==="mcq"?`<ol class="teacher-options" type="A">${q.options.map((o,i)=>`<li class="${i===q.correct_index?"correct-text":""}">${esc(o)}${i===q.correct_index?" ✓":""}</li>`).join("")}</ol>`:""}<p class="subtext"><b>Jawapan:</b> ${esc(q.model_answer)}</p>${q.explanation?`<p class="subtext"><b>Huraian:</b> ${esc(q.explanation)}</p>`:""}${canWithdraw&&q.status==="approved"?`<div class="teacher-actions"><button type="button" class="secondary" data-withdraw="${esc(q.id)}">Tarik balik</button></div>`:""}</article>`}
function empty(msg){return `<section class="empty"><h3>${esc(msg)}</h3></section>`}
function teacherForm(){return `<section class="panel teacher-editor"><h2>Soalan baharu</h2><p class="subtext">Pilih bab, masukkan soalan dan jawapan. Soalan yang sah terus diterbitkan. Gunakan soalan asal sahaja.</p><form id="questionForm" class="teacher-form">
<div class="teacher-form-grid"><div><label for="qLevel">Tingkatan</label><select id="qLevel">${[1,2,3,4,5].map(l=>`<option>${l}</option>`).join("")}</select></div><div><label for="qCurriculum">Kurikulum</label><select id="qCurriculum"><option>KP2027</option><option>KSSM</option></select></div></div>
<label for="qChapter">Bab / topik</label><select id="qChapter"></select>
<label for="qSubtopic">Subtopik</label><select id="qSubtopic"></select>
<div class="teacher-form-grid"><div><label for="qScope">Penggunaan</label><select id="qScope"><option value="both">Latihan dan kertas ujian</option><option value="practice">Latihan sahaja</option><option value="exam">Kertas ujian sahaja</option></select></div><div id="setField"><label for="qSet">Set kertas ujian</label><select id="qSet"></select></div></div>
<label for="qKind">Jenis soalan</label><select id="qKind"><option value="mcq">Objektif (4 pilihan)</option><option value="structured">Respons berstruktur (skema)</option></select>
<label for="qPrompt">Soalan</label><textarea id="qPrompt" maxlength="700" rows="3" required placeholder="Tulis soalan asal anda."></textarea>
<div id="mcqFields" class="teacher-form"><label>Empat pilihan jawapan</label>${["A","B","C","D"].map((x,i)=>`<input id="opt${i}" maxlength="400" placeholder="Pilihan ${x}" aria-label="Pilihan ${x}" required>`).join("")}<label for="qCorrect">Jawapan betul</label><select id="qCorrect">${["A","B","C","D"].map((x,i)=>`<option value="${i}">${x}</option>`).join("")}</select></div>
<div id="structuredFields" class="teacher-form hidden"><label for="qModel">Skema jawapan / contoh isi</label><textarea id="qModel" maxlength="1200" rows="4" placeholder="Nyatakan isi dan huraian yang diterima." disabled></textarea></div>
<label for="qExplain">Huraian tambahan (pilihan)</label><textarea id="qExplain" maxlength="1000" rows="3" placeholder="Terangkan sebab jawapan betul."></textarea>
<label class="teacher-check"><input id="qAttest" type="checkbox" required><span>Saya menyumbang sebagai guru atau pendidik. Soalan ini karya sendiri atau dibenarkan dikongsi, tepat, sesuai untuk murid dan tidak mengandungi maklumat peribadi.</span></label>
<div class="teacher-actions"><button type="button" class="secondary" id="previewQuestion">Pratonton</button><button class="primary" type="submit" id="submitQuestion">Terbitkan soalan</button></div>
</form><div id="questionPreview" class="hidden"></div></section>`}
function renderPortal(){
 const e=$("teacherContent");e.className="";
 if(!signedInUser){e.innerHTML=loggedOut();return}
 if(!verified){
  e.innerHTML=`<section class="panel teacher-access-card"><h2>Google Login</h2><p class="subtext" role="status">${esc(authError||"Memeriksa akses…")}</p><div class="teacher-actions"><button class="primary" id="reloadStatus">Cuba semula</button><button class="secondary" id="googleSignOut">Log keluar</button></div></section>`;return
 }
 e.innerHTML=`<div class="teacher-toolbar"><div><strong>Portal guru</strong><p class="subtext">Penerbitan automatik · Google Login</p></div><button class="ghost" id="googleSignOut">Log keluar</button></div><div class="teacher-tabs"><button class="${currentTab==="form"?"active":""}" data-tab="form">Soalan baharu</button><button class="${currentTab==="mine"?"active":""}" data-tab="mine">Sumbangan saya</button></div><div class="teacher-sections">${currentTab==="form"?teacherForm():`<section class="panel"><div class="section-head"><h2>Sumbangan saya</h2><button class="secondary" id="refreshMine">Muat semula</button></div><div id="mineList">${teacherList.length?teacherList.map(q=>questionCard(q,true)).join(""):empty("Belum ada soalan sumbangan.")}</div></section>`}</div>`;
 if(currentTab==="form")updateChapters();
}
function updateChapters(){const level=+$("qLevel").value,cur=$("qCurriculum"),old=cur.value;cur.innerHTML=level===1?'<option>KP2027</option><option>KSSM</option>':'<option>KSSM</option>';if([...cur.options].some(o=>o.value===old))cur.value=old;const chapters=all.filter(n=>n.level===level&&n.curriculum===cur.value);$("qChapter").innerHTML=chapters.map(n=>`<option value="${n.id}">${n.curriculum==="KP2027"?"Topik":"Bab"} ${n.num}: ${esc(n.title)}</option>`).join("");$("qSet").innerHTML=Array.from({length:level===5?5:3},(_,i)=>`<option value="${i+1}">Set ${i+1}</option>`).join("");updateSubtopics();updateScope()}
function updateSubtopics(){const n=chapterMap[$("qChapter").value];$("qSubtopic").innerHTML='<option value="">Keseluruhan bab</option>'+n.points.map(([key])=>`<option>${esc(key)}</option>`).join("")}
function updateScope(){const hide=$("qScope").value==="practice";$("setField").classList.toggle("hidden",hide);$("qSet").disabled=hide}
function updateKind(){const mcq=$("qKind").value==="mcq";$("mcqFields").classList.toggle("hidden",!mcq);$("structuredFields").classList.toggle("hidden",mcq);for(let i=0;i<4;i++){$("opt"+i).disabled=!mcq;$("opt"+i).required=mcq}$("qCorrect").disabled=!mcq;$("qModel").disabled=mcq;$("qModel").required=!mcq}
function questionPayload(){return {chapter_id:$("qChapter").value,subtopic:$("qSubtopic").value,scope:$("qScope").value,exam_set:$("qScope").value==="practice"?null:+$("qSet").value,kind:$("qKind").value,prompt:$("qPrompt").value.trim(),options:[0,1,2,3].map(i=>$("opt"+i).value.trim()),correct_index:+$("qCorrect").value,model_answer:$("qModel").value.trim(),explanation:$("qExplain").value.trim(),attestation:$("qAttest").checked}}
async function refreshStatus(){
 verified=false;authError="";renderPortal();
 if(!signedInUser)return;
 try{const d=await api("/api/teacher/status");verified=d.authenticated===true;if(!verified)authError="Akses Google belum disahkan. Log masuk semula."}
 catch(e){authError=e.message}
 renderPortal();
}
async function setupAuth(){
 try{
  authModule=await import("./firebase-auth.js");
  if(watchStop)watchStop();
  watchStop=await authModule.watchTeacher(async u=>{
   signedInUser=u;verified=false;authError="";teacherList=[];currentTab="form";
   if(u)await refreshStatus();else renderPortal();
  });
 }catch(e){authError=authModule?.firebaseMessage(e)||"Google Login belum dapat dimuatkan. Cuba lagi.";renderPortal()}
}
async function loadMine(){try{teacherList=(await api("/api/teacher/questions")).questions;renderPortal()}catch(e){errorText(e)}}
document.addEventListener("change",e=>{const id=e.target.id;if(id==="qLevel"||id==="qCurriculum")updateChapters();else if(id==="qChapter")updateSubtopics();else if(id==="qScope")updateScope();else if(id==="qKind")updateKind()});
document.addEventListener("submit",async e=>{
 if(e.target.id!=="questionForm")return;
 e.preventDefault();if(!verified)return;
 const button=e.target.querySelector('button[type="submit"]');
 if(!confirm("Terbitkan soalan ini secara automatik kepada pelajar?"))return;
 if(button)button.disabled=true;
 try{await api("/api/teacher/questions",questionPayload());say("Soalan telah diterbitkan ke bank bersama.");currentTab="mine";await loadMine()}
 catch(e){errorText(e);if(button)button.disabled=false}
});
document.addEventListener("click",async e=>{
 const b=e.target.closest("button");if(!b)return;
 try{
  if(b.id==="googleSignIn"){
   b.disabled=true;
   try{
    authModule??=await import("./firebase-auth.js");
    if(!watchStop)await setupAuth();
    await authModule.signInTeacher();
   }catch(e){authError=authModule?.firebaseMessage(e)||"Google Login tidak tersedia.";renderPortal()}
   finally{b.disabled=false}
   return;
  }
  if(b.id==="googleSignOut"){await authModule.signOutTeacher();return}
  if(b.id==="reloadStatus"){await refreshStatus();return}
  if(b.dataset.tab){currentTab=b.dataset.tab;if(currentTab==="mine")await loadMine();else renderPortal();return}
  if(b.id==="refreshMine"){await loadMine();return}
  if(b.id==="previewQuestion"){
   const q=questionPayload();if(!q.prompt){say("Masukkan soalan terlebih dahulu.");return}
   const preview={...q,id:"preview",status:"preview",model_answer:q.kind==="mcq"?q.options[q.correct_index]:q.model_answer};
   $("questionPreview").innerHTML="<h2>Pratonton soalan</h2>"+questionCard(preview);$("questionPreview").classList.remove("hidden");return
  }
  if(b.dataset.withdraw){
   if(!confirm("Tarik balik soalan ini daripada bank soalan?"))return;
   b.disabled=true;await api("/api/teacher/withdraw",{id:b.dataset.withdraw});say("Soalan ditarik balik.");await loadMine();return
  }
 }catch(e){b.disabled=false;errorText(e)}
});
setupAuth();
