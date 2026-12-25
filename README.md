# Nadi untuk Android

Halaman unduh [Nadi](https://nadi-web-apk.ravenzacreative.workers.dev), metadata dan streaming APK berjalan di Worker nadi-web-apk. D1 hanya menyimpan metadata rilis. Domain nadi.kitakerja.biz.id terpasang tetapi masih mengembalikan 403 pada verifikasi awal. Periksa Security Events zona sebelum memakai domain tersebut.

Gunakan Node 24 dan Wrangler 4. Jalankan `node --test test.mjs` dan `npx wrangler deploy` dari web_pa. Tabel dibuat satu kali dengan `npx wrangler d1 execute nadi-release-db --remote --file=schema.sql`.

Masuk ke [Si Jago Excel](https://sijagoexcel.daysheet.id/admin#nadi), pilih Rilis Nadi dan Tarik dari GitHub. Periksa kandidat, uji APK lalu klik Rilis ke pengguna. API memvalidasi sesi lewat endpoint admin resmi tanpa menyimpan PIN atau token. File diambil dari 30 rilis terbaru [repo APK](https://github.com/pratamarafiadytio-star/apk/releases), termasuk prarilis. Format tag vX.Y.Z dengan file Nadi-X.Y.Z-vcN.apk dan digest GitHub. Draf tidak dibaca. Jangan mengganti aset versi yang sudah tayang. Naikkan nomor build jika ada perbaikan.


## Situs Daysheet

Konfigurasi wrangler.daysheet.jsonc hanya menargetkan Worker nadi-web-pa di akun Cloudflare 09e4c23582ba19ba32f52f11946fed47 dan domain nadi.daysheet.id. Worker ini memakai aset lokal dan membaca feed publik Nadi dari Worker lama untuk menjaga kompatibilitas APK 0.8.0. Rilis di panel tetap masuk ke D1 yang sama. Permintaan sesi admin tetap diarahkan ke Si Jago Excel.

Jalankan dari PowerShell di web_pa. Gunakan profil login terpisah agar sesi Wrangler lama tetap tersimpan.

```powershell
$env:XDG_CONFIG_HOME = Join-Path $env:APPDATA 'NadiDaysheet'
npx.cmd wrangler login
npx.cmd wrangler whoami
node --test test.mjs daysheet.test.mjs
npx.cmd wrangler deploy --config wrangler.daysheet.jsonc --dry-run
```

Setelah akun dan zona daysheet.id terverifikasi, periksa apakah nama domain sudah dipakai layanan lain. Untuk menerbitkan situs, jalankan `npx.cmd wrangler deploy --config wrangler.daysheet.jsonc`. Verifikasi /api/version dan unduhan APK di kedua alamat. Jalankan deploy terpisah untuk setiap akun apabila aset bersama berubah.