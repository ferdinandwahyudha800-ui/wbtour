// Google Analytics 4 — MATI secara default (Fase 3).
// Tanpa VITE_GA_MEASUREMENT_ID: tidak ada script dimuat, tidak ada
// request ke Google, semua track* adalah no-op.
// Jangan pernah kirim data pribadi (nama, nomor WA, kode booking) ke sini.
// Event funnel: page_view, view_package, click_wa, start_booking,
// submit_booking, search_package, use_planner, add_wishlist,
// apply_promo, click_pay_online (trackEvent generik di bawah).
const OPT_OUT_KEY = 'wbtour-analytics-optout'

export function analyticsOptedOut(storage) {
  try {
    const s = storage || (typeof localStorage !== 'undefined' ? localStorage : null)
    return !!s && s.getItem(OPT_OUT_KEY) === '1'
  } catch {
    return false
  }
}

export function setAnalyticsOptOut(optOut, storage) {
  try {
    const s = storage || (typeof localStorage !== 'undefined' ? localStorage : null)
    if (!s) return
    if (optOut) s.setItem(OPT_OUT_KEY, '1')
    else s.removeItem(OPT_OUT_KEY)
  } catch { /* abaikan */ }
}

// Keputusan murni (ter-test): GA hanya jalan bila ID terisi & tidak opt-out.
export function shouldLoadAnalytics(measurementId, optedOut) {
  return typeof measurementId === 'string' &&
    /^G-[A-Z0-9]+$/i.test(measurementId.trim()) &&
    !optedOut
}

let measurementId = ''
let loaded = false

export function initAnalytics(id = import.meta.env?.VITE_GA_MEASUREMENT_ID) {
  measurementId = typeof id === 'string' ? id.trim() : ''
  if (loaded || !shouldLoadAnalytics(measurementId, analyticsOptedOut())) return false
  if (typeof document === 'undefined') return false
  window.dataLayer = window.dataLayer || []
  window.gtag = window.gtag || function gtag() { window.dataLayer.push(arguments) }
  const script = document.createElement('script')
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`
  document.head.appendChild(script)
  window.gtag('js', new Date())
  // page_view dikirim manual per route (SPA), jadi matikan otomatisnya.
  window.gtag('config', measurementId, { send_page_view: false })
  loaded = true
  return true
}

export function trackEvent(name, params = {}) {
  if (!loaded || typeof window === 'undefined' || typeof window.gtag !== 'function') return false
  if (analyticsOptedOut()) return false
  window.gtag('event', name, params)
  return true
}

export function trackPageView(path, title) {
  return trackEvent('page_view', {
    page_path: path,
    page_title: title || (typeof document !== 'undefined' ? document.title : ''),
    page_location: typeof window !== 'undefined' ? window.location.href : path,
  })
}

// Untuk test: reset state modul.
export function _resetAnalyticsForTest() {
  measurementId = ''
  loaded = false
}
