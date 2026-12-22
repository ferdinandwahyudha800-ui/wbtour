<template>
  <div class="mx-auto max-w-2xl">
    <p class="mb-2 text-xs font-semibold uppercase tracking-widest text-brand-600">{{ t('payment.eyebrow') }}</p>
    <h1 class="mb-3 text-3xl font-bold text-ink-900 dark:text-white md:text-4xl">{{ t('payment.title') }}</h1>
    <p class="mb-8 leading-relaxed text-ink-600 dark:text-slate-300">
      {{ t('payment.subtitle') }}
      <strong class="text-ink-900 dark:text-white">{{ bookingCode }}</strong>
    </p>

    <!-- LOADING -->
    <div v-if="state === 'loading'" class="card animate-pulse p-6" aria-busy="true">
      <div class="mb-3 h-4 w-2/3 rounded bg-slate-200 dark:bg-slate-700"></div>
      <div class="mb-2 h-3 w-1/2 rounded bg-slate-200 dark:bg-slate-700"></div>
      <div class="h-3 w-3/4 rounded bg-slate-200 dark:bg-slate-700"></div>
      <p class="mt-4 text-xs text-ink-500 dark:text-slate-400">{{ t('payment.loadingStatus') }}</p>
    </div>

    <!-- 404 -->
    <div v-else-if="state === 'not-found'" class="py-16 text-center">
      <h2 class="mb-2 text-lg font-semibold text-ink-900 dark:text-white">{{ t('payment.notFoundTitle') }}</h2>
      <p class="mx-auto mb-6 max-w-md text-sm text-ink-500 dark:text-slate-400">
        {{ t('payment.notFoundText', { code: bookingCode }) }}
      </p>
      <a
        :href="manualWaLink"
        target="_blank"
        rel="noopener"
        class="btn btn-primary px-6"
        @click="trackEvent('click_wa', { location: 'bayar-not-found' })"
      >{{ t('common.askWa') }}</a>
    </div>

    <!-- ERROR -->
    <div v-else-if="state === 'error'" class="py-16 text-center">
      <h2 class="mb-2 text-lg font-semibold text-ink-900 dark:text-white">{{ t('payment.errorTitle') }}</h2>
      <p class="mb-6 text-sm text-ink-500 dark:text-slate-400">{{ t('payment.errorText') }}</p>
      <button type="button" class="btn btn-primary" @click="load">{{ t('common.tryAgain') }}</button>
    </div>

    <!-- PANEL PEMBAYARAN -->
    <PaymentPanel v-else :booking-code="bookingCode" />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import PaymentPanel from '../components/PaymentPanel.vue'
import { apiUrl, apiFetch } from '../utils/api.js'
import { WA_NUMBER } from '../utils/wa.js'
import { useLanguage } from '../composables/useLanguage.js'
import { useRegionStore } from '../stores/region.js'
import { trackEvent } from '../utils/analytics.js'

const regionStore = useRegionStore()
const { t } = useLanguage()
const route = useRoute()
const bookingCode = computed(() => String(route.params.bookingCode || ''))
const state = ref('loading') // loading | ok | not-found | error

const manualWaLink = computed(() =>
  `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(t('payment.manualWaMessage', { code: bookingCode.value }))}`)

// Cek keberadaan booking dulu agar 404 tampil rapi; panel pembayaran
// mengambil status lengkapnya sendiri setelah itu.
async function load() {
  state.value = 'loading'
  try {
    const res = await apiFetch(apiUrl(`/api/orders/${encodeURIComponent(bookingCode.value)}/payment-status`))
    if (res.status === 404) {
      state.value = 'not-found'
      return
    }
    if (!res.ok) throw new Error(`payment-status ${res.status}`)
    await res.json().catch(() => ({}))
    state.value = 'ok'
  } catch {
    state.value = 'error'
  }
}

onMounted(load)
watch(bookingCode, load)
</script>
