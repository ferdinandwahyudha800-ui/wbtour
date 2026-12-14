'use strict'
// Entry Cloud Functions 2nd gen untuk backend wbtour.
//
// Arsitektur: Firebase Hosting menyajikan frontend statis (dist/) dan
// me-rewrite /api/** + /sitemap.xml ke function `api` ini (lihat
// firebase.json). Function membungkus Express app yang sama persis dengan
// mode server lokal/Railway — salinannya ada di ./backend (dibuat oleh
// scripts/sync-functions.mjs dari src/backend; jangan edit manual).
// Database TETAP MongoDB Atlas, bukan Firestore.
//
// Secret TIDAK ditulis di kode dan tidak masuk repo/ZIP: dideklarasikan
// dengan defineSecret dan diisi Jones lewat
//   firebase functions:secrets:set NAMA_SECRET
// Nilai non-secret lewat defineString + file functions/.env.<project-id>
// (contoh: functions/.env.example). Panduan lengkap: README-FIREBASE.md.
const { onRequest } = require('firebase-functions/v2/https')
const { defineSecret, defineString } = require('firebase-functions/params')

// --- secret (Secret Manager) ---
const MONGO_URI = defineSecret('MONGO_URI')
const ADMIN_PASSWORD = defineSecret('ADMIN_PASSWORD')
const ADMIN_TOKEN_SECRET = defineSecret('ADMIN_TOKEN_SECRET')
const CLOUDINARY_API_SECRET = defineSecret('CLOUDINARY_API_SECRET')
const MIDTRANS_SERVER_KEY = defineSecret('MIDTRANS_SERVER_KEY')
const ORDER_WEBHOOK_URL = defineSecret('ORDER_WEBHOOK_URL')

// --- parameter non-secret (functions/.env.<project-id>) ---
// Cloud name & API key Cloudinary bukan kredensial rahasia (API key memang
// tertera di URL/permintaan publik Cloudinary); yang rahasia hanya
// CLOUDINARY_API_SECRET di atas. MIDTRANS_CLIENT_KEY juga publik.
const CORS_ORIGINS = defineString('CORS_ORIGINS', { default: '' })
const MIDTRANS_IS_PRODUCTION = defineString('MIDTRANS_IS_PRODUCTION', { default: 'false' })
const MIDTRANS_CLIENT_KEY = defineString('MIDTRANS_CLIENT_KEY', { default: '' })
const CLOUDINARY_CLOUD_NAME = defineString('CLOUDINARY_CLOUD_NAME', { default: '' })
const CLOUDINARY_API_KEY = defineString('CLOUDINARY_API_KEY', { default: '' })

const SECRETS = [
  MONGO_URI, ADMIN_PASSWORD, ADMIN_TOKEN_SECRET,
  CLOUDINARY_API_SECRET, MIDTRANS_SERVER_KEY, ORDER_WEBHOOK_URL,
]
const PARAMS = [
  CORS_ORIGINS, MIDTRANS_IS_PRODUCTION, MIDTRANS_CLIENT_KEY,
  CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY,
]

// Backend membaca konfigurasi dari process.env (sama seperti mode Railway).
// Salin nilai secret/parameter ke process.env SEBELUM backend pertama kali
// dimuat, dan muat backend secara lazy di request pertama: saat deploy,
// Firebase memuat file ini untuk analisis ketika secret belum tersedia,
// jadi tidak boleh ada kode yang gagal/keluar hanya karena secret kosong.
let app = null
function getApp() {
  if (app) return app
  for (const param of [...SECRETS, ...PARAMS]) {
    try {
      const value = param.value()
      if (value) process.env[param.name] = value
    } catch {
      // Secret belum di-set (mis. emulator lokal tanpa .secret.local):
      // biarkan kosong, backend membalas 503 bersih untuk fitur terkait.
    }
  }
  if (!process.env.NODE_ENV) process.env.NODE_ENV = 'production'
  app = require('./backend/index.js').app
  return app
}

exports.api = onRequest(
  {
    // asia-southeast2 = Jakarta, region Cloud Functions 2nd gen terdekat
    // dengan pelanggan & (idealnya) cluster Atlas. Rewrite Hosting di
    // firebase.json harus menyebut region yang sama.
    region: 'asia-southeast2',
    // Upload foto (multer memory, maks 5 MB) + Mongoose butuh ruang;
    // 512MiB cukup dan masih murah. Naikkan ke 1GiB bila OOM di log.
    memory: '512MiB',
    // Firebase Hosting memutus request rewrite setelah 60 detik, jadi
    // timeout function disamakan; backend sendiri membatasi connect DB
    // 8 detik agar kegagalan membalas 503 jauh sebelum batas ini.
    timeoutSeconds: 60,
    // Rem biaya: maks 10 instance bersamaan. Tiap instance menangani
    // sampai 40 request konkuren (Express async), jadi kapasitasnya
    // jauh di atas kebutuhan situs tour; naikkan bila traffic meledak.
    maxInstances: 10,
    concurrency: 40,
    // 0 = scale-to-zero (paling murah, ada cold start beberapa detik pada
    // request pertama setelah idle). Set 1 bila mau selalu hangat —
    // itu berbayar terus-menerus.
    minInstances: 0,
    secrets: SECRETS,
  },
  (req, res) => getApp()(req, res),
)
