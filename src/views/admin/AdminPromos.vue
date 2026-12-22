<template>
  <div class="mx-auto w-full max-w-6xl p-4 md:p-8">
    <div class="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 class="text-xl font-bold tracking-tight text-white">Promo</h1>
        <p class="mt-1 text-sm text-zinc-500">Kode diskon yang bisa dipakai pelanggan saat booking.</p>
      </div>
      <button
        v-if="admin.isOwner && !formOpen"
        type="button"
        class="min-h-[44px] rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-400"
        @click="openCreate"
      >+ Buat Promo</button>
    </div>

    <p v-if="!admin.isOwner" class="mb-4 rounded-xl border border-sky-500/20 bg-sky-500/10 px-4 py-3 text-sm text-sky-300">
      Anda login sebagai staff: daftar promo hanya bisa dilihat. Membuat, mengubah, atau menghapus promo khusus owner.
    </p>
    <p v-if="error" role="alert" class="mb-4 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-400">{{ error }}</p>
    <p v-if="success" role="status" class="mb-4 rounded-xl bg-emerald-500/10 px-4 py-3 text-sm text-emerald-400">{{ success }}</p>

    <!-- Form buat / ubah (owner) -->
    <form
      v-if="admin.isOwner && formOpen"
      class="mb-6 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 md:p-5"
      @submit.prevent="savePromo"
    >
      <h2 class="mb-4 text-base font-semibold text-white">{{ editingId ? 'Ubah Promo' : 'Buat Promo Baru' }}</h2>
      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label class="block">
          <span class="mb-1 block text-xs font-medium text-zinc-400">Kode promo *</span>
          <input
            v-model="form.code" type="text" required maxlength="32" placeholder="mis. LIBURAN10"
            autocapitalize="characters" spellcheck="false" class="admin-input uppercase"
          />
          <span class="mt-1 block text-[11px] text-zinc-600">Huruf, angka, strip, garis bawah. Otomatis huruf besar.</span>
        </label>
        <label class="block">
          <span class="mb-1 block text-xs font-medium text-zinc-400">Tipe diskon *</span>
          <select v-model="form.type" class="admin-input">
            <option value="percent">Persen (%)</option>
            <option value="fixed">Nominal tetap (Rp)</option>
          </select>
        </label>
        <label class="block">
          <span class="mb-1 block text-xs font-medium text-zinc-400">
            Nilai diskon {{ form.type === 'percent' ? '(%)' : '(Rp)' }} *
          </span>
          <input
            v-model.number="form.value" type="number" required min="1"
            :max="form.type === 'percent' ? 100 : undefined" step="1"
            :placeholder="form.type === 'percent' ? 'mis. 10' : 'mis. 100000'" class="admin-input"
          />
        </label>
        <label v-if="form.type === 'percent'" class="block">
          <span class="mb-1 block text-xs font-medium text-zinc-400">Maks. diskon (Rp)</span>
          <input v-model.number="form.maxDiscount" type="number" min="0" step="1000" placeholder="Kosong = tanpa batas" class="admin-input" />
        </label>
        <label class="block">
          <span class="mb-1 block text-xs font-medium text-zinc-400">Min. belanja (Rp)</span>
          <input v-model.number="form.minSpend" type="number" min="0" step="1000" placeholder="0 = tanpa minimum" class="admin-input" />
        </label>
        <label class="block">
          <span class="mb-1 block text-xs font-medium text-zinc-400">Kuota pemakaian</span>
          <input v-model.number="form.quota" type="number" min="0" step="1" placeholder="Kosong = tanpa batas" class="admin-input" />
          <span v-if="editingId" class="mt-1 block text-[11px] text-zinc-600">Sudah terpakai: {{ form.usedCount || 0 }}×</span>
        </label>
        <label class="block">
          <span class="mb-1 block text-xs font-medium text-zinc-400">Berlaku mulai</span>
          <input v-model="form.startsAt" type="datetime-local" class="admin-input" />
        </label>
        <label class="block">
          <span class="mb-1 block text-xs font-medium text-zinc-400">Berlaku sampai</span>
          <input v-model="form.endsAt" type="datetime-local" class="admin-input" />
          <span class="mt-1 block text-[11px] text-zinc-600">Kosongkan bila tanpa batas waktu.</span>
        </label>
        <label class="flex min-h-[44px] items-center gap-3 self-end rounded-xl border border-zinc-800 bg-zinc-950/50 px-3 py-2">
          <input v-model="form.active" type="checkbox" class="h-5 w-5 accent-emerald-500" />
          <span class="text-sm text-zinc-300">Promo aktif</span>
        </label>
      </div>
      <p v-if="formError" role="alert" class="mt-3 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-400">{{ formError }}</p>
      <div class="mt-4 flex flex-wrap gap-2">
        <button type="submit" :disabled="saving" class="min-h-[44px] flex-1 rounded-xl bg-emerald-500 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-400 disabled:opacity-50 sm:flex-none">
          {{ saving ? 'Menyimpan…' : (editingId ? 'Simpan Perubahan' : 'Buat Promo') }}
        </button>
        <button type="button" class="min-h-[44px] rounded-xl border border-zinc-700 px-4 py-2.5 text-sm font-medium text-zinc-300" @click="closeForm">Batal</button>
      </div>
    </form>

    <div v-if="loading" class="space-y-3">
      <div v-for="n in 3" :key="n" class="h-28 animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900"></div>
    </div>
    <div v-else-if="!promos.length" class="rounded-2xl border border-zinc-800 bg-zinc-900 py-16 text-center">
      <p class="text-sm text-zinc-500">Belum ada promo.{{ admin.isOwner ? ' Buat promo pertama dengan tombol di atas.' : '' }}</p>
    </div>

    <div v-else class="grid gap-3 md:grid-cols-2">
      <article
        v-for="promo in promos" :key="promo._id || promo.id || promo.code"
        class="rounded-2xl border border-zinc-800/80 bg-zinc-900 p-4 transition hover:border-zinc-700 md:p-5"
      >
        <div class="flex flex-wrap items-start gap-3">
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <span class="rounded-lg border border-dashed border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 font-mono text-sm font-bold tracking-wide text-emerald-300">{{ promo.code }}</span>
              <span class="rounded-full px-2.5 py-0.5 text-[11px] font-semibold" :class="statusInfo(promo).cls">
                {{ statusInfo(promo).label }}
              </span>
            </div>
            <div class="mt-2 text-lg font-bold text-white">{{ discountLabel(promo) }}</div>
            <dl class="mt-2 space-y-1 text-xs text-zinc-500">
              <div v-if="promo.type === 'percent' && promo.maxDiscount">
                Maks. diskon <span class="text-zinc-300">{{ regionStore.formatPrice(promo.maxDiscount) }}</span>
              </div>
              <div>
                Min. belanja <span class="text-zinc-300">{{ promo.minSpend ? regionStore.formatPrice(promo.minSpend) : 'tanpa minimum' }}</span>
              </div>
              <div>
                Kuota terpakai
                <span class="text-zinc-300">{{ promo.usedCount || 0 }} / {{ promo.quota ? promo.quota : 'tanpa batas' }}</span>
                <span v-if="promo.quota" class="text-zinc-600"> (sisa {{ Math.max(0, promo.quota - (promo.usedCount || 0)) }})</span>
              </div>
              <div>Masa berlaku <span class="text-zinc-300">{{ periodLabel(promo) }}</span></div>
            </dl>
            <div v-if="promo.quota" class="mt-3 h-1.5 overflow-hidden rounded-full bg-zinc-800" aria-hidden="true">
              <div
                class="h-full rounded-full bg-emerald-500"
                :style="{ width: Math.min(100, ((promo.usedCount || 0) / promo.quota) * 100) + '%' }"
              ></div>
            </div>
          </div>
        </div>

        <div v-if="admin.isOwner" class="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            class="min-h-[44px] rounded-xl bg-zinc-800 px-4 py-2 text-sm font-medium text-zinc-200 transition hover:bg-zinc-700"
            @click="openEdit(promo)"
          >Ubah</button>
          <button
            type="button" :disabled="busyId === promoId(promo)"
            class="min-h-[44px] rounded-xl bg-zinc-800 px-4 py-2 text-sm font-medium text-zinc-200 transition hover:bg-zinc-700 disabled:opacity-50"
            @click="toggleActive(promo)"
          >{{ promo.active ? 'Nonaktifkan' : 'Aktifkan' }}</button>
          <button
            type="button" :disabled="busyId === promoId(promo)"
            class="min-h-[44px] rounded-xl bg-zinc-800 px-4 py-2 text-sm font-medium text-red-400 transition hover:bg-red-500/10 disabled:opacity-50"
            @click="deletePromo(promo)"
          >Hapus</button>
        </div>
      </article>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useAdminStore } from '@/stores/admin'
import { formatIDR } from '@/utils/format.js'
import { apiUrl, apiFetch } from '@/utils/api.js'

const admin = useAdminStore()
const regionStore = useRegionStore()
const promos = ref([])
const loading = ref(true)
const error = ref('')
const success = ref('')
const saving = ref(false)
const busyId = ref(null)
const formOpen = ref(false)
const editingId = ref(null)
const formError = ref('')
const form = ref(blankForm())

function blankForm() {
  return {
    code: '', type: 'percent', value: null, maxDiscount: null,
    minSpend: 0, quota: null, startsAt: '', endsAt: '', active: true, usedCount: 0,
  }
}
function promoId(promo) { return promo._id || promo.id }

onMounted(fetchPromos)

async function fetchPromos() {
  loading.value = true
  error.value = ''
  try {
    const res = await apiFetch(apiUrl('/api/admin/promos'), { headers: admin.authHeaders() })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.error || data.message || 'Gagal memuat promo')
    promos.value = Array.isArray(data) ? data : (data.promos || [])
  } catch (err) {
    error.value = err.message
  } finally {
    loading.value = false
  }
}

function openCreate() {
  editingId.value = null
  form.value = blankForm()
  formError.value = ''
  success.value = ''
  formOpen.value = true
}
function openEdit(promo) {
  editingId.value = promoId(promo)
  form.value = {
    code: promo.code || '',
    type: promo.type || 'percent',
    value: promo.value ?? null,
    maxDiscount: promo.maxDiscount || null,
    minSpend: promo.minSpend || 0,
    quota: promo.quota || null,
    startsAt: toLocalInput(promo.startsAt),
    endsAt: toLocalInput(promo.endsAt),
    active: promo.active !== false,
    usedCount: promo.usedCount || 0,
  }
  formError.value = ''
  success.value = ''
  formOpen.value = true
  window.scrollTo({ top: 0, behavior: 'smooth' })
}
function closeForm() {
  formOpen.value = false
  editingId.value = null
  formError.value = ''
}

// Payload hanya field kontrak API; kosong = null (tanpa batas).
function buildPayload(src) {
  return {
    code: String(src.code || '').trim().toUpperCase(),
    type: src.type,
    value: Number(src.value) || 0,
    maxDiscount: src.type === 'percent' && Number(src.maxDiscount) > 0 ? Number(src.maxDiscount) : null,
    minSpend: Number(src.minSpend) || 0,
    quota: Number(src.quota) > 0 ? Number(src.quota) : null,
    startsAt: src.startsAt ? new Date(src.startsAt).toISOString() : null,
    endsAt: src.endsAt ? new Date(src.endsAt).toISOString() : null,
    active: src.active !== false,
  }
}

function validate(payload) {
  if (!/^[A-Z0-9][A-Z0-9_-]{1,31}$/.test(payload.code)) {
    return 'Kode promo 2–32 karakter: huruf, angka, strip, atau garis bawah.'
  }
  if (!(payload.value > 0)) return 'Nilai diskon harus lebih dari 0.'
  if (payload.type === 'percent' && payload.value > 100) return 'Diskon persen tidak boleh lebih dari 100%.'
  if (payload.startsAt && payload.endsAt && payload.endsAt <= payload.startsAt) {
    return 'Tanggal berakhir harus setelah tanggal mulai.'
  }
  return ''
}

async function savePromo() {
  const payload = buildPayload(form.value)
  formError.value = validate(payload)
  if (formError.value) return
  saving.value = true
  error.value = ''
  success.value = ''
  try {
    const url = editingId.value ? `/api/admin/promos/${editingId.value}` : '/api/admin/promos'
    const res = await apiFetch(apiUrl(url), {
      method: editingId.value ? 'PUT' : 'POST',
      headers: admin.authHeaders(),
      body: JSON.stringify(payload),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.error || data.message || 'Gagal menyimpan promo')
    success.value = editingId.value ? `Promo ${payload.code} diperbarui.` : `Promo ${payload.code} dibuat.`
    closeForm()
    await fetchPromos()
  } catch (err) {
    formError.value = err.message
  } finally {
    saving.value = false
  }
}

async function toggleActive(promo) {
  busyId.value = promoId(promo)
  error.value = ''
  success.value = ''
  try {
    const payload = buildPayload({
      ...promo,
      startsAt: promo.startsAt || '',
      endsAt: promo.endsAt || '',
      active: !promo.active,
    })
    const res = await apiFetch(apiUrl(`/api/admin/promos/${promoId(promo)}`), {
      method: 'PUT', headers: admin.authHeaders(), body: JSON.stringify(payload),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.error || data.message || 'Gagal mengubah status promo')
    success.value = `Promo ${promo.code} ${payload.active ? 'diaktifkan' : 'dinonaktifkan'}.`
    await fetchPromos()
  } catch (err) {
    error.value = err.message
  } finally {
    busyId.value = null
  }
}

async function deletePromo(promo) {
  if (!confirm(`Hapus promo ${promo.code}? Kode ini tidak bisa dipakai lagi untuk booking baru.`)) return
  busyId.value = promoId(promo)
  error.value = ''
  success.value = ''
  try {
    const res = await apiFetch(apiUrl(`/api/admin/promos/${promoId(promo)}`), {
      method: 'DELETE', headers: admin.authHeaders(),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.error || data.message || 'Gagal menghapus promo')
    promos.value = promos.value.filter(p => promoId(p) !== promoId(promo))
    if (editingId.value === promoId(promo)) closeForm()
    success.value = `Promo ${promo.code} dihapus.`
  } catch (err) {
    error.value = err.message
  } finally {
    busyId.value = null
  }
}

function discountLabel(promo) {
  return promo.type === 'percent'
    ? `Diskon ${promo.value}%`
    : `Diskon ${regionStore.formatPrice(promo.value)}`
}
function statusInfo(promo) {
  const now = Date.now()
  if (promo.active === false) return { label: 'Nonaktif', cls: 'bg-zinc-700/60 text-zinc-300' }
  if (promo.startsAt && new Date(promo.startsAt).getTime() > now) {
    return { label: 'Belum mulai', cls: 'bg-sky-500/10 text-sky-400' }
  }
  if (promo.endsAt && new Date(promo.endsAt).getTime() < now) {
    return { label: 'Kedaluwarsa', cls: 'bg-red-500/10 text-red-400' }
  }
  if (promo.quota && (promo.usedCount || 0) >= promo.quota) {
    return { label: 'Kuota habis', cls: 'bg-amber-500/10 text-amber-400' }
  }
  return { label: 'Aktif', cls: 'bg-emerald-500/10 text-emerald-400' }
}
function periodLabel(promo) {
  if (!promo.startsAt && !promo.endsAt) return 'tanpa batas waktu'
  const start = promo.startsAt ? formatDateTime(promo.startsAt) : 'sekarang'
  const end = promo.endsAt ? formatDateTime(promo.endsAt) : 'tanpa batas'
  return `${start} – ${end}`
}
function formatDateTime(iso) {
  return new Date(iso).toLocaleString('id-ID', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}
// ISO -> nilai input datetime-local (waktu lokal browser).
function toLocalInput(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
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
