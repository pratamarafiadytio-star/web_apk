import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker from './worker.mjs';
const origin='https://nadi-web-pa.pages.dev';
const panel='https://sijagoexcel.daysheet.id';
const sha='a'.repeat(64);
const variant={sha256:'b'.repeat(64),size_bytes:2};
const release={version:'0.9.0',build:10,sha256:sha,size_bytes:3,changelog:['test'],variants:{'arm64-v8a':variant,'armeabi-v7a':variant,x86_64:variant}};
test('staging, authorization, monotonic release and ABI selection',async t=>{
 const sqlite=new DatabaseSync(':memory:');
 sqlite.exec(readFileSync('schema.sql','utf8'));
 const DB={prepare(sql){const q=sqlite.prepare(sql);return {first:()=>q.get(),bind:(...args)=>({first:()=>q.get(...args),run:()=>({meta:q.run(...args)})})}}};
 const key='candidates/2099999990.json';
 const files=new Map([[key,{size:400,etag:'rev',json:async()=>release}],['apk/'+sha+'.apk',{size:3,body:'apk'}]]);
 const APKS={list:async()=>({objects:[...files].filter(([k])=>k.startsWith('candidates/')).map(([key,file])=>({key,etag:file.etag}))}),get:async k=>files.get(k),head:async k=>files.get(k)};
 t.mock.method(globalThis,'fetch',async (u,opt)=>{
  assert.equal(u,panel+'/api/db/schema');
  assert.equal(opt.redirect,'manual');
  if(opt.headers.Authorization==='Bearer test-unavailable')throw Error('offline');
  if(opt.headers.Authorization==='Bearer test-redirected')return Response.redirect(origin);
  if(opt.headers.Authorization==='Bearer test-invalidbody')return Response.json({});
  return opt.headers.Authorization==='Bearer test-session-admin'?Response.json({sql:'schema'}):Response.json({}, {status:401});
 });
 const get=(path,opts={})=>worker.fetch(new Request(origin+path,opts),{DB,APKS});
 const route='/api/admin/releases',headers={Authorization:'Bearer test-session-admin'};
 assert.equal((await get(route,{method:'OPTIONS'})).headers.get('access-control-allow-origin'),panel);
 const publish=(revision='rev')=>get(route,{method:'POST',headers,body:JSON.stringify({build:10,sha256:sha,revision})});
 assert.equal((await get(route)).status,401);
 for(const type of ['unavailable','redirected','invalidbody']){
  const unavailable=await get(route,{headers:{Authorization:'Bearer test-'+type}});
  assert.equal(unavailable.status,503);
  assert.equal((await unavailable.json()).code,'ADMIN_SESSION_UNAVAILABLE');
 }
 assert.equal((await get(route+'/10?revision=rev')).status,401);
 assert.equal((await get(route,{method:'POST',headers:{Authorization:'Bearer invalid-session'}})).status,401);
 assert.equal((await (await get(route,{headers})).json()).items.length,1);
 assert.equal(await (await get(route+'/10?revision=rev',{headers})).text(),'apk');
 assert.equal((await publish()).status,409);
 files.set('apk/'+variant.sha256+'.apk',{size:2,body:'64'});
 assert.equal(await (await get(route+'/10?revision=rev&abi=arm64-v8a',{headers})).text(),'64');
 assert.equal((await get(route+'/10?revision=rev&abi=unknown',{headers})).status,404);
 assert.equal((await get(route+'/10?revision=rev&abi=arm64-v8a')).status,401);
 assert.equal((await publish('wrong')).status,409);
 assert.equal((await (await get('/api/version')).json()).available,false);
 assert.equal((await get('/downloads/stable/10')).status,404);
 // A later build with the same version must block a stale panel, even before
 // the first public release and even when the newer manifest is invalid.
 const newer='candidates/2099999989.json';
 files.set(newer,{size:400,etag:'rev11',json:async()=>({...release,build:11})});
 const catalog=await (await get(route,{headers})).json();
 assert.equal(catalog.latestBuild,11);
 assert.deepEqual(catalog.items.map(x=>x.build),[11,10]);
 const stale=await publish();
 assert.equal(stale.status,409);
 assert.equal((await stale.json()).code,'STALE_CANDIDATE');
 assert.equal(await (await get(route+'/10?revision=rev',{headers})).text(),'apk');
 files.set(newer,{size:400,etag:'bad',json:async()=>null});
 assert.equal((await (await get(route,{headers})).json()).latestBuild,null);
 assert.equal((await publish()).status,409);
 assert.equal((await (await get('/api/version')).json()).available,false);
 files.delete(newer);
 const originalHead=APKS.head;
 APKS.head=async k=>{files.set(key,{...files.get(key),etag:'changed'});return originalHead(k)};
 assert.equal((await publish()).status,409);
 APKS.head=originalHead;
 files.set(key,{...files.get(key),etag:'rev'});
 assert.equal((await publish()).status,200);
 assert.equal((await publish()).status,409);
 for(const abi of ['', 'arm64-v8a','armeabi-v7a','x86_64','bogus','constructor']){
  const feed=await (await get('/api/version?abi='+abi)).json();
  const supported=Object.hasOwn(release.variants,abi);
  assert.equal(feed.sha256,supported?variant.sha256:sha);
  assert.equal(feed.download_url,origin+'/downloads/stable/10'+(supported?'/'+abi:''));
  assert.equal(await (await get(feed.download_url.slice(origin.length))).text(),supported?'64':'apk');
 }
 assert.equal((await get('/downloads/stable/10/unknown')).status,404);
 sqlite.close();
});
