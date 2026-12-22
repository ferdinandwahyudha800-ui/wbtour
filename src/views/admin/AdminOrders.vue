<template>
  <div class="mx-auto w-full max-w-6xl p-4 md:p-8">
    <div class="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 class="text-xl font-bold tracking-tight text-white">Pesanan</h1>
        <p class="mt-1 text-sm text-zinc-500">Kelola status, pembayaran, dan tindak lanjut pelanggan.</p>
      </div>
      <button
        type="button"
        class="min-h-[44px] rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-400 disabled:opacity-50"
        :disabled="exporting || !filteredOrders.length"
        @click="exportCsv"
      >{{ exporting ? 'Menyiapkan…' : 'Export CSV' }}</button>
    </div>

    <!-- Filter -->
    <section class="mb-4 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4" aria-label="Filter pesanan">
      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <label class="block sm:col-span-2">
          <span class="mb-1 block text-xs font-medium text-zinc-400">Cari kode, nama, WA, paket</span>
          <input v-model="filters.q" type="search" placeholder="WB-… / nama / 628…" class="admin-input" />
        </label>
        <label class="block">
          <span class="mb-1 block text-xs font-medium text-zinc-400">Status</span>
          <select v-model="filters.status" class="admin-input">
            <option value="all">Semua status</option>
            <option v-for="s in ORDER_STATUSES" :key="s.value" :value="s.value">{{ s.label }}</option>
          </select>
        </label>
        <label class="block">
          <span class="mb-1 block text-xs font-medium text-zinc-400">Berangkat dari</span>
          <input v-model="filters.from" type="date" class="admin-input" />
        </label>
        <label class="block">
          <span class="mb-1 block text-xs font-medium text-zinc-400">Sampai</span>
          <input v-model="filters.to" type="date" class="admin-input" />
        </label>
      </div>
      <div class="mt-3 flex flex-wrap items-center gap-3">
        <label class="flex items-center gap-2 text-sm text-zinc-400">
          Urutkan
          <select v-model="filters.sort" class="admin-input w-auto">
            <option value="newest">Terbaru masuk</option>
            <option value="departure">Keberangkatan terdekat</option>
          </select>
        </label>
        <button type="button" class="min-h-[44px] text-sm font-medium text-zinc-400 hover:text-white" @click="resetFilters">Reset filter</button>
        <p class="ml-auto text-sm text-zinc-400" aria-live="polite" title="Total pesanan (IDR / MYR)">
          <strong class="text-white">{{ filteredOrders.length }}</strong> pesanan ·
          total <strong class="text-emerald-400">{{ regionStore.formatPrice(summary.total) }}</strong> ·
          terbayar <strong class="text-sky-400">{{ regionStore.formatPrice(summary.paid) }}</strong>
          <div class="text-[10px] text-zinc-600 mt-0.5">{{ regionStore.formatDualPrice(summary.total) }}</div>
        </p>
      </div>
    </section>

    <p v-if="error" role="alert" class="mb-4 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-400">{{ error }}</p>

    <div v-if="loading" class="space-y-3">
      <div v-for="n in 4" :key="n" class="h-28 animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900"></div>
    </div>
    <div v-else-if="!filteredOrders.length" class="rounded-2xl border border-zinc-800 bg-zinc-900 py-16 text-center">
      <p class="text-sm text-zinc-500">Tidak ada pesanan yang cocok dengan filter ini.</p>
    </div>

    <div v-else class="space-y-3">
      <article
        v-for="order in filteredOrders" :key="order._id || order.id"
        class="rounded-2xl border border-zinc-800/80 bg-zinc-900 p-4 transition hover:border-zinc-700 md:p-5"
      >
        <div class="flex flex-wrap items-start gap-3">
          <div class="min-w-0 flex-1">
            <div class="mb-2 flex flex-wrap items-center gap-2">
              <span class="font-mono text-xs font-semibold text-zinc-300">{{ order.bookingCode || ('#' + (order._id || order.id)) }}</span>
              <span :class="statusClass(order.status)" class="inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium">
                {{ statusLabel(order.status) }}
              </span>
              <span class="rounded-md border border-zinc-700 bg-zinc-800 px-2 py-0.5 text-[11px] font-medium text-zinc-300">
                {{ paymentLabel(order.paymentStatus) }}
              </span>
              <span
                v-if="order.promoCode"
                class="rounded-md border border-dashed border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-300"
              >Promo {{ order.promoCode }}<span v-if="order.discountAmount"> −{{ regionStore.formatPrice(order.discountAmount) }}</span></span>
              <span
                v-if="order.paymentGateway || order.paymentStatusGateway"
                class="rounded-md border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[11px] font-medium text-sky-300"
              >{{ gatewayLabel(order) }}</span>
              <span class="text-xs text-zinc-600">{{ formatDate(order.createdAt) }}</span>
            </div>
            <div class="text-sm font-semibold text-white">{{ order.customerName }}</div>
            <div class="mt-0.5 text-xs text-zinc-500">
              <span v-if="order.customerPhone">{{ order.customerPhone }}</span>
              <span v-if="order.customerCity"> · {{ order.customerCity }}</span>
            </div>
            <div class="mt-1 text-xs text-zinc-500">
              <span v-if="order.departureDate">Berangkat {{ formatDateOnly(order.departureDate) }}</span>
              <span v-if="order.pax"> · {{ order.pax }} peserta</span>
              <span v-if="order.pickupPoint"> · Jemput: {{ order.pickupPoint }}</span>
            </div>
            <div class="mt-3 flex flex-wrap gap-1.5">
              <span
                v-for="item in order.items" :key="item.slug + item.priceOptionName"
                class="rounded-lg border border-zinc-700/50 bg-zinc-800 px-2.5 py-1 text-[11px] text-zinc-300"
              >{{ item.title }}{{ item.priceOptionName ? ' (' + item.priceOptionName + ')' : '' }} × {{ item.quantity || 1 }} · {{ regionStore.formatPrice(item.subtotal || 0) }}</span>
            </div>
            <p v-if="order.note" class="mt-2 text-xs italic text-zinc-500">“{{ order.note }}”</p>
            <p v-if="order.adminNote" class="mt-1 text-xs text-amber-400/90">Catatan admin: {{ order.adminNote }}</p>
          </div>
          <div class="text-right">
            <template v-if="hasDiscount(order)">
              <div class="text-xs text-zinc-500">
                Subtotal <span class="text-zinc-300">{{ regionStore.formatPrice(order.subtotalPrice ?? (Number(order.totalPrice) || 0) + (Number(order.discountAmount) || 0)) }}</span>
              </div>
              <div class="text-xs text-emerald-400">
                Diskon<span v-if="order.promoCode"> ({{ order.promoCode }})</span> −{{ regionStore.formatPrice(order.discountAmount) }}
              </div>
            </template>
            <div class="font-bold text-emerald-400">{{ regionStore.formatPrice(order.totalPrice) }}</div>
            <div class="mt-1 text-xs text-zinc-500">DP {{ regionStore.formatPrice(order.dpAmount || 0) }}</div>
            <div class="text-xs text-zinc-500">Terbayar {{ regionStore.formatPrice(effectivePaid(order)) }}</div>
            <div v-if="order.paymentGateway || order.paymentStatusGateway" class="mt-1 text-xs text-sky-400/90">
              {{ gatewayLabel(order) }}
            </div>
          </div>
        </div>

        <div class="mt-4 flex flex-wrap gap-2">
          <a
            v-if="order.customerPhone" :href="customerWaLink(order, formatIDR)" target="_blank" rel="noopener"
            class="inline-flex min-h-[44px] items-center rounded-xl bg-emerald-500/10 px-4 py-2 text-sm font-semibold text-emerald-400 transition hover:bg-emerald-500/20"
          >WhatsApp Pelanggan</a>
          <button
            type="button"
            class="min-h-[44px] rounded-xl bg-zinc-800 px-4 py-2 text-sm font-medium text-zinc-200 transition hover:bg-zinc-700"
            :aria-expanded="editingId === (order._id || order.id)"
            @click="toggleEdit(order)"
          >{{ editingId === (order._id || order.id) ? 'Tutup' : 'Ubah Status / Pembayaran' }}</button>
          <button
            type="button"
            class="min-h-[44px] rounded-xl bg-zinc-800 px-4 py-2 text-sm font-medium text-zinc-200 transition hover:bg-zinc-700 disabled:opacity-50"
            :disabled="invoiceBusyId === (order._id || order.id)"
            @click="downloadInvoiceFor(order)"
          >{{ invoiceBusyId === (order._id || order.id) ? 'Menyiapkan Invoice…' : 'Unduh Invoice' }}</button>
          <button
            type="button"
            class="min-h-[44px] rounded-xl bg-zinc-800 px-4 py-2 text-sm font-medium text-red-400 transition hover:bg-red-500/10"
            @click="deleteOrder(order)"
          >Hapus</button>
        </div>

        <form
          v-if="editingId === (order._id || order.id)"
          class="mt-4 grid gap-3 rounded-2xl border border-zinc-800 bg-zinc-950/50 p-4 sm:grid-cols-2 lg:grid-cols-4"
          @submit.prevent="saveOrder(order)"
        >
          <label class="block">
            <span class="mb-1 block text-xs font-medium text-zinc-400">Status pesanan</span>
            <select v-model="editForm.status" class="admin-input">
              <option v-for="s in ORDER_STATUSES" :key="s.value" :value="s.value">{{ s.label }}</option>
            </select>
          </label>
          <label class="block">
            <span class="mb-1 block text-xs font-medium text-zinc-400">Status pembayaran</span>
            <select v-model="editForm.paymentStatus" class="admin-input">
              <option v-for="s in PAYMENT_STATUSES" :key="s.value" :value="s.value">{{ s.label }}</option>
            </select>
          </label>
          <label class="block">
            <span class="mb-1 block text-xs font-medium text-zinc-400">Sudah dibayar (Rp)</span>
            <input v-model.number="editForm.paidAmount" type="number" min="0" :max="order.totalPrice" step="1000" class="admin-input" />
          </label>
          <label class="block">
            <span class="mb-1 block text-xs font-medium text-zinc-400">Catatan admin</span>
            <input v-model="editForm.adminNote" type="text" maxlength="1000" placeholder="Mis. DP via transfer BCA" class="admin-input" />
          </label>
          <p v-if="editForm.status === 'cancelled' && order.status !== 'cancelled'" class="text-xs text-amber-400 sm:col-span-2 lg:col-span-4">
            Membatalkan pesanan akan mengembalikan kuota jadwal yang tereservasi.
          </p>
          <div class="flex gap-2 sm:col-span-2 lg:col-span-4">
            <button type="submit" :disabled="saving" class="min-h-[44px] flex-1 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-400 disabled:opacity-50 sm:flex-none sm:px-6">
              {{ saving ? 'Menyimpan…' : 'Simpan Perubahan' }}
            </button>
            <button type="button" class="min-h-[44px] rounded-xl border border-zinc-700 px-4 py-2.5 text-sm font-medium text-zinc-300" @click="editingId = null">Batal</button>
          </div>
        </form>
      </article>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useAdminStore } from '@/stores/admin'
import { formatIDR } from '@/utils/format.js'
import { apiUrl, apiFetch } from '@/utils/api.js'
import {
  ORDER_STATUSES, PAYMENT_STATUSES, statusLabel, paymentLabel, statusClass,
  effectivePaid, filterOrdersClient, customerWaLink,
} from '@/utils/adminOrders.js'

const admin = useAdminStore()
const regionStore = useRegionStore()
const orders = ref([])
const loading = ref(true)
const error = ref('')
const exporting = ref(false)
const saving = ref(false)
const editingId = ref(null)
const invoiceBusyId = ref(null)
const editForm = ref({ status: 'pending', paymentStatus: 'unpaid', paidAmount: 0, adminNote: '' })
const filters = ref({ q: '', status: 'all', from: '', to: '', sort: 'newest' })

const filteredOrders = computed(() => filterOrdersClient(orders.value, filters.value))
const summary = computed(() => ({
  total: filteredOrders.value.filter(o => o.status !== 'cancelled').reduce((s, o) => s + (Number(o.totalPrice) || 0), 0),
  paid: filteredOrders.value.reduce((s, o) => s + effectivePaid(o), 0),
}))

onMounted(fetchOrders)

async function fetchOrders() {
  loading.value = true
  error.value = ''
  try {
    const res = await apiFetch(apiUrl('/api/orders'), { headers: admin.authHeaders() })
    if (!res.ok) throw new Error('Gagal memuat pesanan')
    orders.value = await res.json()
  } catch (err) {
    error.value = err.message
  } finally {
    loading.value = false
  }
}

function resetFilters() {
  filters.value = { q: '', status: 'all', from: '', to: '', sort: 'newest' }
}

function toggleEdit(order) {
  const id = order._id || order.id
  if (editingId.value === id) { editingId.value = null; return }
  editingId.value = id
  editForm.value = {
    status: order.status || 'pending',
    paymentStatus: order.paymentStatus || (order.status === 'confirmed' ? 'paid' : 'unpaid'),
    paidAmount: effectivePaid(order),
    adminNote: order.adminNote || '',
  }
}

async function saveOrder(order) {
  saving.value = true
  error.value = ''
  try {
    const res = await apiFetch(apiUrl(`/api/orders/${order._id || order.id}/status`), {
      method: 'PATCH', headers: admin.authHeaders(), body: JSON.stringify(editForm.value),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.error || 'Gagal menyimpan pesanan')
    const idx = orders.value.findIndex(o => (o._id || o.id) === (order._id || order.id))
    if (idx !== -1) orders.value[idx] = data
    editingId.value = null
  } catch (err) {
    error.value = err.message
  } finally {
    saving.value = false
  }
}

async function deleteOrder(order) {
  if (!confirm(`Hapus pesanan ${order.bookingCode || order._id || order.id}? Kuota jadwal akan dikembalikan.`)) return
  const res = await apiFetch(apiUrl(`/api/orders/${order._id || order.id}`), {
    method: 'DELETE', headers: admin.authHeaders(),
  })
  if (res.ok) orders.value = orders.value.filter(o => (o._id || o.id) !== (order._id || order.id))
  else error.value = 'Gagal menghapus pesanan'
}

async function exportCsv() {
  exporting.value = true
  error.value = ''
  try {
    const qs = new URLSearchParams()
    if (filters.value.q) qs.set('q', filters.value.q)
    if (filters.value.status !== 'all') qs.set('status', filters.value.status)
    if (filters.value.from) qs.set('from', filters.value.from)
    if (filters.value.to) qs.set('to', filters.value.to)
    qs.set('sort', filters.value.sort)
    const res = await apiFetch(apiUrl(`/api/admin/orders/export.csv?${qs}`), { headers: admin.authHeaders() })
    if (!res.ok) throw new Error('Gagal export CSV')
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `pesanan-wbtour-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  } catch (err) {
    error.value = err.message
  } finally {
    exporting.value = false
  }
}

function hasDiscount(order) {
  return Number(order.discountAmount) > 0 ||
    (order.subtotalPrice != null && Number(order.subtotalPrice) !== Number(order.totalPrice))
}

// Status gateway pembayaran online (mis. Midtrans) diterjemahkan seperlunya;
// status tak dikenal ditampilkan apa adanya.
const GATEWAY_STATUS_LABELS = {
  pending: 'Menunggu pembayaran',
  settlement: 'Lunas (settlement)',
  capture: 'Terbayar (capture)',
  authorize: 'Terotorisasi',
  deny: 'Ditolak',
  cancel: 'Dibatalkan',
  expire: 'Kedaluwarsa',
  refund: 'Direfund',
  partial_refund: 'Refund sebagian',
  chargeback: 'Chargeback',
  challenge: 'Perlu verifikasi',
  failure: 'Gagal',
}
function gatewayLabel(order) {
  const gateway = order.paymentGateway
    ? String(order.paymentGateway).replace(/^\w/, c => c.toUpperCase())
    : 'Pembayaran online'
  const status = order.paymentStatusGateway
  if (!status) return gateway
  return `${gateway}: ${GATEWAY_STATUS_LABELS[status] || status}`
}

async function downloadInvoiceFor(order) {
  invoiceBusyId.value = order._id || order.id
  error.value = ''
  try {
    // Dynamic import: jsPDF/invoice jadi chunk terpisah, tidak membebani
    // bundle awal admin.
    const { downloadInvoice } = await import('../../utils/invoice.js')
    await downloadInvoice(order)
  } catch (err) {
    error.value = err?.message || 'Gagal membuat invoice. Coba lagi.'
  } finally {
    invoiceBusyId.value = null
  }
}

function formatDateOnly(iso) {
  return new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
}
function formatDate(iso) {
  return iso ? new Date(iso).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''
}
</script>

<style scoped>
.admin-input {
  width: 100%;
  min-height: 44px;
  border-radius: 12px;
  border: 1px solid #3f3f46;
  background: #18181b;
  padding: 10px 12px;
  font-size: 14px;
  color: #fff;
  outline: none;
}
.admin-input:focus { border-color: rgba(16, 185, 129, 0.7); }
</style>
