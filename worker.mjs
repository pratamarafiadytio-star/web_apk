const origin='https://nadi-web-pa.pages.dev';
const panel='https://sijagoexcel.daysheet.id';
const repo='pratamarafiadytio-star/apk';
const headers={'Access-Control-Allow-Origin':panel,'Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
function json(data,status=200){return Response.json(data,{status,headers})}
export function parseRelease(r){
 if(r.draft||!/^v\d+\.\d+\.\d+$/.test(r.tag_name))return [];
 const version=r.tag_name.slice(1);
 return r.assets.flatMap(a=>{
  const m=/^Nadi-(\d+\.\d+\.\d+)-vc([1-9]\d{0,9})\.apk$/.exec(a.name);
  if(!m||m[1]!==version||+m[2]>2100000000||a.state!=='uploaded'||!/^sha256:[a-f0-9]{64}$/.test(a.digest)||
   !Number.isSafeInteger(a.size)||a.size<=0||a.size>500000000||
   a.browser_download_url!=='https://github.com/'+repo+'/releases/download/'+r.tag_name+'/'+a.name)return [];
  return [{version,build:+m[2],sha256:a.digest.slice(7),size_bytes:a.size,url:a.browser_download_url,
   changelog:(r.body||'').split(/\r?\n/).map(s=>s.replace(/^[-* ]+/,'').trim().slice(0,250)).filter(Boolean).slice(0,12)}];
 });
}
async function github(){
 const res=await fetch('https://api.github.com/repos/'+repo+'/releases?per_page=30',{headers:{'User-Agent':'Nadi-release-panel',Accept:'application/vnd.github+json'},redirect:'error'});
 if(!res.ok)throw Error('GitHub '+res.status);
 return (await res.json()).flatMap(parseRelease).sort((a,b)=>b.build-a.build);
}
async function authorized(request){
 const token=request.headers.get('Authorization')||'';
 if(!/^Bearer [^\s]{12,4096}$/.test(token)||token.startsWith('Bearer offline-'))return false;
 const res=await fetch(panel+'/api/db/schema',{headers:{Authorization:token,'Cache-Control':'no-store'},redirect:'error'});
 return res.status===200 && res.headers.get('content-type')?.includes('application/json') && typeof (await res.json()).sql==='string';
}
async function active(db){
 const row=await db.prepare('SELECT payload FROM releases ORDER BY build DESC LIMIT 1').first();
 return row?JSON.parse(row.payload):null;
}
async function publish(request,db){
 const input=await request.json().catch(()=>null);
 if(!input||!Number.isInteger(input.build))return json({error:'Pilih APK yang valid.'},400);
 const release=(await github()).find(x=>x.build===input.build&&x.sha256===input.sha256);
 if(!release)return json({error:'APK berubah atau tidak ditemukan. Tarik ulang dari GitHub.'},409);
 const saved=await db.prepare('INSERT INTO releases(build,payload) SELECT ?,? WHERE ? > COALESCE((SELECT max(build) FROM releases),0)')
  .bind(release.build,JSON.stringify({...release,published_at:new Date().toISOString()}),release.build).run();
 if(saved.meta.changes!==1)return json({error:'Build harus lebih tinggi dari rilis aktif.'},409);
 return json({active:await active(db)});
}
async function download(request,db,build){
 const row=await db.prepare('SELECT payload FROM releases WHERE build=?').bind(build).first();
 if(!row)return json({error:'Rilis belum tersedia.'},404);
 const file=JSON.parse(row.payload);
 const res=await fetch(file.url,{redirect:'follow',headers:{'User-Agent':'Nadi-Android'}});
 if(res.status!==200||(res.headers.has('Content-Length')&&Number(res.headers.get('Content-Length'))!==file.size_bytes))return json({error:'APK tidak tersedia di GitHub.'},502);
 return new Response(request.method==='HEAD'?null:res.body,{headers:{'Content-Type':'application/vnd.android.package-archive','Content-Disposition':'attachment; filename="Nadi-'+file.version+'-vc'+file.build+'.apk"','Cache-Control':'public,max-age=3600,immutable','X-Content-Type-Options':'nosniff'}});
}
export default {async fetch(request,env){
 const {pathname:path,searchParams:params,origin:requested}=new URL(request.url);
 const publicOrigin=requested==='https://nadi.daysheet.id'?requested:origin;
 try{
  if(path==='/api/admin/releases'){
   if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
   if(!await authorized(request))return json({error:'Masuk kembali di panel Si Jago Excel.'},401);
   if(request.method==='GET')return json({active:await active(env.DB),items:await github()});
   if(request.method==='POST')return await publish(request,env.DB);
   return json({},405);
  }
  if(path==='/admin'||path==='/admin/')return Response.redirect(panel+'/admin#nadi',302);
  if(!['GET','HEAD'].includes(request.method))return json({},405);
  if(path==='/api/version'||path==='/api/release'){
   const a=await active(env.DB);
   if(!a||(params.get('channel')||'stable')!=='stable')return json({available:false});
   const {url,...info}=a;
   return json({...info,available:true,channel:'stable',min_supported_build:0,download_url:publicOrigin+'/downloads/stable/'+info.build});
  }
  const match=/^\/downloads\/stable\/([1-9]\d{0,9})$/.exec(path);
  if(match)return await download(request,env.DB,Number(match[1]));
  return env.ASSETS.fetch(request);
 }catch(e){return json({error:/^GitHub \d+$/.test(e.message)?e.message+' • Coba tarik lagi nanti.':'Layanan rilis sementara tidak tersedia.'},502)}
}};
