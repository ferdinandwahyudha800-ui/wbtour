<template>
  <div class="min-h-screen bg-gray-50 dark:bg-slate-900 transition-colors duration-300">
    <div class="bg-white dark:bg-slate-800 border-b border-gray-100 dark:border-slate-700 py-10 px-6">
      <div class="max-w-4xl mx-auto">
        <p class="text-xs font-semibold tracking-widest uppercase text-emerald-500 mb-2">{{ t('booking.eyebrow') }}</p>
        <h1 class="text-3xl md:text-4xl font-bold text-gray-900 dark:text-white">{{ t('booking.title') }}</h1>
        <p class="text-sm text-gray-400 mt-2">{{ t('booking.subtitle') }}</p>
      </div>
    </div>

    <div class="max-w-4xl mx-auto px-4 md:px-6 py-10">
      <!-- SUKSES -->
      <div v-if="order" class="bg-white dark:bg-slate-800 rounded-2xl border border-emerald-100 dark:border-emerald-900 p-8 text-center">
        <div class="w-16 h-16 mx-auto rounded-full bg-emerald-50 dark:bg-emerald-900/30 flex items-center justify-center mb-5">
          <svg class="w-8 h-8 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h2 class="text-xl font-bold text-gray-900 dark:text-white mb-2">{{ t('booking.successTitle') }}</h2>
        <p class="text-sm text-gray-500 dark:text-gray-400 mb-6">
          {{ t('booking.successTextBefore') }} <strong class="text-emerald-600">{{ order.bookingCode }}</strong>{{ t('booking.successTextAfter') }}
        </p>
        <div class="max-w-sm mx-auto text-left space-y-2 text-sm mb-8">
          <div v-for="item in order.items" :key="item.slug + item.priceOptionName" class="flex justify-between gap-3">
            <span class="text-gray-500 dark:text-gray-400">{{ item.title }} × {{ item.quantity }}</span>
            <span class="font-medium text-gray-800 dark:text-gray-200">{{ regionStore.formatPrice(item.subtotal) }}</span>
          </div>
          <template v-if="order.discountAmount > 0">
            <div class="flex justify-between border-t border-gray-100 dark:border-slate-700 pt-2">
              <span class="text-gray-500 dark:text-gray-400">{{ t('common.subtotal') }}</span>
              <span class="font-medium text-gray-800 dark:text-gray-200">{{ regionStore.formatPrice(order.subtotalPrice) }}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-gray-500 dark:text-gray-400">{{ t('booking.promoDiscount', { code: order.promoCode || '' }) }}</span>
              <span class="font-medium text-emerald-600">-{{ regionStore.formatPrice(order.discountAmount) }}</span>
            </div>
          </template>
          <div class="flex justify-between" :class="{ 'border-t border-gray-100 dark:border-slate-700 pt-2': !(order.discountAmount > 0) }">
            <span class="font-semibold text-gray-900 dark:text-white">{{ t('common.total') }}</span>
            <span class="font-bold text-gray-900 dark:text-white">{{ regionStore.formatPrice(order.totalPrice) }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-gray-500 dark:text-gray-400">{{ t('common.dp30') }}</span>
            <span class="font-semibold text-emerald-600">{{ regionStore.formatPrice(order.dpAmount) }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-gray-500 dark:text-gray-400">{{ t('booking.departureDate') }}</span>
            <span class="font-medium text-gray-800 dark:text-gray-200">{{ formatDate(order.departureDate) }}</span>
          </div>
        </div>
        <a :href="waLink" target="_blank" rel="noopener"
           @click="trackEvent('click_wa', { location: 'booking-success' })"
           class="inline-block px-8 py-3.5 bg-emerald-500 hover:bg-emerald-400 text-white text-sm font-bold rounded-xl transition-colors">
          {{ t('booking.sendWa') }}
        </a>
        <div class="mt-4">
          <RouterLink to="/packages" class="text-sm text-gray-400 hover:text-emerald-600">{{ t('booking.seeOther') }}</RouterLink>
        </div>
        <!-- Bayar DP online / transfer manual + invoice -->
        <div class="mx-auto mt-8 max-w-xl">
          <PaymentPanel :booking-code="order.bookingCode" :order="order" />
        </div>
      </div>

      <!-- KOSONG -->
      <div v-else-if="!loading && !items.length" class="text-center py-20">
        <h2 class="text-lg font-semibold text-gray-700 dark:text-gray-300 mb-2">{{ t('booking.emptyTitle') }}</h2>
        <p class="text-sm text-gray-400 mb-6">{{ t('booking.emptyText') }}</p>
        <RouterLink to="/packages" class="px-6 py-3 bg-gray-900 dark:bg-slate-700 text-white text-sm font-semibold rounded-xl">{{ t('common.viewAllPackages') }}</RouterLink>
      </div>

      <!-- FORM -->
      <form v-else @submit.prevent="submit" class="grid md:grid-cols-3 gap-6">
        <div class="md:col-span-2 space-y-6">
          <section class="bg-white dark:bg-slate-800 rounded-2xl border border-gray-100 dark:border-slate-700 p-6">
            <h2 class="text-sm font-semibold text-gray-900 dark:text-white mb-4">{{ t('booking.stepTrip') }}</h2>
            <div v-if="loading" class="h-16 bg-gray-100 dark:bg-slate-700 rounded-xl animate-pulse"></div>
            <div v-else class="space-y-3 mb-5">
              <div v-for="item in items" :key="item.key" class="flex justify-between gap-3 text-sm">
                <span class="text-gray-700 dark:text-gray-300">
                  {{ item.title }}
                  <span v-if="item.priceOptionName" class="text-gray-400">({{ item.priceOptionName }})</span>
                  × {{ item.quantity }}
                </span>
                <span class="font-medium text-gray-900 dark:text-white">{{ regionStore.formatPrice(item.price * item.quantity) }}</span>
              </div>
            </div>
            <div class="grid sm:grid-cols-2 gap-4">
              <label class="block">
                <span class="text-xs font-medium text-gray-500 dark:text-gray-400">{{ t('booking.departureDateLabel') }}</span>
                <select v-if="departures.length" v-model="form.departureDate" required class="booking-input">
                  <option value="" disabled>{{ t('common.chooseSchedule') }}</option>
                  <option
                    v-for="dep in departures" :key="dep._id" :value="dep.date"
                    :disabled="dep.remaining < totalPax"
                  >{{ t('common.seatsLeft', { date: formatSchedule(dep.date), count: dep.remaining }) }}{{ dep.remaining < totalPax ? t('common.notEnoughSeats') : '' }}</option>
                </select>
                <input v-else v-model="form.departureDate" type="date" :min="today" required class="booking-input" />
                <span v-if="departures.length" class="mt-1 block text-xs text-gray-400">{{ t('booking.quotaNote') }}</span>
              </label>
              <label v-if="!fromCart" class="block">
                <span class="text-xs font-medium text-gray-500 dark:text-gray-400">{{ t('booking.participants') }}</span>
                <input v-model.number="pax" type="number" min="1" max="100" required class="booking-input" />
              </label>
            </div>
          </section>

          <section class="bg-white dark:bg-slate-800 rounded-2xl border border-gray-100 dark:border-slate-700 p-6">
            <h2 class="text-sm font-semibold text-gray-900 dark:text-white mb-4">{{ t('booking.stepCustomer') }}</h2>
            <div class="grid sm:grid-cols-2 gap-4">
              <label class="block">
                <span class="text-xs font-medium text-gray-500 dark:text-gray-400">{{ t('booking.fullName') }}</span>
                <input v-model="form.customerName" type="text" required maxlength="100" :placeholder="t('booking.fullNamePlaceholder')" class="booking-input" />
              </label>
              <label class="block">
                <span class="text-xs font-medium text-gray-500 dark:text-gray-400">{{ t('booking.waNumber') }}</span>
                <input v-model="form.customerPhone" type="tel" required placeholder="08xxxxxxxxxx" class="booking-input" />
                <span v-if="phoneError" class="text-xs text-red-500 mt-1 block">{{ phoneError }}</span>
              </label>
              <label class="block">
                <span class="text-xs font-medium text-gray-500 dark:text-gray-400">{{ t('booking.originCity') }}</span>
                <input v-model="form.customerCity" type="text" maxlength="100" :placeholder="t('booking.originCityPlaceholder')" class="booking-input" />
              </label>
              <label class="block">
                <span class="text-xs font-medium text-gray-500 dark:text-gray-400">{{ t('booking.pickupPoint') }}</span>
                <input v-model="form.pickupPoint" type="text" maxlength="200" :placeholder="t('booking.pickupPlaceholder')" class="booking-input" />
              </label>
              <label class="block sm:col-span-2">
                <span class="text-xs font-medium text-gray-500 dark:text-gray-400">{{ t('booking.note') }}</span>
                <textarea v-model="form.note" rows="3" maxlength="1000" :placeholder="t('booking.notePlaceholder')" class="booking-input resize-none"></textarea>
              </label>
            </div>
            <!-- honeypot anti-spam: manusia tidak mengisi ini -->
            <input v-model="form.website" type="text" tabindex="-1" autocomplete="off" aria-hidden="true"
                   class="absolute opacity-0 pointer-events-none h-0 w-0" />
          </section>
        </div>

        <aside class="md:col-span-1">
          <div class="sticky top-24 bg-white dark:bg-slate-800 rounded-2xl border border-gray-100 dark:border-slate-700 p-6">
            <h2 class="text-sm font-semibold text-gray-900 dark:text-white mb-4">{{ t('common.summary') }}</h2>
            <div class="flex justify-between text-sm mb-2">
              <span class="text-gray-500 dark:text-gray-400">{{ t('common.subtotal') }}</span>
              <span class="font-medium text-gray-900 dark:text-white">{{ regionStore.formatPrice(estimatedTotal) }}</span>
            </div>
            <div v-if="promoApplied" class="flex justify-between text-sm mb-2">
              <span class="text-gray-500 dark:text-gray-400">{{ t('booking.promoDiscount', { code: promoApplied.code }) }}</span>
              <span class="font-medium text-emerald-600">-{{ regionStore.formatPrice(promoApplied.discount) }}</span>
            </div>
            <div class="flex justify-between text-sm mb-2">
              <span class="text-gray-500 dark:text-gray-400">{{ t('common.totalEstimate') }}</span>
              <span class="font-bold text-gray-900 dark:text-white">{{ regionStore.formatPrice(finalTotal) }}</span>
            </div>
            <div class="flex justify-between text-sm mb-4">
              <span class="text-gray-500 dark:text-gray-400">{{ t('common.dp30') }}</span>
              <span class="font-semibold text-emerald-600">{{ regionStore.formatPrice(Math.round(finalTotal * 0.3)) }}</span>
            </div>

            <!-- Kode promo: pratinjau dari server, total resmi tetap server -->
            <div class="mb-5">
              <label for="promo-code" class="text-xs font-medium text-gray-500 dark:text-gray-400">{{ t('booking.promoLabel') }}</label>
              <div class="mt-1.5 flex gap-2">
                <input
                  id="promo-code"
                  v-model="promoInput"
                  type="text"
                  maxlength="40"
                  :placeholder="t('booking.promoPlaceholder')"
                  :disabled="!!promoApplied"
                  class="booking-input !mt-0 flex-1 uppercase disabled:opacity-60"
                  @keyup.enter.prevent="validatePromo"
                />
                <button
                  v-if="!promoApplied"
                  type="button"
                  class="shrink-0 rounded-xl bg-gray-900 px-4 text-sm font-semibold text-white transition hover:bg-gray-700 disabled:opacity-50 dark:bg-slate-700"
                  :disabled="promoChecking"
                  @click="validatePromo"
                >{{ promoChecking ? t('booking.promoApplying') : t('booking.promoApply') }}</button>
                <button
                  v-else
                  type="button"
                  class="shrink-0 rounded-xl border border-gray-200 px-4 text-sm font-semibold text-gray-600 transition hover:border-red-300 hover:text-red-500 dark:border-slate-600 dark:text-gray-300"
                  @click="removePromo"
                >{{ t('booking.promoRemove') }}</button>
              </div>
              <p v-if="promoApplied" class="mt-2 text-xs font-medium text-emerald-600" role="status">
                {{ t('booking.promoApplied', { code: promoApplied.code, amount: regionStore.formatPrice(promoApplied.discount) }) }}
              </p>
              <p v-else-if="promoError" class="mt-2 text-xs text-red-500" role="alert">{{ promoError }}</p>
            </div>

            <p class="text-xs text-gray-400 mb-5">{{ t('booking.termsBefore') }}
              <RouterLink to="/syarat-ketentuan" class="underline">{{ t('booking.termsLink') }}</RouterLink> {{ t('booking.termsAnd') }}
              <RouterLink to="/kebijakan-pembatalan" class="underline">{{ t('booking.cancellationLink') }}</RouterLink>.</p>
            <p v-if="error" class="text-xs text-red-500 mb-3">{{ error }}</p>
            <button type="submit" :disabled="submitting || loading"
                    class="w-full py-3.5 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-white text-sm font-bold rounded-xl transition-colors">
              {{ submitting ? t('booking.submitting') : t('booking.submit') }}
            </button>
          </div>
        </aside>
      </form>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useCartStore } from '../stores/keranjang'
import { apiUrl, apiFetch } from '../utils/api.js'
import { useLanguage } from '../composables/useLanguage.js'
import { useRegionStore } from '../stores/region.js'
import PaymentPanel from '../components/PaymentPanel.vue'
import { normalizePhoneID, buildBookingWhatsAppLink } from '../utils/wa.js'
import { trackEvent } from '../utils/analytics.js'

const route = useRoute()
const cart = useCartStore()
const regionStore = useRegionStore()
const { t, formatDate } = useLanguage()
const fromCart = computed(() => route.query.source === 'cart')
const loading = ref(false)
const submitting = ref(false)
const error = ref('')
const order = ref(null)
const singlePkg = ref(null)
const pax = ref(Math.max(1, parseInt(route.query.pax, 10) || 1))
const selectedOption = ref(route.query.option || '')
const departures = ref([])

const today = new Date().toLocaleDateString('en-CA') // YYYY-MM-DD lokal
const form = ref({
  customerName: '', customerPhone: '', customerCity: '', pickupPoint: '',
  note: '', departureDate: (route.query.date && route.query.date >= new Date().toISOString().slice(0, 10)) ? route.query.date : '', website: '',
})

const items = computed(() => {
  if (fromCart.value) {
    return cart.items.map(i => ({
      key: i.id, slug: i.slug, title: i.title, price: i.price,
      priceOptionName: i.priceOptionName || '', quantity: i.quantity,
    }))
  }
  if (!singlePkg.value) return []
  const opt = (singlePkg.value.priceOptions || []).find(o => o.name === selectedOption.value)
  return [{
    key: singlePkg.value.slug,
    slug: singlePkg.value.slug,
    title: singlePkg.value.title,
    price: opt ? opt.price : singlePkg.value.price,
    priceOptionName: opt ? opt.name : '',
    quantity: pax.value,
  }]
})
const estimatedTotal = computed(() => items.value.reduce((s, i) => s + i.price * i.quantity, 0))

// Promo (Fase 5): validasi ke server untuk pratinjau diskon; total resmi
// tetap dihitung server saat order dibuat (promoCode dikirim bersama).
const promoInput = ref('')
const promoApplied = ref(null) // { code, discount, totalAfterDiscount }
const promoChecking = ref(false)
const promoError = ref('')
const finalTotal = computed(() =>
  Math.max(0, estimatedTotal.value - (promoApplied.value?.discount || 0)))

async function validatePromo() {
  const code = promoInput.value.trim().toUpperCase()
  promoError.value = ''
  if (!code) {
    promoError.value = t('booking.promoEmpty')
    return false
  }
  promoChecking.value = true
  try {
    const res = await apiFetch(apiUrl('/api/promos/validate'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, subtotal: estimatedTotal.value }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok || !data.valid) {
      promoApplied.value = null
      promoError.value = data.error || t('booking.promoInvalid')
      return false
    }
    promoApplied.value = {
      code: data.code || code,
      discount: Number(data.discount) || 0,
      totalAfterDiscount: Number(data.totalAfterDiscount) || 0,
    }
    promoInput.value = promoApplied.value.code
    trackEvent('apply_promo', { code: promoApplied.value.code })
    return true
  } catch {
    promoError.value = t('booking.promoError')
    return false
  } finally {
    promoChecking.value = false
  }
}

function removePromo() {
  promoApplied.value = null
  promoInput.value = ''
  promoError.value = ''
}

// Subtotal berubah (peserta/item) setelah promo dipakai: validasi ulang
// agar pratinjau diskon tidak basi.
watch(estimatedTotal, () => {
  if (promoApplied.value) validatePromo()
})
const totalPax = computed(() => items.value.reduce((s, i) => s + i.quantity, 0))
function formatSchedule(key) {
  return formatDate(key, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
}
const phoneError = computed(() =>
  form.value.customerPhone && !normalizePhoneID(form.value.customerPhone)
    ? t('booking.phoneError')
    : '')
const waLink = computed(() => (order.value ? buildBookingWhatsAppLink(order.value) : '#'))

onMounted(async () => {
  trackEvent('start_booking', { source: fromCart.value ? 'cart' : 'detail', slug: route.query.slug || '' })
  if (fromCart.value || !route.query.slug) return
  loading.value = true
  try {
    const res = await apiFetch(apiUrl(`/api/packages/${route.query.slug}`))
    if (!res.ok) throw new Error(t('booking.packageNotFound'))
    singlePkg.value = await res.json()
    try {
      const depRes = await apiFetch(apiUrl(`/api/packages/${route.query.slug}/departures`))
      if (depRes.ok) {
        departures.value = await depRes.json()
        const available = departures.value.filter(d => d.remaining >= totalPax.value)
        if (available.length && !available.some(d => d.date === form.value.departureDate)) {
          form.value.departureDate = available[0].date
        }
      }
    } catch { /* tanpa jadwal: tanggal bebas */ }
  } catch (e) {
    error.value = e.message
  } finally {
    loading.value = false
  }
})

async function submit() {
  error.value = ''
  if (phoneError.value) { error.value = phoneError.value; return }
  if (!form.value.departureDate || form.value.departureDate < today) {
    error.value = t('booking.dateRequired')
    return
  }
  // Kode promo terisi tapi belum divalidasi: validasi dulu, jangan
  // diam-diam mengabaikannya.
  if (promoInput.value.trim() && !promoApplied.value) {
    const ok = await validatePromo()
    if (!ok) {
      error.value = promoError.value
      return
    }
  }
  submitting.value = true
  try {
    const res = await apiFetch(apiUrl('/api/orders'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: form.value.customerName,
        customerPhone: form.value.customerPhone,
        customerCity: form.value.customerCity,
        pickupPoint: form.value.pickupPoint,
        note: form.value.note,
        departureDate: form.value.departureDate,
        website: form.value.website,
        source: fromCart.value ? 'cart' : 'detail',
        promoCode: promoApplied.value?.code || undefined,
        items: items.value.map(i => ({
          slug: i.slug, quantity: i.quantity, priceOptionName: i.priceOptionName,
        })),
      }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.error || t('booking.submitFailed'))
    order.value = data
    // Tanpa kode booking/nama/nomor WA: hanya nilai & jumlah item.
    trackEvent('submit_booking', {
      value: data.totalPrice, currency: 'IDR',
      items: (data.items || []).length, pax: data.pax,
    })
    if (fromCart.value) cart.clearCart()
    window.scrollTo({ top: 0, behavior: 'smooth' })
  } catch (e) {
    error.value = e.message
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.booking-input {
  width: 100%;
  margin-top: 6px;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px solid #e5e7eb;
  background: transparent;
  font-size: 14px;
  color: inherit;
  outline: none;
}
.booking-input:focus { border-color: #10b981; }
:global(.dark) .booking-input { border-color: #334155; }
</style>
