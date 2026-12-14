// Wishlist persisten (localStorage 'wbtour-wishlist').
// Menyimpan slug + ringkasan paket agar halaman /wishlist bisa render
// PackageCard tanpa fetch ulang. Harga hanya tampilan; harga resmi
// selalu dari server saat booking.
import { defineStore } from 'pinia'

const STORAGE_KEY = 'wbtour-wishlist'

function loadItems() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const items = raw ? JSON.parse(raw) : []
    return Array.isArray(items) ? items.filter(i => i && i.slug) : []
  } catch {
    return []
  }
}

function summarize(pkg) {
  return {
    slug: pkg.slug,
    title: pkg.title,
    city: pkg.city,
    days: pkg.days,
    nights: pkg.nights,
    price: pkg.price,
    type: pkg.type || 'private',
    thumbnail: pkg.thumbnail,
    highlights: (pkg.highlights || []).slice(0, 3),
  }
}

export const useWishlistStore = defineStore('wishlist', {
  state: () => ({ items: loadItems() }),

  getters: {
    count: (state) => state.items.length,
    isWishlisted: (state) => (slug) => state.items.some(i => i.slug === slug),
  },

  actions: {
    save() {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.items)) } catch { /* abaikan */ }
    },
    add(pkg) {
      if (!pkg?.slug || this.isWishlisted(pkg.slug)) return false
      this.items.unshift(summarize(pkg))
      this.save()
      return true
    },
    remove(slug) {
      this.items = this.items.filter(i => i.slug !== slug)
      this.save()
    },
    /** Toggle; mengembalikan true bila sekarang tersimpan. */
    toggle(pkg) {
      if (this.isWishlisted(pkg.slug)) {
        this.remove(pkg.slug)
        return false
      }
      this.add(pkg)
      return true
    },
  },
})
