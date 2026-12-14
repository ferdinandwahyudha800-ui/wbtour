'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const {
  escapeRegExp, escapeHtml, renderBlogInline, normalizePhoneID, makeBookingCode,
  signToken, verifyToken, createRateLimiter, isOriginAllowed,
  priceOrder, parseDepartureDate, sanitizePackageInput,
  parsePackageFilters, applyPackageFilters,
} = require('../lib/core')

const PACKAGES = {
  'bandung-2d1n-lembang': {
    slug: 'bandung-2d1n-lembang', title: 'Bandung 2D1N Lembang & Ciwidey',
    price: 850000, active: true,
    priceOptions: [{ name: '2–3 Pax', price: 950000 }, { name: '4–6 Pax', price: 850000 }],
  },
  'malang-2d1n-bromo': {
    slug: 'malang-2d1n-bromo', title: 'Malang 2D1N + Bromo Sunrise',
    price: 1250000, active: true, priceOptions: [],
  },
  'paket-mati': { slug: 'paket-mati', title: 'Mati', price: 100000, active: false, priceOptions: [] },
}

test('priceOrder: harga dasar dari server, total + DP 30%', () => {
  const r = priceOrder([{ slug: 'malang-2d1n-bromo', quantity: 2, price: 1 }], PACKAGES)
  assert.equal(r.items[0].unitPrice, 1250000) // harga client (1) diabaikan
  assert.equal(r.totalPrice, 2500000)
  assert.equal(r.dpAmount, 750000)
  assert.equal(r.pax, 2)
})

test('priceOrder: priceOptions yang cocok dipakai', () => {
  const r = priceOrder(
    [{ slug: 'bandung-2d1n-lembang', quantity: 3, priceOptionName: '2–3 Pax' }], PACKAGES)
  assert.equal(r.items[0].unitPrice, 950000)
  assert.equal(r.totalPrice, 2850000)
})

test('priceOrder: slug tidak dikenal / nonaktif / opsi salah / quantity invalid ditolak', () => {
  assert.throws(() => priceOrder([{ slug: 'tidak-ada', quantity: 1 }], PACKAGES), /tidak ditemukan/)
  assert.throws(() => priceOrder([{ slug: 'paket-mati', quantity: 1 }], PACKAGES), /tidak aktif/)
  assert.throws(
    () => priceOrder([{ slug: 'bandung-2d1n-lembang', quantity: 1, priceOptionName: 'Ngawur' }], PACKAGES),
    /Pilihan harga/)
  assert.throws(() => priceOrder([{ slug: 'malang-2d1n-bromo', quantity: 0 }], PACKAGES), /tidak valid/)
  assert.throws(() => priceOrder([{ slug: 'malang-2d1n-bromo', quantity: 1.5 }], PACKAGES), /tidak valid/)
  assert.throws(() => priceOrder([], PACKAGES), /kosong/)
})

test('normalizePhoneID: format Indonesia dinormalisasi ke 62…', () => {
  assert.equal(normalizePhoneID('0812-3456-7890'), '6281234567890')
  assert.equal(normalizePhoneID('+62 812 3456 7890'), '6281234567890')
  assert.equal(normalizePhoneID('6281234567890'), '6281234567890')
  assert.equal(normalizePhoneID('021123456'), null) // telepon rumah
  assert.equal(normalizePhoneID('0812'), null)
  assert.equal(normalizePhoneID('halo'), null)
  assert.equal(normalizePhoneID(''), null)
})

test('makeBookingCode: format WB-YYMMDD-XXXX', () => {
  const code = makeBookingCode(new Date(2026, 11, 14), 'ab12')
  assert.equal(code, 'WB-261214-AB12')
  assert.match(makeBookingCode(), /^WB-\d{6}-[0-9A-F]{4}$/)
})

test('token HMAC: valid, kedaluwarsa, dan rusak', () => {
  const secret = 'test-secret'
  const now = 1_700_000_000_000
  const token = signToken(secret, { now })
  // Fase 5: verifyToken mengembalikan payload {sub, role, exp}, bukan boolean.
  const payload = verifyToken(secret, token, { now: now + 1000 })
  assert.equal(payload.sub, 'admin')
  assert.equal(payload.role, 'owner')
  assert.ok(payload.exp > now)
  assert.equal(verifyToken(secret, token, { now: now + 13 * 60 * 60 * 1000 }), false)
  assert.equal(verifyToken('secret-lain', token, { now }), false)
  assert.equal(verifyToken(secret, token.slice(0, -2) + 'xx', { now }), false)
  assert.equal(verifyToken(secret, 'bukan-token', { now }), false)
  assert.equal(verifyToken('', token, { now }), false)
})

test('rate limiter: batas, jendela waktu, clear', () => {
  const rl = createRateLimiter({ windowMs: 1000, max: 3 })
  const t = 10000
  assert.equal(rl.isLimited('1.2.3.4', t), false)
  rl.record('1.2.3.4', t); rl.record('1.2.3.4', t + 1); rl.record('1.2.3.4', t + 2)
  assert.equal(rl.isLimited('1.2.3.4', t + 3), true)
  assert.equal(rl.isLimited('5.6.7.8', t + 3), false)
  assert.equal(rl.isLimited('1.2.3.4', t + 2000), false) // jendela lewat
  rl.record('1.2.3.4', t + 2000); rl.clear('1.2.3.4')
  assert.equal(rl.count('1.2.3.4', t + 2000), 0)
})

test('escape HTML blog: script tidak lolos, bold tetap jalan', () => {
  assert.equal(escapeHtml('<script>alert(1)</script>'), '&lt;script&gt;alert(1)&lt;/script&gt;')
  assert.equal(renderBlogInline('Halo **dunia** <img src=x onerror=alert(1)>'),
    'Halo <strong>dunia</strong> &lt;img src=x onerror=alert(1)&gt;')
})

test('escape regex pencarian', () => {
  assert.equal(escapeRegExp('a+b.*(c)'), 'a\\+b\\.\\*\\(c\\)')
  assert.doesNotThrow(() => new RegExp(escapeRegExp('(['), 'i'))
})

test('CORS allowlist: domain resmi & localhost boleh, asing ditolak', () => {
  assert.equal(isOriginAllowed('https://wahyubandungtour.com'), true)
  assert.equal(isOriginAllowed('http://localhost:9000'), true)
  assert.equal(isOriginAllowed('https://jahat.example.com'), false)
  assert.equal(isOriginAllowed('https://apa-saja.vercel.app'), false)
  assert.equal(isOriginAllowed('https://preview.contoh.com', 'https://preview.contoh.com'), true)
  assert.equal(isOriginAllowed(undefined), true)
})

test('parseDepartureDate: wajib, format benar, tidak lampau', () => {
  const today = new Date(2026, 11, 13)
  assert.ok(parseDepartureDate('2026-12-13', today))
  assert.ok(parseDepartureDate('2026-12-20', today))
  assert.equal(parseDepartureDate('2026-12-12', today), null)
  assert.equal(parseDepartureDate('20-12-2026', today), null)
  assert.equal(parseDepartureDate('2026-02-30', today), null)
  assert.equal(parseDepartureDate('', today), null)
})

test('sanitizePackageInput: whitelist + validasi harga', () => {
  const { data, errors } = sanitizePackageInput({
    title: 'Paket X', city: 'Bandung', price: 500000,
    featured: 1, active: 0, sortOrder: '3', hacker: 'field-asing', _id: 'abc',
  })
  assert.deepEqual(errors, [])
  assert.equal(data.featured, true)
  assert.equal(data.active, false)
  assert.equal(data.sortOrder, 3)
  assert.equal('hacker' in data, false)
  assert.equal('_id' in data, false)
  assert.ok(sanitizePackageInput({ title: 'X', city: 'Y', price: 0 }).errors.length > 0)
  assert.ok(sanitizePackageInput({ city: 'Y', price: 1 }).errors.length > 0)
})

// ---------- Fase 2: filter & sortir katalog ----------
const CATALOG = [
  { slug: 'bandung-1d', title: 'Bandung 1D City Tour', city: 'Bandung', days: 1, price: 350000, type: 'private', featured: false, sortOrder: 0, id: 5, highlights: ['Kawah Putih'] },
  { slug: 'bandung-2d1n', title: 'Bandung 2D1N Lembang', city: 'Bandung', days: 2, price: 850000, type: 'private', featured: true, sortOrder: 1, id: 6, highlights: ['Tangkuban Perahu'] },
  { slug: 'yogya-2d1n', title: 'Yogyakarta 2D1N Hemat', city: 'Yogyakarta', days: 2, price: 950000, featured: false, sortOrder: 0, id: 3, highlights: ['Malioboro'] },
  { slug: 'bali-3d2n', title: 'Bali 3D2N Budget', city: 'Bali', days: 3, price: 1850000, type: 'private', featured: false, sortOrder: 0, id: 1, highlights: ['Tanah Lot'] },
  { slug: 'labuan-4d3n', title: 'Labuan Bajo 4D3N Open Trip', city: 'Labuan Bajo', days: 4, price: 3950000, type: 'open', featured: true, sortOrder: 3, id: 2, highlights: ['Pulau Padar'] },
  { slug: 'nonaktif', title: 'Paket Mati', city: 'Bandung', days: 2, price: 100000, active: false, id: 99, highlights: [] },
]
const slugs = list => list.map(p => p.slug)
const run = query => {
  const { filters, errors } = parsePackageFilters(query)
  assert.deepEqual(errors, [])
  return slugs(applyPackageFilters(CATALOG, filters))
}

test('filter katalog: kota, durasi, budget, tipe, q, featured', () => {
  assert.deepEqual(run({ city: 'bandung' }), ['bandung-2d1n', 'bandung-1d']) // featured dulu
  assert.deepEqual(run({ duration: '1' }), ['bandung-1d'])
  assert.deepEqual(run({ duration: '2-3' }).sort(), ['bali-3d2n', 'bandung-2d1n', 'yogya-2d1n'])
  assert.deepEqual(run({ duration: '4+' }), ['labuan-4d3n'])
  assert.deepEqual(run({ budget: 'lt500' }), ['bandung-1d'])
  assert.deepEqual(run({ budget: '500-1000' }).sort(), ['bandung-2d1n', 'yogya-2d1n'])
  assert.deepEqual(run({ budget: '1000-2000' }), ['bali-3d2n'])
  assert.deepEqual(run({ budget: 'gt2000' }), ['labuan-4d3n'])
  assert.deepEqual(run({ type: 'open' }), ['labuan-4d3n'])
  // data lama tanpa type dianggap private
  assert.ok(run({ type: 'private' }).includes('yogya-2d1n'))
  assert.deepEqual(run({ q: 'malioboro' }), ['yogya-2d1n']) // highlight ikut dicari
  assert.deepEqual(run({ featured: '1' }), ['bandung-2d1n', 'labuan-4d3n'])
  assert.deepEqual(run({ city: 'Bandung', budget: 'lt500' }), ['bandung-1d']) // kombinasi
  assert.ok(!run({}).includes('nonaktif')) // nonaktif tidak pernah tampil
})

test('sortir katalog: harga & durasi', () => {
  assert.deepEqual(run({ sort: 'price-asc' }),
    ['bandung-1d', 'bandung-2d1n', 'yogya-2d1n', 'bali-3d2n', 'labuan-4d3n'])
  assert.deepEqual(run({ sort: 'price-desc' }),
    ['labuan-4d3n', 'bali-3d2n', 'yogya-2d1n', 'bandung-2d1n', 'bandung-1d'])
  assert.equal(run({ sort: 'duration-asc' })[0], 'bandung-1d')
  assert.equal(run({ sort: 'duration-asc' }).at(-1), 'labuan-4d3n')
})

test('filter katalog: enum invalid ditolak', () => {
  for (const q of [{ duration: '5' }, { budget: 'murah' }, { type: 'group' }, { sort: 'acak' }, { featured: 'ya' }]) {
    assert.ok(parsePackageFilters(q).errors.length > 0, JSON.stringify(q))
  }
  assert.deepEqual(parsePackageFilters({}).errors, [])
  assert.deepEqual(parsePackageFilters({ city: 'Bandung', q: 'lembang' }).errors, [])
})

test('sanitizePackageInput: type/gallery/meetingPoint (Fase 2)', () => {
  const { data, errors } = sanitizePackageInput({
    title: 'X', city: 'Bali', price: 1000, type: 'OPEN',
    meetingPoint: '  Bandara Ngurah Rai  ',
    gallery: ['https://a/1.jpg', '', 42, ' https://a/2.jpg '],
  })
  assert.deepEqual(errors, [])
  assert.equal(data.type, 'open')
  assert.equal(data.meetingPoint, 'Bandara Ngurah Rai')
  assert.deepEqual(data.gallery, ['https://a/1.jpg', 'https://a/2.jpg'])
  assert.ok(sanitizePackageInput({ title: 'X', city: 'Y', price: 1, type: 'group' }).errors.length > 0)
})
