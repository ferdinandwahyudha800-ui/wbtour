// Vercel Serverless Function: adapter untuk Express app wbtour
// Backend Express yang sama (src/backend/index.js) dipanggil langsung
// tanpa HTTP server lokal. Vercel meneruskan req/res Node.js HTTP ke Express.
// Koneksi MongoDB lazy + ter-cache oleh lib/db.js di dalam backend.
// Secret dibaca backend dari process.env (diisi di dashboard Vercel).

// Import backend Express app menggunakan dynamic import (ESM project)
let appCache = null
let ensureDbCache = null

async function getBackend() {
  if (!appCache) {
    // Backend adalah CommonJS module, import via createRequire
    const { createRequire } = await import('module')
    const require = createRequire(import.meta.url)
    const backend = require('../src/backend/index.js')
    appCache = backend.app
    ensureDbCache = backend.ensureDb

    // Panaskan koneksi DB sekali per cold start (opsional, tidak blocking)
    if (process.env.MONGO_URI && ensureDbCache) {
      ensureDbCache().catch(err => {
        console.error('DB warmup failed:', err.message)
      })
    }
  }
  return { app: appCache, ensureDb: ensureDbCache }
}

// Handler Vercel: terima req/res Node.js HTTP standar, panggil Express app.
// Vercel otomatis menangani cold start, timeout, dan lifecycle function.
export default async function handler(req, res) {
  const { app } = await getBackend()
  // Vercel sudah set x-forwarded-* headers untuk IP asli dan host.
  // Express app sudah trust proxy, jadi req.ip dan CORS akan bekerja benar.
  return app(req, res)
}
