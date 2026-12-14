// Base URL backend + helper fetch yang sadar backend tidur.
//
// Mode TANPA KARTU (paket ini): frontend di Firebase Hosting Spark,
// backend Express di Render Free. Isi VITE_API_URL saat build dengan URL
// backend Render, contoh https://wbtour-api.onrender.com (tanpa garis
// miring akhir). Render Free tidur setelah 15 menit tanpa trafik dan
// bangun ±1 menit, jadi:
//   - warmUpBackend() mem-ping /api/health sekali per tab di background
//     agar backend bangun selagi pengunjung membaca halaman.
//   - apiFetch() me-retry GET yang gagal/timeout (backoff, total <=75 dtk),
//     TIDAK PERNAH me-retry POST booking/pembayaran/login (anti duplikat),
//     dan menyalakan indikator "server sedang bangun" bila request >3 dtk.
// Mode lain tetap jalan: VITE_API_URL kosong = same-origin (Firebase
// Blaze) atau proxy Vite saat development lokal.
import { reactive } from 'vue'
import { fetchWithWakeRetry } from './retry.js'

const BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')

export function apiUrl(path) {
  return `${BASE_URL}${path}`
}

// Indikator global "server sedang bangun" (dibaca App.vue).
export const serverWaking = reactive({ active: false })
let slowCount = 0
function slowStarted() {
  slowCount++
  serverWaking.active = true
}
function slowSettled() {
  slowCount = Math.max(0, slowCount - 1)
  if (slowCount === 0) serverWaking.active = false
}

function timeoutMessage() {
  let lang = 'id'
  try { lang = localStorage.getItem('wbtour-lang') || 'id' } catch { /* abaikan */ }
  return lang === 'en'
    ? 'The server did not respond in time. Please check first whether your booking was recorded (booking code/WhatsApp) before submitting again.'
    : 'Server tidak merespons tepat waktu. Periksa dulu apakah pesananmu sudah tercatat (kode booking/WhatsApp) sebelum mengirim ulang.'
}

/** Pengganti fetch() untuk semua panggilan /api. */
export function apiFetch(url, options = {}) {
  let counted = false
  return fetchWithWakeRetry(fetch, url, options, {
    timeoutMessage: timeoutMessage(),
    onSlow: () => { counted = true; slowStarted() },
    onSettled: () => { if (counted) slowSettled() },
  })
}

const WARMUP_KEY = 'wbtour-backend-warmed'

/**
 * Panaskan Netlify Function di background, sekali per tab/sesi.
 * Tidak memblokir render, tidak menampilkan indikator, kegagalan diabaikan.
 */
export function warmUpBackend() {
  try {
    if (sessionStorage.getItem(WARMUP_KEY)) return
    sessionStorage.setItem(WARMUP_KEY, '1')
  } catch { /* sessionStorage tidak tersedia: tetap ping sekali */ }
  apiFetch(apiUrl('/api/health'), { method: 'GET' }).catch(() => {})
}
