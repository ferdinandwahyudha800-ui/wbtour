# Kiro + Auto-Deploy — setup sekali, setelah itu tinggal prompting

Tujuan: kamu cukup ekstrak ZIP **sekali**, setup **sekali**, lalu setiap
perubahan yang dikerjakan Kiro otomatis ter-deploy. Tidak ada lagi
ekstrak ulang, tidak ada `firebase deploy` manual, tidak perlu mengulang
konteks proyek di setiap prompt.

## Cara kerjanya

```text
Kamu prompt di Kiro → Kiro ubah kode → npm test + build → commit → push main
                                                              ├─ GitHub Actions → Firebase Hosting (frontend)
                                                              └─ Render → backend Express
```

- `.kiro/steering/` — konteks permanen yang dibaca Kiro di setiap sesi:
  produk, teknologi, dan aturan deploy. Kamu tidak perlu menjelaskan
  ulang arsitekturnya di prompt.
- `.kiro/settings/mcp.json` — Firebase MCP resmi, supaya Kiro bisa
  memeriksa project Firebase-mu (perlu `firebase login` sekali di terminal).
- `.github/workflows/deploy-hosting.yml` — test + build + deploy Hosting
  setiap push ke `main`.
- `render.yaml` — backend Render auto-deploy dari push yang sama.

## Setup sekali saja

1. Ekstrak ZIP ke folder tetap (mis. `Documents\wbtour`), buka folder itu
   di Kiro. Folder ini sumber kebenaran selamanya.
2. Buat project Firebase **baru** (Spark, tanpa kartu) khusus wbtour.
   Ganti placeholder Project ID di `.firebaserc`.
3. Push folder ini ke repo GitHub **private** branch `main`.
4. Di terminal folder proyek, jalankan sekali:
   ```powershell
   npx firebase-tools login
   npx firebase-tools init hosting:github
   ```
   Perintah kedua membuat service account, menyimpannya sebagai secret
   GitHub, dan menulis workflow bawaan. **Hapus workflow bawaan yang baru
   dibuatnya** (`firebase-hosting-merge.yml` /
   `firebase-hosting-pull-request.yml`) karena repo ini sudah punya
   `deploy-hosting.yml`; pastikan secret-nya bernama
   `FIREBASE_SERVICE_ACCOUNT` (ganti nama/duplikat di
   GitHub → Settings → Secrets and variables → Actions bila perlu).
5. Di GitHub → Settings → Secrets and variables → Actions → **Variables**,
   isi:
   - `FIREBASE_PROJECT_ID` = Project ID Firebase wbtour
   - `VITE_API_URL` = URL backend Render (langkah 6)
   - `PRERENDER_API_URL` = URL backend Render yang sama
   - `VITE_WA_NUMBER` = nomor WhatsApp resmi (format 628…)
   - Opsional: `VITE_GA_MEASUREMENT_ID`, `VITE_MIDTRANS_CLIENT_KEY`
6. Render → New → Blueprint → pilih repo ini (`render.yaml` terbaca).
   Isi env secret di dashboard Render (lihat `README-TANPA-KARTU.md`),
   termasuk `CORS_ORIGINS` dengan domain `.web.app` Firebase-mu.
   Catat URL `https://….onrender.com` untuk langkah 5 dan placeholder
   sitemap di `firebase.json`.
7. Ganti placeholder sitemap di `firebase.json` dengan host Render aslimu,
   commit, push. Push pertama ini memicu deploy otomatis pertama —
   pantau di tab **Actions** GitHub dan dashboard Render.

## Setelah setup: prompting saja

Contoh prompt di Kiro:

> Tambahkan filter harga di katalog, lalu selesaikan sesuai steering deploy.

Kiro akan mengubah kode, menjalankan test + build, commit, dan push;
frontend dan backend ter-deploy sendiri. Bila kamu hanya ingin perubahan
tanpa deploy, bilang eksplisit: "jangan push/deploy dulu".

## Catatan keamanan

- Secret tidak pernah masuk repo: service account hanya di GitHub Secrets,
  secret backend hanya di dashboard Render, `.env` lokal diabaikan git.
- Workflow hanya men-deploy Hosting, tidak pernah Functions/Blaze.
- Bila `FIREBASE_PROJECT_ID` belum diisi, workflow tetap test+build dan
  melewati deploy dengan pemberitahuan, bukan gagal misterius.
