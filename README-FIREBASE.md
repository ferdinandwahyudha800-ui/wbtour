# Deploy wbtour ke Firebase (Hosting + Cloud Functions)

Versi ini menjalankan **seluruh** wbtour di Firebase:

- **Firebase Hosting** menyajikan frontend Vue hasil build (`dist/`),
  termasuk shell meta prerender per paket/blog.
- **Cloud Functions 2nd gen** menjalankan backend Express yang sama persis
  dengan versi Railway. Hosting me-rewrite `/api/**` dan `/sitemap.xml`
  ke function `api` (region `asia-southeast2`, Jakarta), jadi frontend dan
  API berada di **domain yang sama** — tidak ada lagi URL backend terpisah.
- **Database tetap MongoDB Atlas.** Tidak ada Firestore, tidak ada migrasi
  data. Cloudinary dan Midtrans juga tetap seperti sebelumnya.

Versi Vercel + Railway tetap bisa dipakai dari kode yang sama
(`vercel.json` dan mode server `node src/backend/index.js` tidak berubah);
Firebase hanya jalur deploy tambahan.

---

## 0. Prasyarat: paket Blaze + budget alert

Cloud Functions yang mengakses layanan luar (MongoDB Atlas, Cloudinary,
Midtrans) **wajib paket Blaze** (pay-as-you-go). Artinya:

1. Di [Firebase Console](https://console.firebase.google.com), buat/upgrade
   project ke **Blaze** dan hubungkan akun billing (perlu kartu).
2. Langsung pasang **budget alert** (Google Cloud Console → Billing →
   Budgets & alerts), misalnya Rp50.000/bulan, agar dapat email bila
   pemakaian tidak wajar.
3. Pemakaian kecil (situs tour dengan traffic wajar) umumnya masih di
   dalam kuota gratis Functions/Hosting, jadi tagihan bisa Rp0 — tetapi
   billing tetap harus aktif. Function dibatasi `maxInstances: 10` sebagai
   rem biaya (lihat `functions/index.js`).

## 1. Rotasi secret dulu (wajib, sebelum deploy apa pun)

Secret versi lama proyek ini pernah bocor (hardcoded + ikut ter-zip).
Anggap semuanya kompromi. Ringkasnya (detail di checklist go-live):

- MongoDB Atlas: user database **baru** + password baru, hapus user lama.
- Cloudinary: regenerate API secret.
- `ADMIN_PASSWORD` baru yang kuat + `ADMIN_TOKEN_SECRET` acak ≥ 32 karakter.
- Hapus ZIP/repo lama berisi `.env` dari semua tempat berbagi.

Nilai **baru** itulah yang diisi ke Firebase di langkah 4. Jangan pernah
menulis secret ke file di repo/ZIP ini.

## 2. Buat project Firebase & siapkan CLI

```bash
npm install -g firebase-tools   # sekali saja
firebase login                  # login akun Google kamu
```

Buat project di Firebase Console (atau `firebase projects:create`), lalu
ganti placeholder di `.firebaserc` dengan project ID kamu:

```json
{ "projects": { "default": "project-id-kamu" } }
```

Aktifkan juga di Console: **Hosting** dan **Cloud Functions** (menu Build).
Tidak perlu Firestore/Authentication/Storage.

## 3. MongoDB Atlas: Network Access

IP keluar Cloud Functions **dinamis** (tidak ada IP tetap), jadi Atlas
harus menerima koneksi dari mana saja:

1. Atlas → **Network Access** → Add IP Address → **Allow Access from
   Anywhere** (`0.0.0.0/0`).
2. **Risikonya nyata:** siapa pun di internet bisa *mencoba* login ke
   database kamu. Mitigasinya:
   - user database khusus aplikasi ini saja, password panjang acak
     (hasil rotasi langkah 1), hak hanya `readWrite` pada database wbtour;
   - jangan pakai user admin Atlas untuk aplikasi;
   - connection string hanya ada di Secret Manager (langkah 4).
3. Opsi lanjutan berbayar bila ingin IP tetap: Serverless VPC Access
   connector + Cloud NAT dengan IP statis, lalu whitelist IP itu saja di
   Atlas. Untuk skala situs ini biasanya belum perlu.

Pilih region cluster Atlas sedekat mungkin dengan Jakarta
(`asia-southeast2`) agar latensi function ↔ database kecil.

## 4. Isi secret & parameter

Secret disimpan di **Secret Manager**, diisi satu per satu (CLI akan
meminta nilainya; tidak tampil di riwayat shell):

```bash
firebase functions:secrets:set MONGO_URI
firebase functions:secrets:set ADMIN_PASSWORD
firebase functions:secrets:set ADMIN_TOKEN_SECRET
firebase functions:secrets:set CLOUDINARY_API_SECRET
firebase functions:secrets:set MIDTRANS_SERVER_KEY
firebase functions:secrets:set ORDER_WEBHOOK_URL
```

Catatan:

- `MIDTRANS_SERVER_KEY` dan `ORDER_WEBHOOK_URL` boleh diisi **string
  kosong** (tekan Enter) bila fiturnya belum dipakai — pembayaran online
  dan webhook nonaktif, booking WhatsApp tetap jalan.
- `CLOUDINARY_API_SECRET` juga boleh kosong bila upload foto belum dipakai
  (upload membalas 503 bersih).

Parameter **non-secret** di file `functions/.env.<project-id>` — salin dari
contohnya lalu isi:

```bash
cp functions/.env.example functions/.env.project-id-kamu
```

Isinya: `CORS_ORIGINS` (biasanya kosong, lihat langkah 7),
`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` (keduanya bukan secret),
`MIDTRANS_CLIENT_KEY` (publik), `MIDTRANS_IS_PRODUCTION=false` (sandbox).

## 5. Build frontend

Frontend harus dibangun dengan `VITE_API_URL` **kosong** (API same-origin):

```bash
cp .env.example .env
# edit .env: VITE_API_URL dikosongkan, isi VITE_WA_NUMBER nomor WA resmi,
# VITE_GA_MEASUREMENT_ID dan VITE_MIDTRANS_CLIENT_KEY bila dipakai
npm install
npm run build        # vite build + prerender meta 24 halaman ke dist/
```

Opsional: isi `PRERENDER_API_URL=https://wahyubandungtour.com` di `.env`
agar shell meta paket/blog diambil dari API produksi saat build
(gagal/kosong otomatis fallback data seed, build tetap lulus).

## 6. Deploy

```bash
cd functions && npm install && cd ..
firebase deploy --only hosting,functions
```

Atau sekali jalan: `npm run deploy:firebase` (build + deploy).

Yang terjadi saat deploy:

- Predeploy hook menyalin backend `src/backend` → `functions/backend`
  (`scripts/sync-functions.mjs`). **Jangan edit `functions/backend`
  manual** — edit `src/backend`, deploy lagi.
- Hosting mengunggah `dist/`; rewrite `/api/**` dan `/sitemap.xml` ke
  function, sisanya ke shell SPA/prerender.
- Selesai deploy kamu dapat URL `https://project-id-kamu.web.app`.

## 7. Custom domain

1. Firebase Console → Hosting → **Add custom domain**:
   `wahyubandungtour.com`, lalu tambahkan juga `www.wahyubandungtour.com`
   (arahkan www redirect ke domain utama, atau sebaliknya — pilih satu
   yang kanonis, samakan dengan `robots.txt`/SEO).
2. Ikuti instruksi DNS di Console (record A/TXT di registrar kamu).
   Sertifikat HTTPS diterbitkan otomatis; propagasi bisa beberapa jam.
3. CORS: **tidak perlu diubah** untuk domain sendiri — backend mengizinkan
   same-origin (termasuk domain `*.web.app` preview) dan domain resmi.
   `CORS_ORIGINS` hanya diisi bila ada situs *lain* yang harus memanggil
   API lintas-origin, contoh `CORS_ORIGINS=https://situs-lain.example`.
   Jangan pernah mengisi wildcard `*`.

## 8. Midtrans (bila memakai DP online)

Notification URL sekarang di domain utama:

```text
https://wahyubandungtour.com/api/payments/midtrans/notification
```

Urutannya tetap: sandbox dulu (`MIDTRANS_IS_PRODUCTION=false`, key
sandbox di Secret Manager + `MIDTRANS_CLIENT_KEY` sandbox di
`functions/.env.<project-id>` dan `VITE_MIDTRANS_CLIENT_KEY` saat build),
uji booking + bayar DP sampai status pesanan berubah otomatis, baru ganti
key production + `MIDTRANS_IS_PRODUCTION=true` lalu deploy ulang
hosting+functions (client key ikut ter-build di frontend).

## 9. Uji setelah deploy

- [ ] `https://wahyubandungtour.com/api/health` → `status: ok`,
      `db: connected` (request pertama bisa beberapa detik: cold start).
- [ ] Katalog dan detail paket tampil; buka langsung
      `/packages/<slug>` — judul tab dan preview share WhatsApp benar
      (shell prerender), bukan meta generik.
- [ ] Booking uji dari HP sampai pesan WhatsApp lengkap; pesanan masuk
      admin; kuota berkurang.
- [ ] Login admin (username dikosongkan + password baru) berhasil.
- [ ] Upload foto paket di admin berhasil (Cloudinary).
- [ ] `https://wahyubandungtour.com/sitemap.xml` menampilkan daftar URL
      dari database (sitemap dinamis function; file statis lama sengaja
      dihapus agar tidak menutupi rewrite ini).
- [ ] Daftarkan sitemap itu di Google Search Console.
- [ ] Hapus/batalkan data uji.

## 10. Biaya, cold start, rollback, backup

- **Cold start:** `minInstances: 0` = scale-to-zero. Request pertama
  setelah lama idle bisa menunggu beberapa detik (function bangun +
  connect Mongo). Request berikutnya cepat selama instance hangat.
  Bila mengganggu, set `minInstances: 1` di `functions/index.js` —
  selalu hangat, tetapi berbayar terus-menerus.
- **Rem biaya:** `maxInstances: 10`, `concurrency: 40`,
  `memory: 512MiB`, `timeoutSeconds: 60` (batas rewrite Hosting).
  Pantau di Console → Functions → Usage dan budget alert langkah 0.
- **Rate-limit:** limiter login/order masih in-memory per instance;
  di serverless tiap instance punya hitungan sendiri, jadi batasnya
  lebih longgar dari mode server tunggal. Ini rem kasar anti-spam,
  bukan keamanan utama (itu password + token HMAC + CORS allowlist).
- **Upload foto:** multer memory, maks **5 MB** per file
  (jpeg/png/webp/gif) → Cloudinary. Cukup di memori 512MiB.
- **Rollback hosting:** Console → Hosting → riwayat rilis → Rollback,
  atau `firebase hosting:clone <situs>:<versi-lama> <situs>:live`.
  Function: deploy ulang dari commit/ZIP versi sebelumnya.
- **Backup database:** workflow GitHub Actions `backup.yml` tetap jalan
  apa adanya (secret repo `MONGODB_URI`), tidak tergantung hosting.
  Artifact berisi data pelanggan + hash password admin — batasi akses repo.
- **Kembali ke Vercel/Railway:** kode yang sama tetap mendukungnya.
  Frontend: build dengan `VITE_API_URL` = URL Railway. Backend:
  `node src/backend/index.js` dengan env seperti `src/backend/.env.example`.
  Satu perbedaan: `public/sitemap.xml` statis dihapus di versi ini agar
  sitemap dinamis Firebase tersaji; di Vercel tambahkan rewrite
  `/sitemap.xml` ke backend Railway di `vercel.json` (sebelum rewrite SPA).

## Masalah umum

| Gejala | Penyebab & perbaikan |
|---|---|
| `/api/health` → `db: disconnected` | `MONGO_URI` salah, atau Atlas Network Access belum `0.0.0.0/0`, atau user DB lama sudah dihapus tapi secret belum diganti. Cek log: Console → Functions → Logs. |
| Deploy gagal soal secret belum ada | Jalankan semua `firebase functions:secrets:set ...` langkah 4 (yang opsional isi kosong). |
| Katalog kosong / 503 | Sama seperti di atas; endpoint DB membalas 503 bersih selama Mongo belum terhubung, bukan error 500. |
| Login admin 503 | `ADMIN_PASSWORD`/`ADMIN_TOKEN_SECRET` belum di-set di Secret Manager. |
| Upload foto 503 | `CLOUDINARY_*` belum lengkap (cloud name + API key di `.env.<project-id>`, secret di Secret Manager). |
| Preview share paket generik | Paket baru dari admin baru ter-prerender setelah `npm run build` + deploy hosting ulang. |
| Request pertama lambat | Cold start, normal di `minInstances: 0`. |
