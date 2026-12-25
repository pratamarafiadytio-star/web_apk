const $=s=>document.querySelector(s);
async function load(){
 const response=await fetch('/api/version',{cache:'no-store'});
 if(!response.ok)throw Error();
 const r=await response.json();
 if(!r.available){$('#status').textContent='APK pertama sedang disiapkan.';return}
 if(r.download_url!==location.origin+'/downloads/stable/'+r.build||!Number.isInteger(r.build))throw Error();
 const size=file=>(file.size_bytes/1048576).toFixed(1)+' MiB';
 const select=$('#abi');
 select.add(new Option('Universal · '+size(r),''));
 for(const [abi,name] of Object.entries({'arm64-v8a':'ARM64 · HP Android modern','armeabi-v7a':'ARM 32-bit','x86_64':'Intel / x86_64'})){
  if(r.variants?.[abi])select.add(new Option(name+' · '+size(r.variants[abi]),abi));
 }
 $('#packages').hidden=select.options.length<2;
 function choose(){
  const abi=select.value;
  const file=abi?r.variants[abi]:r;
  $('#status').textContent='v'+r.version+'  ·  Build '+r.build+'  ·  '+size(file)+'  ·  '+new Date(r.published_at).toLocaleDateString('id-ID',{dateStyle:'long'});
  $('code').textContent=file.sha256;
  $('#download').href=r.download_url+(abi?'/'+abi:'');
  $('#download').textContent='Unduh APK · '+size(file)+' ↓';
 }
 select.addEventListener('change',choose);
 choose();
 for(const line of r.changelog){const li=document.createElement('li');li.textContent=line;$('#notes').append(li)}
 $('#checksum').hidden=false;
 $('#download').hidden=false;
}
load().catch(()=>$('#status').textContent='Rilis belum bisa dimuat. Coba muat ulang halaman ini.');
