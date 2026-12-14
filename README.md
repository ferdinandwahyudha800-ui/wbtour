# Wahyu Bandung Tour (wbtour)

Website paket wisata: katalog, detail paket, Trip Planner, wishlist,
keranjang, booking tercatat dengan kode booking, pembayaran DP online
(Midtrans, siap aktif), promo, blog, dan panel admin multi-user.
Frontend Vue 3 + Vite + Tailwind, backend Express + Mongoose (MongoDB),
deploy TANPA KARTU: frontend di Firebase Hosting Spark, backend di
Render Free, database tetap MongoDB Atlas — panduan lengkap di
`README-TANPA-KARTU.md`. (Versi full Firebase/Blaze dan Vercel+Railway
ada di paket terpisah.)

## Menjalankan lokal

Prasyarat: Node.js 18+.

```bash
# 1) Frontend
npm install
cp .env.example .env        # isi VITE_API_URL=http://localhost:3000 dll.

# 2) Backend (terminal lain)
cd src/backend
npm install
# atur environment (lihat src/backend/.env.example), contoh di bash:
export MONGO_URI="mongodb://127.0.0.1:27017/wbtour"
export ADMIN_PASSWORD="<password-admin-lokal-kamu>"
export ADMIN_TOKEN_SECRET="<string-acak-panjang-untuk-lokal>"
npm start                   # http://localhost:3000

# 3) Jalankan frontend
cd ../..
npm run dev                 # http://localhost:9000
```

Tanpa `MONGO_URI`, backend tetap menyala untuk smoke test:
`GET /api/health` membalas status DB `disconnected` dan endpoint data
membalas 503. Di production (`NODE_ENV=production`) backend menolak
menyala bila `MONGO_URI`, `ADMIN_PASSWORD`, atau `ADMIN_TOKEN_SECRET`
belum diatur.

## Test & build

```bash
npm test               # unit test logika backend (node:test)
npm run build          # build frontend ke dist/ + prerender meta SEO
```

## Fase 3: review, SEO, sitemap, analytics

- **Review**: ulasan publik masuk antre moderasi; setujui di admin menu
  **Review** agar tampil di Home/Detail paket. Tanpa review approved,
  section testimoni dan rating tidak ditampilkan sama sekali.
- **Prerender meta**: `npm run build` menulis shell meta per paket/blog
  dari `src/backend/db.json` ke `dist/`. Paket/artikel baru dari admin
  baru ikut ter-prerender setelah build ulang (meta client-side tetap
  jalan di browser). Di Vercel file statis ini dilayani sebelum rewrite
  SPA fallback.
- **Sitemap dinamis**: backend menyediakan `GET /sitemap.xml` (dari DB;
  statis dasar bila DB belum terhubung). `public/sitemap.xml` hanya
  fallback. Agar domain utama menyajikan versi dinamis, tambahkan
  rewrite di `vercel.json` SEBELUM rewrite SPA, contoh:
  `{ "source": "/sitemap.xml", "destination": "https://<backend-railway>/sitemap.xml" }`
  — atau ubah baris `Sitemap:` di `public/robots.txt` ke URL backend.
  Daftarkan sitemap itu di Google Search Console (menu Sitemaps).
- **Google Analytics 4**: buat property GA4, ambil Measurement ID
  (`G-...`), isi `VITE_GA_MEASUREMENT_ID` di Vercel lalu redeploy.
  Kosong = analytics mati total. Event yang terkirim: `page_view`,
  `view_package`, `click_wa`, `start_booking`, `submit_booking`
  (tanpa data pribadi), `use_planner`, `search_package`.
  Verifikasi domain di Search Console (DNS TXT atau file HTML) untuk
  memantau pencarian organik.
- **Halaman legal adalah draf**: cari `[DIISI:` di
  `src/data/legal.js`, lengkapi (badan usaha, izin, alamat, rekening
  resmi, refund/reschedule, simpan data), dan cek sebelum publikasi.

## Fase 4: jadwal/kuota, pesanan, dashboard, webhook, CI

- **Jadwal & kuota**: di admin menu **Paket → Jadwal**, tambah tanggal +
  kuota kursi per paket. Booking pada tanggal berjadwal mengurangi kuota
  secara atomik dan ditolak bila penuh/ditutup; tanggal tanpa jadwal tetap
  diterima sebagai permintaan. Membatalkan pesanan mengembalikan kuota.
  Detail paket dan halaman booking otomatis menampilkan pilihan jadwal +
  sisa kursi bila ada.
- **Status pesanan**: Baru → Menunggu DP → DP Masuk → Lunas → Berangkat
  (atau Dibatalkan). Status lama "Terkonfirmasi" tetap dikenali. Di menu
  **Pesanan** ada pencarian, filter status/tanggal, ringkasan, edit
  pembayaran + catatan admin, tombol WhatsApp pelanggan, dan Export CSV
  sesuai filter aktif.
- **Dashboard**: pesanan hari ini, keberangkatan 7 hari, pendapatan bulan
  ini (dari pembayaran tercatat), review menunggu, tren 30 hari, dan
  paket terlaris. Badge merah di menu Pesanan/Review menandai yang baru.
- **Notifikasi pesanan baru (opsional)**: isi `ORDER_WEBHOOK_URL` di
  Railway dengan URL webhook gateway WhatsApp / Zapier / Make kamu.
  Setiap booking baru, backend mengirim POST JSON:
  `{ event: "order.created", bookingCode, customerName, customerPhone,
  departureDate, pax, totalPrice, dpAmount, status, items[], createdAt }`.
  Di Zapier/Make, buat trigger "Webhooks → Catch Hook", salin URL-nya ke
  `ORDER_WEBHOOK_URL`, lalu sambungkan ke aksi kirim WhatsApp/email.
  Kosong = nonaktif; webhook gagal tidak menggagalkan booking.
- **CI**: GitHub Actions (`.github/workflows/ci.yml`) menjalankan
  `npm test` + `npm run build` pada setiap push/PR.


## Fase 5: Trip Planner, DP online, promo, multi-admin, backup

- **Trip Planner** (`/planner`, `/calculator` lama redirect ke sana):
  pengunjung mengisi budget/orang, peserta, durasi, kota, minat, dan
  kategori hotel; backend `POST /api/planner/recommend` memberi maks 3
  rekomendasi paket asli + alasan kecocokan + rincian estimasi
  (transport/hotel/tiket/makan/lainnya). Rincian adalah **estimasi**
  proporsi dari harga paket, bukan harga final.
- **DP online Midtrans (siap aktif, mati tanpa env)**: tanpa
  `MIDTRANS_SERVER_KEY` tombol bayar tidak tampil dan pembayaran manual
  (transfer + WhatsApp) tetap jalan. Aktivasi:
  1. Daftar di dashboard.midtrans.com, aktifkan Snap.
  2. Ambil **Sandbox** Server Key + Client Key (Settings → Access Keys).
  3. Isi di Railway: `MIDTRANS_SERVER_KEY`, `MIDTRANS_CLIENT_KEY`,
     `MIDTRANS_IS_PRODUCTION=false`. Di Vercel: `VITE_MIDTRANS_CLIENT_KEY`
     (client key memang publik; **server key jangan pernah** masuk
     variabel `VITE_*`, repo, atau ZIP).
  4. Di dashboard Midtrans (Settings → Configuration) isi Payment
     Notification URL ke `https://<backend-railway>/api/payments/midtrans/notification`.
  5. Uji booking + bayar DP di sandbox (kartu uji Midtrans), cek status
     pesanan berubah DP Masuk/Lunas dan webhook signature diterima.
  6. Baru ganti ke key production + `MIDTRANS_IS_PRODUCTION=true`,
     redeploy backend dan frontend.
  Pelanggan membayar dari halaman sukses booking atau `/bayar/<kode-booking>`;
  invoice PDF bisa diunduh di sana dan dari admin Pesanan.
- **Promo/kupon**: buat di admin menu **Promo** (owner): kode, persen/
  nominal, maks diskon, min belanja, kuota, masa berlaku. Pelanggan
  memasukkan kode di form booking; diskon dan DP dihitung server.
- **Multi-admin**: login lama (username dikosongkan + password env)
  adalah **owner bootstrap** dan selalu bisa masuk. Owner membuat user
  staff/owner di menu **Pengguna**; staff bisa operasional harian,
  menu Pengguna/Audit dan ubah promo khusus owner. Semua mutasi admin
  penting tercatat di menu **Audit Log**.
- **Wishlist**: tombol hati di kartu/detail paket, tersimpan di browser
  pengunjung (tanpa akun), halaman `/wishlist`.
- **Bahasa ID/EN**: tombol bahasa menerjemahkan funnel utama (nav, Home,
  katalog, detail, booking, keranjang, wishlist, planner, bayar).
  Konten dari database (judul paket, itinerary, blog, ulasan) dan
  halaman legal/FAQ tetap Bahasa Indonesia.
- **Backup database**: `npm run backup` di `src/backend` (butuh
  `MONGO_URI`) mengekspor semua koleksi ke JSON bertimestamp.
  GitHub Actions `.github/workflows/backup.yml` menjalankannya mingguan
  + manual memakai secret repo `MONGODB_URI`, artifact retensi 30 hari.
  **Artifact berisi data pelanggan dan hash password admin** — batasi
  akses repo, unduh berkala ke tempat aman, jangan bagikan.
  Restore dasar: baca JSON, lalu `insertMany` per koleksi ke database
  kosong lewat script/mongosh (uji dulu di database staging).
- **Prerender dari API**: isi `PRERENDER_API_URL` (URL backend) di
  Vercel agar shell meta paket/blog diambil dari API saat build;
  gagal/kosong otomatis fallback ke `db.json` dan build tetap lulus.

## Environment

- Root `.env.example` — variabel `VITE_*` (publik, jangan isi secret).
- `src/backend/.env.example` — variabel server (secret, hanya di Railway/lokal).

## ⚠️ Checklist rotasi secret (WAJIB, manual oleh pemilik)

Versi lama proyek ini pernah memuat kredensial hardcoded dan file `.env`
yang ikut ter-zip. Anggap semua secret lama **bocor**. Kode sekarang sudah
bersih, tetapi rotasi di akun eksternal hanya bisa dilakukan pemilik:

1. **MongoDB Atlas** — buat user database baru dengan password baru,
   hapus/nonaktifkan user lama, perbarui `MONGO_URI` di Railway.
2. **Cloudinary** — regenerate API secret di dashboard, perbarui
   `CLOUDINARY_API_SECRET` (dan key bila berubah) di Railway.
3. **Password admin** — buat password baru yang kuat, atur
   `ADMIN_PASSWORD` di Railway. Buat juga `ADMIN_TOKEN_SECRET` baru
   (string acak ≥ 32 karakter); token admin lama otomatis tidak berlaku.
4. **Railway** — pastikan variabel di atas terisi nilai BARU, lalu redeploy.
5. **Vercel** — `VITE_API_URL` menunjuk backend Railway, `VITE_WA_NUMBER`
   nomor WA resmi. Jangan taruh secret apa pun di variabel `VITE_*`.
6. Hapus ZIP/repo lama yang berisi `.env` dari tempat berbagi mana pun,
   dan jangan pernah men-zip folder proyek tanpa `.gitignore` lagi
   (`.env*`, `node_modules`, `.git` tidak boleh ikut).
