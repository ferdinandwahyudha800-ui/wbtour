import { defineStore } from 'pinia'
import { apiUrl, apiFetch } from '../utils/api.js'
import { computed, ref } from 'vue'

// Fase 5: multi-admin. Login bisa sebagai owner bootstrap (tanpa username,
// password dari environment backend) atau user terdaftar (username + password)
// dengan role 'owner' | 'staff'. Username + role disimpan di localStorage
// agar UI bisa menyesuaikan menu/tombol; penegakan hak akses tetap di backend
// (staff yang memaksa endpoint owner akan ditolak 403).
const TOKEN_KEY = 'admin_token'
const USERNAME_KEY = 'admin_username'
const ROLE_KEY = 'admin_role'

export const useAdminStore = defineStore('admin', () => {
    const token = ref(localStorage.getItem(TOKEN_KEY) || null)
    const username = ref(localStorage.getItem(USERNAME_KEY) || '')
    const role = ref(localStorage.getItem(ROLE_KEY) || '')

    // Sisa sesi lama: token sudah dibersihkan handler 401 (main.js) tetapi
    // username/role tertinggal -> bersihkan sekalian agar tidak tampil basi.
    if (!token.value && (username.value || role.value)) {
        username.value = ''
        role.value = ''
        localStorage.removeItem(USERNAME_KEY)
        localStorage.removeItem(ROLE_KEY)
    }
    // Token dari versi sebelum Fase 5 (belum ada role tersimpan) hanya bisa
    // berasal dari login owner lama, jadi perlakukan sebagai owner di UI.
    // Bila tokennya sudah tidak diterima backend, handler 401 akan logout.
    if (token.value && !role.value) role.value = 'owner'

    const isLoggedIn = computed(() => !!token.value)
    const isOwner = computed(() => role.value === 'owner')
    const isStaff = computed(() => role.value === 'staff')
    const roleLabel = computed(() => (isOwner.value ? 'Owner' : isStaff.value ? 'Staff' : role.value || '-'))
    const displayName = computed(() => username.value || (isOwner.value ? 'owner' : 'admin'))

    // login(username, password); username boleh kosong/null untuk owner
    // bootstrap. Pemanggilan lama login(password) tetap didukung.
    async function login(usernameInput, passwordInput) {
        let user = usernameInput
        let password = passwordInput
        if (password === undefined) {
            password = usernameInput
            user = ''
        }
        user = String(user || '').trim()

        let res
        try {
            res = await apiFetch(apiUrl(`/api/admin/login`), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(user ? { username: user, password } : { password }),
            })
        } catch {
            throw new Error('Tidak bisa menghubungi server. Periksa koneksi lalu coba lagi.')
        }
        const data = await res.json().catch(() => ({}))
        if (!res.ok) {
            if (res.status === 429) {
                throw new Error(data.error || data.message || 'Terlalu banyak percobaan login. Tunggu beberapa menit lalu coba lagi.')
            }
            if (res.status === 401 || res.status === 403) {
                throw new Error(
                    data.error || data.message ||
                    (user
                        ? 'Username atau password salah, atau akun sedang dinonaktifkan.'
                        : 'Password owner salah. Bila Anda staff, isi username Anda.'),
                )
            }
            throw new Error(data.error || data.message || `Login gagal (${res.status}). Coba lagi.`)
        }
        if (!data.token) throw new Error('Respons login tidak valid. Coba lagi.')

        token.value = data.token
        username.value = data.username || data.user?.username || user || 'owner'
        role.value = data.role || data.user?.role || (user ? 'staff' : 'owner')
        localStorage.setItem(TOKEN_KEY, token.value)
        localStorage.setItem(USERNAME_KEY, username.value)
        localStorage.setItem(ROLE_KEY, role.value)
        return data
    }

    function logout() {
        token.value = null
        username.value = ''
        role.value = ''
        localStorage.removeItem(TOKEN_KEY)
        localStorage.removeItem(USERNAME_KEY)
        localStorage.removeItem(ROLE_KEY)
    }

    function authHeaders() {
        return {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token.value}`,
        }
    }

    return { token, username, role, isLoggedIn, isOwner, isStaff, roleLabel, displayName, login, logout, authHeaders }
})
