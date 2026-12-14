import { createRouter, createWebHistory } from 'vue-router'
import { buildSeo, applySeo } from '../utils/seo.js'
import { trackPageView } from '../utils/analytics.js'
import HomeView from '../views/HomeView.vue'

// Fase 2: semua view selain Home di-lazy-load (dynamic import) agar
// bundle publik awal kecil dan admin + jsPDF jadi chunk terpisah.
const routes = [
  // PUBLIC
  { path: '/', name: 'home', component: HomeView, meta: { seo: { path: '/' } } },
  { path: '/packages', name: 'packages', component: () => import('../views/PackagesView.vue'), meta: { seo: { title: 'Semua Paket Wisata', description: 'Katalog paket wisata Bandung, Yogyakarta, Malang, Bali, Bromo, dan Labuan Bajo. Filter kota, durasi, budget, dan tipe trip.', path: '/packages' } } },
  { path: '/packages/:slug', name: 'package-detail', component: () => import('../views/PackageDetailView.vue') },
  { path: '/cart', name: 'cart', component: () => import('../views/CartView.vue'), meta: { seo: { title: 'Keranjang', path: '/cart', noindex: true } } },
  { path: '/booking', name: 'booking', component: () => import('../views/BookingView.vue'), meta: { seo: { title: 'Booking Paket Wisata', path: '/booking', noindex: true } } },
  // Fase 5: kalkulator digantikan Trip Planner; URL lama dialihkan.
  { path: '/planner', name: 'planner', component: () => import('../views/PlannerView.vue'), meta: { seo: { title: 'Trip Planner – Rencanakan Trip Sesuai Budget', description: 'Masukkan budget per orang, peserta, durasi, kota, dan minat untuk rekomendasi paket wisata beserta rincian estimasi biaya.', path: '/planner' } } },
  { path: '/calculator', redirect: '/planner' },
  { path: '/wishlist', name: 'wishlist', component: () => import('../views/WishlistView.vue'), meta: { seo: { title: 'Wishlist', path: '/wishlist', noindex: true } } },
  { path: '/bayar/:bookingCode', name: 'bayar', component: () => import('../views/BayarView.vue'), meta: { seo: { title: 'Pembayaran Booking', noindex: true } } },
  { path: '/blog', name: 'blog', component: () => import('../views/BlogView.vue'), meta: { seo: { title: 'Blog & Tips Wisata', description: 'Tips wisata, panduan destinasi, dan cerita perjalanan dari tim Wahyu Bandung Tour.', path: '/blog' } } },
  { path: '/faq', name: 'faq', component: () => import('../views/FaqView.vue') },
  { path: '/kebijakan-pembatalan', name: 'kebijakan-pembatalan', component: () => import('../views/LegalView.vue') },
  { path: '/privasi', name: 'privasi', component: () => import('../views/LegalView.vue') },
  { path: '/syarat-ketentuan', name: 'syarat-ketentuan', component: () => import('../views/LegalView.vue') },
  { path: '/blog/:slug', name: 'blog-detail', component: () => import('../views/BlogDetailView.vue') },

  // ADMIN
  { path: '/admin', name: 'admin-login', component: () => import('../views/admin/AdminLogin.vue') },
  {
    path: '/admin/panel',
    component: () => import('../views/admin/AdminLayout.vue'),
    meta: { requiresAuth: true },
    children: [
      { path: 'dashboard', name: 'admin-dashboard', component: () => import('../views/admin/AdminDashboard.vue') },
      { path: 'packages', name: 'admin-packages', component: () => import('../views/admin/AdminPackages.vue') },
      { path: 'orders', name: 'admin-orders', component: () => import('../views/admin/AdminOrders.vue') },
      { path: 'blog', name: 'admin-blog', component: () => import('../views/admin/AdminBlog.vue') },
      { path: 'reviews', name: 'admin-reviews', component: () => import('../views/admin/AdminReviews.vue') },
      { path: 'promos', name: 'admin-promos', component: () => import('../views/admin/AdminPromos.vue') },
      { path: 'users', name: 'admin-users', component: () => import('../views/admin/AdminUsers.vue') },
      { path: 'audit', name: 'admin-audit', component: () => import('../views/admin/AdminAudit.vue') },
    ],
  },

  { path: '/:pathMatch(.*)*', name: 'not-found', component: () => import('../views/NotFoundView.vue'), meta: { seo: { title: 'Halaman Tidak Ditemukan', noindex: true } } },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, from, savedPosition) {
    // Kembali (tombol back): pulihkan posisi, mis. katalog setelah detail.
    if (savedPosition) return savedPosition
    // Anchor dalam halaman: scroll ke elemen tujuan.
    if (to.hash) return { el: to.hash, behavior: 'smooth' }
    // Hanya query berubah di halaman yang sama (filter katalog): jangan lompat.
    if (to.path === from.path) return false
    return { top: 0 }
  },
})

// SEO default per route (detail paket/blog menimpanya setelah data termuat)
// + page_view GA4 (no-op bila GA tidak diaktifkan).
router.afterEach((to) => {
  if (to.meta.seo) applySeo(buildSeo(to.meta.seo))
  if (!to.path.startsWith('/admin')) trackPageView(to.fullPath)
})

router.beforeEach((to) => {
  if (to.meta.requiresAuth && !localStorage.getItem('admin_token')) {
    return { name: 'admin-login' }
  }
})

export default router
