# wbtour Tanpa Kartu — Firebase Spark + Render Free

Versi ini untuk yang **tidak punya kartu debit/kredit**. Firebase Blaze
(Cloud Functions) butuh billing account berkartu, jadi arsitekturnya:

- **Frontend** (Vue statis + shell prerender SEO) → **Firebase Hosting
  paket Spark** (gratis, tanpa kartu, custom domain + SSL gratis).
- **Backend** (Express + Mongoose) → **Render Free** web service
  (gratis, tanpa kartu), region Singapore.
- **Database** tetap **MongoDB Atlas** (paket gratis M0), foto tetap
  Cloudinary, pembayaran tetap Midtrans siap-aktif.

Paket ini sengaja **tidak berisi folder `functions/`** dan `firebase.json`
hanya berisi `hosting`, supaya deploy tidak pernah memicu kebutuhan Blaze.
Versi full Firebase (Blaze) tetap ada terpisah di ZIP `wbtour-firebase`
kalau kelak kamu sudah punya kartu dan mau pindah.

Konsekuensi utama yang harus diterima: **backend Render Free tidur
setelah 15 menit tanpa trafik dan bangun ±1 menit.** Frontend sudah
dimodifikasi untuk itu: ping pemanasan `/api/health` sekali per tab di
background, retry GET otomatis dengan backoff (total ≤75 detik),
indikator kecil "Server sedang bangun, mohon tunggu sebentar…", dan
POST booking/pembayaran/login **tidak pernah** dikirim ulang otomatis
(anti pesanan duplikat) — bila timeout, pesan di layar memintamu
memeriksa kode booking/WhatsApp dulu sebelum mengirim ulang.

---

## Urutan deploy (penting: ayam-telur CORS)

Backend butuh tahu domain frontend (CORS), frontend butuh tahu URL
backend (`VITE_API_URL` saat build). Urutannya:

1. Rotasi secret → 2. Deploy backend Render → dapat URL `.onrender.com`
→ 3. Build frontend dengan URL itu → 4. Deploy Firebase Hosting →
dapat domain `.web.app` → 5. Isi `CORS_ORIGINS` di Render dengan domain
itu → redeploy backend → 6. Ganti placeholder sitemap → deploy hosting
lagi.

### 0. Rotasi secret dulu (tetap wajib)

Versi lama proyek ini pernah memuat kredensial hardcoded dan `.env` yang
ikut ter-zip. Anggap semua secret lama bocor:

- MongoDB Atlas: buat user database baru + password baru, hapus user lama.
- Cloudinary: regenerate API secret.
- Buat `ADMIN_PASSWORD` baru yang kuat dan `ADMIN_TOKEN_SECRET` acak
  ≥32 karakter.
- Hapus ZIP lama berisi `.env` dari tempat berbagi mana pun.

### 1. Buat project Firebase BARU (Spark, tanpa kartu)

1. Firebase Console → **Add project** → nama misalnya `wahyu-bandung-tour`.
   Ini project **baru dan terpisah** — project Firebase lamamu yang sudah
   ter-deploy tidak disentuh sama sekali.
2. Paketnya biarkan **Spark** (jangan upgrade ke Blaze).
3. Di folder proyek ini, ganti placeholder di `.firebaserc` dengan
   **Project ID** barumu.
4. Pasang Firebase CLI (`npm i -g firebase-tools`), `firebase login`,
   lalu **cek `firebase use`** sebelum deploy apa pun — pastikan targetnya
   project wbtour, bukan project lama.

### 2. Push ke GitHub (repo private)

Render dan backup terjadwal membaca dari GitHub. Buat repo **private**,
push isi folder ini. `.gitignore` sudah mengecualikan `.env`,
`node_modules`, dan `dist` — jangan pernah commit nilai secret asli.

### 3. Deploy backend ke Render Free

1. Render Dashboard → **New → Blueprint** → pilih repo ini. Render membaca
   `render.yaml`: web service `wbtour-api`, plan **Free**, region
   **Singapore**, root `src/backend`, build `npm ci`, start `npm start`,
   health check `/api/health`, auto-deploy dari GitHub.
2. Saat Blueprint dibuat, Render meminta nilai env yang ditandai
   `sync: false`. Isi di dashboard (bukan di repo):
   `MONGO_URI`, `ADMIN_PASSWORD`, `ADMIN_TOKEN_SECRET`,
   `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`,
   `CLOUDINARY_API_SECRET`. `CORS_ORIGINS` boleh dikosongkan dulu
   (diisi di langkah 5). `ORDER_WEBHOOK_URL` dan `MIDTRANS_*` opsional,
   kosongkan bila belum dipakai. `NODE_ENV=production` dan
   `MIDTRANS_IS_PRODUCTION=false` sudah terisi dari `render.yaml`.
   `PORT` jangan diatur — Render menyuntikkannya dan backend listen
   `0.0.0.0:$PORT`.
3. **MongoDB Atlas → Network Access:** IP keluar Render Free dinamis,
   jadi tambahkan `0.0.0.0/0`. Ini membuka permukaan login database ke
   internet; mitigasinya wajib: user database khusus wbtour saja,
   password panjang acak, hak akses hanya ke database wbtour.
4. Tunggu deploy selesai, catat URL backend, misalnya
   `https://wbtour-api.onrender.com`. Buka
   `https://wbtour-api.onrender.com/api/health` — harus membalas status
   ok dan DB connected (request pertama bisa ±1 menit karena bangun).

### 4. Build + deploy frontend ke Firebase Hosting

Di komputermu, di folder proyek:

```bash
cp .env.example .env
# edit .env:
#   VITE_API_URL=https://wbtour-api.onrender.com   (URL Render-mu)
#   PRERENDER_API_URL=https://wbtour-api.onrender.com
#   VITE_WA_NUMBER=628xxxxxxxxxx
#   VITE_GA_MEASUREMENT_ID=   (opsional)
#   VITE_MIDTRANS_CLIENT_KEY= (opsional, client key publik)
npm ci
npm run build
firebase deploy --only hosting
```

Catatan prerender: bangunkan backend dulu (buka `/api/health`) sebelum
`npm run build`, supaya shell meta paket/blog terbaru ikut ter-prerender;
bila backend terlalu lama bangun, build tetap lulus dengan fallback data
seed. Hasil deploy: `https://PROJECT-ID-KAMU.web.app` dan
`https://PROJECT-ID-KAMU.firebaseapp.com`.

### 5. Isi CORS_ORIGINS di Render, lalu redeploy backend

Render Dashboard → service `wbtour-api` → Environment →
`CORS_ORIGINS` diisi **tanpa wildcard**, contoh:

```text
https://PROJECT-ID-KAMU.web.app,https://PROJECT-ID-KAMU.firebaseapp.com,https://wahyubandungtour.com,https://www.wahyubandungtour.com
```

Simpan (Render redeploy otomatis). Tanpa langkah ini browser akan
memblokir panggilan API dari domain Firebase.

### 6. Sitemap + custom domain

- Di `firebase.json`, ganti placeholder
  `GANTI-DENGAN-BACKEND-RENDER.onrender.com` pada redirect `/sitemap.xml`
  dengan host backend Render-mu, lalu `firebase deploy --only hosting`
  lagi. Firebase Hosting tidak bisa mem-proxy ke URL eksternal, jadi
  sitemap dinamis dari backend disajikan lewat **redirect 302**;
  `robots.txt` menunjuk `https://wahyubandungtour.com/sitemap.xml`
  yang akan mengikuti redirect itu.
- Custom domain: Firebase Console → Hosting → **Add custom domain**
  (`wahyubandungtour.com` dan `www`), ikuti instruksi DNS (TXT untuk
  verifikasi, lalu A record). SSL diterbitkan otomatis. Setelah domain
  aktif, pastikan domain itu sudah ada di `CORS_ORIGINS` (langkah 5).

### 7. Midtrans & notifikasi (opsional)

- Midtrans: daftar, aktifkan Snap, ambil **sandbox** Server + Client Key.
  Di Render isi `MIDTRANS_SERVER_KEY`, `MIDTRANS_CLIENT_KEY`,
  `MIDTRANS_IS_PRODUCTION=false`; di `.env` frontend isi
  `VITE_MIDTRANS_CLIENT_KEY` lalu build + deploy hosting ulang.
  Payment Notification URL di dashboard Midtrans:
  `https://wbtour-api.onrender.com/api/payments/midtrans/notification`.
  Uji bayar DP sandbox sampai status pesanan berubah, baru ganti key
  production + `MIDTRANS_IS_PRODUCTION=true`. Catatan: webhook Midtrans
  ke backend yang tidur bisa menunggu ±1 menit — Midtrans mengulang
  notifikasi, dan handler webhook kita idempoten, jadi aman.
- Notifikasi pesanan baru: isi `ORDER_WEBHOOK_URL` di Render dengan URL
  gateway WhatsApp/Zapier/Make kamu. Kosong = nonaktif.

### 8. Uji setelah deploy

- [ ] `GET /api/health` di Render: ok + DB connected
- [ ] Buka situs setelah backend tidur >15 menit: halaman tampil
      langsung, indikator "Server sedang bangun…" muncul, katalog
      akhirnya terisi tanpa refresh manual
- [ ] Booking uji dari HP sampai dapat kode booking + pesan WhatsApp
- [ ] Login admin (username dikosongkan + password baru), ubah status
      pesanan uji, lalu batalkan/hapus data uji
- [ ] Upload foto paket dari admin (Cloudinary) berhasil
- [ ] `https://wahyubandungtour.com/sitemap.xml` mengarah ke sitemap
      dinamis backend
- [ ] Bagikan link paket ke WhatsApp: preview foto/judul/harga benar

---

## Keterbatasan jujur paket gratis ini

- **Backend tidur:** 15 menit tanpa trafik → spin-down; bangun ±1 menit.
  Frontend menutupinya dengan warm-up + retry + indikator, tapi
  pengunjung pertama setelah sepi tetap menunggu. Render menyatakan
  instance gratis tidak ditujukan untuk production.
- **Kuota Render Free:** 750 jam instance/bulan per workspace (satu
  service yang hampir selalu bangun memakan hampir semuanya), bandwidth
  dan build minutes terbatas; filesystem ephemeral (upload memang ke
  Cloudinary, jadi aman).
- **Kuota Firebase Spark:** transfer Hosting 10 GB/bulan; bila terlampaui
  situs berhenti dilayani sampai bulan berikutnya (tidak ada tagihan,
  karena tidak ada kartu). Storage 10 GB.
- **Atlas `0.0.0.0/0`:** perlu karena IP Render dinamis; mitigasi di
  langkah 3 wajib dijalankan.
- **Rate-limit in-memory** per instance adalah rem kasar, bukan keamanan
  utama; keamanan utama tetap password + token admin + CORS allowlist.
- Bukan untuk trafik besar/kampanye iklan: begitu booking rutin masuk,
  upgrade salah satu jalur di bawah.

## Jalur upgrade kelak

1. **Render berbayar** (instance tidak tidur): tinggal ganti plan service
   yang sama; frontend dan domain tidak berubah.
2. **Firebase Blaze** bila sudah punya kartu: pakai paket
   `wbtour-firebase` (Hosting + Cloud Functions satu domain, tanpa
   backend tidur), database tetap Atlas yang sama.

## Kewajiban lama yang tetap berlaku

Isi placeholder legal `[DIISI: ...]`, jadwal + kuota keberangkatan asli,
paket unggulan/galeri/titik kumpul lewat admin, GA4 + Search Console,
promo dan user staff pertama, secret `MONGODB_URI` di GitHub untuk
backup terjadwal (artifact berisi data pelanggan — batasi akses repo).
