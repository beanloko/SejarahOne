// Original practice prompts derived from each short note. They are revision exercises,
// not official KPM exam papers. Teacher-authored items are stored separately on the server.
function shuffled(a){const b=[...a];for(let i=b.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[b[i],b[j]]=[b[j],b[i]]}return b}
function baseQuestions(n){
 const list=n.points;
 const qs=[];
 for(let i=0;i<list.length;i++){
  const [key,fact]=list[i],other=list.filter((_,j)=>i!==j);
  const alternatives=shuffled(other).slice(0,3);
  const options=shuffled([fact,...alternatives.map(p=>p[1])]);
  qs.push({id:n.id+"-f"+i,chapterId:n.id,type:"mcq",prompt:"Pilih huraian yang tepat bagi “"+key+"” dalam "+n.title+".",options,correct:options.indexOf(fact),model:fact,explanation:"Kata kunci: "+key,source:"Nota SejarahOne"});
  const keys=shuffled([key,...alternatives.map(p=>p[0])]);
  qs.push({id:n.id+"-k"+i,chapterId:n.id,type:"mcq",prompt:"Huraian berikut merujuk kepada kata kunci apa? "+fact,options:keys,correct:keys.indexOf(key),model:key,explanation:fact,source:"Nota SejarahOne"});
 }
 if(qs.length<10){
  for(let i=0;qs.length<10&&i<list.length;i++){
   const [key,fact]=list[i];
   qs.push({id:n.id+"-s"+i,chapterId:n.id,type:"structured",prompt:"Terangkan secara ringkas maksud atau kepentingan "+key+" dalam topik ini.",options:[],model:fact,explanation:"Bandingkan isi jawapan dengan kata kunci nota.",source:"Nota SejarahOne"});
  }
 }
 return qs;
}
function normalizeTeacher(q){return {id:q.id,chapterId:q.chapter_id,type:q.kind,prompt:q.prompt,options:q.options||[],correct:q.correct_index,model:q.model_answer,explanation:q.explanation||"",source:"Sumbangan guru"}}
function takeWithTeacher(seed,teacher,target){
 const t=shuffled(teacher).slice(0,target);return shuffled([...t,...shuffled(seed).slice(0,Math.max(0,target-t.length))]);
}
