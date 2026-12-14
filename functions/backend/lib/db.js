// SALINAN OTOMATIS dari src/backend — JANGAN EDIT FILE INI.
// Edit sumbernya di src/backend, lalu jalankan `npm run sync:functions`
// (atau cukup `firebase deploy`, predeploy hook menyinkronkan ulang).
'use strict'
// Konektor MongoDB lazy untuk serverless (Cloud Functions) & server biasa.
//
// Masalah yang diselesaikan: di Cloud Functions tidak ada proses yang hidup
// terus, jadi koneksi tidak boleh dibuat saat modul dimuat (deploy-time
// analysis juga memuat kode tanpa secret) dan tidak boleh dibuat ulang tiap
// request. Polanya:
//   - connect hanya saat request pertama yang butuh DB (lazy),
//   - promise koneksi di-cache: request bersamaan menunggu promise yang sama,
//   - instance function yang hangat memakai ulang koneksi yang sudah ada,
//   - bila connect gagal, request TIDAK menggantung: ensure() mengembalikan
//     false, handler membalas 503 bersih, dan percobaan ulang ditahan selama
//     cooldown agar DB yang down tidak membuat tiap request menunggu timeout.
//
// Fungsi ini murni (dependency disuntikkan) agar bisa di-unit-test tanpa
// MongoDB sungguhan. Pemasangan Mongoose-nya ada di index.js.

const DEFAULT_COOLDOWN_MS = 30 * 1000

function createDbConnector({ connect, isConnected, hasUri, cooldownMs = DEFAULT_COOLDOWN_MS, now = Date.now, onConnected } = {}) {
  if (typeof connect !== 'function') throw new TypeError('createDbConnector: connect wajib fungsi')
  if (typeof isConnected !== 'function') throw new TypeError('createDbConnector: isConnected wajib fungsi')

  let pending = null // promise connect yang sedang berjalan (di-cache)
  let lastFailureAt = 0
  let afterConnectDone = false

  async function ensure() {
    if (isConnected()) return true
    if (hasUri && !hasUri()) return false // MONGO_URI kosong: langsung false, tanpa menunggu
    if (pending) return pending
    if (lastFailureAt && now() - lastFailureAt < cooldownMs) return false

    pending = (async () => {
      try {
        await connect()
        lastFailureAt = 0
        if (onConnected && !afterConnectDone) {
          afterConnectDone = true
          // Seed awal dsb. Kegagalannya tidak menggagalkan koneksi.
          try { await onConnected() } catch (err) { console.error('onConnected gagal:', err && err.message) }
        }
        return isConnected()
      } catch (err) {
        lastFailureAt = now()
        console.error('MongoDB gagal terhubung:', err && err.message ? err.message : err)
        return false
      } finally {
        pending = null
      }
    })()
    return pending
  }

  return { ensure }
}

// Opsi Mongoose yang aman untuk serverless + batas 60 detik Firebase Hosting:
// server selection dibatasi 8 detik (jauh di bawah 60) supaya DB yang tidak
// terjangkau membalas 503 cepat, pool kecil per instance (instance bisa
// banyak; Atlas membatasi total koneksi), dan bufferCommands dimatikan di
// index.js agar query tanpa koneksi gagal cepat, bukan menunggu buffer.
const MONGO_CONNECT_OPTIONS = {
  serverSelectionTimeoutMS: 8000,
  connectTimeoutMS: 8000,
  socketTimeoutMS: 30000,
  maxPoolSize: 5,
  minPoolSize: 0,
  family: 4,
}

module.exports = { createDbConnector, MONGO_CONNECT_OPTIONS, DEFAULT_COOLDOWN_MS }
