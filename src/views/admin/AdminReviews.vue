<template>
  <div class="mx-auto w-full max-w-6xl p-4 md:p-8">
    <div class="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-xl font-bold text-white">Review / Testimoni</h1>
        <p class="mt-1 text-sm text-zinc-500">
          Ulasan publik masuk sebagai antre moderasi. Hanya yang disetujui yang tampil di website.
        </p>
      </div>
      <div class="flex gap-2">
        <button
          v-for="f in filters" :key="f.value" type="button"
          class="min-h-[44px] rounded-xl px-4 py-2 text-sm font-medium transition"
          :class="activeFilter === f.value ? 'bg-emerald-500 text-white' : 'bg-zinc-800 text-zinc-400 hover:text-white'"
          @click="activeFilter = f.value"
        >{{ f.label }} ({{ countFor(f.value) }})</button>
      </div>
    </div>

    <p v-if="loading" class="text-sm text-zinc-500">Memuat ulasan…</p>
    <p v-else-if="error" role="alert" class="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-400">{{ error }}</p>
    <p v-else-if="!filtered.length" class="rounded-2xl border border-zinc-800 px-5 py-10 text-center text-sm text-zinc-500">
      Tidak ada ulasan pada filter ini.
    </p>

    <div v-else class="space-y-3">
      <article
        v-for="review in filtered" :key="review._id"
        class="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5"
      >
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span class="text-amber-400" :aria-label="`Rating ${review.rating} dari 5`">
              <span aria-hidden="true">{{ '★'.repeat(review.rating) }}<span class="text-zinc-700">{{ '★'.repeat(5 - review.rating) }}</span></span>
            </span>
            <strong class="ml-2 text-white">{{ review.name }}</strong>
            <span v-if="review.city" class="text-sm text-zinc-500"> · {{ review.city }}</span>
            <span class="ml-2 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
              :class="review.approved ? 'bg-emerald-500/10 text-emerald-400' : 'bg-yellow-500/10 text-yellow-400'">
              {{ review.approved ? 'Terbit' : 'Menunggu moderasi' }}
            </span>
          </div>
          <span class="text-xs text-zinc-600">{{ formatDate(review.createdAt) }}</span>
        </div>
        <p class="mt-2 text-sm leading-relaxed text-zinc-300">{{ review.text }}</p>
        <p class="mt-2 text-xs text-zinc-600">
          Paket: {{ review.packageSlug || '(umum)' }}
        </p>
        <div class="mt-4 flex flex-wrap gap-2">
          <button
            v-if="!review.approved" type="button"
            class="min-h-[44px] rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-400"
            @click="setApproved(review, true)"
          >✓ Setujui &amp; Terbitkan</button>
          <button
            v-else type="button"
            class="min-h-[44px] rounded-xl bg-zinc-800 px-4 py-2 text-sm font-medium text-zinc-300 transition hover:bg-zinc-700"
            @click="setApproved(review, false)"
          >Sembunyikan</button>
          <button
            type="button"
            class="min-h-[44px] rounded-xl bg-zinc-800 px-4 py-2 text-sm font-medium text-red-400 transition hover:bg-red-500/10"
            @click="deleteReview(review)"
          >Hapus</button>
        </div>
      </article>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useAdminStore } from '@/stores/admin'
import { apiUrl, apiFetch } from '@/utils/api.js'

const admin = useAdminStore()
const reviews = ref([])
const loading = ref(true)
const error = ref('')
const activeFilter = ref('pending')
const filters = [
  { label: 'Menunggu', value: 'pending' },
  { label: 'Terbit', value: 'approved' },
  { label: 'Semua', value: 'all' },
]

const filtered = computed(() => {
  if (activeFilter.value === 'pending') return reviews.value.filter(r => !r.approved)
  if (activeFilter.value === 'approved') return reviews.value.filter(r => r.approved)
  return reviews.value
})
function countFor(value) {
  if (value === 'pending') return reviews.value.filter(r => !r.approved).length
  if (value === 'approved') return reviews.value.filter(r => r.approved).length
  return reviews.value.length
}

onMounted(fetchReviews)
async function fetchReviews() {
  loading.value = true
  error.value = ''
  try {
    const res = await apiFetch(apiUrl('/api/admin/reviews'), { headers: admin.authHeaders() })
    if (!res.ok) throw new Error('Gagal memuat ulasan')
    reviews.value = await res.json()
  } catch (err) {
    error.value = err.message
  } finally {
    loading.value = false
  }
}

async function setApproved(review, approved) {
  const res = await apiFetch(apiUrl(`/api/admin/reviews/${review._id}`), {
    method: 'PATCH',
    headers: admin.authHeaders(),
    body: JSON.stringify({ approved }),
  })
  if (res.ok) {
    const updated = await res.json()
    const idx = reviews.value.findIndex(r => r._id === review._id)
    if (idx !== -1) reviews.value[idx] = updated
  }
}

async function deleteReview(review) {
  if (!confirm(`Hapus ulasan dari ${review.name}?`)) return
  const res = await apiFetch(apiUrl(`/api/admin/reviews/${review._id}`), {
    method: 'DELETE',
    headers: admin.authHeaders(),
  })
  if (res.ok) reviews.value = reviews.value.filter(r => r._id !== review._id)
}

function formatDate(iso) {
  return iso ? new Date(iso).toLocaleString('id-ID', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  }) : ''
}
</script>
