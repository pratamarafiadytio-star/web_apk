import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './daysheet.mjs';
const site='https://nadi.daysheet.id';
const backend='https://nadi-web-apk.ravenzacreative.workers.dev';
const path='/downloads/stable/8';
const get=(route,opts)=>worker.fetch(new Request(site+route,opts),{});

test('Daysheet uses the existing public release and streams the same bytes',async t=>{
 const apk=new Uint8Array([80,75,3,4]);
 t.mock.method(globalThis,'fetch',async (url,opts)=>{
  assert.equal(opts.redirect,'error');
  assert.equal(opts.headers,undefined);
  if (url===backend+path)return new Response(apk,{headers:{'Content-Type':'application/vnd.android.package-archive'}});
  assert.equal(url,backend+'/api/version?channel=stable');
  return Response.json({available:true,build:8,download_url:backend+path});
 });
 const current=await (await get('/api/version',{headers:{Authorization:'Bearer test'}})).json();
 assert.equal(current.download_url,site+path);
 assert.deepEqual(new Uint8Array(await (await get(path)).arrayBuffer()),apk);
 assert.equal((await get('/api/admin/releases')).status,404);
 assert.equal((await get('/api/admin/releases',{method:'POST'})).status,405);
 assert.equal((await get('/admin')).headers.get('location'),'https://sijagoexcel.daysheet.id/admin#nadi');
});

test('Daysheet rejects unexpected download addresses and HTML in place of an APK',async t=>{
 t.mock.method(globalThis,'fetch',async url=>url===backend+path?new Response('<html>'):Response.json({available:true,build:8,download_url:'https://example.org/another.apk'}));
 assert.equal((await get('/api/version')).status,502);
 assert.equal((await get(path)).status,502);
});