import { ref } from 'vue'
import { apiUrl, apiFetch } from '../utils/api.js'

/**
 * Fetch katalog paket dengan filter.
 * Satu jalur fetch: request baru membatalkan request lama (AbortController)
 * dan respons usang diabaikan (nomor urut), jadi tidak ada race/double-fetch.
 * params: { q, city, duration, budget, type, sort, featured }
 */
export function usePackages() {
  const packages = ref([])
  const loading = ref(false)
  const error = ref(null)
  let controller = null
  let seq = 0

  async function fetchPackages(params = {}) {
    const mySeq = ++seq
    controller?.abort()
    controller = new AbortController()
    loading.value = true
    error.value = null
    try {
      const qs = new URLSearchParams()
      for (const [k, v] of Object.entries(params)) {
        if (v !== '' && v != null) qs.set(k, String(v))
      }
      const res = await apiFetch(apiUrl(`/api/packages${qs.size ? `?${qs}` : ''}`), {
        signal: controller.signal,
      })
      if (!res.ok) throw new Error('Gagal mengambil data paket')
      const data = await res.json()
      if (mySeq !== seq) return // respons usang, abaikan
      packages.value = Array.isArray(data) ? data : []
    } catch (err) {
      if (err.name === 'AbortError' || mySeq !== seq) return
      error.value = err.message
    } finally {
      if (mySeq === seq) loading.value = false
    }
  }

  return { packages, loading, error, fetchPackages }
}

/** Fetch satu paket by slug. */
export function usePackageDetail() {
  const pkg = ref(null)
  const loading = ref(false)
  const error = ref(null)
  let seq = 0

  async function fetchPackage(slug) {
    const mySeq = ++seq
    loading.value = true
    error.value = null
    pkg.value = null
    try {
      const res = await apiFetch(apiUrl(`/api/packages/${slug}`))
      if (res.status === 404) throw new Error('not_found')
      if (!res.ok) throw new Error('Gagal mengambil detail paket')
      const data = await res.json()
      if (mySeq !== seq) return
      pkg.value = data
    } catch (err) {
      if (mySeq !== seq) return
      error.value = err.message
    } finally {
      if (mySeq === seq) loading.value = false
    }
  }

  return { pkg, loading, error, fetchPackage }
}
