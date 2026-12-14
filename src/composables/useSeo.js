import { watch, onMounted } from 'vue'
import { applySeo, buildSeo } from '../utils/seo.js'

// useSeo(seoObject) atau useSeo(() => seoObject) untuk data async
// (detail paket/blog setelah fetch). Meta lama selalu ditimpa applySeo,
// jadi tidak ada sisa meta halaman sebelumnya.
export function useSeo(source) {
  const resolve = () => {
    const value = typeof source === 'function' ? source() : source
    return value && value.title ? value : buildSeo(value || {})
  }
  onMounted(() => applySeo(resolve()))
  if (typeof source === 'function') {
    watch(source, () => applySeo(resolve()), { deep: true })
  }
}
