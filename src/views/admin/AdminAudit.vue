<template>
  <div class="mx-auto w-full max-w-6xl p-4 md:p-8">
    <div class="mb-6">
      <h1 class="text-xl font-bold tracking-tight text-white">Audit Log</h1>
      <p class="mt-1 text-sm text-zinc-500">Catatan aktivitas admin terbaru: siapa melakukan apa, dan kapan.</p>
    </div>

    <div v-if="!admin.isOwner" class="rounded-2xl border border-zinc-800 bg-zinc-900 py-16 text-center">
      <p class="text-sm text-zinc-400">Halaman ini khusus owner.</p>
      <p class="mt-1 text-xs text-zinc-600">Anda login sebagai {{ admin.displayName }} ({{ admin.roleLabel }}).</p>
    </div>

    <template v-else>
      <section class="mb-4 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4" aria-label="Filter audit log">
        <div class="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
          <label class="block">
            <span class="mb-1 block text-xs font-medium text-zinc-400">Filter aksi</span>
            <select v-model="actionFilter" class="admin-input" @change="fetchLogs">
              <option value="">Semua aksi</option>
              <option v-for="action in knownActions" :key="action" :value="action">
                {{ actionLabel(action) }} ({{ action }})
              </option>
            </select>
          </label>
          <label class="block">
            <span class="mb-1 block text-xs font-medium text-zinc-400">Jumlah tampil</span>
            <select v-model.number="limit" class="admin-input" @change="fetchLogs">
              <option :value="50">50 terbaru</option>
              <option :value="100">100 terbaru</option>
              <option :value="200">200 terbaru</option>
            </select>
          </label>
          <div class="flex items-end">
            <button
              type="button" :disabled="loading"
              class="min-h-[44px] w-full rounded-xl bg-zinc-800 px-4 py-2.5 text-sm font-medium text-zinc-200 transition hover:bg-zinc-700 disabled:opacity-50 sm:w-auto"
              @click="fetchLogs"
            >{{ loading ? 'Memuat…' : 'Muat Ulang' }}</button>
          </div>
        </div>
        <p class="mt-3 text-sm text-zinc-400" aria-live="polite">
          <strong class="text-white">{{ logs.length }}</strong> catatan
          <span v-if="actionFilter">untuk aksi <span class="font-mono text-zinc-300">{{ actionFilter }}</span></span>
        </p>
      </section>

      <p v-if="error" role="alert" class="mb-4 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-400">{{ error }}</p>

      <div v-if="loading && !logs.length" class="space-y-3">
        <div v-for="n in 4" :key="n" class="h-20 animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900"></div>
      </div>
      <div v-else-if="!logs.length" class="rounded-2xl border border-zinc-800 bg-zinc-900 py-16 text-center">
        <p class="text-sm text-zinc-500">
          {{ actionFilter ? 'Tidak ada catatan untuk aksi ini.' : 'Belum ada catatan aktivitas.' }}
        </p>
      </div>

      <div v-else class="space-y-3">
        <article
          v-for="(log, i) in logs" :key="log._id || log.id || `${log.createdAt}-${i}`"
          class="rounded-2xl border border-zinc-800/80 bg-zinc-900 p-4 transition hover:border-zinc-700 md:p-5"
        >
          <div class="flex flex-wrap items-start gap-3">
            <span class="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-sm font-bold uppercase text-emerald-400" aria-hidden="true">
              {{ (log.actor || '?').charAt(0) }}
            </span>
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="font-semibold text-white">{{ log.actor || '(tidak diketahui)' }}</span>
                <span
                  v-if="log.role"
                  class="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                  :class="log.role === 'owner' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-sky-500/10 text-sky-400'"
                >{{ log.role === 'owner' ? 'Owner' : 'Staff' }}</span>
                <span class="rounded-md border border-zinc-700 bg-zinc-800 px-2 py-0.5 text-[11px] font-medium text-zinc-200">
                  {{ actionLabel(log.action) }}
                </span>
                <span v-if="log.action" class="font-mono text-[11px] text-zinc-600">{{ log.action }}</span>
              </div>
              <p v-if="log.summary" class="mt-1.5 text-sm leading-relaxed text-zinc-300">{{ log.summary }}</p>
              <p class="mt-1 text-xs text-zinc-500">
                <span v-if="log.entity">
                  {{ entityLabel(log.entity) }}<span v-if="log.entityId"> · <span class="font-mono">{{ log.entityId }}</span></span>
                  <span class="text-zinc-700"> — </span>
                </span>
                <time :datetime="log.createdAt">{{ formatDateTime(log.createdAt) }}</time>
              </p>
            </div>
          </div>
        </article>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useAdminStore } from '@/stores/admin'
import { apiUrl, apiFetch } from '@/utils/api.js'

const admin = useAdminStore()
const logs = ref([])
const loading = ref(true)
const error = ref('')
const actionFilter = ref('')
const limit = ref(100)
// Aksi yang pernah terlihat; dipertahankan agar opsi filter tidak hilang
// setelah daftar difilter ke satu aksi.
const knownActions = ref([])

onMounted(() => {
  if (admin.isOwner) fetchLogs()
  else loading.value = false
})

async function fetchLogs() {
  loading.value = true
  error.value = ''
  try {
    const qs = new URLSearchParams({ limit: String(limit.value) })
    if (actionFilter.value) qs.set('action', actionFilter.value)
    const res = await apiFetch(apiUrl(`/api/admin/audit?${qs}`), { headers: admin.authHeaders() })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(
        res.status === 403
          ? (data.error || data.message || 'Audit log khusus owner.')
          : (data.error || data.message || 'Gagal memuat audit log'),
      )
    }
    // Kontrak API: array langsung atau { logs: [...] } — tangani dua-duanya.
    let rows = Array.isArray(data) ? data : (data.logs || [])
    // Jaga-jaga bila backend mengabaikan query action: saring juga di client.
    if (actionFilter.value) rows = rows.filter(l => l.action === actionFilter.value)
    logs.value = rows
    const seen = new Set(knownActions.value)
    for (const log of rows) if (log.action) seen.add(log.action)
    if (actionFilter.value) seen.add(actionFilter.value)
    knownActions.value = [...seen].sort()
  } catch (err) {
    error.value = err.message
  } finally {
    loading.value = false
  }
}

// "promo.create" / "order_status_update" -> "Promo Create" / "Order Status Update"
function actionLabel(action) {
  if (!action) return 'Aktivitas'
  return String(action)
    .replace(/[._-]+/g, ' ')
    .trim()
    .replace(/\b\w/g, c => c.toUpperCase())
}
function entityLabel(entity) {
  const labels = {
    promo: 'Promo', promos: 'Promo',
    user: 'Pengguna', users: 'Pengguna', adminUser: 'Pengguna',
    order: 'Pesanan', orders: 'Pesanan',
    package: 'Paket', packages: 'Paket',
    blog: 'Blog', blogs: 'Blog',
    review: 'Review', reviews: 'Review',
    departure: 'Jadwal keberangkatan', departures: 'Jadwal keberangkatan',
  }
  return labels[entity] || actionLabel(entity)
}
function formatDateTime(iso) {
  if (!iso) return '-'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '-'
  return d.toLocaleString('id-ID', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  })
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
  color-scheme: dark;
}
.admin-input:focus { border-color: rgba(16, 185, 129, 0.7); }
</style>
