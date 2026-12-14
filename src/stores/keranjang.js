// Keranjang persisten (localStorage). Harga di sini hanya untuk tampilan;
// total resmi selalu dihitung server saat booking.
import { defineStore } from 'pinia'

const STORAGE_KEY = 'wbtour-cart-v1'

function loadItems() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const items = raw ? JSON.parse(raw) : []
    return Array.isArray(items) ? items.filter(i => i && i.slug) : []
  } catch {
    return []
  }
}
function itemKey(slug, priceOptionName) {
  return `${slug}::${priceOptionName || ''}`
}

export const useCartStore = defineStore('keranjang', {
  state: () => ({ items: loadItems() }),

  getters: {
    totalItems: (state) => state.items.reduce((sum, i) => sum + i.quantity, 0),
    totalPrice: (state) => state.items.reduce((sum, i) => sum + i.quantity * i.price, 0),
  },

  actions: {
    save() {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.items)) } catch { /* abaikan */ }
    },
    addToCart(pkg, { quantity = 1, priceOptionName = '', unitPrice = null } = {}) {
      const key = itemKey(pkg.slug, priceOptionName)
      const existing = this.items.find(i => i.id === key)
      if (existing) {
        existing.quantity = Math.min(100, existing.quantity + quantity)
      } else {
        this.items.push({
          id: key,
          slug: pkg.slug,
          title: pkg.title,
          city: pkg.city,
          days: pkg.days,
          nights: pkg.nights,
          price: unitPrice != null ? unitPrice : pkg.price,
          priceOptionName,
          thumbnail: pkg.thumbnail,
          quantity,
        })
      }
      this.save()
    },
    setQuantity(id, quantity) {
      const item = this.items.find(i => i.id === id)
      if (!item) return
      item.quantity = Math.max(1, Math.min(100, Math.floor(quantity) || 1))
      this.save()
    },
    removeItem(id) {
      this.items = this.items.filter(i => i.id !== id)
      this.save()
    },
    clearCart() {
      this.items = []
      this.save()
    },
  },
})
