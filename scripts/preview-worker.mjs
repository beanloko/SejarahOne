import http from 'node:http';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker from '../dist/server/index.js';
const db = new DatabaseSync(':memory:');
db.exec(fs.readFileSync(new URL('../drizzle/0000_question_bank.sql',import.meta.url),'utf8'));
const DB={prepare(sql){let params=[];return {bind(...p){params=p;return this},async first(){return db.prepare(sql).get(...params)||null},async all(){return {results:db.prepare(sql).all(...params)}},async run(){return {meta:{changes:db.prepare(sql).run(...params).changes}}}}}};
const getArg=(name)=>process.argv.includes(name)?process.argv[process.argv.indexOf(name)+1]:undefined;
const port=Number(getArg('--port')||process.env.PORT||4173);
http.createServer(async(req,res)=>{
 try{
  const chunks=[];for await(const chunk of req)chunks.push(chunk);
  const request=new Request('http://'+req.headers.host+req.url,{method:req.method,headers:{...req.headers,'oai-authenticated-user-id':'preview-only-owner'},body:['GET','HEAD'].includes(req.method)?undefined:Buffer.concat(chunks)});
  const reply=await worker.fetch(request,{DB,ADMIN_SETUP_CODE:'local-preview-only'});
  res.writeHead(reply.status,Object.fromEntries(reply.headers));res.end(Buffer.from(await reply.arrayBuffer()));
 }catch(e){res.writeHead(500);res.end('Preview error');console.error(e)}
}).listen(port,getArg('--host')||process.env.HOST||'0.0.0.0',()=>console.log('Preview listening',port));
