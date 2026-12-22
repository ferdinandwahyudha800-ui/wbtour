<template>
  <!-- Panel pembayaran (Fase 5): dipakai di sukses BookingView dan
       halaman /bayar/:bookingCode. Bayar online via Midtrans Snap bila
       backend mengaktifkannya; selain itu instruksi transfer manual. -->
  <section class="rounded-2xl border border-slate-200 bg-white p-6 text-left dark:border-slate-700 dark:bg-slate-800" aria-labelledby="payment-panel-title">
    <h2 id="payment-panel-title" class="mb-4 text-sm font-semibold text-ink-900 dark:text-white">
      {{ t('payment.panelTitle') }}
    </h2>

    <div v-if="loadingStatus" class="space-y-2" aria-busy="true">
      <div class="h-4 w-2/3 animate-pulse rounded bg-slate-200 dark:bg-slate-700"></div>
      <div class="h-4 w-1/2 animate-pulse rounded bg-slate-200 dark:bg-slate-700"></div>
      <p class="text-xs text-ink-500 dark:text-slate-400">{{ t('payment.loadingStatus') }}</p>
    </div>

    <template v-else>
      <dl v-if="summary" class="mb-5 space-y-2 text-sm">
        <div class="flex justify-between gap-3">
          <dt class="text-ink-500 dark:text-slate-400">{{ t('payment.bookingCode') }}</dt>
          <dd class="font-semibold text-ink-900 dark:text-white">{{ bookingCode }}</dd>
        </div>
        <div v-if="summary.status" class="flex justify-between gap-3">
          <dt class="text-ink-500 dark:text-slate-400">{{ t('payment.status') }}</dt>
          <dd class="font-medium text-ink-900 dark:text-white">{{ statusLabel('order', summary.status) }}</dd>
        </div>
        <div v-if="summary.paymentStatus" class="flex justify-between gap-3">
          <dt class="text-ink-500 dark:text-slate-400">{{ t('payment.paymentStatus') }}</dt>
          <dd class="font-medium text-ink-900 dark:text-white">{{ statusLabel('payment', summary.paymentStatus) }}</dd>
        </div>
        <div class="flex justify-between gap-3 border-t border-slate-100 pt-2 dark:border-slate-700">
          <dt class="text-ink-500 dark:text-slate-400">{{ t('payment.total') }}</dt>
          <dd class="font-bold text-ink-900 dark:text-white">{{ regionStore.formatPrice(summary.totalPrice) }}</dd>
        </div>
        <div class="flex justify-between gap-3">
          <dt class="text-ink-500 dark:text-slate-400">{{ t('payment.dp') }}</dt>
          <dd class="font-medium text-ink-900 dark:text-white">{{ regionStore.formatPrice(summary.dpAmount) }}</dd>
        </div>
        <div class="flex justify-between gap-3">
          <dt class="text-ink-500 dark:text-slate-400">{{ t('payment.paid') }}</dt>
          <dd class="font-medium text-ink-900 dark:text-white">{{ regionStore.formatPrice(summary.paidAmount) }}</dd>
        </div>
        <div class="flex justify-between gap-3">
          <dt class="text-ink-500 dark:text-slate-400">{{ t('payment.remaining') }}</dt>
          <dd class="font-semibold text-brand-700 dark:text-brand-400">{{ regionStore.formatPrice(summary.remaining) }}</dd>
        </div>
      </dl>

      <p v-if="summary && summary.remaining <= 0 && summary.totalPrice > 0" class="mb-4 rounded-xl bg-brand-50 px-4 py-3 text-sm font-medium text-brand-700 dark:bg-brand-900/20 dark:text-brand-400" role="status">
        {{ t('payment.fullyPaid') }}
      </p>

      <p v-if="message" class="mb-4 rounded-xl px-4 py-3 text-sm" :class="messageKind === 'error' ? 'bg-red-50 text-red-600 dark:bg-red-900/20 dark:text-red-400' : 'bg-brand-50 text-brand-700 dark:bg-brand-900/20 dark:text-brand-400'" role="status" aria-live="polite">
        {{ message }}
      </p>

      <!-- Bayar online (Midtrans Snap) -->
      <button
        v-if="config.enabled && canPay"
        type="button"
        class="btn btn-primary mb-3 w-full py-3.5"
        :disabled="paying"
        @click="payOnline"
      >
        {{ paying ? t('payment.processing') : payLabel }}
      </button>

      <!-- Transfer manual bila pembayaran online nonaktif -->
      <div v-if="configLoaded && !config.enabled && canPay" class="mb-3 rounded-xl border border-dashed border-slate-300 p-4 dark:border-slate-600">
        <h3 class="mb-1.5 text-sm font-semibold text-ink-900 dark:text-white">{{ t('payment.manualTitle') }}</h3>
        <p class="mb-2 text-sm leading-relaxed text-ink-600 dark:text-slate-300">{{ t('payment.manualText') }}</p>
        <p class="mb-3 rounded-lg bg-slate-50 px-3 py-2 text-sm font-medium text-ink-900 dark:bg-slate-700 dark:text-white">
          {{ t('payment.manualAccount') }}
        </p>
        <a
          :href="manualWaLink"
          target="_blank"
          rel="noopener"
          class="btn btn-ghost w-full"
          @click="trackEvent('click_wa', { location: 'payment-manual' })"
        >{{ t('payment.manualWa') }}</a>
      </div>

      <div class="flex flex-col gap-2 sm:flex-row">
        <button type="button" class="btn btn-ghost flex-1" :disabled="refreshing" @click="refreshStatus">
          {{ refreshing ? t('payment.processing') : t('payment.refreshStatus') }}
        </button>
        <button type="button" class="btn btn-ghost flex-1" :disabled="downloading" @click="onDownloadInvoice">
          {{ downloading ? t('payment.invoiceDownloading') : t('payment.downloadInvoice') }}
        </button>
      </div>
    </template>
  </section>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { apiUrl, apiFetch } from '../utils/api.js'
import { WA_NUMBER } from '../utils/wa.js'
import { useLanguage } from '../composables/useLanguage.js'
import { useRegionStore } from '../stores/region.js'
import { trackEvent } from '../utils/analytics.js'

const props = defineProps({
  bookingCode: { type: String, required: true },
  // Order lengkap bila tersedia (sukses booking) untuk invoice rinci.
  order: { type: Object, default: null },
})
const emit = defineEmits(['status'])

const regionStore = useRegionStore()
const { t } = useLanguage()

const config = ref({ enabled: false, clientKey: '', isProduction: false })
const configLoaded = ref(false)
const statusData = ref(null)
const loadingStatus = ref(true)
const refreshing = ref(false)
const paying = ref(false)
const downloading = ref(false)
const message = ref('')
const messageKind = ref('info')

// Ringkasan dari payment-status; fallback field order dari booking sukses.
const summary = computed(() => {
  const s = statusData.value
  const o = props.order
  if (!s && !o) return null
  const totalPrice = Number(s?.totalPrice ?? o?.totalPrice) || 0
  const paidAmount = Number(s?.paidAmount ?? o?.paidAmount) || 0
  return {
    status: s?.status || o?.status || '',
    paymentStatus: s?.paymentStatus || o?.paymentStatus || '',
    totalPrice,
    dpAmount: Number(s?.dpAmount ?? o?.dpAmount) || Math.round(totalPrice * 0.3),
    paidAmount,
    remaining: s?.remaining != null ? Number(s.remaining) : Math.max(0, totalPrice - paidAmount),
  }
})

const canPay = computed(() =>
  !!summary.value && summary.value.remaining > 0 && summary.value.status !== 'cancelled')

const payLabel = computed(() => {
  if (!summary.value) return t('payment.payOnline')
  return summary.value.paidAmount < summary.value.dpAmount
    ? t('payment.payDp')
    : t('payment.payFull')
})

const manualWaLink = computed(() =>
  `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(t('payment.manualWaMessage', { code: props.bookingCode }))}`)

function statusLabel(kind, value) {
  if (!value) return '-'
  const key = kind === 'payment' ? `payment.payStatus_${value}` : `payment.status_${value}`
  const label = t(key)
  return label === key ? String(value) : label
}

async function fetchConfig() {
  try {
    const res = await apiFetch(apiUrl('/api/payments/config'))
    if (res.ok) {
      const data = await res.json()
      config.value = {
        enabled: !!data.enabled,
        clientKey: data.clientKey || '',
        isProduction: !!data.isProduction,
      }
    }
  } catch { /* config gagal: anggap nonaktif, tampilkan transfer manual */ }
  configLoaded.value = true
}

async function fetchStatus() {
  const res = await apiFetch(apiUrl(`/api/orders/${encodeURIComponent(props.bookingCode)}/payment-status`))
  if (!res.ok) {
    const err = new Error(`payment-status ${res.status}`)
    err.status = res.status
    throw err
  }
  statusData.value = await res.json()
  emit('status', statusData.value)
  return statusData.value
}

async function refreshStatus() {
  refreshing.value = true
  try {
    await fetchStatus()
  } catch {
    // Status lama tetap ditampilkan; jangan timpa pesan pembayaran.
    if (!message.value) {
      message.value = t('payment.errorText')
      messageKind.value = 'error'
    }
  } finally {
    refreshing.value = false
  }
}

// Muat Snap.js secara lazy, sekali per environment+clientKey.
let snapPromise = null
function loadSnap(isProduction, clientKey) {
  const src = isProduction
    ? 'https://app.midtrans.com/snap/snap.js'
    : 'https://app.sandbox.midtrans.com/snap/snap.js'
  const existing = document.querySelector(`script[src="${src}"]`)
  if (window.snap && existing && existing.dataset.clientKey === clientKey) {
    return Promise.resolve(window.snap)
  }
  if (snapPromise) return snapPromise
  snapPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = src
    script.async = true
    script.dataset.clientKey = clientKey
    script.setAttribute('data-client-key', clientKey)
    script.onload = () => (window.snap ? resolve(window.snap) : reject(new Error('snap tidak tersedia')))
    script.onerror = () => { snapPromise = null; reject(new Error('snap gagal dimuat')) }
    document.head.appendChild(script)
  })
  return snapPromise
}

async function payOnline() {
  message.value = ''
  paying.value = true
  trackEvent('click_pay_online', { location: props.order ? 'booking-success' : 'bayar' })
  try {
    const res = await apiFetch(apiUrl(`/api/orders/${encodeURIComponent(props.bookingCode)}/payments`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    })
    if (res.status === 503) {
      config.value = { ...config.value, enabled: false }
      message.value = t('payment.payUnavailable')
      messageKind.value = 'error'
      return
    }
    const data = await res.json().catch(() => ({}))
    if (!res.ok || !data.snapToken) throw new Error(data.error || 'payments gagal')

    const snap = await loadSnap(
      data.isProduction ?? config.value.isProduction,
      config.value.clientKey,
    )
    snap.pay(data.snapToken, {
      onSuccess: async () => {
        message.value = t('payment.snapSuccess')
        messageKind.value = 'info'
        await refreshStatus()
      },
      onPending: async () => {
        message.value = t('payment.snapPending')
        messageKind.value = 'info'
        await refreshStatus()
      },
      onError: async () => {
        message.value = t('payment.snapError')
        messageKind.value = 'error'
        await refreshStatus()
      },
      onClose: async () => {
        message.value = t('payment.snapClosed')
        messageKind.value = 'info'
        await refreshStatus()
      },
    })
  } catch {
    message.value = t('payment.payError')
    messageKind.value = 'error'
  } finally {
    paying.value = false
  }
}

async function onDownloadInvoice() {
  downloading.value = true
  message.value = ''
  try {
    // Dynamic import: invoice + jsPDF jadi chunk terpisah.
    const { downloadInvoice } = await import('../utils/invoice.js')
    const merged = {
      ...(props.order || {}),
      bookingCode: props.bookingCode,
      status: summary.value?.status || props.order?.status,
      paymentStatus: summary.value?.paymentStatus || props.order?.paymentStatus,
      totalPrice: summary.value?.totalPrice ?? props.order?.totalPrice,
      dpAmount: summary.value?.dpAmount ?? props.order?.dpAmount,
      paidAmount: summary.value?.paidAmount ?? props.order?.paidAmount,
    }
    await downloadInvoice(merged)
  } catch {
    message.value = t('payment.invoiceError')
    messageKind.value = 'error'
  } finally {
    downloading.value = false
  }
}

onMounted(async () => {
  await Promise.allSettled([fetchConfig(), fetchStatus()])
  loadingStatus.value = false
})
</script>
