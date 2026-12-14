<template>
  <div class="mx-auto w-full max-w-6xl p-4 md:p-8">
    <div class="mb-6">
      <h1 class="text-xl font-bold tracking-tight text-white">Pengguna Admin</h1>
      <p class="mt-1 text-sm text-zinc-500">
        Kelola akun staff dan owner tambahan. Owner bisa mengelola promo, pengguna, dan audit;
        staff mengelola operasional harian (pesanan, paket, blog, review) dan hanya melihat promo.
      </p>
    </div>

    <div v-if="!admin.isOwner" class="rounded-2xl border border-zinc-800 bg-zinc-900 py-16 text-center">
      <p class="text-sm text-zinc-400">Halaman ini khusus owner.</p>
      <p class="mt-1 text-xs text-zinc-600">Anda login sebagai {{ admin.displayName }} ({{ admin.roleLabel }}).</p>
    </div>

    <template v-else>
      <p v-if="error" role="alert" class="mb-4 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-400">{{ error }}</p>
      <p v-if="success" role="status" class="mb-4 rounded-xl bg-emerald-500/10 px-4 py-3 text-sm text-emerald-400">{{ success }}</p>

      <!-- Buat user -->
      <form class="mb-6 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 md:p-5" @submit.prevent="createUser">
        <h2 class="mb-4 text-base font-semibold text-white">Buat Pengguna Baru</h2>
        <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label class="block">
            <span class="mb-1 block text-xs font-medium text-zinc-400">Username *</span>
            <input
              v-model="form.username" type="text" required maxlength="40" placeholder="mis. staff1"
              autocomplete="off" autocapitalize="none" spellcheck="false" class="admin-input"
            />
          </label>
          <label class="block">
            <span class="mb-1 block text-xs font-medium text-zinc-400">Password awal *</span>
            <input
              v-model="form.password" type="password" required minlength="8" placeholder="Min. 8 karakter"
              autocomplete="new-password" class="admin-input"
            />
          </label>
          <label class="block">
            <span class="mb-1 block text-xs font-medium text-zinc-400">Role *</span>
            <select v-model="form.role" class="admin-input">
              <option value="staff">Staff</option>
              <option value="owner">Owner</option>
            </select>
          </label>
          <div class="flex items-end">
            <button
              type="submit" :disabled="creating"
              class="min-h-[44px] w-full rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-400 disabled:opacity-50"
            >{{ creating ? 'Membuat…' : '+ Buat Pengguna' }}</button>
          </div>
        </div>
        <p class="mt-3 text-[11px] leading-relaxed text-zinc-600">
          Sampaikan password awal ke pengguna lewat jalur aman. Password tidak pernah ditampilkan lagi di halaman ini;
          bila lupa, reset dari daftar di bawah.
        </p>
      </form>

      <div v-if="loading" class="space-y-3">
        <div v-for="n in 3" :key="n" class="h-24 animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900"></div>
      </div>
      <div v-else-if="!users.length" class="rounded-2xl border border-zinc-800 bg-zinc-900 py-16 text-center">
        <p class="text-sm text-zinc-500">Belum ada pengguna terdaftar.</p>
        <p class="mt-1 px-4 text-xs text-zinc-600">
          Login owner utama (tanpa username) tetap bisa dipakai dan mungkin tidak tampil di daftar ini.
        </p>
      </div>

      <div v-else class="space-y-3">
        <article
          v-for="user in users" :key="userId(user)"
          class="rounded-2xl border border-zinc-800/80 bg-zinc-900 p-4 transition hover:border-zinc-700 md:p-5"
        >
          <div class="flex flex-wrap items-start gap-3">
            <span class="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-sm font-bold uppercase text-emerald-400" aria-hidden="true">
              {{ (user.username || '?').charAt(0) }}
            </span>
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="font-semibold text-white">{{ user.username }}</span>
                <span v-if="user.username === admin.username" class="rounded-full bg-zinc-700/60 px-2 py-0.5 text-[11px] font-medium text-zinc-300">Anda</span>
                <span
                  class="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                  :class="user.role === 'owner' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-sky-500/10 text-sky-400'"
                >{{ user.role === 'owner' ? 'Owner' : 'Staff' }}</span>
                <span
                  class="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                  :class="user.active === false ? 'bg-red-500/10 text-red-400' : 'bg-zinc-700/60 text-zinc-300'"
                >{{ user.active === false ? 'Nonaktif' : 'Aktif' }}</span>
              </div>
              <p class="mt-1 text-xs text-zinc-500">
                Dibuat {{ formatDate(user.createdAt) }}
              </p>
            </div>
          </div>

          <div class="mt-4 flex flex-wrap gap-2">
            <button
              type="button" :disabled="busyId === userId(user)"
              class="min-h-[44px] rounded-xl bg-zinc-800 px-4 py-2 text-sm font-medium text-zinc-200 transition hover:bg-zinc-700 disabled:opacity-50"
              @click="toggleRole(user)"
            >{{ user.role === 'owner' ? 'Jadikan Staff' : 'Jadikan Owner' }}</button>
            <button
              type="button" :disabled="busyId === userId(user)"
              class="min-h-[44px] rounded-xl bg-zinc-800 px-4 py-2 text-sm font-medium text-zinc-200 transition hover:bg-zinc-700 disabled:opacity-50"
              @click="toggleActive(user)"
            >{{ user.active === false ? 'Aktifkan' : 'Nonaktifkan' }}</button>
            <button
              type="button"
              class="min-h-[44px] rounded-xl bg-zinc-800 px-4 py-2 text-sm font-medium text-zinc-200 transition hover:bg-zinc-700"
              :aria-expanded="resetId === userId(user)"
              @click="toggleReset(user)"
            >{{ resetId === userId(user) ? 'Tutup' : 'Reset Password' }}</button>
            <button
              type="button" :disabled="busyId === userId(user)"
              class="min-h-[44px] rounded-xl bg-zinc-800 px-4 py-2 text-sm font-medium text-red-400 transition hover:bg-red-500/10 disabled:opacity-50"
              @click="deleteUser(user)"
            >Hapus</button>
          </div>

          <form
            v-if="resetId === userId(user)"
            class="mt-4 grid gap-3 rounded-2xl border border-zinc-800 bg-zinc-950/50 p-4 sm:grid-cols-[1fr_1fr_auto]"
            @submit.prevent="resetPassword(user)"
          >
            <label class="block">
              <span class="mb-1 block text-xs font-medium text-zinc-400">Password baru untuk {{ user.username }} *</span>
              <input
                v-model="resetForm.password" type="password" required minlength="8" placeholder="Min. 8 karakter"
                autocomplete="new-password" class="admin-input"
              />
            </label>
            <label class="block">
              <span class="mb-1 block text-xs font-medium text-zinc-400">Ulangi password baru *</span>
              <input
                v-model="resetForm.confirm" type="password" required minlength="8" placeholder="Ketik ulang"
                autocomplete="new-password" class="admin-input"
              />
            </label>
            <div class="flex items-end gap-2">
              <button type="submit" :disabled="busyId === userId(user)" class="min-h-[44px] flex-1 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-400 disabled:opacity-50 sm:flex-none">
                Simpan Password
              </button>
              <button type="button" class="min-h-[44px] rounded-xl border border-zinc-700 px-4 py-2.5 text-sm font-medium text-zinc-300" @click="resetId = null">Batal</button>
            </div>
          </form>
        </article>
      </div>

      <p class="mt-4 text-[11px] leading-relaxed text-zinc-600">
        Catatan: login owner utama tanpa username (dari konfigurasi server) tetap berlaku dan mungkin tidak tampil
        di daftar ini. Menonaktifkan / menghapus user terdaftar tidak memengaruhi login owner utama tersebut.
      </p>
    </template>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useAdminStore } from '@/stores/admin'
import { apiUrl, apiFetch } from '@/utils/api.js'

const admin = useAdminStore()
const users = ref([])
const loading = ref(true)
const error = ref('')
const success = ref('')
const creating = ref(false)
const busyId = ref(null)
const resetId = ref(null)
const form = ref({ username: '', password: '', role: 'staff' })
const resetForm = ref({ password: '', confirm: '' })

function userId(user) { return user._id || user.id }

onMounted(() => {
  if (admin.isOwner) fetchUsers()
  else loading.value = false
})

async function apiError(res, fallback) {
  const data = await res.json().catch(() => ({}))
  // Tampilkan pesan API apa adanya (mis. penolakan menghapus owner terakhir).
  return new Error(data.error || data.message || fallback)
}

async function fetchUsers() {
  loading.value = true
  error.value = ''
  try {
    const res = await apiFetch(apiUrl('/api/admin/users'), { headers: admin.authHeaders() })
    if (!res.ok) throw await apiError(res, 'Gagal memuat pengguna')
    const data = await res.json().catch(() => ({}))
    users.value = Array.isArray(data) ? data : (data.users || [])
  } catch (err) {
    error.value = err.message
  } finally {
    loading.value = false
  }
}

async function createUser() {
  error.value = ''
  success.value = ''
  const username = form.value.username.trim()
  if (!username) { error.value = 'Username wajib diisi.'; return }
  if (form.value.password.length < 8) { error.value = 'Password minimal 8 karakter.'; return }
  creating.value = true
  try {
    const res = await apiFetch(apiUrl('/api/admin/users'), {
      method: 'POST',
      headers: admin.authHeaders(),
      body: JSON.stringify({ username, password: form.value.password, role: form.value.role }),
    })
    if (!res.ok) throw await apiError(res, 'Gagal membuat pengguna')
    success.value = `Pengguna ${username} (${form.value.role === 'owner' ? 'Owner' : 'Staff'}) dibuat.`
    form.value = { username: '', password: '', role: 'staff' }
    await fetchUsers()
  } catch (err) {
    error.value = err.message
  } finally {
    creating.value = false
  }
}

async function patchUser(user, patch, successMessage) {
  busyId.value = userId(user)
  error.value = ''
  success.value = ''
  try {
    const res = await apiFetch(apiUrl(`/api/admin/users/${userId(user)}`), {
      method: 'PATCH', headers: admin.authHeaders(), body: JSON.stringify(patch),
    })
    if (!res.ok) throw await apiError(res, 'Gagal memperbarui pengguna')
    success.value = successMessage
    await fetchUsers()
    return true
  } catch (err) {
    error.value = err.message
    return false
  } finally {
    busyId.value = null
  }
}

function toggleRole(user) {
  const next = user.role === 'owner' ? 'staff' : 'owner'
  const label = next === 'owner' ? 'Owner' : 'Staff'
  if (!confirm(`Ubah role ${user.username} menjadi ${label}?`)) return
  patchUser(user, { role: next }, `Role ${user.username} sekarang ${label}.`)
}

function toggleActive(user) {
  const nextActive = user.active === false
  if (!nextActive && !confirm(`Nonaktifkan ${user.username}? Pengguna ini tidak bisa login sampai diaktifkan lagi.`)) return
  patchUser(
    user,
    { active: nextActive },
    nextActive ? `${user.username} diaktifkan.` : `${user.username} dinonaktifkan.`,
  )
}

function toggleReset(user) {
  if (resetId.value === userId(user)) { resetId.value = null; return }
  resetId.value = userId(user)
  resetForm.value = { password: '', confirm: '' }
  error.value = ''
  success.value = ''
}

async function resetPassword(user) {
  if (resetForm.value.password.length < 8) { error.value = 'Password baru minimal 8 karakter.'; return }
  if (resetForm.value.password !== resetForm.value.confirm) {
    error.value = 'Password baru dan ulangannya tidak sama.'
    return
  }
  const ok = await patchUser(user, { password: resetForm.value.password }, `Password ${user.username} direset.`)
  if (ok) {
    resetId.value = null
    resetForm.value = { password: '', confirm: '' }
  }
}

async function deleteUser(user) {
  if (!confirm(`Hapus pengguna ${user.username}? Akun ini tidak bisa login lagi. Tindakan ini tidak bisa dibatalkan.`)) return
  busyId.value = userId(user)
  error.value = ''
  success.value = ''
  try {
    const res = await apiFetch(apiUrl(`/api/admin/users/${userId(user)}`), {
      method: 'DELETE', headers: admin.authHeaders(),
    })
    if (!res.ok) throw await apiError(res, 'Gagal menghapus pengguna')
    users.value = users.value.filter(u => userId(u) !== userId(user))
    if (resetId.value === userId(user)) resetId.value = null
    success.value = `Pengguna ${user.username} dihapus.`
  } catch (err) {
    error.value = err.message
  } finally {
    busyId.value = null
  }
}

function formatDate(iso) {
  if (!iso) return '-'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '-'
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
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
