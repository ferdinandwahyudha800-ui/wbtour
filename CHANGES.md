# CHANGES — Fase 0–5 + versi Firebase + versi Tanpa Kartu

## Full Netlify tanpa kartu (15 Desember 2026)

Render ternyata tetap meminta kartu di akun pemilik, jadi paket ini
menggantikan jalur Firebase Spark + Render: satu situs Netlify Free
menyajikan frontend statis + prerender dan backend Express sebagai
Netlify Function (`netlify/functions/api.mjs`, satu domain, database
tetap MongoDB Atlas). Redirect `/api/*` dan `/sitemap.xml` ke function
sebelum SPA fallback tidak-force agar shell prerender tetap tersaji.
Adapter function memakai server HTTP lokal ter-cache (serverless-http
bentrok dengan body-parser Express 5: body JSON tidak ter-parse);
multipart upload dan JSON webhook terverifikasi lewat smoke handler.
Retry GET disesuaikan ke cold start function (deadline 30 detik),
indikator menjadi "server sedang disiapkan". Konfigurasi Render/
Firebase dihapus dari paket ini; steering Kiro diperbarui ke alur
push → Netlify auto-deploy plus aturan hemat kredit 300/bulan.
Panduan: README-NETLIFY.md.


## Versi Tanpa Kartu (Firebase Spark + Render Free)

Untuk Jones yang tidak punya kartu debit: Blaze tidak bisa, jadi frontend
di Firebase Hosting Spark dan backend Express di Render Free, database
tetap MongoDB Atlas. Panduan: `README-TANPA-KARTU.md`.

- `firebase.json` HANYA hosting (tanpa `functions`, folder `functions/`
  dan `scripts/sync-functions.mjs` dihapus dari paket ini agar deploy
  tidak memicu Blaze; versi Blaze tetap ada di ZIP wbtour-firebase).
  Redirect 302 `/sitemap.xml` ke backend Render (placeholder wajib
  diganti), rewrite SPA, cleanUrls untuk shell prerender, cache header.
- `render.yaml` Blueprint: web service free, region Singapore,
  rootDir src/backend, npm ci, healthCheckPath /api/health, secret
  sync:false, PORT dari Render.
- UX backend tidur: warm-up /api/health sekali per tab, `apiFetch`
  me-retry GET gagal/timeout/502/503/504 dengan backoff (total <=75 dtk),
  POST booking/pembayaran/login tidak pernah auto-retry, indikator
  "Server sedang bangun…" (ID/EN) bila request >3 detik. Semua panggilan
  /api frontend (katalog, detail, blog, planner, reviews, admin, upload,
  payment) lewat helper ini; abort/race protection katalog tetap utuh.
- CORS lintas domain lewat CORS_ORIGINS (domain .web.app/.firebaseapp.com
  + domain resmi), tanpa wildcard.
- Test baru: konfigurasi Spark/Render + logika retry (GET retry, POST
  tidak, deadline, abort, indikator).


## Versi Full Firebase (Hosting + Cloud Functions)

Alternatif deploy selain Vercel + Railway; database TETAP MongoDB Atlas.
Panduan lengkap: `README-FIREBASE.md` (di paket wbtour-firebase terpisah).

- Backend dual-mode tanpa duplikasi logika: `node src/backend/index.js`
  tetap listen (lokal/Railway); di Firebase, `functions/index.js`
  membungkus Express app yang sama dengan `onRequest` (2nd gen, region
  asia-southeast2/Jakarta, 512MiB, timeout 60 dtk, maxInstances 10,
  concurrency 40, minInstances 0) tanpa listen.
- Koneksi MongoDB lazy + di-cache (`src/backend/lib/db.js`): connect saat
  request pertama, promise dipakai bersama request konkuren, kegagalan
  membalas 503 bersih dengan cooldown retry 30 detik (tidak menggantung
  sampai timeout Hosting 60 detik). `bufferCommands` mati, pool maks 5
  per instance, server-selection timeout 8 detik. Seed awal jalan sekali
  setelah koneksi pertama berhasil.
- Firebase hanya mengemas folder `functions/`, jadi backend disalin ke
  `functions/backend/` oleh `scripts/sync-functions.mjs` (predeploy hook
  + `npm run sync:functions`; CI memeriksa kesinkronannya). Sumber
  kebenaran tetap `src/backend`.
- Secret lewat `defineSecret` (MONGO_URI, ADMIN_PASSWORD,
  ADMIN_TOKEN_SECRET, CLOUDINARY_API_SECRET, MIDTRANS_SERVER_KEY,
  ORDER_WEBHOOK_URL); parameter non-secret lewat `defineString` +
  `functions/.env.<project-id>` (contoh `functions/.env.example`).
  Fail-fast production hanya di mode server; mode function tidak exit
  saat kode dimuat untuk analisis deploy.
- `firebase.json`: Hosting `dist/`, rewrite `/api/**` + `/sitemap.xml`
  ke function SEBELUM SPA fallback, cleanUrls agar shell prerender
  `dist/<route>/index.html` tersaji, cache immutable untuk aset ber-hash
  dan no-cache untuk HTML. `.firebaserc` placeholder project ID.
- `public/sitemap.xml` statis DIHAPUS: di Firebase file statis persis
  menang atas rewrite, jadi sitemap statis akan menutupi sitemap dinamis
  dari function. Di Vercel, arahkan `/sitemap.xml` ke backend lewat
  rewrite (lihat README-FIREBASE.md).
- Frontend same-origin secara default: `VITE_API_URL` kosong → path
  relatif `/api/...` (Firebase & dev proxy); terisi absolut → mode
  Vercel/Railway seperti sebelumnya. Semua pemanggilan API/upload/payment
  kini lewat `apiUrl()` di `src/utils/api.js`.
- CORS: same-origin selalu diizinkan (host Origin = host tujuan, termasuk
  domain preview `*.web.app` situs ini) tanpa wildcard; lintas-domain
  tetap allowlist ketat + `CORS_ORIGINS`. `trust proxy` aktif agar
  rate-limit memakai IP klien di belakang Hosting/Functions; limiter
  in-memory per instance dicatat sebagai keterbatasan serverless.
- Test baru `src/backend/test/firebase.test.js` (lazy-connect caching,
  cooldown, urutan rewrite, tidak ada impor keluar `functions/`, CORS
  same-origin). Total 60 unit test.
- `.gitignore`: `functions/node_modules`, `functions/.env*` (kecuali
  contoh), `.secret.local`, `.firebase/`.

Belum di-deploy dan belum teruji ke Firebase/Atlas sungguhan; aktivasi
manual pemilik: paket Blaze + budget alert, project Firebase, isi
secret, Atlas Network Access 0.0.0.0/0, custom domain (README-FIREBASE.md).

---

# CHANGES — Fase 0–5 (keamanan + booking + UI + kepercayaan/SEO + operasional admin + pertumbuhan)

Perubahan dari versi ZIP lama. Tidak ada secret lama yang dipakai ulang;
semua kredensial sekarang hanya dari environment variable.

## Fase 0 — Keamanan & kebersihan

- Hapus semua fallback secret hardcoded (MongoDB, password/token admin,
  Cloudinary) termasuk di `seed-jkt-bdg.js`. Production fail-fast bila
  `MONGO_URI` / `ADMIN_PASSWORD` / `ADMIN_TOKEN_SECRET` belum diatur;
  dev tanpa Mongo tetap listen, `/api/health` melaporkan disconnected,
  endpoint DB membalas 503.
- `.gitignore`, `.env.example` (root + backend), `README.md` berisi cara
  jalan lokal dan checklist rotasi secret manual.
- CORS allowlist ketat (domain resmi + localhost + `CORS_ORIGINS`),
  tidak ada lagi allow-any / wildcard `*.vercel.app`.
- Rate-limit in-memory: login admin 5 gagal/15 menit/IP, order 10/jam/IP (429).
- Token admin bertanda tangan HMAC dengan expiry 12 jam
  (`ADMIN_TOKEN_SECRET`), perbandingan password timing-safe.
  Frontend: respons 401 dari API → logout + kembali ke login.
- Blog: HTML di-escape sebelum proses `**bold**` (tidak ada HTML mentah).
  PUT paket/blog whitelist field + validasi; regex pencarian di-escape
  dan `q` dibatasi 80 karakter; error 500 generik.
- Hapus file mati `src/frontend/` dan `src/backend/app.js`.
  `formatIDR` pindah ke `src/utils/format.js`; `src/data/packages.js`
  dihapus (data paket dari API). Dependency backend `axios` dan `cors`
  yang tidak terpakai dihapus.

## Fase 1 — Booking core

- Paket: field baru `featured`, `sortOrder`, `active`.
  `GET /api/packages?featured=1`, urutan `sortOrder` lalu `id`,
  publik hanya paket aktif. Admin: checkbox Aktif & Unggulan + urutan,
  daftar admin lewat `GET /api/admin/packages` (termasuk nonaktif).
  Seed `db.json`: Bandung 2D1N, Malang+Bromo, Labuan Bajo ditandai
  featured; daftar order contoh dikosongkan.
- Home “Paket Populer” dari API featured (fallback 3 paket pertama),
  slug dan harga asli, ada loading/error state.
- Halaman `/booking`: dari detail (pilihan harga radio + peserta) atau
  dari keranjang (`?source=cart`). Form nama, WA tervalidasi Indonesia,
  tanggal keberangkatan wajib & tidak lampau, peserta, kota/titik jemput,
  catatan, honeypot anti-spam.
- `POST /api/orders` tidak percaya harga client: server lookup paket
  aktif, harga dari `priceOptions`/harga dasar, hitung total + DP 30%,
  buat `bookingCode` format `WB-YYMMDD-XXXX`, simpan data pemesan lengkap.
  Slug tidak dikenal / paket nonaktif / quantity invalid / tanggal lampau
  ditolak 400.
- Sukses booking: halaman terima kasih berisi kode, total, DP, dan tombol
  WhatsApp dengan pesan lengkap. Keranjang dikosongkan bila dari cart.
  AdminOrders menampilkan kode booking, tanggal berangkat, peserta, DP,
  dan nomor WA pelanggan yang bisa diklik.
- Keranjang persisten (localStorage), quantity tampil dan bisa +/−,
  badge header = total quantity, item menyimpan slug + pilihan harga.
- Halaman 404, `public/robots.txt`, `public/logo.png`,
  `public/og-image.jpg` 1200×630, sitemap tanpa `/cart`.

## Fase 2 — UI katalog & detail

- **Design token & komponen bersama**: skala warna `brand` (emerald) dan
  `ink` (slate) di `tailwind.config.js`, gaya chip/tombol/field bersama,
  fokus keyboard terlihat, target sentuh ≥44px. Satu komponen
  `PackageCard` dipakai Home, Katalog, dan Paket Terkait (kartu adalah
  link semantik, tombol "+ Keranjang" memberi toast).
- **Home baru**: hero ±70vh satu gambar (bukan slider 3 gambar besar,
  lebih cepat), search terstruktur Destinasi/Tanggal/Peserta menuju
  katalog, strip kepercayaan tanpa angka karangan (klaim 500+/5★/10 tahun
  dihapus), section Destinasi 5 kota, Paket Populer dari API, cara pesan
  3 langkah, teaser kalkulator, blog terbaru, FAQ accordion, CTA penutup.
- **Katalog**: filter pencarian, kota, durasi, budget, tipe, dan sortir
  (unggulan/termurah/termahal/durasi). Semua filter tersimpan di URL query
  (bisa dibagikan, tombol back bekerja), chip filter aktif bisa dihapus,
  jumlah hasil, reset, empty/error/skeleton state. Pencarian satu jalur
  fetch dengan pembatalan request usang (tidak ada double-fetch/race).
  Tanggal & peserta dari pencarian Home diteruskan ke detail lalu booking.
- **Backend filter**: `GET /api/packages` mendukung `q, city, duration
  (1|2-3|4+), budget (lt500|500-1000|1000-2000|gt2000), type
  (open|private), sort (featured|price-asc|price-desc|duration-asc),
  featured`. Enum invalid → 400. Logika murni di `lib/core.js`
  (`parsePackageFilters`/`applyPackageFilters`) dan ter-unit-test.
- **Field paket baru**: `type` (open/private, default private),
  `gallery[]`, `meetingPoint`. Admin paket: select tipe, input titik
  kumpul, textarea URL galeri (satu per baris). Seed `db.json`: Labuan
  Bajo = open trip, sisanya private; galeri kosong (fallback foto utama).
- **Detail paket**: galeri foto + thumbnail, badge durasi/tipe, panel
  booking sticky desktop + sticky bottom bar mobile, itinerary accordion
  per hari, termasuk/tidak termasuk, titik kumpul, ringkasan pembayaran
  & pembatalan, share (salin link + WA), paket terkait sekota
  (fallback unggulan).
- **Navigasi**: menu Destinasi kini 5 kota (tambah Bali & Labuan Bajo)
  dan langsung memfilter katalog; bottom navigation mobile
  (Beranda/Paket/Kalkulator/Keranjang + badge); scroll restoration
  (posisi katalog pulih saat kembali, anchor dihormati, ganti filter
  tidak melompat).
- **Performa**: semua route selain Home lazy-load; admin + jsPDF menjadi
  chunk terpisah dari bundle publik. Gambar `loading=lazy`,
  `decoding=async`, aspect-ratio tetap, helper `srcset`/ukuran gambar
  untuk Unsplash (kartu w=800) dan Cloudinary (`w_800`).
- **Aksesibilitas dasar**: aria-label tombol ikon, label form, alt
  deskriptif, kontras teks sekunder diperbaiki, heading berurutan.

### Catatan migrasi Fase 2

- Field baru aman untuk data lama: paket tanpa `type` dianggap private,
  tanpa `gallery` memakai foto utama, tanpa `meetingPoint` bagian titik
  kumpul tidak ditampilkan. Tidak perlu migrasi database.
- **Perlu dicek pemilik**: titik kumpul di seed adalah contoh wajar per
  kota (Bandung: Stasiun Bandung; Yogyakarta: Stasiun Tugu; Malang:
  Stasiun Malang Kota Baru; Bali: Bandara Ngurah Rai; Labuan Bajo:
  Bandara Komodo) — sesuaikan dengan operasional sebenarnya lewat admin.
  Begitu juga tipe open/private tiap paket dan foto galeri: isi lewat
  admin paket. Untuk data produksi yang sudah ada, field ini kosong
  sampai diisi di admin.



## Fase 3 — Kepercayaan, SEO & analytics

- **Review termoderasi**: model `Review` + API publik
  (`GET/POST /api/reviews`, POST masuk antre `approved=false`, honeypot,
  rate-limit 5/jam/IP, validasi rating 1–5, teks dibersihkan dari HTML)
  dan admin (`GET/PATCH/DELETE /api/admin/reviews`, halaman admin
  **Review** untuk setujui/sembunyikan/hapus). Section testimoni di Home
  dan ulasan + form bintang di Detail paket HANYA menampilkan review
  approved; rata-rata rating dihitung dari review asli saja. Seed
  `reviews: []` — tidak ada testimoni palsu.
- **Halaman kepercayaan**: `/faq`, `/kebijakan-pembatalan`, `/privasi`,
  `/syarat-ketentuan`, terhubung dari footer, Detail, dan Booking.
  FAQ Home, halaman FAQ, dan schema FAQPage memakai satu sumber data
  (`src/data/faq.js`).
  > ⚠️ **DRAF LEGAL — WAJIB DICEK PEMILIK SEBELUM PUBLIKASI.** Halaman
  > legal berisi placeholder jelas `[DIISI: ...]` untuk nama badan
  > usaha, nomor izin, alamat, rekening pembayaran resmi, ketentuan
  > refund/reschedule/force majeure persisnya, dan jangka simpan data.
  > Isi dan sesuaikan dengan ketentuan sebenarnya; jangan publikasikan
  > placeholder-nya.
- **SEO client-side**: composable `useSeo` + `src/utils/seo.js` mengatur
  title, description, canonical, OG/Twitter, robots, dan JSON-LD per
  route (TouristTrip + Offer IDR di detail, BlogPosting di blog,
  FAQPage di FAQ; cart/booking/404 `noindex`). `aggregateRating` hanya
  muncul bila ada review approved asli. Paket/blog punya field opsional
  `seoTitle`/`seoDescription` di admin dengan fallback otomatis.
- **Prerender meta saat build**: `npm run build` menjalankan
  `scripts/prerender-meta.mjs` yang menulis shell
  `dist/packages/<slug>/index.html`, `dist/blog/<slug>/index.html`, dan
  halaman statis (katalog, kalkulator, blog, FAQ, legal) dari
  `src/backend/db.json`, sehingga crawler WhatsApp/Google melihat meta
  benar tanpa menjalankan JS. Aset JS/CSS shell tetap sama.
  **Batasnya:** paket/artikel baru dari admin baru ter-prerender setelah
  build ulang; sebelum itu meta client-side tetap benar di browser.
  Di Vercel, file statis hasil prerender dilayani lebih dulu dan rewrite
  SPA di `vercel.json` menjadi fallback untuk route lain.
- **Sitemap dinamis**: backend `GET /sitemap.xml` dari DB (route publik
  statis + paket aktif + blog terbit, `lastmod`, tanpa
  `/cart`/`/booking`/`/admin`); DB belum terhubung → sitemap statis
  dasar, bukan 500. `public/sitemap.xml` adalah fallback statis dan
  `robots.txt` menunjuk `https://wahyubandungtour.com/sitemap.xml`.
  Agar yang terlayani versi dinamis, arahkan `/sitemap.xml` di Vercel ke
  backend Railway (rewrite) atau ubah baris `Sitemap:` di robots.txt ke
  URL backend — lihat README.
- **Analytics GA4 siap pakai, mati secara default**: tanpa
  `VITE_GA_MEASUREMENT_ID` tidak ada script/request ke Google sama
  sekali. Event: `page_view`, `view_package`, `click_wa`,
  `start_booking`, `submit_booking` (hanya nilai + jumlah item, tanpa
  kode booking/nama/nomor WA), `use_calculator`, `search_package`.
  Pengunjung dapat menolak analytics di halaman Privasi (tersimpan di
  browser).
- **Blog naik kelas**: pencarian artikel, waktu baca, share
  (salin link + WA), artikel terkait, dan paket terkait berdasarkan
  kota yang disebut artikel (fallback unggulan) memakai `PackageCard`.

### Catatan migrasi Fase 3

- Koleksi `reviews` baru dan field `seoTitle`/`seoDescription` aman
  untuk data lama; tidak perlu migrasi. Blog kini punya `updatedAt`
  (timestamps) untuk `lastmod` sitemap.
- **Placeholder wajib diisi pemilik**: seluruh `[DIISI: ...]` di
  halaman legal, `VITE_GA_MEASUREMENT_ID` bila ingin analytics, dan
  review asli pertama (minta peserta menulis ulasan, lalu setujui di
  admin Review).

## Fase 4 — Operasional admin

- **Admin responsif mobile**: sidebar desktop tetap; di HP jadi top bar +
  bottom navigation (Dashboard, Pesanan, Paket, Blog, Review) dengan badge
  pesanan baru (pending sejak terakhir halaman Pesanan dibuka, tersimpan di
  browser) dan review menunggu moderasi. Tabel Paket/Blog di mobile menjadi
  kartu bertumpuk; form admin satu kolom dengan tombol besar.
- **Jadwal & kuota keberangkatan**: koleksi `departures`
  (packageSlug + date unik, quota, booked, status open/closed, note).
  API publik `GET /api/packages/:slug/departures`, admin CRUD
  `/api/admin/departures`, dikelola dari tombol **Jadwal** di menu Paket.
  Booking pada tanggal berjadwal mereservasi kuota secara atomik
  (anti-oversell); penuh/ditutup → ditolak 400. **Tanggal tanpa jadwal
  tetap diterima sebagai permintaan** yang dikonfirmasi admin.
  Pembatalan (dan penghapusan) pesanan mengembalikan kuota tepat sekali;
  menghidupkan pesanan batal mereservasi ulang dan ditolak bila kuota habis.
  Detail paket & halaman booking menampilkan pilihan jadwal + sisa kursi
  bila jadwal tersedia.
- **Pesanan operasional**: status diperluas `pending` (Baru) →
  `waiting_dp` → `dp_paid` → `paid` → `departed` / `cancelled`; status lama
  `confirmed` tetap diterima dan ditampilkan "Terkonfirmasi". Field baru
  `paymentStatus`, `paidAmount`, `adminNote`. Admin Pesanan: pencarian
  kode/nama/WA/paket, filter status + rentang tanggal keberangkatan, sortir,
  ringkasan total/terbayar, edit status/pembayaran/catatan, tombol WhatsApp
  pelanggan berisi template kode booking + status pembayaran, dan
  **Export CSV** sesuai filter (`GET /api/admin/orders/export.csv`, CSV
  ter-escape + anti formula injection).
- **Notifikasi pesanan baru**: badge admin (di atas) + webhook opsional
  `ORDER_WEBHOOK_URL` — backend POST JSON ringkas pesanan baru dengan
  timeout 3 detik; kegagalan webhook tidak menggagalkan booking; kosong =
  nonaktif. Sambungkan ke gateway WhatsApp/Zapier/Make (lihat README).
- **Dashboard**: pesanan hari ini, keberangkatan 7 hari, pendapatan bulan
  ini (dari `paidAmount`; fallback DP/lunas/terkonfirmasi lama — pesanan
  batal tidak dihitung), review menunggu, grafik tren 30 hari (SVG/CSS
  murni), paket terlaris, keberangkatan terdekat, pesanan terbaru.
  `GET /api/admin/stats` diperluas (+ `?since=` untuk badge).
- **Paket admin**: tombol **Duplikat** (slug `-copy` unik, salinan nonaktif
  & tidak unggulan), **Pratinjau** kartu + ringkasan detail dari data form
  sebelum simpan, dan upload **banyak foto galeri sekaligus** (berurutan,
  status per file).
- **CI**: `.github/workflows/ci.yml` menjalankan unit test backend +
  build frontend pada push/PR. `npm test` di root menjalankan test yang sama.

### Catatan migrasi Fase 4

- Koleksi `departures` dan field pesanan baru aman untuk data lama, tanpa
  migrasi. Pesanan lama berstatus `confirmed` tetap tampil dan dihitung
  pendapatannya; pesanan lama tanpa reservasi kuota tidak mengurangi kuota.
- **Yang perlu diisi pemilik**: jadwal + kuota keberangkatan asli per paket
  (menu Paket → Jadwal), dan `ORDER_WEBHOOK_URL` di Railway bila ingin
  notifikasi pesanan baru ke WhatsApp/Zapier/Make.



## Fase 5 — Pertumbuhan (fase terakhir roadmap)

- **Trip Planner** menggantikan kalkulator: route `/planner`
  (`/calculator` redirect), input budget/peserta/durasi/kota/minat/
  kategori hotel, `POST /api/planner/recommend` memberi maks 3 paket
  asli dengan skor, alasan kecocokan, dan rincian estimasi berlabel
  estimasi. `PriceCalculator`/`CalculatorView` dihapus.
- **DP online Midtrans Snap siap aktif**: config publik, buat transaksi
  DP/pelunasan dengan nominal dari server, webhook ber-signature
  SHA512 yang idempotent memetakan status ke DP Masuk/Lunas. Tanpa
  `MIDTRANS_SERVER_KEY` pembayaran online mati rapi (503) dan alur
  manual tetap jalan; server key tidak pernah dikirim ke frontend.
  Halaman `/bayar/<kode-booking>` + invoice PDF pelanggan (lazy jsPDF)
  di sukses booking, halaman bayar, dan admin Pesanan.
- **Promo/kupon**: model + CRUD admin (tulis khusus owner), validasi
  publik untuk pratinjau, diskon & DP dihitung server di booking,
  kuota promo atomik dan dikembalikan saat pesanan batal.
- **Wishlist** tanpa akun: hati di kartu/detail, localStorage,
  halaman `/wishlist`, badge di header/bottom-nav.
- **Multi-admin + audit log**: user staff/owner berpassword scrypt,
  login owner bootstrap via env tetap jalan, token memuat role,
  endpoint owner menolak staff 403, menu Pengguna/Audit khusus owner,
  mutasi admin penting tercatat di audit log.
- **Bahasa Inggris funnel utama**: nav/footer/Home/katalog/detail/
  booking/keranjang/wishlist/planner/bayar + ulasan + pesan WhatsApp
  dwibahasa dari satu kamus; konten DB dan legal/FAQ/blog tetap ID.
- **Backup & prerender API**: script backup JSON semua koleksi +
  workflow GitHub Actions mingguan (secret `MONGODB_URI`, artifact
  30 hari); prerender meta bisa mengambil paket/blog dari
  `PRERENDER_API_URL` dengan fallback `db.json`.

### Catatan migrasi Fase 5

- Koleksi `promos`, `adminusers`, `auditlogs` dan field pesanan baru
  (promo/diskon/gateway) aman untuk data lama tanpa migrasi. Login
  owner lama tidak berubah; token lama tetap diterima sebagai owner
  sampai kedaluwarsa.
- **Aktivasi manual pemilik**: key Midtrans sandbox→production +
  notification URL, promo pertama, user staff pertama, secret
  `MONGODB_URI` untuk backup, `PRERENDER_API_URL` bila diinginkan —
  langkahnya di README bagian Fase 5.

## Ringkasan akhir roadmap

Fase 0 (keamanan), 1 (booking core), 2 (UI katalog/detail),
3 (kepercayaan/SEO/analytics), 4 (operasional admin), dan
5 (pertumbuhan) **selesai semua** dari sisi kode. Sisa pekerjaan
adalah aktivasi dan pengisian data oleh pemilik (daftar di bawah),
lalu deploy dan uji end-to-end ke database/gateway sungguhan.

## Cara menjalankan

Lihat `README.md`. Ringkas: `npm install` di root dan `src/backend`,
atur environment backend, `npm start` di backend, `npm run dev` di root.
Test: `npm test`. Build: `npm run build`.

## Langkah manual pemilik (tidak bisa dilakukan dari kode)

1. Rotasi secret lama: user/password MongoDB Atlas baru, regenerate
   Cloudinary API secret, password admin baru + `ADMIN_TOKEN_SECRET` baru.
2. Isi environment BARU di Railway (backend) dan cek `VITE_*` di Vercel,
   lalu redeploy keduanya.
3. Tandai paket unggulan di admin bila data produksi sudah ada
   (field baru aman untuk data lama; paket lama dianggap aktif dan
   belum featured sampai ditandai).
4. Hapus ZIP lama berisi `.env` dari tempat berbagi mana pun.
5. Isi placeholder `[DIISI: ...]` halaman legal dan cek isinya sebelum
   publikasi; isi `VITE_GA_MEASUREMENT_ID` di Vercel bila memakai GA4;
   arahkan sitemap dinamis (lihat README).
6. Aktivasi Fase 5: key Midtrans + notification URL, promo pertama,
   user staff, secret backup `MONGODB_URI`, jadwal/kuota asli,
   `ORDER_WEBHOOK_URL` dan `PRERENDER_API_URL` bila dipakai.
