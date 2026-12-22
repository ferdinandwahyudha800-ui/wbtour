'use strict'
const crypto = require('crypto')

// ---------- teks ----------
function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}
// Escape dulu, baru **bold** -> tidak ada HTML mentah dari user yang lolos.
function renderBlogInline(line) {
  return escapeHtml(line).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
}
function slugify(text) {
  return String(text || '').toLowerCase().trim()
    .replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '')
}
function isSafeSlug(s) {
  return typeof s === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s) && s.length <= 120
}
function pickFields(obj, fields) {
  const out = {}
  if (!obj || typeof obj !== 'object') return out
  for (const f of fields) if (Object.prototype.hasOwnProperty.call(obj, f)) out[f] = obj[f]
  return out
}

// ---------- nomor WA Indonesia ----------
// Terima 08…, 628…, +628… (spasi/strip/titik/kurung diabaikan) -> "628…", selain itu null.
function normalizePhoneID(input) {
  if (typeof input !== 'string' && typeof input !== 'number') return null
  let s = String(input).replace(/[\s.\-()]/g, '')
  if (s.startsWith('+')) s = s.slice(1)
  if (s.startsWith('0')) s = '62' + s.slice(1)
  if (!/^628\d{7,12}$/.test(s)) return null
  return s
}

// ---------- kode booking ----------
function makeBookingCode(date = new Date(), suffix) {
  const yy = String(date.getFullYear()).slice(-2)
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  const suf = (suffix || crypto.randomBytes(3).toString('hex').slice(0, 4)).toUpperCase()
  return `WB-${yy}${mm}${dd}-${suf}`
}

// ---------- token admin HMAC ----------
function b64url(buf) {
  return Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
const ADMIN_ROLES = ['owner', 'staff']
function signToken(secret, { now = Date.now(), ttlMs = 12 * 60 * 60 * 1000, sub = 'admin', role = 'owner' } = {}) {
  const safeRole = ADMIN_ROLES.includes(role) ? role : 'staff'
  const payload = b64url(JSON.stringify({ sub: String(sub || 'admin'), role: safeRole, exp: now + ttlMs }))
  const sig = b64url(crypto.createHmac('sha256', secret).update(payload).digest())
  return `${payload}.${sig}`
}
function timingSafeEqualStr(a, b) {
  const ba = Buffer.from(String(a)); const bb = Buffer.from(String(b))
  if (ba.length !== bb.length) {
    // tetap lakukan perbandingan dummy agar waktunya mirip
    crypto.timingSafeEqual(ba, ba)
    return false
  }
  return crypto.timingSafeEqual(ba, bb)
}
function verifyToken(secret, token, { now = Date.now() } = {}) {
  if (!secret || typeof token !== 'string') return false
  const [payload, sig, extra] = token.split('.')
  if (!payload || !sig || extra) return false
  const expected = b64url(crypto.createHmac('sha256', secret).update(payload).digest())
  if (!timingSafeEqualStr(sig, expected)) return false
  try {
    const data = JSON.parse(Buffer.from(payload.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString())
    if (typeof data.sub !== 'string' || !data.sub) return false
    if (typeof data.exp !== 'number' || data.exp <= now) return false
    // Token lama (Fase 0-4): sub 'admin' tanpa role = owner bootstrap.
    const role = data.role === undefined && data.sub === 'admin' ? 'owner' : data.role
    if (!ADMIN_ROLES.includes(role)) return false
    return { sub: data.sub, role, exp: data.exp }
  } catch { return false }
}

// ---------- rate limit in-memory ----------
function createRateLimiter({ windowMs, max }) {
  const hits = new Map() // key -> number[] timestamps
  function prune(key, now) {
    const arr = (hits.get(key) || []).filter(t => now - t < windowMs)
    if (arr.length) hits.set(key, arr); else hits.delete(key)
    return arr
  }
  return {
    isLimited(key, now = Date.now()) { return prune(key, now).length >= max },
    record(key, now = Date.now()) { const a = prune(key, now); a.push(now); hits.set(key, a); return a.length },
    clear(key) { hits.delete(key) },
    count(key, now = Date.now()) { return prune(key, now).length },
  }
}

// ---------- CORS ----------
const DEFAULT_ORIGINS = [
  'https://wahyubandungtour.com',
  'https://www.wahyubandungtour.com',
  'http://localhost:9000',
  'http://localhost:9001',
  'http://localhost:5173',
  'http://127.0.0.1:9000',
  'http://127.0.0.1:5173',
]
function allowedOrigins(envValue) {
  const extra = String(envValue || '').split(',').map(s => s.trim()).filter(Boolean)
  return new Set([...DEFAULT_ORIGINS, ...extra])
}
function isOriginAllowed(origin, envValue) {
  if (!origin) return true // curl / same-origin tanpa header Origin
  return allowedOrigins(envValue).has(origin)
}
// Same-origin selalu boleh: di Firebase, frontend dan /api berada di domain
// yang sama (termasuk domain preview *.web.app dan custom domain), jadi
// request POST dari situs sendiri tidak boleh ditolak hanya karena domain
// preview belum didaftarkan. Ini BUKAN wildcard: host Origin harus persis
// sama dengan host tujuan request. Origin lintas-domain tetap allowlist.
function isSameOrigin(origin, host) {
  if (!origin || !host) return false
  try {
    return new URL(origin).host === String(host).split(',')[0].trim()
  } catch {
    return false
  }
}

// ---------- harga order (server yang menentukan) ----------
class OrderError extends Error {
  constructor(message) { super(message); this.statusCode = 400 }
}
function priceOrder(items, packagesBySlug) {
  if (!Array.isArray(items) || items.length === 0) throw new OrderError('Items kosong')
  if (items.length > 20) throw new OrderError('Terlalu banyak item')
  const priced = items.map(item => {
    const slug = item && item.slug
    const quantity = item && item.quantity
    if (!isSafeSlug(slug)) throw new OrderError(`Slug paket tidak valid: ${slug}`)
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
      throw new OrderError(`Jumlah peserta tidak valid untuk paket ${slug}`)
    }
    const pkg = packagesBySlug[slug]
    if (!pkg) throw new OrderError(`Paket tidak ditemukan: ${slug}`)
    if (pkg.active === false) throw new OrderError(`Paket tidak aktif: ${slug}`)
    let unitPrice = Number(pkg.price)
    let priceOptionName = ''
    if (item.priceOptionName) {
      const opt = (pkg.priceOptions || []).find(o => o.name === item.priceOptionName)
      if (!opt) throw new OrderError(`Pilihan harga tidak ditemukan untuk paket ${slug}: ${item.priceOptionName}`)
      unitPrice = Number(opt.price)
      priceOptionName = opt.name
    }
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) throw new OrderError(`Harga paket tidak valid: ${slug}`)
    return { slug, title: pkg.title, priceOptionName, unitPrice, quantity, subtotal: unitPrice * quantity }
  })
  const totalPrice = priced.reduce((s, i) => s + i.subtotal, 0)
  const pax = priced.reduce((s, i) => s + i.quantity, 0)
  return { items: priced, totalPrice, dpAmount: Math.round(totalPrice * 0.3), pax }
}

// ---------- tanggal keberangkatan ----------
function parseDepartureDate(value, today = new Date()) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const [y, m, d] = value.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null
  const startToday = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  if (date < startToday) return null
  return date
}

// ---------- validasi paket & blog ----------
const PACKAGE_FIELDS = ['slug', 'title', 'city', 'days', 'nights', 'price', 'thumbnail',
  'thumbnailLarge', 'highlights', 'includes', 'excludes', 'itinerary', 'priceOptions',
  'featured', 'sortOrder', 'active', 'type', 'gallery', 'meetingPoint', 'seoTitle', 'seoDescription']
const PACKAGE_TYPES = ['open', 'private']
const BLOG_FIELDS = ['slug', 'title', 'excerpt', 'content', 'category', 'thumbnail', 'author', 'published', 'seoTitle', 'seoDescription']

function cleanStringArray(v, max = 50) {
  if (!Array.isArray(v)) return []
  return v.filter(x => typeof x === 'string').map(x => x.trim()).filter(Boolean).slice(0, max)
}
function sanitizePackageInput(body, { partial = false } = {}) {
  const data = pickFields(body, PACKAGE_FIELDS)
  const errors = []
  if (!partial || data.title !== undefined) {
    if (!data.title || !String(data.title).trim()) errors.push('title wajib diisi')
  }
  if (!partial || data.city !== undefined) {
    if (!data.city || !String(data.city).trim()) errors.push('city wajib diisi')
  }
  if (!partial || data.price !== undefined) {
    data.price = Number(data.price)
    if (!Number.isFinite(data.price) || data.price <= 0) errors.push('price harus lebih dari 0')
  }
  if (data.slug !== undefined && data.slug !== '') {
    data.slug = slugify(data.slug)
    if (!isSafeSlug(data.slug)) errors.push('slug tidak valid')
  }
  if (data.days !== undefined) data.days = Math.max(1, parseInt(data.days, 10) || 1)
  if (data.nights !== undefined) data.nights = Math.max(0, parseInt(data.nights, 10) || 0)
  if (data.sortOrder !== undefined) data.sortOrder = parseInt(data.sortOrder, 10) || 0
  if (data.featured !== undefined) data.featured = !!data.featured
  if (data.active !== undefined) data.active = !!data.active
  if (data.type !== undefined) {
    data.type = String(data.type).trim().toLowerCase()
    if (!PACKAGE_TYPES.includes(data.type)) errors.push('type harus open atau private')
  }
  if (data.gallery !== undefined) {
    data.gallery = cleanStringArray(data.gallery, 20).map(u => u.slice(0, 1000))
  }
  if (typeof data.meetingPoint === 'string') data.meetingPoint = data.meetingPoint.trim().slice(0, 200)
  for (const f of ['highlights', 'includes', 'excludes']) {
    if (data[f] !== undefined) data[f] = cleanStringArray(data[f])
  }
  if (data.itinerary !== undefined) {
    data.itinerary = Array.isArray(data.itinerary)
      ? data.itinerary.map(day => cleanStringArray(day, 30)).filter(day => day.length).slice(0, 30)
      : []
  }
  if (data.priceOptions !== undefined) {
    data.priceOptions = Array.isArray(data.priceOptions)
      ? data.priceOptions
        .filter(o => o && o.name && Number(o.price) > 0)
        .map(o => ({ name: String(o.name).trim().slice(0, 80), price: Number(o.price) }))
        .slice(0, 20)
      : []
  }
  for (const f of ['title', 'city', 'thumbnail', 'thumbnailLarge', 'seoTitle', 'seoDescription']) {
    if (typeof data[f] === 'string') data[f] = data[f].trim().slice(0, f.startsWith('thumbnail') ? 1000 : f === 'seoDescription' ? 300 : 200)
  }
  return { data, errors }
}
function sanitizeBlogInput(body, { partial = false } = {}) {
  const data = pickFields(body, BLOG_FIELDS)
  const errors = []
  if (!partial || data.title !== undefined) {
    if (!data.title || !String(data.title).trim()) errors.push('title wajib diisi')
  }
  if (!partial || data.content !== undefined) {
    if (!data.content || !String(data.content).trim()) errors.push('content wajib diisi')
  }
  if (data.slug !== undefined && data.slug !== '') {
    data.slug = slugify(data.slug)
    if (!isSafeSlug(data.slug)) errors.push('slug tidak valid')
  }
  if (data.published !== undefined) data.published = !!data.published
  for (const f of ['title', 'excerpt', 'category', 'thumbnail', 'author', 'seoTitle', 'seoDescription']) {
    if (typeof data[f] === 'string') data[f] = data[f].trim().slice(0, f === 'excerpt' ? 500 : f === 'seoDescription' ? 300 : 300)
  }
  if (typeof data.content === 'string') data.content = data.content.slice(0, 100000)
  return { data, errors }
}

// ---------- filter & sortir katalog (Fase 2) ----------
// Nilai enum yang diterima query string GET /api/packages.
const DURATION_FILTERS = ['1', '2-3', '4+']
const BUDGET_FILTERS = ['lt500', '500-1000', '1000-2000', 'gt2000'] // dalam ribu rupiah
const SORT_FILTERS = ['featured', 'price-asc', 'price-desc', 'duration-asc']

function parsePackageFilters(query = {}) {
  const errors = []
  const filters = {
    q: String(query.q || '').slice(0, 80).trim(),
    city: String(query.city || '').slice(0, 80).trim(),
    duration: '', budget: '', type: '', sort: 'featured',
    featured: query.featured === '1' || query.featured === 'true',
  }
  const pickEnum = (key, allowed) => {
    const v = String(query[key] || '').trim()
    if (!v) return
    if (!allowed.includes(v)) { errors.push(`${key} tidak valid: ${v}`); return }
    filters[key] = v
  }
  pickEnum('duration', DURATION_FILTERS)
  pickEnum('budget', BUDGET_FILTERS)
  pickEnum('type', PACKAGE_TYPES)
  pickEnum('sort', SORT_FILTERS)
  if (query.featured !== undefined && !['1', 'true', '0', 'false', ''].includes(String(query.featured))) {
    errors.push(`featured tidak valid: ${query.featured}`)
  }
  return { filters, errors }
}

function matchesDuration(days, duration) {
  const d = Number(days) || 0
  if (duration === '1') return d === 1
  if (duration === '2-3') return d >= 2 && d <= 3
  if (duration === '4+') return d >= 4
  return true
}
function matchesBudget(price, budget) {
  const p = Number(price) || 0
  if (budget === 'lt500') return p < 500000
  if (budget === '500-1000') return p >= 500000 && p <= 1000000
  if (budget === '1000-2000') return p > 1000000 && p <= 2000000
  if (budget === 'gt2000') return p > 2000000
  return true
}
function applyPackageFilters(packages, filters) {
  const q = (filters.q || '').toLowerCase()
  const city = (filters.city || '').toLowerCase()
  const out = (packages || []).filter(pkg => {
    if (!pkg || pkg.active === false) return false
    if (filters.featured && !pkg.featured) return false
    if (city && String(pkg.city || '').toLowerCase() !== city) return false
    if (!matchesDuration(pkg.days, filters.duration)) return false
    if (!matchesBudget(pkg.price, filters.budget)) return false
    // Data lama tanpa type dianggap private (default skema).
    if (filters.type && (pkg.type || 'private') !== filters.type) return false
    if (q) {
      const hay = [pkg.title, pkg.city, ...(pkg.highlights || [])].join(' ').toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })
  const byOrder = (a, b) =>
    (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0) ||
    (Number(a.id) || 0) - (Number(b.id) || 0)
  const sorters = {
    featured: (a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || byOrder(a, b),
    'price-asc': (a, b) => (Number(a.price) || 0) - (Number(b.price) || 0) || byOrder(a, b),
    'price-desc': (a, b) => (Number(b.price) || 0) - (Number(a.price) || 0) || byOrder(a, b),
    'duration-asc': (a, b) => (Number(a.days) || 0) - (Number(b.days) || 0) ||
      (Number(a.price) || 0) - (Number(b.price) || 0) || byOrder(a, b),
  }
  return out.sort(sorters[filters.sort] || sorters.featured)
}

// ---------- review / testimoni (Fase 3) ----------
// Review publik SELALU masuk antre moderasi (approved=false). Teks dibersihkan
// dari tag HTML dan dibatasi panjangnya; rating wajib bilangan bulat 1-5.
function cleanReviewText(v, max) {
  return String(v || '')
    .replace(/<[^>]*>/g, ' ')          // buang tag HTML
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
}
function sanitizeReviewInput(body) {
  const b = body && typeof body === 'object' ? body : {}
  const errors = []
  const rating = Number(b.rating)
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    errors.push('rating harus bilangan bulat 1 sampai 5')
  }
  const name = cleanReviewText(b.name, 80)
  if (name.length < 2) errors.push('nama wajib diisi')
  const city = cleanReviewText(b.city, 80)
  const text = cleanReviewText(b.text, 1000)
  if (text.length < 10) errors.push('ulasan minimal 10 karakter')
  let packageSlug = ''
  if (b.packageSlug) {
    packageSlug = String(b.packageSlug).trim()
    if (!isSafeSlug(packageSlug)) errors.push('packageSlug tidak valid')
  }
  return { data: { packageSlug, name, city, rating, text, approved: false }, errors }
}
function summarizeReviews(reviews) {
  const approved = (reviews || []).filter(r => r && r.approved)
  if (!approved.length) return { count: 0, average: null }
  const avg = approved.reduce((s, r) => s + (Number(r.rating) || 0), 0) / approved.length
  return { count: approved.length, average: Math.round(avg * 10) / 10 }
}

// ---------- sitemap dinamis (Fase 3) ----------
const SITE_BASE_URL = 'https://wahyubandungtour.com'
// Route publik statis yang boleh masuk sitemap. /cart, /booking, /admin
// sengaja TIDAK ada di sini.
const STATIC_SITEMAP_ROUTES = [
  '/', '/packages', '/planner', '/blog',
  '/faq', '/tentang-kami', '/kontak',
  '/kebijakan-pembatalan', '/privasi', '/syarat-ketentuan',
]
function escapeXml(s) {
  return String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;')
}
function sitemapDate(value) {
  if (!value) return ''
  const d = value instanceof Date ? value : new Date(value)
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10)
}
// packages/blogs: array dokumen (slug, active/published, updatedAt/createdAt).
// Tanpa DB, panggil dengan array kosong -> sitemap statis dasar.
function buildSitemapXml({ baseUrl = SITE_BASE_URL, packages = [], blogs = [] } = {}) {
  const base = String(baseUrl).replace(/\/$/, '')
  const urls = STATIC_SITEMAP_ROUTES.map(path => ({ loc: base + path, lastmod: '' }))
  for (const pkg of packages || []) {
    if (!pkg || pkg.active === false || !isSafeSlug(pkg.slug)) continue
    urls.push({ loc: `${base}/packages/${pkg.slug}`, lastmod: sitemapDate(pkg.updatedAt || pkg.createdAt) })
  }
  for (const blog of blogs || []) {
    if (!blog || blog.published !== true || !isSafeSlug(blog.slug)) continue
    urls.push({ loc: `${base}/blog/${blog.slug}`, lastmod: sitemapDate(blog.updatedAt || blog.createdAt) })
  }
  const body = urls.map(u =>
    `  <url><loc>${escapeXml(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`,
  ).join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`
}


// ---------- Fase 4: jadwal, kuota, pesanan, dashboard ----------
const ORDER_STATUSES = ['pending', 'waiting_dp', 'dp_paid', 'paid', 'departed', 'confirmed', 'cancelled']
const PAYMENT_STATUSES = ['unpaid', 'dp_paid', 'paid']
const ORDER_STATUS_LABELS = {
  pending: 'Baru', waiting_dp: 'Menunggu DP', dp_paid: 'DP Masuk', paid: 'Lunas',
  departed: 'Berangkat', confirmed: 'Terkonfirmasi', cancelled: 'Dibatalkan',
}
const PAYMENT_STATUS_LABELS = { unpaid: 'Belum bayar', dp_paid: 'DP masuk', paid: 'Lunas' }
function isDateString(v) {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false
  const [y, m, d] = v.split('-').map(Number); const dt = new Date(Date.UTC(y, m - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
}
function dateStringOf(value) {
  if (!value) return ''
  if (typeof value === 'string' && isDateString(value.slice(0, 10))) return value.slice(0, 10)
  const d = value instanceof Date ? value : new Date(value)
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10)
}
// Kunci tanggal Asia/Jakarta agar "hari ini/bulan ini" sesuai operasional.
function jakartaDateKey(value = new Date()) {
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
}
function addDaysKey(key, days) {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}
function validateDepartureInput(body, { partial = false, todayKey = jakartaDateKey() } = {}) {
  const b = body && typeof body === 'object' ? body : {}; const data = {}; const errors = []
  if (!partial || b.packageSlug !== undefined) {
    data.packageSlug = String(b.packageSlug || '').trim()
    if (!isSafeSlug(data.packageSlug)) errors.push('packageSlug tidak valid')
  }
  if (!partial || b.date !== undefined) {
    data.date = String(b.date || '').trim()
    if (!isDateString(data.date)) errors.push('date harus format YYYY-MM-DD yang valid')
    else if (!partial && data.date < todayKey) errors.push('date tidak boleh lampau')
  }
  if (!partial || b.quota !== undefined) {
    data.quota = Number(b.quota)
    if (!Number.isInteger(data.quota) || data.quota < 0 || data.quota > 10000) errors.push('quota harus bilangan bulat 0 sampai 10000')
  }
  if (b.status !== undefined) {
    data.status = String(b.status).trim().toLowerCase()
    if (!['open', 'closed'].includes(data.status)) errors.push('status harus open atau closed')
  } else if (!partial) data.status = 'open'
  if (b.note !== undefined) data.note = String(b.note || '').trim().slice(0, 300)
  else if (!partial) data.note = ''
  return { data, errors }
}
function departureRemaining(dep) { return Math.max(0, (Number(dep && dep.quota) || 0) - (Number(dep && dep.booked) || 0)) }
function checkDepartureQuota(dep, pax) {
  if (!dep) return { ok: true, reason: 'no-schedule', remaining: null }
  const remaining = departureRemaining(dep)
  if (dep.status === 'closed') return { ok: false, reason: 'closed', remaining }
  if (!Number.isInteger(pax) || pax < 1) return { ok: false, reason: 'invalid-pax', remaining }
  if (pax > remaining) return { ok: false, reason: 'full', remaining }
  return { ok: true, reason: 'available', remaining }
}
function shouldReturnQuota(prevStatus, nextStatus) {
  return prevStatus !== 'cancelled' && nextStatus === 'cancelled'
}
function shouldReserveQuota(prevStatus, nextStatus) {
  return prevStatus === 'cancelled' && nextStatus !== 'cancelled'
}
function effectivePaidAmount(order) {
  if (!order || order.status === 'cancelled') return 0
  const paid = Number(order.paidAmount)
  if (Number.isFinite(paid) && paid > 0) return Math.min(paid, Number(order.totalPrice) || paid)
  if (order.paymentStatus === 'paid' || order.status === 'paid') return Number(order.totalPrice) || 0
  if (order.paymentStatus === 'dp_paid' || order.status === 'dp_paid') return Number(order.dpAmount) || 0
  if (order.status === 'confirmed') return Number(order.totalPrice) || 0 // data lama
  return 0
}
function sanitizeOrderPatch(body, order = {}) {
  const b = body && typeof body === 'object' ? body : {}; const data = {}; const errors = []
  if (b.status !== undefined) {
    data.status = String(b.status).trim().toLowerCase()
    if (!ORDER_STATUSES.includes(data.status)) errors.push('status tidak valid')
  }
  if (b.paymentStatus !== undefined) {
    data.paymentStatus = String(b.paymentStatus).trim().toLowerCase()
    if (!PAYMENT_STATUSES.includes(data.paymentStatus)) errors.push('paymentStatus tidak valid')
  }
  if (b.paidAmount !== undefined) {
    data.paidAmount = Number(b.paidAmount)
    const total = Number(order.totalPrice) || 0
    if (!Number.isFinite(data.paidAmount) || data.paidAmount < 0 || (total > 0 && data.paidAmount > total)) errors.push('paidAmount harus 0 sampai total pesanan')
    else data.paidAmount = Math.round(data.paidAmount)
  }
  if (b.adminNote !== undefined) data.adminNote = String(b.adminNote || '').trim().slice(0, 1000)
  if (!Object.keys(data).length && !errors.length) errors.push('tidak ada perubahan')
  // Sinkronisasi wajar status <-> pembayaran bila admin hanya mengubah satu sisi.
  const total = Number(order.totalPrice) || 0, dp = Number(order.dpAmount) || 0
  if (data.status === 'dp_paid' && data.paymentStatus === undefined) data.paymentStatus = 'dp_paid'
  if (data.status === 'paid' && data.paymentStatus === undefined) data.paymentStatus = 'paid'
  if (data.status === 'waiting_dp' && data.paymentStatus === undefined) data.paymentStatus = 'unpaid'
  if (data.paymentStatus === 'paid' && data.paidAmount === undefined && total > 0) data.paidAmount = total
  if (data.paymentStatus === 'dp_paid' && data.paidAmount === undefined && !(Number(order.paidAmount) > 0)) data.paidAmount = dp
  if (data.paymentStatus === 'unpaid' && data.paidAmount === undefined) data.paidAmount = 0
  return { data, errors }
}
function orderMatchesSearch(order, q) {
  if (!q) return true
  const hay = [order.bookingCode, order.customerName, order.customerPhone,
  ...((order.items || []).flatMap(i => [i.title, i.slug]))].join(' ').toLowerCase()
  return hay.includes(String(q).toLowerCase())
}
function filterOrders(orders, filters = {}) {
  const { q = '', status = '', from = '', to = '', sort = 'newest' } = filters
  const out = (orders || []).filter(o => {
    if (status && status !== 'all' && o.status !== status) return false
    if (!orderMatchesSearch(o, q)) return false
    const dep = dateStringOf(o.departureDate)
    if (from && (!dep || dep < from)) return false
    if (to && (!dep || dep > to)) return false
    return true
  })
  const time = v => { const t = new Date(v || 0).getTime(); return Number.isNaN(t) ? 0 : t }
  if (sort === 'departure') out.sort((a, b) => (dateStringOf(a.departureDate) || '9999').localeCompare(dateStringOf(b.departureDate) || '9999') || time(b.createdAt) - time(a.createdAt))
  else out.sort((a, b) => time(b.createdAt) - time(a.createdAt))
  return out
}
function parseOrderFilters(query = {}) {
  const errors = []; const filters = {
    q: String(query.q || '').slice(0, 100).trim(),
    status: String(query.status || 'all').trim().toLowerCase(),
    from: String(query.from || '').trim(), to: String(query.to || '').trim(),
    sort: String(query.sort || 'newest').trim().toLowerCase(),
  }
  if (filters.status !== 'all' && !ORDER_STATUSES.includes(filters.status)) errors.push('status tidak valid')
  if (filters.from && !isDateString(filters.from)) errors.push('from harus YYYY-MM-DD')
  if (filters.to && !isDateString(filters.to)) errors.push('to harus YYYY-MM-DD')
  if (filters.from && filters.to && filters.from > filters.to) errors.push('rentang tanggal tidak valid')
  if (!['newest', 'departure'].includes(filters.sort)) errors.push('sort tidak valid')
  return { filters, errors }
}
// CSV: kutip selalu, gandakan kutip, dan netralkan formula injection (=,+,-,@,tab,CR di awal).
function csvCell(value) {
  let s = value === null || value === undefined ? '' : String(value)
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s
  return '"' + s.replace(/"/g, '""') + '"'
}
function buildOrdersCsv(orders) {
  const head = ['Kode Booking', 'Dibuat', 'Nama', 'WhatsApp', 'Kota', 'Titik Jemput', 'Tanggal Berangkat', 'Peserta', 'Paket', 'Total', 'DP', 'Sudah Dibayar', 'Status', 'Pembayaran', 'Catatan Pelanggan', 'Catatan Admin']
  const rows = (orders || []).map(o => [
    o.bookingCode || '', o.createdAt ? new Date(o.createdAt).toISOString() : '', o.customerName || '', o.customerPhone || '',
    o.customerCity || '', o.pickupPoint || '', dateStringOf(o.departureDate), o.pax || '',
    (o.items || []).map(i => `${i.title || i.slug || ''} x${i.quantity || 1}`).join('; '),
    Number(o.totalPrice) || 0, Number(o.dpAmount) || 0, effectivePaidAmount(o),
    ORDER_STATUS_LABELS[o.status] || o.status || '',
    PAYMENT_STATUS_LABELS[o.paymentStatus] || o.paymentStatus || '', o.note || '', o.adminNote || '',
  ])
  return '\uFEFF' + [head, ...rows].map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n'
}
function computeAdminStats({ orders = [], departures = [], pendingReviews = 0, now = new Date() } = {}) {
  const today = jakartaDateKey(now), month = today.slice(0, 7), in7 = addDaysKey(today, 7)
  const active = (orders || []).filter(o => o && o.status !== 'cancelled')
  const ordersToday = (orders || []).filter(o => jakartaDateKey(o.createdAt) === today).length
  const revenueThisMonth = active.filter(o => jakartaDateKey(o.createdAt).startsWith(month))
    .reduce((s, o) => s + effectivePaidAmount(o), 0)
  const upcoming = (departures || []).filter(d => d && d.date >= today && d.date <= in7)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
  const trend = []
  for (let i = 29; i >= 0; i--) {
    const date = addDaysKey(today, -i)
    const day = (orders || []).filter(o => jakartaDateKey(o.createdAt) === date)
    trend.push({ date, count: day.length, revenue: day.filter(o => o.status !== 'cancelled').reduce((s, o) => s + effectivePaidAmount(o), 0) })
  }
  const byPkg = new Map()
  for (const o of active) for (const item of o.items || []) {
    const key = item.slug || item.title || 'lainnya'
    const cur = byPkg.get(key) || { slug: item.slug || '', title: item.title || key, orders: 0, pax: 0, revenue: 0 }
    cur.orders += 1; cur.pax += Number(item.quantity) || 0; cur.revenue += Number(item.subtotal) || 0
    byPkg.set(key, cur)
  }
  const topPackages = [...byPkg.values()].sort((a, b) => b.pax - a.pax || b.orders - a.orders || b.revenue - a.revenue).slice(0, 5)
  return {
    ordersToday, departuresNext7Days: upcoming.length, upcomingDepartures: upcoming.slice(0, 10),
    revenueThisMonth, pendingReviews: Number(pendingReviews) || 0, trend30Days: trend, topPackages,
    pendingOrders: (orders || []).filter(o => o.status === 'pending').length,
    confirmedOrders: (orders || []).filter(o => o.status === 'confirmed').length,
    totalOrders: (orders || []).length,
    totalRevenue: active.reduce((s, o) => s + effectivePaidAmount(o), 0),
  }
}
function buildOrderWebhookPayload(order) {
  return {
    event: 'order.created', bookingCode: order.bookingCode || '',
    customerName: order.customerName || '', customerPhone: order.customerPhone || '',
    departureDate: dateStringOf(order.departureDate), pax: Number(order.pax) || 0,
    totalPrice: Number(order.totalPrice) || 0, dpAmount: Number(order.dpAmount) || 0,
    status: order.status || 'pending',
    items: (order.items || []).map(i => ({ slug: i.slug || '', title: i.title || '', quantity: Number(i.quantity) || 0, subtotal: Number(i.subtotal) || 0 })),
    createdAt: order.createdAt ? new Date(order.createdAt).toISOString() : new Date().toISOString(),
  }
}
function uniqueCopySlug(slug, existing) {
  const set = new Set(existing || []); let candidate = `${slug}-copy`, n = 2
  while (set.has(candidate)) { candidate = `${slug}-copy-${n}`; n++ }
  return candidate
}

// ---------- Fase 5: Trip Planner ----------
const PLANNER_INTERESTS = ['alam', 'budaya', 'kuliner', 'keluarga', 'petualangan', 'santai']
const HOTEL_CATEGORIES = ['budget', 'standard', 'premium']
const INTEREST_KEYWORDS = {
  alam: ['alam', 'kawah', 'gunung', 'pantai', 'pulau', 'air terjun', 'hutan', 'danau',
    'situ', 'sunrise', 'bromo', 'padar', 'komodo', 'pink beach', 'tebing', 'kebun', 'taman'],
  budaya: ['budaya', 'candi', 'borobudur', 'prambanan', 'kraton', 'keraton', 'malioboro',
    'kota tua', 'monas', 'museum', 'pura', 'tanah lot', 'desa adat', 'batik', 'sejarah'],
  kuliner: ['kuliner', 'sate', 'rawon', 'bakso', 'makanan', 'resto', 'cafe', 'kafe', 'kopi', 'klathak'],
  keluarga: ['keluarga', 'anak', 'trans studio', 'floating market', 'dusun bambu',
    'jatim park', 'taman safari', 'theme park', 'farmhouse', 'great asia', 'museum angkut'],
  petualangan: ['petualangan', 'sunrise', 'bromo', 'komodo', 'padar', 'rafting', 'trekking',
    'hiking', 'jeep', 'kawah', 'snorkeling', 'diving', 'tebing', 'gunung'],
  santai: ['santai', 'pantai', 'spa', 'sunset', 'danau', 'situ', 'floating', 'heha',
    'sky view', 'resort', 'pink beach', 'pandawa'],
}
function validatePlannerInput(body) {
  const b = body && typeof body === 'object' ? body : {}
  const errors = []
  const budgetPerPerson = Number(b.budgetPerPerson)
  if (!Number.isFinite(budgetPerPerson) || budgetPerPerson <= 0) {
    errors.push('budgetPerPerson harus lebih dari 0')
  }
  const pax = Number(b.pax)
  if (!Number.isInteger(pax) || pax < 1 || pax > 100) errors.push('pax harus bilangan bulat 1 sampai 100')
  const days = Number(b.days)
  if (!Number.isInteger(days) || days < 1 || days > 30) errors.push('days harus bilangan bulat 1 sampai 30')
  let interests = []
  if (b.interests !== undefined) {
    if (!Array.isArray(b.interests) || b.interests.some(i => !PLANNER_INTERESTS.includes(i))) {
      errors.push(`interests harus subset dari: ${PLANNER_INTERESTS.join(', ')}`)
    } else interests = [...new Set(b.interests)]
  }
  let hotelCategory = 'standard'
  if (b.hotelCategory !== undefined && b.hotelCategory !== '') {
    if (!HOTEL_CATEGORIES.includes(b.hotelCategory)) {
      errors.push(`hotelCategory harus salah satu dari: ${HOTEL_CATEGORIES.join(', ')}`)
    } else hotelCategory = b.hotelCategory
  }
  const city = typeof b.city === 'string' ? b.city.trim().slice(0, 80) : ''
  if (b.city !== undefined && typeof b.city !== 'string') errors.push('city harus teks')
  return { data: { budgetPerPerson, pax, days, city, interests, hotelCategory }, errors }
}
// Harga per orang untuk jumlah peserta ini: priceOption termurah yang cocok
// peserta (nama opsi memuat rentang "4–6 Pax" / "min 4 pax"; opsi tanpa
// batas peserta dianggap cocok), selain itu harga dasar paket.
function plannerPricePerPerson(pkg, pax) {
  const options = (pkg.priceOptions || []).filter(o => o && Number(o.price) > 0)
  const cocok = options.filter(o => {
    const name = String(o.name || '').toLowerCase()
    const range = name.match(/(\d+)\s*[–—-]\s*(\d+)/)
    if (range) return pax >= Number(range[1]) && pax <= Number(range[2])
    const min = name.match(/min(?:imal)?\s*(\d+)/)
    if (min) return pax >= Number(min[1])
    return true
  })
  if (cocok.length) return Math.min(...cocok.map(o => Number(o.price)))
  return Number(pkg.price) || 0
}
// Rincian estimasi transparan per orang; jumlah rincian == harga persis
// (sisa pembulatan masuk ke "other").
const BREAKDOWN_RATIOS = {
  budget: { transport: 0.30, hotel: 0.20, tickets: 0.25, meals: 0.15 },
  standard: { transport: 0.25, hotel: 0.30, tickets: 0.20, meals: 0.15 },
  premium: { transport: 0.20, hotel: 0.40, tickets: 0.15, meals: 0.15 },
}
function estimateBreakdown(pricePerPerson, hotelCategory = 'standard') {
  const price = Math.max(0, Math.round(Number(pricePerPerson) || 0))
  const r = BREAKDOWN_RATIOS[hotelCategory] || BREAKDOWN_RATIOS.standard
  const out = {
    transport: Math.round(price * r.transport),
    hotel: Math.round(price * r.hotel),
    tickets: Math.round(price * r.tickets),
    meals: Math.round(price * r.meals),
    other: 0,
  }
  out.other = price - (out.transport + out.hotel + out.tickets + out.meals)
  if (out.other < 0) { // harga sangat kecil: kurangi komponen terbesar
    const biggest = ['transport', 'hotel', 'tickets', 'meals']
      .sort((a, b) => out[b] - out[a])[0]
    out[biggest] += out.other
    out.other = 0
  }
  return out
}
const formatRupiah = n => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID')
// Skor 0-100: budget 40, durasi 20, minat 20, kota 15, unggulan 5.
// Kriteria yang tidak diisi pengguna (kota/minat) diberi nilai netral
// setengah agar paket tetap bisa dibandingkan secara adil.
function scorePlannerPackages(packages, input) {
  const { budgetPerPerson, pax, days, city = '', interests = [], hotelCategory = 'standard' } = input || {}
  const scored = (packages || [])
    .filter(pkg => pkg && pkg.active !== false && plannerPricePerPerson(pkg, pax) > 0)
    .map(pkg => {
      const pricePerPerson = plannerPricePerPerson(pkg, pax)
      const reasons = []
      // Budget (40): dalam budget = 32-40 (makin terpakai makin tinggi),
      // di atas budget turun cepat, nol pada 150% budget.
      const ratio = pricePerPerson / budgetPerPerson
      let budgetScore
      if (ratio <= 1) {
        budgetScore = 32 + 8 * ratio
        reasons.push(`Harga per orang ${formatRupiah(pricePerPerson)} masih dalam budget Anda`)
      } else {
        budgetScore = Math.max(0, 40 - (ratio - 1) * 80)
        if (ratio <= 1.2) reasons.push(`Harga per orang ${formatRupiah(pricePerPerson)} sedikit di atas budget Anda`)
      }
      // Durasi (20)
      const diff = Math.abs((Number(pkg.days) || 0) - days)
      const durationScore = Math.max(0, 20 - diff * 6)
      if (diff === 0) reasons.push(`Durasi ${pkg.days} hari sesuai rencana Anda`)
      else if (diff === 1) reasons.push(`Durasi ${pkg.days} hari mendekati rencana ${days} hari Anda`)
      // Kota (15)
      let cityScore = 7.5
      if (city) {
        const cocok = String(pkg.city || '').toLowerCase().includes(city.toLowerCase())
        cityScore = cocok ? 15 : 0
        if (cocok) reasons.push(`Berangkat dari / menjelajahi ${pkg.city} sesuai pilihan Anda`)
      }
      // Minat (20)
      let interestScore = 10
      if (interests.length) {
        const hay = [pkg.title, pkg.city, ...(pkg.highlights || [])].join(' ').toLowerCase()
        const matched = interests.filter(i =>
          (INTEREST_KEYWORDS[i] || []).some(k => hay.includes(k)))
        interestScore = 20 * (matched.length / interests.length)
        for (const i of matched) reasons.push(`Cocok untuk minat ${i}`)
      }
      const featuredScore = pkg.featured ? 5 : 0
      if (pkg.featured) reasons.push('Paket unggulan pilihan pelanggan lain')
      const score = Math.round(Math.min(100, Math.max(0,
        budgetScore + durationScore + cityScore + interestScore + featuredScore)))
      return {
        package: {
          slug: pkg.slug, title: pkg.title, city: pkg.city,
          days: pkg.days, nights: pkg.nights, price: pkg.price,
          thumbnail: pkg.thumbnail || '', type: pkg.type || 'private',
          featured: !!pkg.featured, highlights: pkg.highlights || [],
          priceOptions: pkg.priceOptions || [],
        },
        score,
        reasons,
        pricePerPerson,
        estimatedTotal: pricePerPerson * pax,
        breakdown: estimateBreakdown(pricePerPerson, hotelCategory),
      }
    })
  scored.sort((a, b) => b.score - a.score || a.pricePerPerson - b.pricePerPerson)
  return scored.slice(0, 3)
}

// ---------- Fase 5: Midtrans (logika murni) ----------
function midtransSignature({ order_id, status_code, gross_amount } = {}, serverKey) {
  return crypto.createHash('sha512')
    .update(`${order_id}${status_code}${gross_amount}${serverKey}`)
    .digest('hex')
}
function verifyMidtransSignature(payload, serverKey) {
  if (!payload || !serverKey || !payload.signature_key) return false
  if (!payload.order_id || !payload.status_code || payload.gross_amount === undefined) return false
  return timingSafeEqualStr(
    String(payload.signature_key).toLowerCase(),
    midtransSignature(payload, serverKey),
  )
}
// -> 'paid' | 'pending' | 'failed'
function mapMidtransStatus(transactionStatus, fraudStatus) {
  const tx = String(transactionStatus || '').toLowerCase()
  const fraud = String(fraudStatus || '').toLowerCase()
  if (tx === 'settlement') return 'paid'
  if (tx === 'capture') {
    if (fraud === 'deny') return 'failed'
    if (fraud === 'challenge') return 'pending'
    return 'paid' // accept / tanpa fraud_status
  }
  if (['deny', 'cancel', 'expire', 'failure', 'refund', 'partial_refund', 'chargeback'].includes(tx)) {
    return 'failed'
  }
  return 'pending' // pending, authorize, dan status tak dikenal: jangan ubah pembayaran
}
// Nominal tagihan berikutnya dari server: sisa DP dulu, lalu pelunasan.
function nextPaymentAmount(order) {
  const total = Number(order && order.totalPrice) || 0
  const dp = Number(order && order.dpAmount) || 0
  const paid = effectivePaidAmount(order)
  if (paid >= total) return 0
  return paid < dp ? dp - paid : total - paid
}
// Terapkan pembayaran masuk; mengembalikan field baru (tidak memutasi order).
// Status departed/cancelled tidak ditimpa.
function applyPaymentToOrder(order, amount) {
  const total = Number(order && order.totalPrice) || 0
  const before = Number(order && order.paidAmount) || 0
  const paidAmount = Math.min(total > 0 ? total : before + amount, before + Math.round(Number(amount) || 0))
  const paymentStatus = total > 0 && paidAmount >= total ? 'paid' : 'dp_paid'
  const keepStatus = order && ['departed', 'cancelled'].includes(order.status)
  return {
    paidAmount,
    paymentStatus,
    status: keepStatus ? order.status : paymentStatus,
  }
}

// ---------- Fase 5: promo ----------
function normalizePromoCode(code) {
  return String(code || '').trim().toUpperCase().slice(0, 32)
}
function computeDiscount(promo, subtotal) {
  const sub = Math.max(0, Math.round(Number(subtotal) || 0))
  if (!promo || sub <= 0) return 0
  let discount
  if (promo.type === 'percent') {
    discount = Math.round(sub * (Number(promo.value) || 0) / 100)
    const cap = Number(promo.maxDiscount) || 0
    if (cap > 0) discount = Math.min(discount, cap)
  } else {
    discount = Math.round(Number(promo.value) || 0)
  }
  return Math.max(0, Math.min(discount, sub))
}
// -> { valid, error?, discount, totalAfterDiscount }
function validatePromo(promo, subtotal, now = new Date()) {
  const sub = Math.round(Number(subtotal) || 0)
  const fail = error => ({ valid: false, error, discount: 0, totalAfterDiscount: sub })
  if (!promo) return fail('Kode promo tidak ditemukan')
  if (promo.active === false) return fail('Kode promo tidak aktif')
  const at = now instanceof Date ? now : new Date(now)
  if (promo.startsAt && new Date(promo.startsAt) > at) return fail('Kode promo belum dimulai')
  if (promo.endsAt && new Date(promo.endsAt) < at) return fail('Kode promo sudah kedaluwarsa')
  const quota = Number(promo.quota) || 0
  if (quota > 0 && (Number(promo.usedCount) || 0) >= quota) return fail('Kuota kode promo sudah habis')
  const minSpend = Number(promo.minSpend) || 0
  if (sub < minSpend) return fail(`Kode promo berlaku untuk belanja minimal ${formatRupiah(minSpend)}`)
  const discount = computeDiscount(promo, sub)
  if (discount <= 0) return fail('Kode promo tidak memberikan potongan untuk pesanan ini')
  return { valid: true, discount, totalAfterDiscount: sub - discount }
}
function sanitizePromoInput(body, { partial = false } = {}) {
  const b = body && typeof body === 'object' ? body : {}
  const data = {}
  const errors = []
  if (!partial || b.code !== undefined) {
    data.code = normalizePromoCode(b.code)
    if (!/^[A-Z0-9_-]{3,32}$/.test(data.code)) errors.push('code harus 3-32 karakter huruf/angka/-/_')
  }
  if (!partial || b.type !== undefined) {
    data.type = String(b.type || '').trim().toLowerCase()
    if (!['percent', 'fixed'].includes(data.type)) errors.push('type harus percent atau fixed')
  }
  if (!partial || b.value !== undefined) {
    data.value = Number(b.value)
    if (!Number.isFinite(data.value) || data.value <= 0) errors.push('value harus lebih dari 0')
    else if ((data.type || b.type) === 'percent' && data.value > 100) errors.push('value persen tidak boleh lebih dari 100')
    else data.value = Math.round(data.value)
  }
  for (const f of ['maxDiscount', 'minSpend']) {
    if (b[f] !== undefined) {
      data[f] = Number(b[f])
      if (!Number.isFinite(data[f]) || data[f] < 0) errors.push(`${f} tidak boleh negatif`)
      else data[f] = Math.round(data[f])
    } else if (!partial) data[f] = 0
  }
  if (b.quota !== undefined) {
    data.quota = Number(b.quota)
    if (!Number.isInteger(data.quota) || data.quota < 0) errors.push('quota harus bilangan bulat 0 (tak terbatas) atau lebih')
  } else if (!partial) data.quota = 0
  for (const f of ['startsAt', 'endsAt']) {
    if (b[f] !== undefined) {
      if (b[f] === null || b[f] === '') data[f] = null
      else {
        const d = new Date(b[f])
        if (Number.isNaN(d.getTime())) errors.push(`${f} tidak valid`)
        else data[f] = d
      }
    } else if (!partial) data[f] = null
  }
  if (data.startsAt && data.endsAt && data.startsAt > data.endsAt) {
    errors.push('startsAt tidak boleh setelah endsAt')
  }
  if (b.active !== undefined) data.active = !!b.active
  else if (!partial) data.active = true
  return { data, errors }
}

// ---------- Fase 5: multi-admin (password scrypt + role) ----------
// Format tersimpan: "saltHex:hashHex" (scrypt, key 64 byte).
function hashPassword(password, saltHex) {
  const salt = saltHex || crypto.randomBytes(16).toString('hex')
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex')
  return `${salt}:${hash}`
}
function verifyPassword(password, stored) {
  if (typeof stored !== 'string') return false
  const [salt, hash, extra] = stored.split(':')
  if (!salt || !hash || extra || !/^[0-9a-f]+$/i.test(salt) || !/^[0-9a-f]+$/i.test(hash)) return false
  try {
    const expected = Buffer.from(hash, 'hex')
    const actual = crypto.scryptSync(String(password), salt, expected.length)
    return actual.length === expected.length && crypto.timingSafeEqual(actual, expected)
  } catch { return false }
}
function normalizeUsername(username) {
  return String(username || '').trim().toLowerCase().slice(0, 32)
}
function isValidUsername(username) {
  return /^[a-z0-9_.-]{3,32}$/.test(username)
}
function isOwner(admin) {
  return !!admin && admin.role === 'owner'
}

module.exports = {
  escapeRegExp, escapeHtml, renderBlogInline, slugify, isSafeSlug, pickFields,
  normalizePhoneID, makeBookingCode, signToken, verifyToken, timingSafeEqualStr,
  createRateLimiter, isOriginAllowed, isSameOrigin, allowedOrigins, DEFAULT_ORIGINS,
  priceOrder, OrderError, parseDepartureDate,
  sanitizePackageInput, sanitizeBlogInput, PACKAGE_FIELDS, BLOG_FIELDS, PACKAGE_TYPES,
  parsePackageFilters, applyPackageFilters, DURATION_FILTERS, BUDGET_FILTERS, SORT_FILTERS,
  cleanReviewText, sanitizeReviewInput, summarizeReviews,
  escapeXml, buildSitemapXml, STATIC_SITEMAP_ROUTES, SITE_BASE_URL,
  ORDER_STATUSES, PAYMENT_STATUSES, ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS,
  isDateString, dateStringOf, jakartaDateKey, addDaysKey, validateDepartureInput,
  departureRemaining, checkDepartureQuota, shouldReturnQuota, shouldReserveQuota,
  effectivePaidAmount, sanitizeOrderPatch, filterOrders, parseOrderFilters,
  csvCell, buildOrdersCsv, computeAdminStats, buildOrderWebhookPayload, uniqueCopySlug,
  PLANNER_INTERESTS, HOTEL_CATEGORIES, INTEREST_KEYWORDS, validatePlannerInput,
  plannerPricePerPerson, estimateBreakdown, scorePlannerPackages, formatRupiah,
  midtransSignature, verifyMidtransSignature, mapMidtransStatus,
  nextPaymentAmount, applyPaymentToOrder,
  normalizePromoCode, computeDiscount, validatePromo, sanitizePromoInput,
  ADMIN_ROLES, hashPassword, verifyPassword, normalizeUsername, isValidUsername, isOwner,
}
