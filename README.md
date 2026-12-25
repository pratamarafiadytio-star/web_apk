# Nadi untuk Android

[Cloudflare Pages](https://nadi-web-pa.pages.dev/) melayani halaman download, API rilis dan APK. Project nadi-web-pa di akun 09e4c23582ba19ba32f52f11946fed47 menyimpan metadata di D1 nadi-releases. File APK berada di bucket R2 privat nadi-apks-daysheet melalui binding APKS. Domain utama [nadi.daysheet.id](https://nadi.daysheet.id) sudah aktif sebagai custom domain Pages.

## Rilis

Masuk ke [Si Jago Excel](https://sijagoexcel.daysheet.id/admin#nadi), pilih Rilis Nadi dan Tarik dari Cloudflare R2. Panel memvalidasi sesi melalui API admin. Unduh APK untuk pengujian. Panel memeriksa SHA-256 sebelum menyimpan berkas. Hanya build tertinggi di R2 yang lebih baru dari rilis aktif yang bisa dirilis. Konfirmasi versi dan nomor build. Server memeriksa kembali kandidat terbaru sebelum menyimpan rilis. Build lama tetap bisa diunduh untuk pengujian. Katalog membaca 25 manifest terbaru di candidates/ yang dibuat oleh scripts/candidate.ps1 dari proyek Flutter. D1 mencatat rilis aktif dan metadata unduhan lama. Naikkan nomor build dan pertahankan aset lama untuk pengguna yang masih mengunduhnya.

## Deploy Pages dari PowerShell di web_pa

```powershell
$env:XDG_CONFIG_HOME = Join-Path $env:APPDATA 'NadiDaysheet'
$env:CLOUDFLARE_ACCOUNT_ID = '09e4c23582ba19ba32f52f11946fed47'
npx.cmd wrangler whoami
node --test test.mjs
node build-pages.mjs
npx.cmd wrangler pages deploy dist --project-name nadi-web-pa --branch main
```

Gunakan Node 24 dan Wrangler 4. Jika sesi belum tersedia jalankan `npx.cmd wrangler login` setelah memilih profil. build-pages.mjs menyalin aset serta worker.mjs ke dist/_worker.js untuk Pages. Verifikasi /api/version dan SHA-256 APK sesudah deploy.

## Beralih dari 0.8.0

Pasang versi terbaru secara manual di atas versi lama, kemudian buka Nadi. Proses ini mempertahankan data aplikasi dan mengalihkan pemeriksaan versi berikutnya ke nadi.daysheet.id.
