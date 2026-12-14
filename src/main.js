import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router/index.js'
import './assets/tailwind.css'
import { initAnalytics } from './utils/analytics.js'
import { warmUpBackend } from './utils/api.js'

// GA4 mati secara default: hanya jalan bila VITE_GA_MEASUREMENT_ID terisi.
initAnalytics()

// Backend Render Free tidur setelah 15 menit: bangunkan di background
// sekali per tab selagi pengunjung membaca halaman (tidak memblokir).
warmUpBackend()

// Token admin kedaluwarsa/ditolak server (401) -> logout dan kembali ke login.
const originalFetch = window.fetch.bind(window)
window.fetch = async (...args) => {
  const res = await originalFetch(...args)
  const url = String(args[0]?.url || args[0] || '')
  if (
    res.status === 401 &&
    url.includes('/api/') &&
    !url.includes('/api/admin/login') &&
    localStorage.getItem('admin_token')
  ) {
    localStorage.removeItem('admin_token')
    if (window.location.pathname !== '/admin') window.location.assign('/admin')
  }
  return res
}

createApp(App).use(createPinia()).use(router).mount('#app')
