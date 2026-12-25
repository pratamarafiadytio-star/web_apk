# Nadi untuk Android

[Cloudflare Pages](https://nadi-web-pa.pages.dev/) melayani halaman download, API rilis dan APK. Project nadi-web-pa di akun 09e4c23582ba19ba32f52f11946fed47 menyimpan metadata di D1 nadi-releases. File APK berada di GitHub Releases. Domain utama [nadi.daysheet.id](https://nadi.daysheet.id) sudah aktif sebagai custom domain Pages.

## Rilis

Masuk ke [Si Jago Excel](https://sijagoexcel.daysheet.id/admin#nadi), pilih Rilis Nadi dan Tarik dari GitHub. Uji APK lalu klik Rilis ke pengguna. API memvalidasi sesi lewat endpoint admin resmi tanpa menyimpan PIN atau token. Katalog berisi 30 rilis terbaru [repo APK](https://github.com/pratamarafiadytio-star/apk/releases), termasuk prarilis. Gunakan tag vX.Y.Z dengan file Nadi-X.Y.Z-vcN.apk dan digest GitHub. Naikkan nomor build dan pertahankan aset lama untuk pengguna yang masih mengunduhnya.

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

Pasang versi 0.8.1 secara manual di atas versi lama, kemudian buka Nadi. Proses ini mempertahankan data aplikasi dan mengalihkan pemeriksaan versi berikutnya ke nadi.daysheet.id.
