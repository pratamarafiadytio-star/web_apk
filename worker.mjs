const origin='https://nadi-web-pa.pages.dev';
const panel='https://sijagoexcel.daysheet.id';

const headers={'Access-Control-Allow-Origin':panel,'Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
function json(data,status=200){return Response.json(data,{status,headers})}
const abis = ['arm64-v8a','armeabi-v7a','x86_64'];
const keyFor = build => 'candidates/'+String(2100000000-build).padStart(10,'0')+'.json';
const objectFor = file => 'apk/'+file.sha256+'.apk';
function validFile(file) {
 return /^[0-9a-f]{64}$/.test(file?.sha256) && Number.isSafeInteger(file.size_bytes) &&
   file.size_bytes > 0 && file.size_bytes <= 500000000;
}
async function candidate(bucket,key){
 const obj=await bucket.get(key);
 if(!obj || obj.size>16384)return null;
 const data=await obj.json().catch(()=>null);
 if(!data || !Number.isInteger(data.build) || data.build<1 || data.build>2100000000 ||
    keyFor(data.build)!==key || !/^\d+\.\d+\.\d+$/.test(data.version) ||
    !validFile(data) || !Array.isArray(data.changelog) || data.changelog.length>20 ||
    !data.changelog.every(line=>typeof line==='string' && line.length<=300) ||
    !data.variants || !abis.every(abi=>validFile(data.variants[abi])))return null;
 const {version,build,sha256,size_bytes,changelog}=data;
 const variants={};
 for(const abi of abis){
  const {sha256,size_bytes}=data.variants[abi];
  variants[abi]={sha256,size_bytes};
 }
 return {version,build,sha256,size_bytes,changelog,variants,revision:obj.etag};
}
// Reverse-padded R2 keys put the highest Android versionCode first.
async function manifests(bucket){
 const {objects}=await bucket.list({prefix:'candidates/',limit:25});
 return objects.filter(obj=>/^candidates\/\d{10}\.json$/.test(obj.key))
  .sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0);
}
async function catalog(bucket){
 const entries=await manifests(bucket);
 const items=await Promise.all(entries.map(obj=>candidate(bucket,obj.key)));
 // Never promote an older APK if the newest manifest is missing or malformed.
 return {latestBuild:items[0]?.build??null,items:items.filter(Boolean)};
}
async function authorized(request){
 const token=request.headers.get('Authorization')||'';
 if(!/^Bearer [^\s]{12,4096}$/.test(token)||token.startsWith('Bearer offline-'))return false;
 const res=await fetch(panel+'/api/db/schema',{headers:{Authorization:token,'Cache-Control':'no-store'},redirect:'manual'});
 if(res.status===401||res.status===403)return false;
 if(res.status!==200||!res.headers.get('content-type')?.includes('application/json')){
  console.warn('Nadi admin session status',res.status);
  throw Error('Invalid session response');
 }
 if(typeof (await res.json())?.sql!=='string')throw Error('Invalid session format');
 return true;
}
async function active(db){
 const row=await db.prepare('SELECT payload FROM releases ORDER BY build DESC LIMIT 1').first();
 if(!row)return null;
 const {url,...info}=JSON.parse(row.payload);
 return info;
}
async function publish(request,{DB,APKS}){
 const input=await request.json().catch(()=>null);
 if(!Number.isInteger(input?.build))return json({error:'Pilih APK yang valid.'},400);
 const release=await candidate(APKS,keyFor(input.build));
 if(!release || release.sha256!==input.sha256 || release.revision!==input.revision)
  return json({error:'Kandidat berubah. Tarik ulang dari Cloudflare.'},409);
 for(const file of [release,...Object.values(release.variants)]){
  const obj=await APKS.head(objectFor(file));
  if(obj?.size!==file.size_bytes)return json({error:'APK di R2 belum lengkap. Unggah ulang kandidat.'},409);
 }
 // Check the current head after the APK checks, just before the monotonic insert.
 const [latest]=await manifests(APKS);
 if(latest?.key!==keyFor(release.build)||latest.etag!==release.revision)
  return json({error:'Kandidat ini bukan yang terbaru. Tarik ulang dari Cloudflare R2.',code:'STALE_CANDIDATE'},409);
 const {revision,...data}=release;
 const saved=await DB.prepare('INSERT INTO releases(build,payload) SELECT ?,? WHERE ? > COALESCE((SELECT max(build) FROM releases),0)')
  .bind(data.build,JSON.stringify({...data,published_at:new Date().toISOString()}),data.build).run();
 if(saved.meta.changes!==1)return json({error:'Build harus lebih tinggi dari rilis aktif.'},409);
 return json({active:await active(DB)});
}
async function download(request,bucket,release,abi,preview=false){
 const file=abi?(abis.includes(abi)&&release?.variants?.[abi]):release;
 if(!file)return json({error:'Rilis belum tersedia.'},404);
 const head=request.method==='HEAD';
 const obj=head?await bucket.head(objectFor(file)):await bucket.get(objectFor(file));
 if(obj?.size!==file.size_bytes)return json({error:'APK belum tersedia di R2.'},502);
 const filename='Nadi-'+release.version+'-vc'+release.build+(abi?'-'+abi:'')+'.apk';
 return new Response(head?null:obj.body,{headers:{...headers,
  'Content-Type':'application/vnd.android.package-archive','Content-Length':String(obj.size),
  'Content-Disposition':'attachment; filename="'+filename+'"',
  'Cache-Control':preview?'private, no-store':'public,max-age=3600,immutable'}});
}
export default {async fetch(request,env){
 const {pathname:path,searchParams:params,origin:requested}=new URL(request.url);
 const publicOrigin=requested==='https://nadi.daysheet.id'?requested:origin;
 try{
  const admin=/^\/api\/admin\/releases(?:\/([1-9]\d{0,9}))?$/.exec(path);
  if(admin){
   if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
   try {
    if(!await authorized(request))return json({error:'Masuk kembali di panel Si Jago Excel.'},401);
   }catch{
    return json({error:'Panel belum bisa memeriksa sesi admin. Coba lagi sebentar.',code:'ADMIN_SESSION_UNAVAILABLE'},503);
   }
   if(admin[1]){
    if(request.method!=='GET')return json({},405);
    const item=await candidate(env.APKS,keyFor(+admin[1]));
    if(!item||item.revision!==params.get('revision'))return json({error:'Tarik ulang kandidat.'},409);
    return await download(request,env.APKS,item,params.get("abi"),true);
   }
   if(request.method==='GET')return json({active:await active(env.DB),...await catalog(env.APKS)});
   if(request.method==='POST')return await publish(request,env);
   return json({},405);
  }
  if(path==='/admin'||path==='/admin/')return Response.redirect(panel+'/admin#nadi',302);
  if(!['GET','HEAD'].includes(request.method))return json({},405);
  if(path==='/api/version'||path==='/api/release'){
   const info=await active(env.DB);
   if(!info||(params.get('channel')||'stable')!=='stable')return json({available:false});
   const abi=params.get('abi');
   const variant=abis.includes(abi)&&info.variants?.[abi];
   return json({...info,...variant,available:true,channel:'stable',min_supported_build:0,
    download_url:publicOrigin+'/downloads/stable/'+info.build+(variant?'/'+abi:'')});
  }
  const match=/^\/downloads\/stable\/([1-9]\d{0,9})(?:\/([^/]+))?$/.exec(path);
  if(match){
   const row=await env.DB.prepare('SELECT payload FROM releases WHERE build=?').bind(+match[1]).first();
   return await download(request,env.APKS,row&&JSON.parse(row.payload),match[2]);
  }
  return env.ASSETS.fetch(request);
 }catch{return json({error:'Layanan rilis sementara tidak tersedia.'},502)}
}};
