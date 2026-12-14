---
inclusion: always
---

# Alur kerja & deploy otomatis

Pemilik bekerja dari Kiro dan tidak mau prompting/deploy manual berulang.
Ikuti alur ini setiap kali pemilik meminta implementasi/perbaikan kode
(bukan untuk pertanyaan/diskusi, dan berhenti bila pemilik bilang
"jangan deploy" / "jangan push"):

1. Kerjakan perubahan di folder workspace ini saja. Jangan ekstrak ZIP
   baru menimpa folder ini; folder ini adalah sumber kebenaran.
2. Jalankan `npm test` lalu `npm run build`. Perbaiki sampai keduanya lulus.
3. Periksa `git status`: pastikan `.env`, secret, `node_modules`, dan
   `dist` tidak ikut ter-commit.
4. Commit dengan pesan jelas, lalu `git push` ke branch `main`.
5. Push ke `main` otomatis men-deploy: GitHub Actions
   (`.github/workflows/deploy-hosting.yml`) men-deploy frontend ke
   Firebase Hosting, dan Render men-deploy backend dari repo yang sama.
   Pemilik tidak perlu menjalankan `firebase deploy` manual.
6. Laporkan ringkas: perubahan apa, hasil test/build, dan bahwa deploy
   berjalan otomatis; sebutkan bila ada langkah manual yang tersisa.

Aturan keamanan deploy:
- Project Firebase wbtour terpisah dari project Firebase lain milik
  pemilik. Sebelum deploy manual apa pun, cek `firebase use`.
- Deploy hanya Hosting (`--only hosting`). Jangan deploy Functions.
- Placeholder yang hanya boleh diganti pemilik: Project ID di
  `.firebaserc`, URL Render di `.env`/`firebase.json` (sitemap), dan
  env secret di dashboard Render/GitHub.
