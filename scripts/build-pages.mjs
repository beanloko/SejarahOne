import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const source=path.join(root,'web');
const output=path.join(root,'docs');
fs.mkdirSync(output,{recursive:true});
for(const name of fs.readdirSync(source)){
 if(fs.statSync(path.join(source,name)).isFile())fs.copyFileSync(path.join(source,name),path.join(output,name));
}
fs.writeFileSync(path.join(output,'.nojekyll'),'');
console.log('GitHub Pages files prepared in docs/');
