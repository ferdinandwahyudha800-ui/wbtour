// SALINAN OTOMATIS dari src/backend — JANGAN EDIT FILE INI.
// Edit sumbernya di src/backend, lalu jalankan `npm run sync:functions`
// (atau cukup `firebase deploy`, predeploy hook menyinkronkan ulang).
'use strict'
// Backend Wahyu Bandung Tour — Express + Mongoose.
// Semua secret HANYA dari environment variable. Tidak ada fallback hardcoded.
//
// Dua mode jalan, satu logika yang sama:
//   1. Server biasa (lokal/Railway): `node index.js` -> app.listen().
//   2. Cloud Functions (Firebase): functions/index.js mengimpor { app }
//      dari salinan file ini di functions/backend/ dan membungkusnya
//      dengan onRequest — TANPA listen. Salinan itu dibuat otomatis oleh
//      scripts/sync-functions.mjs (predeploy Firebase); JANGAN edit manual,
//      edit file ini lalu deploy/sync ulang.
// Koneksi MongoDB lazy (lihat lib/db.js): tidak connect saat modul dimuat,
// connect saat request pertama, lalu di-cache antar-request/invocation.
const express = require('express')
const multer = require('multer')
const cloudinary = require('cloudinary').v2
const mongoose = require('mongoose')
const {
  escapeRegExp, slugify, isSafeSlug, normalizePhoneID, makeBookingCode,
  signToken, verifyToken, timingSafeEqualStr, createRateLimiter,
  isOriginAllowed, isSameOrigin, priceOrder, OrderError, parseDepartureDate,
  sanitizePackageInput, sanitizeBlogInput, parsePackageFilters, applyPackageFilters,
  sanitizeReviewInput, buildSitemapXml,
  validateDepartureInput, departureRemaining, checkDepartureQuota,
  shouldReturnQuota, shouldReserveQuota, sanitizeOrderPatch,
  filterOrders, parseOrderFilters, buildOrdersCsv, computeAdminStats,
  buildOrderWebhookPayload, uniqueCopySlug, dateStringOf, jakartaDateKey, addDaysKey,
  validatePlannerInput, scorePlannerPackages,
  verifyMidtransSignature, mapMidtransStatus, nextPaymentAmount, applyPaymentToOrder,
  normalizePromoCode, validatePromo, sanitizePromoInput,
  hashPassword, verifyPassword, normalizeUsername, isValidUsername, isOwner,
  effectivePaidAmount,
} = require('./lib/core')
const { createDbConnector, MONGO_CONNECT_OPTIONS } = require('./lib/db')

const app = express()
const PORT = process.env.PORT || 3000
const IS_PROD = process.env.NODE_ENV === 'production'
// MONGO_URL diterima sebagai alias (nama yang umum dipakai di dashboard).
const MONGO_URI = process.env.MONGO_URI || process.env.MONGO_URL || ''
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || ''
const ADMIN_TOKEN_SECRET = process.env.ADMIN_TOKEN_SECRET || ''
const ORDER_WEBHOOK_URL = process.env.ORDER_WEBHOOK_URL || ''
// Midtrans (Fase 5): server key RAHASIA, hanya di backend. Client key publik.
// Tanpa server key, pembayaran online nonaktif (503) dan booking tetap jalan.
const MIDTRANS_SERVER_KEY = process.env.MIDTRANS_SERVER_KEY || ''
const MIDTRANS_CLIENT_KEY = process.env.MIDTRANS_CLIENT_KEY || ''
const MIDTRANS_IS_PRODUCTION = process.env.MIDTRANS_IS_PRODUCTION === 'true'
const CLOUDINARY_READY = !!(
  process.env.CLOUDINARY_CLOUD_NAME &&
  process.env.CLOUDINARY_API_KEY &&
  process.env.CLOUDINARY_API_SECRET
)

// Di production mode server: fail-fast, sebut NAMA variabel yang kurang
// (bukan nilainya). Mode Cloud Functions TIDAK boleh exit di sini: Firebase
// memuat kode ini saat deploy untuk analisis, ketika secret belum tersedia;
// kekurangan konfigurasi di sana dibalas 503 bersih per-request.
const IS_MAIN = require.main === module
if (IS_PROD && IS_MAIN) {
  const required = { MONGO_URI, ADMIN_PASSWORD, ADMIN_TOKEN_SECRET }
  const missing = Object.entries(required).filter(([, v]) => !v).map(([k]) => k)
  if (missing.length) {
    console.error(`Environment variable wajib belum diatur: ${missing.join(', ')}`)
    process.exit(1)
  }
}
if (CLOUDINARY_READY) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  })
}

// Di belakang Firebase Hosting/Cloud Functions (dan Railway) IP klien ada
// di X-Forwarded-For; tanpa ini req.ip = IP proxy dan rate-limit login/
// order jadi satu ember untuk semua orang. Catatan jujur: header ini bisa
// dipalsukan bila function diakses langsung lewat URL *.cloudfunctions.net,
// jadi rate-limit in-memory ini rem kasar, bukan keamanan utama (lihat
// README-FIREBASE.md). Keamanan utama tetap password + token + CORS.
app.set('trust proxy', true)
app.disable('x-powered-by')

// bufferCommands mati: query tanpa koneksi gagal cepat (handler membalas
// 503), bukan menggantung menunggu buffer sampai timeout Hosting 60 detik.
mongoose.set('bufferCommands', false)
mongoose.set('strictQuery', false)

// ---------- CORS ketat (allowlist) ----------
app.use((req, res, next) => {
  const origin = req.headers.origin
  if (origin) {
    const host = req.headers['x-forwarded-host'] || req.headers.host
    if (!isSameOrigin(origin, host) && !isOriginAllowed(origin, process.env.CORS_ORIGINS)) {
      return res.status(403).json({ error: 'Origin tidak diizinkan' })
    }
    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Vary', 'Origin')
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204)
  next()
})
app.use(express.json({ limit: '1mb' }))

// ---------- koneksi MongoDB lazy (serverless-friendly) ----------
// Request pertama yang butuh DB memicu connect; berikutnya memakai koneksi
// yang sama. Bila DB gagal/tidak dikonfigurasi, request tetap diteruskan:
// handler yang butuh DB membalas 503 bersih (requireDb / cek readyState),
// sedangkan endpoint tanpa DB (health, payments/config, login owner)
// tetap bekerja. ensureDb tidak pernah throw dan tidak menggantung:
// timeout server-selection 8 detik + cooldown retry 30 detik (lib/db.js).
const dbConnector = createDbConnector({
  connect: () => mongoose.connect(MONGO_URI, MONGO_CONNECT_OPTIONS),
  isConnected: () => mongoose.connection.readyState === 1,
  hasUri: () => !!MONGO_URI,
  onConnected: async () => { await seedIfEmpty() },
})
const ensureDb = () => dbConnector.ensure()
app.use(async (req, res, next) => {
  if (req.path.startsWith('/api/') || req.path === '/sitemap.xml') {
    await ensureDb()
  }
  next()
})

// ---------- rate limit ----------
const loginLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 5 })
const orderLimiter = createRateLimiter({ windowMs: 60 * 60 * 1000, max: 10 })
const reviewLimiter = createRateLimiter({ windowMs: 60 * 60 * 1000, max: 5 })
const plannerLimiter = createRateLimiter({ windowMs: 60 * 60 * 1000, max: 60 })
const promoLimiter = createRateLimiter({ windowMs: 60 * 60 * 1000, max: 30 })

// ---------- model ----------
const packageSchema = new mongoose.Schema({
  id: Number,
  slug: { type: String, unique: true },
  title: String,
  city: String,
  days: Number,
  nights: Number,
  price: Number,
  thumbnail: String,
  thumbnailLarge: String,
  highlights: [String],
  includes: [String],
  excludes: [String],
  itinerary: [[String]],
  priceOptions: [{ name: String, price: Number }],
  type: { type: String, enum: ['open', 'private'], default: 'private' },
  gallery: [String],
  meetingPoint: String,
  seoTitle: String,
  seoDescription: String,
  featured: { type: Boolean, default: false },
  sortOrder: { type: Number, default: 0 },
  active: { type: Boolean, default: true },
}, { timestamps: true })

const orderSchema = new mongoose.Schema({
  bookingCode: { type: String, unique: true, sparse: true },
  customerName: String,
  customerPhone: String,
  items: mongoose.Schema.Types.Mixed,
  note: String,
  totalPrice: Number,
  dpAmount: Number,
  pax: Number,
  departureDate: Date,
  pickupPoint: String,
  customerCity: String,
  source: String,
  status: { type: String, default: 'pending' },
  paymentStatus: { type: String, enum: ['unpaid', 'dp_paid', 'paid'], default: 'unpaid' },
  paidAmount: { type: Number, default: 0 },
  adminNote: { type: String, default: '' },
  // Kuota yang benar-benar tereservasi untuk order ini (agar bisa dikembalikan tepat sekali).
  quotaReservations: [{ packageSlug: String, date: String, pax: Number }],
  // Promo (Fase 5): totalPrice = subtotalPrice - discountAmount.
  promoCode: { type: String, default: '' },
  subtotalPrice: Number,
  discountAmount: { type: Number, default: 0 },
  promoReturned: { type: Boolean, default: false }, // kuota promo sudah dikembalikan
  // Pembayaran Midtrans (Fase 5).
  paymentGateway: { type: String, default: '' },
  paymentOrderId: { type: String, default: '', index: true },
  paymentAmount: { type: Number, default: 0 },
  paymentStatusGateway: { type: String, default: '' }, // pending | paid | failed
  // order_id Midtrans yang sudah diterapkan (idempotensi webhook).
  paymentSettledOrderIds: [{ type: String }],
  lastPaymentNotificationId: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now },
})

const blogSchema = new mongoose.Schema({
  slug: { type: String, unique: true },
  title: String,
  excerpt: String,
  content: String,
  category: String,
  thumbnail: String,
  author: String,
  published: { type: Boolean, default: false },
  seoTitle: String,
  seoDescription: String,
  createdAt: { type: Date, default: Date.now },
}, { timestamps: true })

const reviewSchema = new mongoose.Schema({
  packageSlug: { type: String, default: '', index: true },
  name: { type: String, required: true },
  city: String,
  rating: { type: Number, required: true, min: 1, max: 5 },
  text: { type: String, required: true },
  approved: { type: Boolean, default: false, index: true },
}, { timestamps: true })

const departureSchema = new mongoose.Schema({
  packageSlug: { type: String, required: true, index: true },
  date: { type: String, required: true }, // YYYY-MM-DD (tanpa zona waktu)
  quota: { type: Number, required: true, min: 0 },
  booked: { type: Number, default: 0, min: 0 },
  status: { type: String, enum: ['open', 'closed'], default: 'open' },
  note: { type: String, default: '' },
}, { timestamps: true })
departureSchema.index({ packageSlug: 1, date: 1 }, { unique: true })

const promoSchema = new mongoose.Schema({
  code: { type: String, unique: true, uppercase: true, trim: true },
  type: { type: String, enum: ['percent', 'fixed'], required: true },
  value: { type: Number, required: true, min: 0 },
  maxDiscount: { type: Number, default: 0 }, // 0 = tanpa batas (khusus percent)
  minSpend: { type: Number, default: 0 },
  quota: { type: Number, default: 0 }, // 0 = tak terbatas
  usedCount: { type: Number, default: 0, min: 0 },
  startsAt: { type: Date, default: null },
  endsAt: { type: Date, default: null },
  active: { type: Boolean, default: true },
}, { timestamps: true })

const adminUserSchema = new mongoose.Schema({
  username: { type: String, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true }, // scrypt "salt:hash" hex
  role: { type: String, enum: ['owner', 'staff'], default: 'staff' },
  active: { type: Boolean, default: true },
}, { timestamps: true })

const auditLogSchema = new mongoose.Schema({
  actor: { type: String, default: '' },
  role: { type: String, default: '' },
  action: { type: String, index: true },
  entity: String,
  entityId: String,
  summary: String,
  createdAt: { type: Date, default: Date.now, index: true },
})

const Promo = mongoose.model('Promo', promoSchema)
const AdminUser = mongoose.model('AdminUser', adminUserSchema)
const AuditLog = mongoose.model('AuditLog', auditLogSchema)
const Package = mongoose.model('Package', packageSchema)
const Departure = mongoose.model('Departure', departureSchema)
const Review = mongoose.model('Review', reviewSchema)
const Order = mongoose.model('Order', orderSchema)
const Blog = mongoose.model('Blog', blogSchema)

// ---------- helper ----------
function serverError(res, err) {
  console.error(err && err.message ? err.message : err)
  return res.status(500).json({ error: 'Terjadi kesalahan pada server' })
}
function requireDb(req, res, next) {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ error: 'Database belum terhubung, coba lagi sebentar' })
  }
  next()
}
function requireAuth(req, res, next) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : ''
  const payload = verifyToken(ADMIN_TOKEN_SECRET, token)
  if (!payload) {
    return res.status(401).json({ error: 'Unauthorized' })
  }
  req.admin = { username: payload.sub, role: payload.role }
  next()
}
function requireOwner(req, res, next) {
  if (!isOwner(req.admin)) {
    return res.status(403).json({ error: 'Hanya owner yang dapat melakukan tindakan ini' })
  }
  next()
}
// Audit log mutasi admin (Fase 5): fire-and-forget, kegagalan audit tidak
// menggagalkan tindakan admin. Ringkasan TIDAK boleh memuat password/secret.
function audit(req, action, entity, entityId, summary) {
  if (mongoose.connection.readyState !== 1) return
  AuditLog.create({
    actor: (req.admin && req.admin.username) || 'admin',
    role: (req.admin && req.admin.role) || '',
    action, entity, entityId: String(entityId || ''),
    summary: String(summary || '').slice(0, 500),
  }).catch(err => console.error('Audit log gagal:', err.message))
}
// Kuota promo: increment atomik bersyarat (quota 0 = tak terbatas).
async function claimPromoQuota(promoId) {
  return Promo.findOneAndUpdate(
    { _id: promoId, $expr: { $or: [{ $eq: ['$quota', 0] }, { $lt: ['$usedCount', '$quota'] }] } },
    { $inc: { usedCount: 1 } },
    { new: true },
  )
}
async function returnPromoQuota(code) {
  if (!code) return
  await Promo.updateOne(
    { code },
    [{ $set: { usedCount: { $max: [0, { $subtract: ['$usedCount', 1] }] } } }],
  )
}

function serializeDeparture(dep) {
  const obj = dep && dep.toObject ? dep.toObject() : { ...dep }
  return { ...obj, remaining: departureRemaining(obj) }
}
// Reservasi kuota atomik bersyarat: hanya berhasil bila masih cukup.
// Mengembalikan { reservations, error } — error string bila penuh/ditutup.
async function reserveQuota(pricedItems, dateStr) {
  const bySlug = new Map()
  for (const item of pricedItems) bySlug.set(item.slug, (bySlug.get(item.slug) || 0) + item.quantity)
  const reservations = []
  for (const [slug, pax] of bySlug) {
    const dep = await Departure.findOne({ packageSlug: slug, date: dateStr })
    if (!dep) continue // tanpa jadwal: booking diterima sebagai permintaan
    const check = checkDepartureQuota(dep.toObject(), pax)
    if (!check.ok) {
      await releaseQuota(reservations)
      return {
        reservations: [],
        error: check.reason === 'closed'
          ? `Keberangkatan ${slug} pada ${dateStr} ditutup`
          : `Kuota keberangkatan ${slug} pada ${dateStr} tidak cukup (sisa ${check.remaining} kursi)`,
      }
    }
    const updated = await Departure.findOneAndUpdate(
      { _id: dep._id, status: 'open', $expr: { $lte: [{ $add: ['$booked', pax] }, '$quota'] } },
      { $inc: { booked: pax } },
      { new: true },
    )
    if (!updated) { // kalah balapan dengan booking lain
      await releaseQuota(reservations)
      return { reservations: [], error: `Kuota keberangkatan ${slug} pada ${dateStr} baru saja habis` }
    }
    reservations.push({ packageSlug: slug, date: dateStr, pax })
  }
  return { reservations, error: '' }
}
async function releaseQuota(reservations) {
  for (const r of reservations || []) {
    // booked tidak boleh negatif meski data pernah diubah manual.
    await Departure.updateOne(
      { packageSlug: r.packageSlug, date: r.date },
      [{ $set: { booked: { $max: [0, { $subtract: ['$booked', r.pax] }] } } }],
    )
  }
}
async function notifyOrderWebhook(order) {
  if (!ORDER_WEBHOOK_URL) return
  let url
  try { url = new URL(ORDER_WEBHOOK_URL) } catch { console.error('ORDER_WEBHOOK_URL tidak valid, webhook dilewati'); return }
  if (!['http:', 'https:'].includes(url.protocol)) return
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 3000)
  try {
    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(buildOrderWebhookPayload(order.toObject ? order.toObject() : order)),
      signal: controller.signal,
    })
  } catch (err) {
    console.error('Webhook pesanan gagal (booking tetap tersimpan):', err.message)
  } finally { clearTimeout(timer) }
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!/^image\/(jpeg|png|webp|gif)$/.test(file.mimetype)) return cb(new Error('Hanya file gambar'))
    cb(null, true)
  },
})

// ---------- auth ----------
// Tanpa username / username 'owner': password env ADMIN_PASSWORD sebagai
// owner bootstrap (selalu jalan). Username lain: cek AdminUser aktif.
app.post('/api/admin/login', async (req, res) => {
  if (!ADMIN_TOKEN_SECRET) {
    return res.status(503).json({ error: 'Login admin belum dikonfigurasi di server' })
  }
  const ip = req.ip || 'unknown'
  if (loginLimiter.isLimited(ip)) {
    return res.status(429).json({ error: 'Terlalu banyak percobaan login, coba lagi nanti' })
  }
  const password = String((req.body && req.body.password) || '')
  const username = normalizeUsername(req.body && req.body.username)
  try {
    if (username && username !== 'owner') {
      if (mongoose.connection.readyState !== 1) {
        return res.status(503).json({ error: 'Database belum terhubung, coba lagi sebentar' })
      }
      const user = await AdminUser.findOne({ username, active: true })
      if (!user || !verifyPassword(password, user.passwordHash)) {
        loginLimiter.record(ip)
        return res.status(401).json({ error: 'Username atau password salah' })
      }
      loginLimiter.clear(ip)
      return res.json({
        token: signToken(ADMIN_TOKEN_SECRET, { sub: user.username, role: user.role }),
        user: { username: user.username, role: user.role },
      })
    }
    if (!ADMIN_PASSWORD) {
      return res.status(503).json({ error: 'Login admin belum dikonfigurasi di server' })
    }
    if (!timingSafeEqualStr(password, ADMIN_PASSWORD)) {
      loginLimiter.record(ip)
      return res.status(401).json({ error: 'Password salah' })
    }
    loginLimiter.clear(ip)
    res.json({
      token: signToken(ADMIN_TOKEN_SECRET, { sub: 'owner', role: 'owner' }),
      user: { username: 'owner', role: 'owner' },
    })
  } catch (err) { serverError(res, err) }
})

app.get('/api/admin/me', requireAuth, (req, res) => {
  res.json({ username: req.admin.username, role: req.admin.role })
})

// ---------- health ----------
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    message: 'Backend wbtour jalan',
    db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
  })
})

// ---------- upload ----------
app.post('/api/upload', requireAuth, upload.single('image'), async (req, res) => {
  if (!CLOUDINARY_READY) return res.status(503).json({ error: 'Upload gambar belum dikonfigurasi di server' })
  if (!req.file) return res.status(400).json({ error: 'Tidak ada file' })
  try {
    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder: 'wbtour', resource_type: 'image' },
        (error, result) => (error ? reject(error) : resolve(result)),
      )
      stream.end(req.file.buffer)
    })
    res.json({ url: result.secure_url })
  } catch (err) {
    serverError(res, err)
  }
})

// ---------- Trip Planner (Fase 5) ----------
app.post('/api/planner/recommend', async (req, res) => {
  const ip = req.ip || 'unknown'
  if (plannerLimiter.isLimited(ip)) {
    return res.status(429).json({ error: 'Terlalu banyak permintaan, coba lagi nanti' })
  }
  const { data, errors } = validatePlannerInput(req.body)
  if (errors.length) return res.status(400).json({ error: errors.join(', ') })
  plannerLimiter.record(ip)
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ error: 'Database belum terhubung, coba lagi sebentar' })
  }
  try {
    const packages = await Package.find({ active: { $ne: false } })
    res.json({ recommendations: scorePlannerPackages(packages.map(p => p.toObject()), data) })
  } catch (err) { serverError(res, err) }
})

// ---------- pembayaran Midtrans (Fase 5) ----------
app.get('/api/payments/config', (req, res) => {
  res.json({
    enabled: !!MIDTRANS_SERVER_KEY,
    clientKey: MIDTRANS_CLIENT_KEY || null, // client key memang publik
    isProduction: MIDTRANS_IS_PRODUCTION,
  })
})

app.post('/api/orders/:bookingCode/payments', async (req, res) => {
  // Cek konfigurasi SEBELUM DB: tanpa server key selalu 503 yang jelas.
  if (!MIDTRANS_SERVER_KEY) {
    return res.status(503).json({ error: 'Pembayaran online belum diaktifkan' })
  }
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ error: 'Database belum terhubung, coba lagi sebentar' })
  }
  try {
    const order = await Order.findOne({ bookingCode: req.params.bookingCode })
    if (!order) return res.status(404).json({ error: 'Pesanan tidak ditemukan' })
    if (order.status === 'cancelled') {
      return res.status(400).json({ error: 'Pesanan sudah dibatalkan' })
    }
    const amount = nextPaymentAmount(order.toObject()) // nominal dari server
    if (amount <= 0) return res.status(400).json({ error: 'Pesanan sudah lunas' })
    const orderId = `WB-${order.bookingCode}-${Date.now().toString(36)}`
    // Simpan dulu agar webhook yang datang cepat tetap menemukan order ini.
    order.paymentGateway = 'midtrans'
    order.paymentOrderId = orderId
    order.paymentAmount = amount
    order.paymentStatusGateway = 'pending'
    await order.save()

    const base = MIDTRANS_IS_PRODUCTION
      ? 'https://app.midtrans.com'
      : 'https://app.sandbox.midtrans.com'
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 10000)
    let snap
    try {
      const resp = await fetch(`${base}/snap/v1/transactions`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Authorization: 'Basic ' + Buffer.from(`${MIDTRANS_SERVER_KEY}:`).toString('base64'),
        },
        body: JSON.stringify({
          transaction_details: { order_id: orderId, gross_amount: amount },
          item_details: [{
            id: order.bookingCode,
            name: `Pembayaran ${order.bookingCode}`.slice(0, 50),
            price: amount, quantity: 1,
          }],
          customer_details: {
            first_name: String(order.customerName || '').slice(0, 50),
            phone: order.customerPhone || '',
          },
          credit_card: { secure: true },
        }),
        signal: controller.signal,
      })
      if (!resp.ok) throw new Error(`Midtrans menolak transaksi (HTTP ${resp.status})`)
      snap = await resp.json()
    } catch (err) {
      order.paymentStatusGateway = 'failed'
      await order.save().catch(() => {})
      console.error('Buat transaksi Midtrans gagal:', err.message)
      return res.status(502).json({ error: 'Gagal membuat transaksi pembayaran, coba lagi' })
    } finally { clearTimeout(timer) }
    res.json({
      snapToken: snap.token,
      redirectUrl: snap.redirect_url,
      amount,
      orderId,
      isProduction: MIDTRANS_IS_PRODUCTION,
    })
  } catch (err) { serverError(res, err) }
})

app.get('/api/orders/:bookingCode/payment-status', requireDb, async (req, res) => {
  try {
    const order = await Order.findOne({ bookingCode: req.params.bookingCode })
    if (!order) return res.status(404).json({ error: 'Pesanan tidak ditemukan' })
    const paidAmount = effectivePaidAmount(order.toObject())
    res.json({
      bookingCode: order.bookingCode,
      status: order.status,
      paymentStatus: order.paymentStatus,
      totalPrice: order.totalPrice,
      dpAmount: order.dpAmount,
      paidAmount,
      remaining: Math.max(0, (Number(order.totalPrice) || 0) - paidAmount),
    })
  } catch (err) { serverError(res, err) }
})

// Webhook notifikasi Midtrans. Urutan cek penting: konfigurasi (503) ->
// signature (403) -> DB (503) -> order (404) -> nominal (400).
app.post('/api/payments/midtrans/notification', async (req, res) => {
  if (!MIDTRANS_SERVER_KEY) {
    return res.status(503).json({ error: 'Pembayaran online belum diaktifkan' })
  }
  const body = req.body || {}
  if (!body.order_id || !body.status_code || body.gross_amount === undefined || !body.signature_key) {
    return res.status(400).json({ error: 'Notifikasi tidak lengkap' })
  }
  if (!verifyMidtransSignature(body, MIDTRANS_SERVER_KEY)) {
    return res.status(403).json({ error: 'Signature tidak valid' })
  }
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ error: 'Database belum terhubung, coba lagi sebentar' })
  }
  try {
    const order = await Order.findOne({
      $or: [
        { paymentOrderId: String(body.order_id) },
        { paymentSettledOrderIds: String(body.order_id) },
      ],
    })
    if (!order) return res.status(404).json({ error: 'Pesanan tidak ditemukan' })
    // Idempotent: notifikasi order_id yang sudah diterapkan tidak menambah lagi.
    if ((order.paymentSettledOrderIds || []).includes(String(body.order_id))) {
      return res.json({ ok: true, duplicate: true, bookingCode: order.bookingCode })
    }
    const gross = Math.round(Number(body.gross_amount))
    if (!Number.isFinite(gross) || gross !== Math.round(Number(order.paymentAmount) || 0)) {
      console.error(
        `Webhook Midtrans nominal tidak cocok: order_id=${body.order_id} ` +
        `gross=${body.gross_amount} tersimpan=${order.paymentAmount}`)
      return res.status(400).json({ error: 'Nominal pembayaran tidak cocok' })
    }
    const mapped = mapMidtransStatus(body.transaction_status, body.fraud_status)
    order.paymentStatusGateway = mapped
    order.lastPaymentNotificationId = String(body.order_id)
    if (mapped === 'paid') {
      const fields = applyPaymentToOrder(
        { ...order.toObject(), paidAmount: effectivePaidAmount(order.toObject()) }, gross)
      order.paidAmount = fields.paidAmount
      order.paymentStatus = fields.paymentStatus
      order.status = fields.status
      order.paymentSettledOrderIds = [...(order.paymentSettledOrderIds || []), String(body.order_id)]
    } else if (mapped === 'pending') {
      if (effectivePaidAmount(order.toObject()) === 0 &&
          !['cancelled', 'departed'].includes(order.status)) {
        order.status = 'waiting_dp'
      }
    }
    // mapped 'failed': cukup catat paymentStatusGateway, status pesanan tetap.
    await order.save()
    res.json({
      ok: true, bookingCode: order.bookingCode,
      status: order.status, paymentStatus: order.paymentStatus,
    })
  } catch (err) { serverError(res, err) }
})

// ---------- promo: validasi publik (Fase 5) ----------
app.post('/api/promos/validate', async (req, res) => {
  const ip = req.ip || 'unknown'
  if (promoLimiter.isLimited(ip)) {
    return res.status(429).json({ valid: false, error: 'Terlalu banyak permintaan, coba lagi nanti' })
  }
  const code = normalizePromoCode(req.body && req.body.code)
  const subtotal = Number(req.body && req.body.subtotal)
  if (!/^[A-Z0-9_-]{3,32}$/.test(code)) {
    return res.status(400).json({ valid: false, error: 'Kode promo tidak valid' })
  }
  if (!Number.isFinite(subtotal) || subtotal <= 0) {
    return res.status(400).json({ valid: false, error: 'Subtotal tidak valid' })
  }
  promoLimiter.record(ip)
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ valid: false, error: 'Database belum terhubung, coba lagi sebentar' })
  }
  try {
    const promo = await Promo.findOne({ code })
    const result = validatePromo(promo ? promo.toObject() : null, subtotal)
    if (!result.valid) return res.status(400).json({ valid: false, error: result.error })
    res.json({
      valid: true, code,
      discount: result.discount,
      totalAfterDiscount: result.totalAfterDiscount,
    })
  } catch (err) { serverError(res, err) }
})

// ---------- packages: publik ----------
app.get('/api/packages', async (req, res) => {
  try {
    // Validasi enum dulu (400), baru cek DB (503).
    const { filters, errors } = parsePackageFilters(req.query)
    if (errors.length) return res.status(400).json({ error: errors.join(', ') })
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database belum terhubung, coba lagi sebentar' })
    }
    // Katalog kecil: ambil paket aktif lalu filter/sortir dengan logika
    // murni yang sama dengan unit test (lib/core.applyPackageFilters).
    const packages = await Package.find({ active: { $ne: false } })
    res.json(applyPackageFilters(packages.map(p => p.toObject()), filters))
  } catch (err) { serverError(res, err) }
})

app.get('/api/packages/:slug', requireDb, async (req, res) => {
  try {
    if (!isSafeSlug(req.params.slug)) return res.status(404).json({ error: 'Paket tidak ditemukan' })
    const pkg = await Package.findOne({ slug: req.params.slug, active: { $ne: false } })
    if (!pkg) return res.status(404).json({ error: 'Paket tidak ditemukan' })
    res.json(pkg)
  } catch (err) { serverError(res, err) }
})

// ---------- jadwal keberangkatan: publik ----------
app.get('/api/packages/:slug/departures', requireDb, async (req, res) => {
  try {
    if (!isSafeSlug(req.params.slug)) return res.status(404).json({ error: 'Paket tidak ditemukan' })
    const deps = await Departure.find({
      packageSlug: req.params.slug, status: 'open', date: { $gte: jakartaDateKey() },
    }).sort({ date: 1 }).limit(60)
    res.json(deps.map(serializeDeparture))
  } catch (err) { serverError(res, err) }
})

// ---------- jadwal keberangkatan: admin ----------
app.get('/api/admin/departures', requireAuth, requireDb, async (req, res) => {
  try {
    const filter = {}
    if (req.query.packageSlug) {
      if (!isSafeSlug(String(req.query.packageSlug))) return res.status(400).json({ error: 'packageSlug tidak valid' })
      filter.packageSlug = String(req.query.packageSlug)
    }
    if (req.query.upcoming === '1') filter.date = { $gte: jakartaDateKey() }
    const deps = await Departure.find(filter).sort({ date: 1, packageSlug: 1 }).limit(500)
    res.json(deps.map(serializeDeparture))
  } catch (err) { serverError(res, err) }
})

app.post('/api/admin/departures', requireAuth, requireDb, async (req, res) => {
  try {
    const { data, errors } = validateDepartureInput(req.body)
    if (errors.length) return res.status(400).json({ error: errors.join(', ') })
    const pkg = await Package.findOne({ slug: data.packageSlug })
    if (!pkg) return res.status(400).json({ error: 'Paket tidak ditemukan' })
    const dep = await Departure.create({ ...data, booked: 0 })
    audit(req, 'departure.create', 'departure', dep._id,
      `Jadwal ${dep.packageSlug} ${dep.date} kuota ${dep.quota} dibuat`)
    res.status(201).json(serializeDeparture(dep))
  } catch (err) {
    if (err && err.code === 11000) return res.status(400).json({ error: 'Jadwal paket pada tanggal itu sudah ada' })
    serverError(res, err)
  }
})

app.patch('/api/admin/departures/:id', requireAuth, requireDb, async (req, res) => {
  try {
    const { data, errors } = validateDepartureInput(req.body, { partial: true })
    if (errors.length) return res.status(400).json({ error: errors.join(', ') })
    delete data.packageSlug
    delete data.date // tanggal adalah identitas jadwal; buat jadwal baru bila berubah
    const dep = await Departure.findById(req.params.id)
    if (!dep) return res.status(404).json({ error: 'Jadwal tidak ditemukan' })
    if (data.quota !== undefined && data.quota < dep.booked) {
      return res.status(400).json({ error: `Kuota tidak boleh kurang dari yang sudah terpesan (${dep.booked})` })
    }
    Object.assign(dep, data)
    await dep.save()
    audit(req, 'departure.update', 'departure', dep._id,
      `Jadwal ${dep.packageSlug} ${dep.date} diperbarui (kuota ${dep.quota}, ${dep.status})`)
    res.json(serializeDeparture(dep))
  } catch (err) { serverError(res, err) }
})

app.delete('/api/admin/departures/:id', requireAuth, requireDb, async (req, res) => {
  try {
    const dep = await Departure.findById(req.params.id)
    if (!dep) return res.status(404).json({ error: 'Jadwal tidak ditemukan' })
    if (dep.booked > 0) {
      return res.status(400).json({ error: 'Jadwal sudah ada peserta terpesan; tutup jadwal saja, jangan dihapus' })
    }
    await dep.deleteOne()
    audit(req, 'departure.delete', 'departure', dep._id,
      `Jadwal ${dep.packageSlug} ${dep.date} dihapus`)
    res.json({ message: 'Jadwal dihapus' })
  } catch (err) { serverError(res, err) }
})

// Duplikat paket: salinan nonaktif & tidak unggulan, slug unik berakhiran -copy.
app.post('/api/admin/packages/:slug/duplicate', requireAuth, requireDb, async (req, res) => {
  try {
    const source = await Package.findOne({ slug: req.params.slug })
    if (!source) return res.status(404).json({ error: 'Paket tidak ditemukan' })
    const slugs = (await Package.find({}).select('slug')).map(p => p.slug)
    const obj = source.toObject()
    delete obj._id; delete obj.createdAt; delete obj.updatedAt; delete obj.__v
    const count = await Package.countDocuments()
    const copy = await Package.create({
      ...obj, id: count + 1, slug: uniqueCopySlug(source.slug, slugs),
      title: `${source.title} (Copy)`, active: false, featured: false,
    })
    audit(req, 'package.duplicate', 'package', copy.slug,
      `Paket ${source.slug} diduplikat menjadi ${copy.slug}`)
    res.status(201).json(copy)
  } catch (err) { serverError(res, err) }
})

// ---------- packages: admin ----------
app.get('/api/admin/packages', requireAuth, requireDb, async (req, res) => {
  try {
    res.json(await Package.find({}).sort({ sortOrder: 1, id: 1 }))
  } catch (err) { serverError(res, err) }
})

app.post('/api/packages', requireAuth, requireDb, async (req, res) => {
  try {
    const { data, errors } = sanitizePackageInput(req.body)
    if (errors.length) return res.status(400).json({ error: errors.join(', ') })
    const count = await Package.countDocuments()
    const pkg = new Package({
      id: count + 1,
      slug: data.slug || slugify(data.title),
      title: data.title,
      city: data.city,
      days: data.days || 1,
      nights: data.nights || 0,
      price: data.price,
      thumbnail: data.thumbnail || '',
      thumbnailLarge: data.thumbnailLarge || data.thumbnail || '',
      highlights: data.highlights || [],
      includes: data.includes || [],
      excludes: data.excludes || [],
      itinerary: data.itinerary || [],
      priceOptions: data.priceOptions || [],
      type: data.type || 'private',
      gallery: data.gallery || [],
      meetingPoint: data.meetingPoint || '',
      seoTitle: data.seoTitle || '',
      seoDescription: data.seoDescription || '',
      featured: !!data.featured,
      sortOrder: data.sortOrder || 0,
      active: data.active !== false,
    })
    await pkg.save()
    audit(req, 'package.create', 'package', pkg.slug, `Paket ${pkg.slug} dibuat`)
    res.status(201).json(pkg)
  } catch (err) {
    if (err && err.code === 11000) return res.status(400).json({ error: 'Slug sudah dipakai paket lain' })
    serverError(res, err)
  }
})

app.put('/api/packages/:slug', requireAuth, requireDb, async (req, res) => {
  try {
    const { data, errors } = sanitizePackageInput(req.body, { partial: true })
    if (errors.length) return res.status(400).json({ error: errors.join(', ') })
    delete data.slug // slug tidak diubah lewat update agar link lama tetap hidup
    const pkg = await Package.findOneAndUpdate(
      { slug: req.params.slug }, data, { new: true, runValidators: true },
    )
    if (!pkg) return res.status(404).json({ error: 'Paket tidak ditemukan' })
    audit(req, 'package.update', 'package', pkg.slug, `Paket ${pkg.slug} diperbarui`)
    res.json(pkg)
  } catch (err) { serverError(res, err) }
})

app.delete('/api/packages/:slug', requireAuth, requireDb, async (req, res) => {
  try {
    const pkg = await Package.findOneAndDelete({ slug: req.params.slug })
    if (!pkg) return res.status(404).json({ error: 'Paket tidak ditemukan' })
    audit(req, 'package.delete', 'package', pkg.slug, `Paket ${pkg.slug} dihapus`)
    res.json({ message: 'Paket dihapus', deleted: pkg })
  } catch (err) { serverError(res, err) }
})

// ---------- orders / booking ----------
app.post('/api/orders', async (req, res) => {
  const ip = req.ip || 'unknown'
  if (orderLimiter.isLimited(ip)) {
    return res.status(429).json({ error: 'Terlalu banyak pesanan dari jaringan ini, coba lagi nanti' })
  }
  orderLimiter.record(ip)
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ error: 'Database belum terhubung, coba lagi sebentar' })
  }
  try {
    const body = req.body || {}
    if (body.website) return res.status(400).json({ error: 'Permintaan tidak valid' }) // honeypot
    const customerName = String(body.customerName || '').trim().slice(0, 100)
    if (!customerName) return res.status(400).json({ error: 'Nama wajib diisi' })
    const customerPhone = normalizePhoneID(body.customerPhone || '')
    if (!customerPhone) return res.status(400).json({ error: 'Nomor WhatsApp tidak valid' })
    const departureDate = parseDepartureDate(body.departureDate || '')
    if (!departureDate) {
      return res.status(400).json({ error: 'Tanggal keberangkatan wajib diisi dan tidak boleh lampau' })
    }
    const items = Array.isArray(body.items) ? body.items : []
    const slugs = [...new Set(items.map(i => i && i.slug).filter(isSafeSlug))]
    const found = await Package.find({ slug: { $in: slugs } })
    const bySlug = Object.fromEntries(found.map(p => [p.slug, p.toObject()]))
    const priced = priceOrder(items, bySlug) // harga SELALU dari database
    // Promo opsional (Fase 5): divalidasi & dihitung ulang di server.
    const promoCode = normalizePromoCode(body.promoCode)
    let promo = null
    let discountAmount = 0
    if (promoCode) {
      promo = await Promo.findOne({ code: promoCode })
      const check = validatePromo(promo ? promo.toObject() : null, priced.totalPrice)
      if (!check.valid) return res.status(400).json({ error: check.error })
      discountAmount = check.discount
    }
    const totalPrice = priced.totalPrice - discountAmount
    const dpAmount = Math.round(totalPrice * 0.3)
    const dateStr = dateStringOf(departureDate)
    // Kuota: bila ada jadwal slug+tanggal, reservasi atomik; tanpa jadwal
    // booking tetap diterima sebagai permintaan yang dikonfirmasi admin.
    const { reservations, error: quotaError } = await reserveQuota(priced.items, dateStr)
    if (quotaError) return res.status(400).json({ error: quotaError })
    // Klaim kuota promo atomik; kalah balapan -> booking ditolak, kuota
    // keberangkatan dikembalikan.
    if (promo && !(await claimPromoQuota(promo._id))) {
      await releaseQuota(reservations)
      return res.status(400).json({ error: 'Kuota kode promo sudah habis' })
    }
    const rollback = async () => {
      await releaseQuota(reservations)
      if (promo) await returnPromoQuota(promo.code)
    }

    let order = null
    for (let attempt = 0; attempt < 5 && !order; attempt++) {
      try {
        order = await Order.create({
          bookingCode: makeBookingCode(),
          customerName,
          customerPhone,
          items: priced.items,
          note: String(body.note || '').trim().slice(0, 1000),
          totalPrice,
          dpAmount,
          subtotalPrice: priced.totalPrice,
          discountAmount,
          promoCode: promo ? promo.code : '',
          promoReturned: false,
          pax: priced.pax,
          departureDate,
          pickupPoint: String(body.pickupPoint || '').trim().slice(0, 200),
          customerCity: String(body.customerCity || '').trim().slice(0, 100),
          source: ['detail', 'cart', 'home', 'packages', 'planner'].includes(body.source) ? body.source : 'detail',
          status: 'pending',
          paymentStatus: 'unpaid',
          paidAmount: 0,
          quotaReservations: reservations,
        })
      } catch (err) {
        if (!err || err.code !== 11000) {
          await rollback() // order gagal disimpan: kembalikan kuota + promo
          throw err
        } // tabrakan kode booking: coba kode lain, reservasi tetap dipegang
      }
    }
    if (!order) {
      await rollback()
      return serverError(res, new Error('Gagal membuat kode booking'))
    }
    notifyOrderWebhook(order) // fire-and-forget, kegagalan tidak menggagalkan booking
    res.status(201).json(order)
  } catch (err) {
    if (err instanceof OrderError) return res.status(err.statusCode).json({ error: err.message })
    serverError(res, err)
  }
})

app.get('/api/orders', requireAuth, async (req, res) => {
  const { filters, errors } = parseOrderFilters(req.query)
  if (errors.length) return res.status(400).json({ error: errors.join(', ') })
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ error: 'Database belum terhubung, coba lagi sebentar' })
  }
  try {
    const orders = await Order.find().sort({ createdAt: -1 }).limit(1000)
    res.json(filterOrders(orders.map(o => o.toObject()), filters))
  } catch (err) { serverError(res, err) }
})

app.get('/api/admin/orders/export.csv', requireAuth, async (req, res) => {
  const { filters, errors } = parseOrderFilters(req.query)
  if (errors.length) return res.status(400).json({ error: errors.join(', ') })
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ error: 'Database belum terhubung, coba lagi sebentar' })
  }
  try {
    const orders = await Order.find().sort({ createdAt: -1 }).limit(5000)
    const csv = buildOrdersCsv(filterOrders(orders.map(o => o.toObject()), filters))
    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader('Content-Disposition', `attachment; filename="pesanan-wbtour-${jakartaDateKey()}.csv"`)
    res.send(csv)
  } catch (err) { serverError(res, err) }
})

app.patch('/api/orders/:id/status', requireAuth, requireDb, async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
    if (!order) return res.status(404).json({ error: 'Pesanan tidak ditemukan' })
    const { data, errors } = sanitizeOrderPatch(req.body, order.toObject())
    if (errors.length) return res.status(400).json({ error: errors.join(', ') })
    const prevStatus = order.status
    const nextStatus = data.status || prevStatus
    let reservations = order.quotaReservations || []
    let promoReturned = !!order.promoReturned
    if (shouldReturnQuota(prevStatus, nextStatus)) {
      if (reservations.length) {
        await releaseQuota(reservations)
        reservations = []
      }
      // Kuota promo dikembalikan tepat sekali (flag promoReturned).
      if (order.promoCode && !promoReturned) {
        await returnPromoQuota(order.promoCode)
        promoReturned = true
      }
    } else if (shouldReserveQuota(prevStatus, nextStatus)) {
      // Menghidupkan pesanan batal: reservasi ulang, tolak bila kuota habis.
      const pricedItems = (order.items || []).map(i => ({ slug: i.slug, quantity: i.quantity || 1 }))
      const result = await reserveQuota(pricedItems, dateStringOf(order.departureDate))
      if (result.error) return res.status(400).json({ error: result.error })
      reservations = result.reservations
      if (order.promoCode && promoReturned) {
        const promo = await Promo.findOne({ code: order.promoCode })
        if (!promo || !(await claimPromoQuota(promo._id))) {
          await releaseQuota(reservations)
          return res.status(400).json({ error: 'Kuota kode promo sudah habis' })
        }
        promoReturned = false
      }
    }
    Object.assign(order, data, { quotaReservations: reservations, promoReturned })
    await order.save()
    audit(req, 'order.update', 'order', order.bookingCode || order._id,
      `Pesanan ${order.bookingCode || order._id}: status ${prevStatus} -> ${order.status}, ` +
      `pembayaran ${order.paymentStatus}`)
    res.json(order)
  } catch (err) { serverError(res, err) }
})

app.delete('/api/orders/:id', requireAuth, requireDb, async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
    if (!order) return res.status(404).json({ error: 'Pesanan tidak ditemukan' })
    if (order.status !== 'cancelled' && (order.quotaReservations || []).length) {
      await releaseQuota(order.quotaReservations)
    }
    if (order.promoCode && !order.promoReturned) {
      await returnPromoQuota(order.promoCode)
    }
    await order.deleteOne()
    audit(req, 'order.delete', 'order', order.bookingCode || order._id,
      `Pesanan ${order.bookingCode || order._id} dihapus`)
    res.json({ message: 'Pesanan dihapus' })
  } catch (err) { serverError(res, err) }
})

// ---------- blog: publik ----------
app.get('/api/blogs', requireDb, async (req, res) => {
  try {
    res.json(await Blog.find({ published: true }).sort({ createdAt: -1 }))
  } catch (err) { serverError(res, err) }
})

app.get('/api/blogs/:slug', requireDb, async (req, res) => {
  try {
    const blog = await Blog.findOne({ slug: req.params.slug, published: true })
    if (!blog) return res.status(404).json({ error: 'Artikel tidak ditemukan' })
    res.json(blog)
  } catch (err) { serverError(res, err) }
})

// ---------- blog: admin ----------
app.get('/api/admin/blogs', requireAuth, requireDb, async (req, res) => {
  try {
    res.json(await Blog.find().sort({ createdAt: -1 }))
  } catch (err) { serverError(res, err) }
})

app.post('/api/admin/blogs', requireAuth, requireDb, async (req, res) => {
  try {
    const { data, errors } = sanitizeBlogInput(req.body)
    if (errors.length) return res.status(400).json({ error: errors.join(', ') })
    const blog = new Blog({
      slug: data.slug || slugify(data.title),
      title: data.title,
      excerpt: data.excerpt || '',
      content: data.content,
      category: data.category || 'Umum',
      thumbnail: data.thumbnail || '',
      author: data.author || 'Tim WBTour',
      published: !!data.published,
      seoTitle: data.seoTitle || '',
      seoDescription: data.seoDescription || '',
    })
    await blog.save()
    audit(req, 'blog.create', 'blog', blog.slug, `Artikel ${blog.slug} dibuat`)
    res.status(201).json(blog)
  } catch (err) {
    if (err && err.code === 11000) return res.status(400).json({ error: 'Slug sudah dipakai artikel lain' })
    serverError(res, err)
  }
})

app.put('/api/admin/blogs/:slug', requireAuth, requireDb, async (req, res) => {
  try {
    const { data, errors } = sanitizeBlogInput(req.body, { partial: true })
    if (errors.length) return res.status(400).json({ error: errors.join(', ') })
    delete data.slug
    const blog = await Blog.findOneAndUpdate(
      { slug: req.params.slug }, data, { new: true, runValidators: true },
    )
    if (!blog) return res.status(404).json({ error: 'Artikel tidak ditemukan' })
    audit(req, 'blog.update', 'blog', blog.slug, `Artikel ${blog.slug} diperbarui`)
    res.json(blog)
  } catch (err) { serverError(res, err) }
})

app.delete('/api/admin/blogs/:slug', requireAuth, requireDb, async (req, res) => {
  try {
    const blog = await Blog.findOneAndDelete({ slug: req.params.slug })
    if (!blog) return res.status(404).json({ error: 'Artikel tidak ditemukan' })
    audit(req, 'blog.delete', 'blog', blog.slug, `Artikel ${blog.slug} dihapus`)
    res.json({ message: 'Artikel dihapus', deleted: blog })
  } catch (err) { serverError(res, err) }
})

// ---------- promo: admin (Fase 5) ----------
// Baca: semua admin login. Tulis: owner saja. :id menerima _id atau kode promo.
async function findPromoByIdOrCode(param) {
  if (mongoose.isValidObjectId(param)) {
    const byId = await Promo.findById(param)
    if (byId) return byId
  }
  return Promo.findOne({ code: normalizePromoCode(param) })
}
app.get('/api/admin/promos', requireAuth, requireDb, async (req, res) => {
  try {
    res.json(await Promo.find({}).sort({ createdAt: -1 }))
  } catch (err) { serverError(res, err) }
})
app.post('/api/admin/promos', requireAuth, requireOwner, requireDb, async (req, res) => {
  try {
    const { data, errors } = sanitizePromoInput(req.body)
    if (errors.length) return res.status(400).json({ error: errors.join(', ') })
    const promo = await Promo.create({ ...data, usedCount: 0 })
    audit(req, 'promo.create', 'promo', promo.code, `Promo ${promo.code} dibuat`)
    res.status(201).json(promo)
  } catch (err) {
    if (err && err.code === 11000) return res.status(400).json({ error: 'Kode promo sudah dipakai' })
    serverError(res, err)
  }
})
app.put('/api/admin/promos/:id', requireAuth, requireOwner, requireDb, async (req, res) => {
  try {
    const { data, errors } = sanitizePromoInput(req.body, { partial: true })
    if (errors.length) return res.status(400).json({ error: errors.join(', ') })
    const promo = await findPromoByIdOrCode(req.params.id)
    if (!promo) return res.status(404).json({ error: 'Promo tidak ditemukan' })
    if (data.code && data.code !== promo.code) {
      const clash = await Promo.findOne({ code: data.code })
      if (clash) return res.status(400).json({ error: 'Kode promo sudah dipakai' })
    }
    if ((data.type || promo.type) === 'percent' &&
        (data.value !== undefined ? data.value : promo.value) > 100) {
      return res.status(400).json({ error: 'value persen tidak boleh lebih dari 100' })
    }
    // usedCount tidak diubah lewat API agar kuota tetap konsisten.
    Object.assign(promo, data)
    await promo.save()
    audit(req, 'promo.update', 'promo', promo.code, `Promo ${promo.code} diperbarui`)
    res.json(promo)
  } catch (err) {
    if (err && err.code === 11000) return res.status(400).json({ error: 'Kode promo sudah dipakai' })
    serverError(res, err)
  }
})
app.delete('/api/admin/promos/:id', requireAuth, requireOwner, requireDb, async (req, res) => {
  try {
    const promo = await findPromoByIdOrCode(req.params.id)
    if (!promo) return res.status(404).json({ error: 'Promo tidak ditemukan' })
    await promo.deleteOne()
    audit(req, 'promo.delete', 'promo', promo.code, `Promo ${promo.code} dihapus`)
    res.json({ message: 'Promo dihapus' })
  } catch (err) { serverError(res, err) }
})

// ---------- multi-admin: kelola user (Fase 5, owner saja) ----------
function serializeAdminUser(user) {
  const o = user && user.toObject ? user.toObject() : { ...user }
  return {
    _id: o._id, id: o._id, username: o.username, role: o.role,
    active: o.active !== false, createdAt: o.createdAt, updatedAt: o.updatedAt,
  }
}
async function activeOwnerCount() {
  return AdminUser.countDocuments({ role: 'owner', active: true })
}
app.get('/api/admin/users', requireAuth, requireOwner, requireDb, async (req, res) => {
  try {
    const users = await AdminUser.find({}).sort({ username: 1 })
    res.json(users.map(serializeAdminUser))
  } catch (err) { serverError(res, err) }
})
app.post('/api/admin/users', requireAuth, requireOwner, requireDb, async (req, res) => {
  try {
    const username = normalizeUsername(req.body && req.body.username)
    const password = String((req.body && req.body.password) || '')
    const role = String((req.body && req.body.role) || 'staff').trim().toLowerCase()
    if (!isValidUsername(username) || username === 'owner') {
      return res.status(400).json({ error: 'Username tidak valid (3-32 karakter, bukan "owner")' })
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password minimal 8 karakter' })
    }
    if (!['owner', 'staff'].includes(role)) {
      return res.status(400).json({ error: 'Role harus owner atau staff' })
    }
    const user = await AdminUser.create({
      username, passwordHash: hashPassword(password), role, active: true,
    })
    audit(req, 'user.create', 'user', user.username,
      `Admin ${user.username} dibuat dengan role ${user.role}`)
    res.status(201).json(serializeAdminUser(user))
  } catch (err) {
    if (err && err.code === 11000) return res.status(400).json({ error: 'Username sudah dipakai' })
    serverError(res, err)
  }
})
app.patch('/api/admin/users/:id', requireAuth, requireOwner, requireDb, async (req, res) => {
  try {
    const user = mongoose.isValidObjectId(req.params.id)
      ? await AdminUser.findById(req.params.id) : null
    if (!user) return res.status(404).json({ error: 'Admin tidak ditemukan' })
    const body = req.body || {}
    const isSelf = req.admin.username === user.username
    let nextRole = user.role
    let nextActive = user.active !== false
    if (body.role !== undefined) {
      nextRole = String(body.role).trim().toLowerCase()
      if (!['owner', 'staff'].includes(nextRole)) {
        return res.status(400).json({ error: 'Role harus owner atau staff' })
      }
    }
    if (body.active !== undefined) nextActive = !!body.active
    if (isSelf && nextActive === false) {
      return res.status(400).json({ error: 'Tidak dapat menonaktifkan akun sendiri' })
    }
    const losesOwner = user.role === 'owner' && user.active !== false &&
      (nextRole !== 'owner' || nextActive === false)
    if (losesOwner && (await activeOwnerCount()) <= 1) {
      return res.status(400).json({ error: 'Tidak dapat mengubah owner aktif terakhir' })
    }
    if (body.password !== undefined) {
      const password = String(body.password || '')
      if (password.length < 8) {
        return res.status(400).json({ error: 'Password minimal 8 karakter' })
      }
      user.passwordHash = hashPassword(password)
    }
    user.role = nextRole
    user.active = nextActive
    await user.save()
    audit(req, 'user.update', 'user', user.username,
      `Admin ${user.username} diperbarui (role ${user.role}, aktif ${user.active})`)
    res.json(serializeAdminUser(user))
  } catch (err) { serverError(res, err) }
})
app.delete('/api/admin/users/:id', requireAuth, requireOwner, requireDb, async (req, res) => {
  try {
    const user = mongoose.isValidObjectId(req.params.id)
      ? await AdminUser.findById(req.params.id) : null
    if (!user) return res.status(404).json({ error: 'Admin tidak ditemukan' })
    if (req.admin.username === user.username) {
      return res.status(400).json({ error: 'Tidak dapat menghapus akun sendiri' })
    }
    if (user.role === 'owner' && user.active !== false && (await activeOwnerCount()) <= 1) {
      return res.status(400).json({ error: 'Tidak dapat menghapus owner aktif terakhir' })
    }
    await user.deleteOne()
    audit(req, 'user.delete', 'user', user.username, `Admin ${user.username} dihapus`)
    res.json({ message: 'Admin dihapus' })
  } catch (err) { serverError(res, err) }
})

// ---------- audit log: admin (Fase 5, owner saja) ----------
app.get('/api/admin/audit', requireAuth, requireOwner, requireDb, async (req, res) => {
  try {
    const limit = Math.min(200, Math.max(1, parseInt(req.query.limit, 10) || 50))
    const filter = {}
    if (req.query.action) filter.action = String(req.query.action).slice(0, 80)
    res.json(await AuditLog.find(filter).sort({ createdAt: -1 }).limit(limit))
  } catch (err) { serverError(res, err) }
})

// ---------- stats ----------
app.get('/api/admin/stats', requireAuth, requireDb, async (req, res) => {
  try {
    const today = jakartaDateKey()
    const [totalPackages, totalBlogs, orders, departures, pendingReviews] = await Promise.all([
      Package.countDocuments(),
      Blog.countDocuments({ published: true }),
      Order.find().sort({ createdAt: -1 }).limit(2000),
      Departure.find({ date: { $gte: today, $lte: addDaysKey(today, 7) } }).sort({ date: 1 }),
      Review.countDocuments({ approved: false }),
    ])
    const orderObjs = orders.map(o => o.toObject())
    const computed = computeAdminStats({
      orders: orderObjs,
      departures: departures.map(d => serializeDeparture(d)),
      pendingReviews,
    })
    // Badge pesanan baru: pending yang dibuat setelah lastSeen admin (query ?since=ISO).
    const since = req.query.since ? new Date(String(req.query.since)) : null
    const unseenPendingOrders = since && !Number.isNaN(since.getTime())
      ? orderObjs.filter(o => o.status === 'pending' && new Date(o.createdAt) > since).length
      : computed.pendingOrders
    res.json({ totalPackages, totalBlogs, unseenPendingOrders, ...computed })
  } catch (err) { serverError(res, err) }
})


// ---------- review / testimoni (Fase 3, termoderasi) ----------
app.get('/api/reviews', requireDb, async (req, res) => {
  try {
    const filter = { approved: true }
    const slug = String(req.query.packageSlug || '').trim()
    if (slug) {
      if (!isSafeSlug(slug)) return res.status(400).json({ error: 'packageSlug tidak valid' })
      filter.packageSlug = slug
    }
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20))
    res.json(await Review.find(filter).sort({ createdAt: -1 }).limit(limit))
  } catch (err) { serverError(res, err) }
})

app.post('/api/reviews', async (req, res) => {
  const ip = req.ip || 'unknown'
  if (reviewLimiter.isLimited(ip)) {
    return res.status(429).json({ error: 'Terlalu banyak ulasan dari jaringan ini, coba lagi nanti' })
  }
  // Validasi dulu (400) sebelum cek DB (503), seperti katalog.
  const body = req.body || {}
  if (body.website) return res.status(400).json({ error: 'Permintaan tidak valid' }) // honeypot
  const { data, errors } = sanitizeReviewInput(body)
  if (errors.length) return res.status(400).json({ error: errors.join(', ') })
  reviewLimiter.record(ip)
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ error: 'Database belum terhubung, coba lagi sebentar' })
  }
  try {
    if (data.packageSlug) {
      const pkg = await Package.findOne({ slug: data.packageSlug, active: { $ne: false } })
      if (!pkg) return res.status(400).json({ error: 'Paket tidak ditemukan' })
    }
    await Review.create(data) // approved=false: menunggu moderasi admin
    res.status(201).json({ message: 'Terima kasih! Ulasan Anda menunggu moderasi sebelum ditampilkan.' })
  } catch (err) { serverError(res, err) }
})

app.get('/api/admin/reviews', requireAuth, requireDb, async (req, res) => {
  try {
    res.json(await Review.find({}).sort({ approved: 1, createdAt: -1 }).limit(200))
  } catch (err) { serverError(res, err) }
})

app.patch('/api/admin/reviews/:id', requireAuth, requireDb, async (req, res) => {
  try {
    if (typeof (req.body || {}).approved !== 'boolean') {
      return res.status(400).json({ error: 'approved harus true atau false' })
    }
    const review = await Review.findByIdAndUpdate(
      req.params.id, { approved: req.body.approved }, { new: true },
    )
    if (!review) return res.status(404).json({ error: 'Ulasan tidak ditemukan' })
    audit(req, req.body.approved ? 'review.approve' : 'review.hide', 'review', review._id,
      `Ulasan ${review._id} ${req.body.approved ? 'disetujui' : 'disembunyikan'}`)
    res.json(review)
  } catch (err) { serverError(res, err) }
})

app.delete('/api/admin/reviews/:id', requireAuth, requireDb, async (req, res) => {
  try {
    const review = await Review.findByIdAndDelete(req.params.id)
    if (!review) return res.status(404).json({ error: 'Ulasan tidak ditemukan' })
    audit(req, 'review.delete', 'review', review._id, `Ulasan ${review._id} dihapus`)
    res.json({ message: 'Ulasan dihapus' })
  } catch (err) { serverError(res, err) }
})

// ---------- sitemap dinamis (Fase 3) ----------
// Di Firebase, /sitemap.xml di-rewrite Hosting ke function ini sehingga
// sitemap dinamis tersaji di domain utama. Di Railway, robots.txt menunjuk
// ke URL backend. Bila DB belum terhubung, balas sitemap statis dasar.
app.get('/sitemap.xml', async (req, res) => {
  let packages = []
  let blogs = []
  if (mongoose.connection.readyState === 1) {
    try {
      ;[packages, blogs] = await Promise.all([
        Package.find({ active: { $ne: false } }).select('slug updatedAt createdAt'),
        Blog.find({ published: true }).select('slug updatedAt createdAt'),
      ])
      packages = packages.map(p => p.toObject())
      blogs = blogs.map(b => b.toObject())
    } catch (err) {
      console.error('Sitemap dinamis gagal, memakai statis:', err.message)
      packages = []; blogs = []
    }
  }
  res.setHeader('Content-Type', 'application/xml; charset=utf-8')
  res.setHeader('Cache-Control', 'public, max-age=3600')
  res.send(buildSitemapXml({ packages, blogs }))
})

app.use('/api', (req, res) => res.status(404).json({ error: 'Endpoint tidak ditemukan' }))

// ---------- seed awal (hanya bila DB kosong) ----------
async function seedIfEmpty() {
  const count = await Package.countDocuments()
  if (count > 0) return
  try {
    const path = require('path')
    const fs = require('fs')
    const dbPath = path.join(__dirname, 'db.json')
    if (!fs.existsSync(dbPath)) return
    const { packages, blogs, reviews } = JSON.parse(fs.readFileSync(dbPath, 'utf-8'))
    if (packages?.length) await Package.insertMany(packages)
    if (blogs?.length) {
      await Blog.insertMany(blogs.map(b => {
        const { _id, id, ...rest } = b
        return rest
      }))
    }
    if (reviews?.length) await Review.insertMany(reviews)
    console.log('Seed data awal selesai.')
  } catch (e) {
    console.log('Seed dilewati:', e.message)
  }
}

// ---------- start / ekspor ----------
// Mode server biasa: listen + panaskan koneksi DB di latar (endpoint DB
// membalas 503 rapi selama MongoDB belum terhubung, seperti Fase 5).
// Mode Cloud Functions: file ini hanya diimpor; functions/index.js yang
// membungkus app dengan onRequest. Tidak ada listen, tidak ada connect
// saat impor — koneksi dibuat lazy oleh middleware di atas.
if (IS_MAIN) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Backend wbtour berjalan di port ${PORT} (db: ${MONGO_URI ? 'menghubungkan…' : 'MONGO_URI belum diatur'})`)
  })
  if (MONGO_URI) {
    ensureDb().then(ok => {
      if (ok) console.log('MongoDB terhubung')
    })
  }
}

module.exports = { app, ensureDb }
