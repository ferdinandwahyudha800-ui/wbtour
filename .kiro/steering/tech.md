---
inclusion: always
---

# Teknologi & arsitektur deploy (tanpa kartu)

- Frontend: Vue 3 + Vite + Tailwind, di-deploy ke **Firebase Hosting Spark**
  (frontend saja, TANPA Cloud Functions — pemilik tidak punya kartu debit,
  jadi jangan pernah menambahkan functions/Blaze ke paket ini).
- Backend: Express + Mongoose di **Render Free** (region Singapore),
  `render.yaml` Blueprint, auto-deploy dari branch `main`.
- Database: MongoDB Atlas (bukan Firestore). Gambar: Cloudinary.
  Pembayaran: Midtrans Snap siap-aktif, mati tanpa env.
- Frontend memanggil backend lintas domain lewat `VITE_API_URL` saat build;
  semua panggilan API lewat `apiFetch`/`apiUrl` di `src/utils/api.js`.
  Retry otomatis HANYA untuk GET/HEAD; POST booking/payment/login tidak
  boleh di-retry otomatis (risiko pesanan dobel).
- Perintah: `npm test` (unit test backend), `npm run build`
  (build + prerender meta), `npm run dev` (frontend),
  `npm run dev:backend` (backend lokal).
- Secret hanya di dashboard Render / GitHub Secrets / `.env` lokal.
  Jangan pernah menulis secret asli ke file repo, steering, atau chat.
  Variabel `VITE_*` terlihat publik di browser.
