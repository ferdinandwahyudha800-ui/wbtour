---
inclusion: always
---

# Teknologi & arsitektur deploy (full Netlify, tanpa kartu)

- Satu situs **Netlify Free**: frontend Vue 3 + Vite + Tailwind statis
  (termasuk shell prerender SEO) dan backend Express + Mongoose sebagai
  **Netlify Function** (`netlify/functions/api.mjs`), satu domain.
  Pemilik tidak punya kartu debit: jangan menambahkan layanan yang
  memicu billing (Firebase Blaze, Render berbayar, dsb.) ke paket ini.
- Database: MongoDB Atlas (bukan Firestore). Gambar: Cloudinary.
  Pembayaran: Midtrans Snap siap-aktif, mati tanpa env.
- Frontend memanggil backend same-origin (`VITE_API_URL` kosong) lewat
  `apiFetch`/`apiUrl` di `src/utils/api.js`. Retry otomatis HANYA untuk
  GET/HEAD; POST booking/payment/login tidak boleh di-retry otomatis.
- Redirect di `netlify.toml`: `/api/*` dan `/sitemap.xml` ke function,
  SPA fallback terakhir dan tidak force (shell prerender harus menang).
- Perintah: `npm test`, `npm run build` (build + prerender),
  `npm run dev` (frontend), `npm run dev:backend` (backend lokal).
- Secret hanya di dashboard Netlify / `.env` lokal. Jangan pernah menulis
  secret asli ke file repo, steering, atau chat. `VITE_*` itu publik.
