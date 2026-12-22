<template>
  <div class="mx-auto w-full max-w-6xl p-4 md:p-8">
    <div class="mb-6">
      <h1 class="text-xl font-bold tracking-tight text-white">Dashboard</h1>
      <p class="mt-1 text-sm text-zinc-500">Operasional Wahyu Bandung Tour hari ini.</p>
    </div>

    <p v-if="error" role="alert" class="mb-4 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-400">{{ error }}</p>

    <!-- Kartu ringkasan -->
    <div class="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <template v-if="stats">
        <RouterLink
          v-for="card in statCards" :key="card.label" :to="card.to"
          class="rounded-2xl border border-zinc-800/80 bg-zinc-900 p-4 transition hover:border-zinc-700 md:p-5"
        >
          <div class="mb-2 text-xs font-medium text-zinc-500">{{ card.label }}</div>
          <div class="break-words text-xl font-bold tracking-tight md:text-2xl" :class="card.color">{{ card.value }}</div>
          <div class="mt-1 text-[11px] text-zinc-600">{{ card.sub }}</div>
        </RouterLink>
      </template>
      <template v-else>
        <div v-for="n in 4" :key="n" class="h-28 animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900"></div>
      </template>
    </div>

    <!-- Tren 30 hari -->
    <section class="mb-6 rounded-2xl border border-zinc-800/80 bg-zinc-900 p-4 md:p-6" aria-labelledby="trend-title">
      <div class="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="trend-title" class="text-sm font-semibold text-white">Tren Pesanan 30 Hari</h2>
        <span class="text-xs text-zinc-500">{{ trendTotal }} pesanan masuk</span>
      </div>
      <div v-if="stats && trendTotal" class="flex h-32 items-end gap-[3px]" role="img" :aria-label="`Grafik batang pesanan 30 hari, total ${trendTotal} pesanan`">
        <div
          v-for="day in stats.trend30Days" :key="day.date"
          class="group relative flex-1 rounded-t bg-emerald-500/70 transition hover:bg-emerald-400"
          :style="{ height: `${Math.max(3, (day.count / trendMax) * 100)}%` }"
          :title="`${formatDay(day.date)}: ${day.count} pesanan`"
        ></div>
      </div>
      <p v-else class="py-8 text-center text-sm text-zinc-600">Belum ada pesanan dalam 30 hari terakhir.</p>
      <div v-if="stats" class="mt-2 flex justify-between text-[11px] text-zinc-600">
        <span>{{ formatDay(stats.trend30Days[0]?.date) }}</span>
        <span>Hari ini</span>
      </div>
    </section>

    <div class="grid gap-6 lg:grid-cols-2">
      <!-- Keberangkatan terdekat -->
      <section class="rounded-2xl border border-zinc-800/80 bg-zinc-900" aria-labelledby="dep-title">
        <div class="flex items-center justify-between border-b border-zinc-800/60 px-5 py-4">
          <h2 id="dep-title" class="text-sm font-semibold text-white">Keberangkatan 7 Hari</h2>
          <RouterLink to="/admin/panel/packages" class="text-xs font-medium text-emerald-500 hover:text-emerald-400">Kelola jadwal</RouterLink>
        </div>
        <div v-if="loading" class="space-y-3 p-5">
          <div v-for="n in 3" :key="n" class="h-12 animate-pulse rounded-xl bg-zinc-800"></div>
        </div>
        <p v-else-if="!upcoming.length" class="px-5 py-10 text-center text-sm text-zinc-600">
          Belum ada jadwal keberangkatan 7 hari ke depan. Tambahkan dari menu Paket.
        </p>
        <ul v-else class="divide-y divide-zinc-800/50">
          <li v-for="dep in upcoming" :key="dep._id" class="flex items-center gap-3 px-5 py-3.5">
            <div class="min-w-0 flex-1">
              <div class="truncate text-sm font-medium text-zinc-100">{{ packageTitle(dep.packageSlug) }}</div>
              <div class="text-xs text-zinc-500">{{ formatDay(dep.date) }}<span v-if="dep.note"> · {{ dep.note }}</span></div>
            </div>
            <span
              class="shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-semibold"
              :class="dep.remaining === 0 ? 'border-red-500/20 bg-red-500/10 text-red-400' : dep.remaining <= 3 ? 'border-amber-500/20 bg-amber-500/10 text-amber-400' : 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400'"
            >{{ dep.booked }}/{{ dep.quota }} · sisa {{ dep.remaining }}</span>
          </li>
        </ul>
      </section>

      <!-- Paket terlaris -->
      <section class="rounded-2xl border border-zinc-800/80 bg-zinc-900" aria-labelledby="top-title">
        <div class="border-b border-zinc-800/60 px-5 py-4">
          <h2 id="top-title" class="text-sm font-semibold text-white">Paket Terlaris</h2>
        </div>
        <p v-if="stats && !stats.topPackages.length" class="px-5 py-10 text-center text-sm text-zinc-600">Belum ada penjualan tercatat.</p>
        <ol v-else-if="stats" class="divide-y divide-zinc-800/50">
          <li v-for="(pkg, i) in stats.topPackages" :key="pkg.slug || pkg.title" class="flex items-center gap-3 px-5 py-3.5">
            <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-xs font-bold text-zinc-300">{{ i + 1 }}</span>
            <div class="min-w-0 flex-1">
              <div class="truncate text-sm font-medium text-zinc-100">{{ pkg.title }}</div>
              <div class="text-xs text-zinc-500">{{ pkg.orders }} pesanan · {{ pkg.pax }} peserta</div>
            </div>
            <span class="shrink-0 text-right">
              <div class="text-sm font-semibold text-emerald-400">{{ regionStore.formatPrice(pkg.revenue) }}</div>
              <div class="text-[10px] text-zinc-600">{{ regionStore.formatDualPrice(pkg.revenue) }}</div>
            </span>
          </li>
        </ol>
      </section>
    </div>

    <!-- Pesanan terbaru -->
    <section class="mt-6 rounded-2xl border border-zinc-800/80 bg-zinc-900" aria-labelledby="recent-title">
      <div class="flex items-center justify-between border-b border-zinc-800/60 px-5 py-4">
        <h2 id="recent-title" class="text-sm font-semibold text-white">Pesanan Terbaru</h2>
        <RouterLink to="/admin/panel/orders" class="text-xs font-medium text-emerald-500 hover:text-emerald-400">Lihat semua →</RouterLink>
      </div>
      <div v-if="loading" class="space-y-3 p-5">
        <div v-for="n in 3" :key="n" class="h-12 animate-pulse rounded-xl bg-zinc-800"></div>
      </div>
      <p v-else-if="!recentOrders.length" class="px-5 py-12 text-center text-sm text-zinc-600">Belum ada pesanan masuk.</p>
      <ul v-else class="divide-y divide-zinc-800/50">
        <li v-for="order in recentOrders" :key="order._id || order.id" class="flex flex-wrap items-center gap-3 px-5 py-3.5">
          <div class="min-w-0 flex-1">
            <div class="truncate text-sm font-medium text-zinc-100">
              {{ order.customerName }}
              <span class="ml-1 font-mono text-[11px] text-zinc-500">{{ order.bookingCode || '' }}</span>
            </div>
            <div class="truncate text-xs text-zinc-500">
              {{ (order.items || []).map(i => i.title).join(', ') }}
              <span v-if="order.departureDate"> · {{ formatDay(String(order.departureDate).slice(0, 10)) }}</span>
            </div>
          </div>
          <span class="text-sm font-semibold text-emerald-400">{{ regionStore.formatPrice(order.totalPrice) }}</span>
          <span :class="statusClass(order.status)" class="inline-flex items-center rounded-lg border px-2.5 py-1 text-[11px] font-medium">
            {{ statusLabel(order.status) }}
          </span>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useAdminStore } from '@/stores/admin'
import { formatIDR } from '@/utils/format.js'
import { apiUrl, apiFetch } from '@/utils/api.js'
import { statusLabel, statusClass } from '@/utils/adminOrders.js'

const admin = useAdminStore()
const regionStore = useRegionStore()
const stats = ref(null)
const recentOrders = ref([])
const packages = ref([])
const loading = ref(true)
const error = ref('')

const upcoming = computed(() => stats.value?.upcomingDepartures || [])
const trendTotal = computed(() => (stats.value?.trend30Days || []).reduce((s, d) => s + d.count, 0))
const trendMax = computed(() => Math.max(1, ...(stats.value?.trend30Days || []).map(d => d.count)))

const statCards = computed(() => stats.value ? [
  { label: 'Pesanan Hari Ini', value: stats.value.ordersToday, color: 'text-white', sub: `${stats.value.pendingOrders} menunggu tindak lanjut`, to: '/admin/panel/orders' },
  { label: 'Berangkat 7 Hari', value: stats.value.departuresNext7Days, color: 'text-sky-400', sub: 'jadwal keberangkatan', to: '/admin/panel/packages' },
  { label: 'Pendapatan Bulan Ini', value: regionStore.formatPrice(stats.value.revenueThisMonth), color: 'text-emerald-400', sub: regionStore.formatDualPrice(stats.value.revenueThisMonth), to: '/admin/panel/orders' },
  { label: 'Review Menunggu', value: stats.value.pendingReviews, color: stats.value.pendingReviews ? 'text-amber-400' : 'text-white', sub: 'perlu moderasi', to: '/admin/panel/reviews' },
] : [])

function packageTitle(slug) {
  return packages.value.find(p => p.slug === slug)?.title || slug
}
function formatDay(key) {
  if (!key) return ''
  return new Date(`${key}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
}

onMounted(async () => {
  try {
    const headers = admin.authHeaders()
    const [sRes, oRes, pRes] = await Promise.all([
      apiFetch(apiUrl('/api/admin/stats'), { headers }),
      apiFetch(apiUrl('/api/orders?sort=newest'), { headers }),
      apiFetch(apiUrl('/api/admin/packages'), { headers }),
    ])
    if (!sRes.ok) throw new Error('Gagal memuat statistik')
    stats.value = await sRes.json()
    if (oRes.ok) recentOrders.value = (await oRes.json()).slice(0, 5)
    if (pRes.ok) packages.value = await pRes.json()
  } catch (err) {
    error.value = err.message
  } finally {
    loading.value = false
  }
})
</script>
