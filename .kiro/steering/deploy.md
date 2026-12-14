---
inclusion: always
---

# Alur kerja & deploy otomatis (Netlify)

Pemilik bekerja dari Kiro dan tidak mau prompting/deploy manual berulang.
Ikuti alur ini setiap kali pemilik meminta implementasi/perbaikan kode
(bukan untuk pertanyaan/diskusi, dan berhenti bila pemilik bilang
"jangan deploy" / "jangan push"):

1. Kerjakan perubahan di folder workspace ini saja. Jangan ekstrak ZIP
   baru menimpa folder ini; folder ini adalah sumber kebenaran.
2. Jalankan `npm test` lalu `npm run build`. Perbaiki sampai lulus.
   JANGAN push bila test/build gagal.
3. Periksa `git status`: `.env`, secret, `node_modules`, `dist` tidak
   boleh ikut ter-commit.
4. Commit dengan pesan jelas, lalu `git push` ke branch `main`.
5. Netlify men-deploy otomatis dari push itu (frontend + function
   sekaligus). Pemilik tidak perlu deploy manual ke mana pun.
6. Laporkan ringkas: perubahan apa, hasil test/build, deploy berjalan
   otomatis; sebutkan langkah manual yang tersisa bila ada.

## Hemat kredit Netlify Free

Paket Free = 300 kredit/bulan, batas keras (situs berhenti sementara
bila habis, tidak ada tagihan). Setiap production deploy mengonsumsi
kredit (±15), bandwidth dan compute function juga. Karena itu:
- Kelompokkan perubahan terkait dalam satu push; jangan push perubahan
  sepele berulang-ulang (typo kecil tunggu sekalian dengan perubahan lain,
  kecuali pemilik minta segera).
- Jangan membuat commit kosong untuk memicu deploy.
