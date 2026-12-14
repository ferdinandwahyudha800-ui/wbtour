# wbtour Full Netlify — gratis tanpa kartu

Satu situs Netlify Free menyajikan semuanya: frontend Vue statis +
prerender SEO, dan backend Express sebagai Netlify Function di domain
yang sama (`/api/*`, `/sitemap.xml`). Database tetap MongoDB Atlas,
gambar Cloudinary, pembayaran Midtrans siap-aktif.

Kenapa jalur ini: Firebase Blaze dan Render di akun pemilik sama-sama
meminta kartu. Netlify Free tidak meminta kartu; batasnya 300
kredit/bulan dengan hard cap — bila habis situs berhenti sementara
sampai bulan berikutnya, **tidak ada tagihan yang muncul**.

## Alur setelah setup: tinggal prompting di Kiro

```text
Prompt di Kiro → Kiro ubah kode → npm test + build → commit → push main
→ Netlify deploy otomatis (frontend + backend sekaligus)
```

Konteks proyek dan aturan deploy sudah ada di `.kiro/steering/`, jadi
tidak perlu menjelaskan ulang arsitektur di setiap prompt. Ekstrak ZIP
sekali ke folder tetap; folder itu sumber kebenaran selamanya.

**Hemat kredit:** setiap production deploy mengonsumsi ±15 dari 300
kredit bulanan, bandwidth dan compute function juga mengonsumsi.
Kelompokkan perubahan dalam satu push; jangan push perubahan sepele
berulang-ulang.

## Setup sekali saja

### 1. Rotasi secret (wajib, sebelum deploy)

Anggap semua secret lama bocor (pernah hardcoded + ikut ter-zip):
user MongoDB Atlas baru + hapus user lama, regenerate Cloudinary API
secret, `ADMIN_PASSWORD` baru, `ADMIN_TOKEN_SECRET` acak ≥32 karakter,
hapus ZIP lama berisi `.env` dari tempat berbagi.

### 2. Repo GitHub private

Push folder ini ke repo GitHub **private**, branch `main`.

### 3. Buat situs Netlify dari repo

Netlify Dashboard → Add new site → Import an existing project →
GitHub → pilih repo. `netlify.toml` sudah mengatur build command,
publish `dist`, dan folder functions — biarkan apa adanya. Paket tetap
**Free**; jangan upgrade dan jangan masukkan kartu.

### 4. Isi environment variables di dashboard Netlify

Site configuration → Environment variables. Secret backend:

```text
NODE_ENV=production
MONGO_URI=<connection string user Atlas baru>
ADMIN_PASSWORD=<baru>
ADMIN_TOKEN_SECRET=<acak ≥32 karakter>
CLOUDINARY_CLOUD_NAME=...
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=<hasil regenerate>
```

Frontend (publik, ikut ter-build):

```text
VITE_WA_NUMBER=628xxxxxxxxxx
PRERENDER_API_URL=https://<situsmu>.netlify.app
```

Opsional: `CORS_ORIGINS`, `ORDER_WEBHOOK_URL`, `MIDTRANS_SERVER_KEY`,
`MIDTRANS_CLIENT_KEY`, `MIDTRANS_IS_PRODUCTION=false`,
`VITE_GA_MEASUREMENT_ID`, `VITE_MIDTRANS_CLIENT_KEY`.
`VITE_API_URL` biarkan kosong (same-origin).

### 5. MongoDB Atlas Network Access

IP keluar Netlify Function dinamis, jadi tambahkan `0.0.0.0/0` di Atlas
Network Access. Ini membuka permukaan login database ke internet:
mitigasinya user database khusus wbtour, password panjang acak, hak
akses hanya ke database wbtour. Jangan pakai user admin Atlas.

### 6. Deploy pertama & custom domain

Trigger deploy pertama (push commit apa pun ke `main`, atau Deploys →
Trigger deploy). Setelah situs hidup, tambahkan custom domain
`wahyubandungtour.com` + `www` di Domain management dan ikuti instruksi
DNS-nya; SSL otomatis. Perbarui `PRERENDER_API_URL` ke domain utama
bila mau.

### 7. Midtrans (opsional, sandbox dulu)

Daftar Midtrans, ambil sandbox Server + Client Key, isi
`MIDTRANS_SERVER_KEY`/`MIDTRANS_CLIENT_KEY` di Netlify dan
`VITE_MIDTRANS_CLIENT_KEY` untuk frontend. Payment Notification URL:
`https://<domain>/api/payments/midtrans/notification`. Uji bayar DP
sandbox sampai status pesanan berubah, baru ganti key production +
`MIDTRANS_IS_PRODUCTION=true`.

### 8. Uji setelah deploy

- `https://<domain>/api/health` → status ok, db connected
- Katalog tampil, detail paket, Trip Planner memberi rekomendasi
- Booking uji dari HP sampai kode booking + pesan WhatsApp lengkap
- Login admin, ubah status pesanan, upload foto paket (maks 5 MB)
- `https://<domain>/sitemap.xml` berisi URL paket/blog
- Bagikan link paket ke WhatsApp: preview foto/judul/harga benar
- Halaman legal `[DIISI: ...]` sudah dilengkapi sebelum diumumkan,
  jadwal + kuota asli terisi, paket unggulan/galeri/titik kumpul benar
- Hapus data uji

## Keterbatasan jujur

- **Kredit 300/bulan hard cap.** Deploy ±15 kredit, bandwidth
  20 kredit/GB, compute function ikut mengonsumsi. Trafik besar atau
  push terlalu sering bisa menghabiskan kredit; situs berhenti
  sementara, bukan ditagih.
- **Cold start** function hitungan detik pada request pertama setelah
  idle; aplikasi sudah menangani dengan warm-up, retry GET, dan
  indikator "server sedang disiapkan". Booking tidak di-retry otomatis.
- **Function berjalan dari region luar Indonesia** (default Netlify
  US East pada paket Free), jadi API sedikit lebih lambat daripada
  server Singapore; Atlas sebaiknya di region yang dekat function
  atau Singapore — ukur dari pengalaman nyata.
- **Upload foto maks 5 MB** dan payload function terbatas; foto besar
  kompres dulu sebelum upload.
- Atlas `0.0.0.0/0` seperti dijelaskan di langkah 5.
- Belum teruji deploy sungguhan sampai kamu menjalankan setup di atas.

## Jalur upgrade kelak

Bila trafik/kredit mulai sempit: naik Netlify Personal, atau pindah ke
paket Firebase Blaze / Render berbayar yang sudah pernah dibuat terpisah
bila sudah punya kartu. Kode backend yang sama dipakai di semua jalur.
