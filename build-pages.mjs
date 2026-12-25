import {mkdir,copyFile} from 'node:fs/promises';
await mkdir('dist',{recursive:true});
for(const path of ['index.html','site.js','style.css','flower.svg','_headers']){
  await copyFile('public/'+path,'dist/'+path);
}
await copyFile('worker.mjs','dist/_worker.js');
