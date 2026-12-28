import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {FIREBASE_CONFIG} from '../web/firebase-config.js';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
process.chdir(root);
const c=vm.createContext({});vm.runInContext(fs.readFileSync('web/notes.js','utf8')+';globalThis.catalog=Object.fromEntries([...notes,...kpNotes].map(n=>[n.id,{level:n.level,curriculum:n.curriculum,title:n.title,points:n.points.map(p=>p[0])}]))',c);
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.svg':'image/svg+xml'};
const assets={};
for(const name of fs.readdirSync('web')){const ext=path.extname(name),type=types[ext];if(!type)continue;const data=fs.readFileSync('web/'+name);assets['/'+name]=ext==='.png'?{type,base64:data.toString('base64')}:{type,text:data.toString('utf8')}}
const worker='const FIREBASE_CONFIG='+JSON.stringify(FIREBASE_CONFIG)+';\nconst ASSETS='+JSON.stringify(assets)+';\nconst CATALOG='+JSON.stringify(c.catalog)+';\n'+fs.readFileSync('worker/index.js','utf8');
fs.rmSync('dist',{recursive:true,force:true});fs.mkdirSync('dist/server',{recursive:true});fs.mkdirSync('dist/.openai',{recursive:true});fs.writeFileSync('dist/server/index.js',worker);fs.copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');fs.cpSync('drizzle','dist/.openai/drizzle',{recursive:true});console.log('Built Worker with '+Object.keys(assets).length+' web assets and '+Object.keys(c.catalog).length+' topic entries.');
