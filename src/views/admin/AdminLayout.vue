<template>
  <div class="min-h-screen bg-[#0f0f0f] md:flex">
    <!-- SIDEBAR (desktop) -->
    <aside class="sticky top-0 hidden h-screen w-60 flex-shrink-0 flex-col border-r border-zinc-800/60 md:flex">
      <div class="flex h-16 items-center gap-3 border-b border-zinc-800/60 px-5">
        <div class="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-emerald-500">
          <svg class="h-3.5 w-3.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064" />
          </svg>
        </div>
        <div>
          <div class="text-sm font-semibold leading-none text-white">WBTour</div>
          <div class="mt-0.5 text-[10px] text-zinc-500">Admin Panel</div>
        </div>
      </div>

      <nav class="flex-1 space-y-0.5 px-3 py-4" aria-label="Navigasi admin">
        <RouterLink
          v-for="item in navItems" :key="item.to" :to="item.to"
          class="flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition"
          :class="route.name === item.name ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-100'"
        >
          <span aria-hidden="true">{{ item.icon }}</span>
          <span class="font-medium">{{ item.label }}</span>
          <span
            v-if="badgeFor(item.name)"
            class="ml-auto min-w-5 rounded-full bg-red-500 px-1.5 py-0.5 text-center text-[11px] font-bold text-white"
            :aria-label="`${badgeFor(item.name)} belum dilihat`"
          >{{ badgeFor(item.name) }}</span>
          <span v-else-if="route.name === item.name" class="ml-auto h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
        </RouterLink>
      </nav>

      <div class="space-y-0.5 border-t border-zinc-800/60 px-3 py-4">
        <div class="mb-2 flex items-center gap-3 rounded-xl bg-zinc-900 px-3 py-2.5">
          <span class="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-xs font-bold uppercase text-emerald-400" aria-hidden="true">{{ initial }}</span>
          <span class="min-w-0">
            <span class="block truncate text-sm font-medium text-white">{{ admin.displayName }}</span>
            <span class="block text-[11px] text-zinc-500">{{ admin.roleLabel }}</span>
          </span>
        </div>
        <a href="/" target="_blank" rel="noopener" class="flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-zinc-400 transition hover:bg-zinc-800/50 hover:text-zinc-100">
          <span aria-hidden="true">◎</span><span class="font-medium">Lihat Website</span>
        </a>
        <button type="button" class="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-zinc-400 transition hover:bg-red-500/5 hover:text-red-400" @click="handleLogout">
          <span aria-hidden="true">↩</span><span class="font-medium">Keluar</span>
        </button>
      </div>
    </aside>

    <!-- KONTEN -->
    <div class="flex min-w-0 flex-1 flex-col">
      <!-- Top bar mobile -->
      <header class="sticky top-0 z-40 flex h-14 items-center gap-3 border-b border-zinc-800/60 bg-[#0f0f0f]/95 px-4 backdrop-blur md:hidden">
        <div class="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500 text-xs font-bold text-white" aria-hidden="true">WB</div>
        <div class="min-w-0 flex-1">
          <div class="truncate text-sm font-semibold text-white">{{ currentPageLabel }}</div>
          <div class="truncate text-[11px] text-zinc-500">{{ admin.displayName }} · {{ admin.roleLabel }}</div>
        </div>
        <a href="/" target="_blank" rel="noopener" aria-label="Lihat website" class="flex h-11 w-11 items-center justify-center rounded-xl text-zinc-300 hover:bg-zinc-800">◎</a>
        <button type="button" aria-label="Keluar" class="flex h-11 w-11 items-center justify-center rounded-xl text-zinc-300 hover:bg-zinc-800" @click="handleLogout">↩</button>
      </header>

      <!-- Top bar desktop -->
      <header class="hidden h-16 flex-shrink-0 items-center justify-between border-b border-zinc-800/60 px-8 md:flex">
        <div class="flex items-center gap-2 text-sm">
          <span class="text-zinc-500">Admin</span>
          <span class="text-zinc-700">/</span>
          <span class="font-medium text-zinc-200">{{ currentPageLabel }}</span>
        </div>
        <div class="flex items-center gap-2 text-sm">
          <span class="font-medium text-zinc-200">{{ admin.displayName }}</span>
          <span
            class="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
            :class="admin.isOwner ? 'bg-emerald-500/10 text-emerald-400' : 'bg-sky-500/10 text-sky-400'"
          >{{ admin.roleLabel }}</span>
        </div>
      </header>

      <main class="flex-1 pb-24 md:pb-0">
        <RouterView />
      </main>
    </div>

    <!-- Bottom navigation admin (mobile): 4 menu utama + "Lainnya" agar
         6 menu staff / 8 menu owner tetap muat dan target sentuh besar. -->
    <div
      v-if="showMore"
      class="fixed inset-0 z-40 bg-black/60 md:hidden"
      aria-hidden="true"
      @click="showMore = false"
    ></div>
    <div class="fixed inset-x-0 bottom-0 z-50 md:hidden">
      <nav
        v-if="showMore"
        class="mx-3 mb-2 grid grid-cols-2 gap-2 rounded-2xl border border-zinc-800 bg-[#161616] p-2 shadow-2xl"
        aria-label="Menu admin lainnya"
      >
        <RouterLink
          v-for="item in overflowItems" :key="item.to" :to="item.to"
          class="relative flex min-h-[52px] items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium"
          :class="route.name === item.name ? 'bg-zinc-800 text-emerald-400' : 'text-zinc-300 hover:bg-zinc-800/60'"
          :aria-current="route.name === item.name ? 'page' : undefined"
          @click="showMore = false"
        >
          <span class="text-base leading-none" aria-hidden="true">{{ item.icon }}</span>
          <span>{{ item.label }}</span>
          <span
            v-if="badgeFor(item.name)"
            class="ml-auto min-w-5 rounded-full bg-red-500 px-1.5 py-0.5 text-center text-[11px] font-bold text-white"
          >{{ badgeFor(item.name) }}</span>
        </RouterLink>
      </nav>
      <nav
        class="grid grid-cols-5 border-t border-zinc-800 bg-[#111]/97 pb-[env(safe-area-inset-bottom)] backdrop-blur"
        aria-label="Navigasi admin mobile"
      >
        <RouterLink
          v-for="item in primaryItems" :key="item.to" :to="item.to"
          class="relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 py-2 text-[11px] font-medium"
          :class="route.name === item.name ? 'text-emerald-400' : 'text-zinc-400'"
          :aria-current="route.name === item.name ? 'page' : undefined"
          @click="showMore = false"
        >
          <span class="text-base leading-none" aria-hidden="true">{{ item.icon }}</span>
          <span>{{ item.shortLabel }}</span>
          <span
            v-if="badgeFor(item.name)"
            class="absolute right-[calc(50%-20px)] top-1.5 min-w-5 rounded-full bg-red-500 px-1 py-px text-center text-[10px] font-bold text-white"
          >{{ badgeFor(item.name) }}</span>
        </RouterLink>
        <button
          type="button"
          class="relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 py-2 text-[11px] font-medium"
          :class="showMore || overflowActive ? 'text-emerald-400' : 'text-zinc-400'"
          :aria-expanded="showMore"
          aria-label="Menu admin lainnya"
          @click="showMore = !showMore"
        >
          <span class="text-base leading-none" aria-hidden="true">•••</span>
          <span>Lainnya</span>
          <span
            v-if="overflowBadge"
            class="absolute right-[calc(50%-20px)] top-1.5 min-w-5 rounded-full bg-red-500 px-1 py-px text-center text-[10px] font-bold text-white"
          >{{ overflowBadge }}</span>
        </button>
      </nav>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAdminStore } from '@/stores/admin'
import { apiUrl, apiFetch } from '@/utils/api.js'

const router = useRouter()
const route = useRoute()
const admin = useAdminStore()

// Fase 5: Promo tampil untuk semua login (staff hanya melihat), sedangkan
// Pengguna & Audit khusus owner. Backend tetap menegakkan aturan ini (403).
const allNavItems = [
  { to: '/admin/panel/dashboard', name: 'admin-dashboard', icon: '▦', label: 'Dashboard', shortLabel: 'Dashboard' },
  { to: '/admin/panel/orders', name: 'admin-orders', icon: '☰', label: 'Pesanan', shortLabel: 'Pesanan' },
  { to: '/admin/panel/packages', name: 'admin-packages', icon: '⌖', label: 'Paket Wisata', shortLabel: 'Paket' },
  { to: '/admin/panel/blog', name: 'admin-blog', icon: '✎', label: 'Blog', shortLabel: 'Blog' },
  { to: '/admin/panel/reviews', name: 'admin-reviews', icon: '★', label: 'Review', shortLabel: 'Review' },
  { to: '/admin/panel/promos', name: 'admin-promos', icon: '%', label: 'Promo', shortLabel: 'Promo' },
  { to: '/admin/panel/users', name: 'admin-users', icon: '☺', label: 'Pengguna', shortLabel: 'Pengguna', ownerOnly: true },
  { to: '/admin/panel/audit', name: 'admin-audit', icon: '≣', label: 'Audit Log', shortLabel: 'Audit', ownerOnly: true },
]
const navItems = computed(() => allNavItems.filter(i => !i.ownerOnly || admin.isOwner))
// Bottom nav mobile: 4 menu pertama selalu tampil, sisanya di sheet Lainnya.
const primaryItems = computed(() => navItems.value.slice(0, 4))
const overflowItems = computed(() => navItems.value.slice(4))
const overflowActive = computed(() => overflowItems.value.some(i => i.name === route.name))
const showMore = ref(false)

const initial = computed(() => (admin.displayName || 'a').charAt(0))
const currentPageLabel = computed(() =>
  allNavItems.find(i => i.name === route.name)?.label || 'Admin',
)

// Badge: pesanan pending yang masuk setelah terakhir halaman Pesanan dibuka,
// dan review yang menunggu moderasi.
const unseenOrders = ref(0)
const pendingReviews = ref(0)
function badgeFor(name) {
  if (name === 'admin-orders') return unseenOrders.value
  if (name === 'admin-reviews') return pendingReviews.value
  return 0
}
const overflowBadge = computed(() =>
  overflowItems.value.reduce((sum, i) => sum + badgeFor(i.name), 0),
)

async function refreshBadges() {
  try {
    const since = localStorage.getItem('admin_orders_last_seen') || ''
    const qs = since ? `?since=${encodeURIComponent(since)}` : ''
    const res = await apiFetch(apiUrl(`/api/admin/stats${qs}`), { headers: admin.authHeaders() })
    if (!res.ok) return
    const stats = await res.json()
    unseenOrders.value = route.name === 'admin-orders' ? 0 : (stats.unseenPendingOrders || 0)
    pendingReviews.value = stats.pendingReviews || 0
  } catch { /* badge gagal dimuat tidak menghalangi admin */ }
}

watch(() => route.name, (name) => {
  showMore.value = false
  if (name === 'admin-orders') {
    localStorage.setItem('admin_orders_last_seen', new Date().toISOString())
    unseenOrders.value = 0
  }
  refreshBadges()
})
onMounted(refreshBadges)

function handleLogout() {
  admin.logout()
  router.push({ name: 'admin-login' })
}
</script>
