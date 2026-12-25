# Nadi untuk Android

Halaman unduh [Nadi](https://nadi-web-apk.ravenzacreative.workers.dev), metadata dan streaming APK berjalan di Worker nadi-web-apk. D1 hanya menyimpan metadata rilis. Domain nadi.kitakerja.biz.id terpasang tetapi masih mengembalikan 403 pada verifikasi awal. Periksa Security Events zona sebelum memakai domain tersebut.

Gunakan Node 24 dan Wrangler 4. Jalankan `node --test test.mjs` dan `npx wrangler deploy` dari web_pa. Tabel dibuat satu kali dengan `npx wrangler d1 execute nadi-release-db --remote --file=schema.sql`.

Masuk ke [Si Jago Excel](https://sijagoexcel.daysheet.id/admin#nadi), pilih Rilis Nadi dan Tarik dari GitHub. Periksa kandidat, uji APK lalu klik Rilis ke pengguna. API memvalidasi sesi lewat endpoint admin resmi tanpa menyimpan PIN atau token. File diambil dari 30 rilis terbaru [repo APK](https://github.com/pratamarafiadytio-star/apk/releases), termasuk prarilis. Format tag vX.Y.Z dengan file Nadi-X.Y.Z-vcN.apk dan digest GitHub. Draf tidak dibaca. Jangan mengganti aset versi yang sudah tayang. Naikkan nomor build jika ada perbaikan.
