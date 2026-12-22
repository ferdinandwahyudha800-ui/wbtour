import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

// Exchange rate: 1 MYR = 4200 IDR
export const EXCHANGE_RATE = 4200

export const REGIONS = {
  ID: { code: 'ID', name: 'Indonesia', currency: 'IDR', flag: '🇮🇩', symbol: 'Rp' },
  MY: { code: 'MY', name: 'Malaysia', currency: 'MYR', flag: '🇲🇾', symbol: 'RM' }
}

export const useRegionStore = defineStore('region', () => {
  const selectedRegion = ref(loadRegionFromStorage())

  function loadRegionFromStorage() {
    if (typeof window === 'undefined') return 'ID'
    const stored = localStorage.getItem('wbtour-region')
    return stored === 'MY' ? 'MY' : 'ID' // default Indonesia
  }

  function setRegion(regionCode) {
    if (!REGIONS[regionCode]) return
    selectedRegion.value = regionCode
    if (typeof window !== 'undefined') {
      localStorage.setItem('wbtour-region', regionCode)
    }
  }

  const currentRegion = computed(() => REGIONS[selectedRegion.value])
  const currency = computed(() => currentRegion.value.currency)

  // Convert IDR to current region currency
  function convertPrice(idrAmount) {
    if (!idrAmount) return 0
    if (selectedRegion.value === 'ID') return idrAmount
    // Convert IDR to MYR
    return Math.round(idrAmount / EXCHANGE_RATE)
  }

  // Format price with currency symbol
  function formatPrice(idrAmount) {
    const amount = convertPrice(idrAmount)
    const symbol = currentRegion.value.symbol

    if (selectedRegion.value === 'ID') {
      // Format IDR: Rp4.200.000
      return `${symbol}${amount.toLocaleString('id-ID')}`
    } else {
      // Format MYR: RM1,200
      return `${symbol}${amount.toLocaleString('en-MY')}`
    }
  }

  // Format both currencies for admin (always shows IDR + MYR)
  function formatDualPrice(idrAmount) {
    const idrFormatted = `Rp${idrAmount.toLocaleString('id-ID')}`
    const myrAmount = Math.round(idrAmount / EXCHANGE_RATE)
    const myrFormatted = `RM${myrAmount.toLocaleString('en-MY')}`
    return `${idrFormatted} / ${myrFormatted}`
  }

  return {
    selectedRegion,
    currentRegion,
    currency,
    setRegion,
    convertPrice,
    formatPrice,
    formatDualPrice,
    REGIONS
  }
})
