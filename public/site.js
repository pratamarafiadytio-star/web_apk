const $=s=>document.querySelector(s);
async function load(){
 const response=await fetch('/api/version',{cache:'no-store'});
 if(!response.ok)throw Error();
 const r=await response.json();
 if(!r.available){$('#status').textContent='APK pertama sedang disiapkan.';return}
 if(r.download_url!=='https://nadi-web-apk.ravenzacreative.workers.dev/downloads/stable/'+r.build||!Number.isInteger(r.build))throw Error();
 $('#status').textContent='v'+r.version+'  ·  Build '+r.build+'  ·  '+(r.size_bytes/1048576).toFixed(1)+' MB  ·  '+new Date(r.published_at).toLocaleDateString('id-ID',{dateStyle:'long'});
 for(const line of r.changelog){const li=document.createElement('li');li.textContent=line;$('#notes').append(li)}
 $('#checksum').hidden=false;
 $('code').textContent=r.sha256;
 $('#download').hidden=false;
 for(const a of document.querySelectorAll('#download,[data-apk]'))a.href=r.download_url;
}
load().catch(()=>$('#status').textContent='Rilis belum bisa dimuat. Coba muat ulang halaman ini.');