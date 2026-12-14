'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const crypto = require('crypto')
const core = require('../lib/core')

const PACKAGES = [
  {
    slug: 'bandung-2d1n', title: 'Bandung 2D1N Lembang', city: 'Bandung', days: 2, nights: 1,
    price: 850000, thumbnail: 'a.jpg', type: 'private', featured: true, active: true,
    highlights: ['Tangkuban Perahu', 'Kawah Putih', 'Kuliner Bandung'],
    priceOptions: [
      { name: '2–3 Pax', price: 1050000 },
      { name: '4–6 Pax', price: 850000 },
      { name: '7–10 Pax', price: 720000 },
    ],
  },
  {
    slug: 'yogya-2d1n', title: 'Yogyakarta 2D1N Budaya', city: 'Yogyakarta', days: 2, nights: 1,
    price: 950000, thumbnail: 'b.jpg', type: 'private', featured: false, active: true,
    highlights: ['Candi Prambanan', 'Malioboro'],
    priceOptions: [{ name: '2–3 Pax', price: 1100000 }, { name: '4–6 Pax', price: 950000 }],
  },
  {
    slug: 'labuan-4d3n', title: 'Labuan Bajo 4D3N', city: 'Labuan Bajo', days: 4, nights: 3,
    price: 3950000, thumbnail: 'c.jpg', type: 'open', featured: false, active: true,
    highlights: ['Pulau Padar', 'Pulau Komodo', 'Pink Beach'],
    priceOptions: [
      { name: 'Open Trip', price: 3950000 },
      { name: 'Private Trip (min 4 pax)', price: 4750000 },
    ],
  },
  {
    slug: 'paket-mati', title: 'Mati', city: 'Bandung', days: 2, nights: 1,
    price: 100000, active: false, highlights: [], priceOptions: [],
  },
]

// ---------- planner ----------
test('planner: validasi input', () => {
  const ok = core.validatePlannerInput({
    budgetPerPerson: 1000000, pax: 4, days: 2, city: 'Bandung',
    interests: ['alam', 'kuliner'], hotelCategory: 'premium',
  })
  assert.deepEqual(ok.errors, [])
  assert.equal(ok.data.hotelCategory, 'premium')

  for (const bad of [
    { budgetPerPerson: 0, pax: 4, days: 2 },
    { budgetPerPerson: -5, pax: 4, days: 2 },
    { budgetPerPerson: 1000000, pax: 0, days: 2 },
    { budgetPerPerson: 1000000, pax: 101, days: 2 },
    { budgetPerPerson: 1000000, pax: 2.5, days: 2 },
    { budgetPerPerson: 1000000, pax: 4, days: 0 },
    { budgetPerPerson: 1000000, pax: 4, days: 31 },
    { budgetPerPerson: 1000000, pax: 4, days: 2, interests: ['ngawur'] },
    { budgetPerPerson: 1000000, pax: 4, days: 2, interests: 'alam' },
    { budgetPerPerson: 1000000, pax: 4, days: 2, hotelCategory: 'mewah' },
    {},
  ]) {
    assert.ok(core.validatePlannerInput(bad).errors.length > 0, JSON.stringify(bad))
  }
  // default hotelCategory standard, interests kosong
  const def = core.validatePlannerInput({ budgetPerPerson: 500000, pax: 2, days: 1 })
  assert.equal(def.data.hotelCategory, 'standard')
  assert.deepEqual(def.data.interests, [])
})

test('planner: harga per orang dari priceOption yang cocok peserta', () => {
  assert.equal(core.plannerPricePerPerson(PACKAGES[0], 2), 1050000)
  assert.equal(core.plannerPricePerPerson(PACKAGES[0], 5), 850000)
  assert.equal(core.plannerPricePerPerson(PACKAGES[0], 8), 720000)
  assert.equal(core.plannerPricePerPerson(PACKAGES[0], 20), 850000) // tak ada opsi cocok -> harga dasar
  assert.equal(core.plannerPricePerPerson(PACKAGES[2], 2), 3950000) // open trip
  assert.equal(core.plannerPricePerPerson(PACKAGES[2], 6), 3950000) // termurah yang cocok
})

test('planner: rincian estimasi jumlahnya persis harga', () => {
  for (const cat of ['budget', 'standard', 'premium']) {
    for (const price of [850000, 1234567, 100000, 999]) {
      const b = core.estimateBreakdown(price, cat)
      assert.equal(b.transport + b.hotel + b.tickets + b.meals + b.other, price, `${cat} ${price}`)
      for (const v of Object.values(b)) assert.ok(v >= 0)
    }
  }
  // kategori premium: porsi hotel lebih besar dari budget
  assert.ok(core.estimateBreakdown(1000000, 'premium').hotel >
    core.estimateBreakdown(1000000, 'budget').hotel)
  // kategori tak dikenal -> standard
  assert.deepEqual(core.estimateBreakdown(1000000, 'ngawur'), core.estimateBreakdown(1000000, 'standard'))
})

test('planner: skor, urutan, maks 3, alasan, paket nonaktif tersingkir', () => {
  const recs = core.scorePlannerPackages(PACKAGES, {
    budgetPerPerson: 1000000, pax: 4, days: 2, city: 'Bandung',
    interests: ['alam', 'kuliner'], hotelCategory: 'standard',
  })
  assert.ok(recs.length <= 3)
  assert.equal(recs[0].package.slug, 'bandung-2d1n')
  assert.ok(recs.every(r => r.package.slug !== 'paket-mati'))
  assert.ok(recs[0].score > recs[1].score)
  assert.ok(recs[0].score <= 100 && recs[0].score >= 0)
  assert.equal(recs[0].pricePerPerson, 850000)
  assert.equal(recs[0].estimatedTotal, 3400000)
  const b = recs[0].breakdown
  assert.equal(b.transport + b.hotel + b.tickets + b.meals + b.other, 850000)
  assert.ok(recs[0].reasons.some(r => /budget/.test(r)))
  assert.ok(recs[0].reasons.some(r => /Durasi 2 hari sesuai/.test(r)))
  assert.ok(recs[0].reasons.some(r => /minat alam/.test(r)))
  assert.ok(recs[0].reasons.some(r => /minat kuliner/.test(r)))
  // bentuk package sesuai kontrak
  assert.deepEqual(Object.keys(recs[0].package).sort(),
    ['city', 'days', 'featured', 'highlights', 'nights', 'price', 'priceOptions',
     'slug', 'thumbnail', 'title', 'type'].sort())
})

test('planner: minat budaya mengangkat paket candi; tanpa kota/minat tetap jalan', () => {
  const recs = core.scorePlannerPackages(PACKAGES, {
    budgetPerPerson: 1000000, pax: 4, days: 2, interests: ['budaya'],
  })
  assert.equal(recs[0].package.slug, 'yogya-2d1n')
  const plain = core.scorePlannerPackages(PACKAGES, { budgetPerPerson: 500000, pax: 2, days: 2 })
  assert.ok(plain.length >= 1)
  assert.deepEqual(core.scorePlannerPackages([], { budgetPerPerson: 1, pax: 1, days: 1 }), [])
})

// ---------- Midtrans ----------
test('midtrans: signature sha512 valid dan salah ditolak', () => {
  const serverKey = 'SB-Mid-server-test'
  const payload = { order_id: 'WB-X-abc', status_code: '200', gross_amount: '850000.00' }
  const expected = crypto.createHash('sha512')
    .update(`WB-X-abc200850000.00${serverKey}`).digest('hex')
  assert.equal(core.midtransSignature(payload, serverKey), expected)
  assert.equal(core.verifyMidtransSignature({ ...payload, signature_key: expected }, serverKey), true)
  assert.equal(core.verifyMidtransSignature({ ...payload, signature_key: 'salah' }, serverKey), false)
  assert.equal(core.verifyMidtransSignature({ ...payload, signature_key: expected }, 'key-lain'), false)
  assert.equal(core.verifyMidtransSignature({ ...payload, gross_amount: '1.00', signature_key: expected }, serverKey), false)
  assert.equal(core.verifyMidtransSignature({}, serverKey), false)
  assert.equal(core.verifyMidtransSignature({ ...payload, signature_key: expected }, ''), false)
})

test('midtrans: pemetaan status transaksi', () => {
  assert.equal(core.mapMidtransStatus('settlement'), 'paid')
  assert.equal(core.mapMidtransStatus('capture', 'accept'), 'paid')
  assert.equal(core.mapMidtransStatus('capture', 'challenge'), 'pending')
  assert.equal(core.mapMidtransStatus('capture', 'deny'), 'failed')
  assert.equal(core.mapMidtransStatus('pending'), 'pending')
  assert.equal(core.mapMidtransStatus('deny'), 'failed')
  assert.equal(core.mapMidtransStatus('cancel'), 'failed')
  assert.equal(core.mapMidtransStatus('expire'), 'failed')
  assert.equal(core.mapMidtransStatus('failure'), 'failed')
  assert.equal(core.mapMidtransStatus('status-aneh'), 'pending')
})

test('midtrans: nominal berikutnya DP lalu pelunasan', () => {
  const order = { totalPrice: 1000000, dpAmount: 300000, paidAmount: 0, status: 'pending', paymentStatus: 'unpaid' }
  assert.equal(core.nextPaymentAmount(order), 300000)
  assert.equal(core.nextPaymentAmount({ ...order, paidAmount: 100000 }), 200000)
  assert.equal(core.nextPaymentAmount({ ...order, paidAmount: 300000 }), 700000)
  assert.equal(core.nextPaymentAmount({ ...order, paidAmount: 1000000 }), 0)
})

test('midtrans: akumulasi DP -> lunas, status sinkron, departed tidak ditimpa', () => {
  let order = { totalPrice: 1000000, dpAmount: 300000, paidAmount: 0, status: 'waiting_dp', paymentStatus: 'unpaid' }
  let fields = core.applyPaymentToOrder(order, 300000)
  assert.deepEqual(fields, { paidAmount: 300000, paymentStatus: 'dp_paid', status: 'dp_paid' })
  order = { ...order, ...fields }
  fields = core.applyPaymentToOrder(order, 700000)
  assert.deepEqual(fields, { paidAmount: 1000000, paymentStatus: 'paid', status: 'paid' })
  // kelebihan bayar dibatasi total
  assert.equal(core.applyPaymentToOrder(order, 9999999).paidAmount, 1000000)
  // departed/cancelled tidak ditimpa statusnya
  const dep = core.applyPaymentToOrder({ ...order, status: 'departed', paidAmount: 300000 }, 700000)
  assert.equal(dep.status, 'departed')
  assert.equal(dep.paymentStatus, 'paid')
  const can = core.applyPaymentToOrder({ ...order, status: 'cancelled', paidAmount: 0 }, 300000)
  assert.equal(can.status, 'cancelled')
})

// ---------- promo ----------
const NOW = new Date('2026-12-13T00:00:00Z')
test('promo: diskon percent, cap maxDiscount, fixed, batas subtotal', () => {
  assert.equal(core.computeDiscount({ type: 'percent', value: 10 }, 1000000), 100000)
  assert.equal(core.computeDiscount({ type: 'percent', value: 50, maxDiscount: 200000 }, 1000000), 200000)
  assert.equal(core.computeDiscount({ type: 'percent', value: 10, maxDiscount: 0 }, 1000000), 100000)
  assert.equal(core.computeDiscount({ type: 'fixed', value: 150000 }, 1000000), 150000)
  assert.equal(core.computeDiscount({ type: 'fixed', value: 2000000 }, 1000000), 1000000)
  assert.equal(core.computeDiscount({ type: 'percent', value: 100 }, 750000), 750000)
})

test('promo: validasi min-spend, kedaluwarsa, belum mulai, kuota, nonaktif', () => {
  const base = { code: 'HEMAT10', type: 'percent', value: 10, active: true, quota: 0, usedCount: 0 }
  const ok = core.validatePromo(base, 1000000, NOW)
  assert.equal(ok.valid, true)
  assert.equal(ok.discount, 100000)
  assert.equal(ok.totalAfterDiscount, 900000)

  assert.equal(core.validatePromo(null, 1000000, NOW).valid, false)
  assert.equal(core.validatePromo({ ...base, active: false }, 1000000, NOW).valid, false)
  assert.equal(core.validatePromo({ ...base, minSpend: 2000000 }, 1000000, NOW).valid, false)
  assert.equal(core.validatePromo({ ...base, minSpend: 1000000 }, 1000000, NOW).valid, true)
  assert.equal(core.validatePromo(
    { ...base, endsAt: new Date('2026-12-01T00:00:00Z') }, 1000000, NOW).valid, false)
  assert.equal(core.validatePromo(
    { ...base, startsAt: new Date('2027-01-01T00:00:00Z') }, 1000000, NOW).valid, false)
  assert.equal(core.validatePromo(
    { ...base, startsAt: new Date('2026-12-01T00:00:00Z'), endsAt: new Date('2026-12-31T00:00:00Z') },
    1000000, NOW).valid, true)
  assert.equal(core.validatePromo({ ...base, quota: 5, usedCount: 5 }, 1000000, NOW).valid, false)
  assert.equal(core.validatePromo({ ...base, quota: 5, usedCount: 4 }, 1000000, NOW).valid, true)
  assert.equal(core.validatePromo({ ...base, quota: 0, usedCount: 9999 }, 1000000, NOW).valid, true)
})

test('promo: sanitize input admin', () => {
  const ok = core.sanitizePromoInput({ code: ' hemat10 ', type: 'percent', value: 10, quota: 100 })
  assert.deepEqual(ok.errors, [])
  assert.equal(ok.data.code, 'HEMAT10')
  assert.equal(ok.data.active, true)
  assert.ok(core.sanitizePromoInput({ code: 'AB', type: 'percent', value: 10 }).errors.length)
  assert.ok(core.sanitizePromoInput({ code: 'VALID1', type: 'ngawur', value: 10 }).errors.length)
  assert.ok(core.sanitizePromoInput({ code: 'VALID1', type: 'percent', value: 150 }).errors.length)
  assert.ok(core.sanitizePromoInput({ code: 'VALID1', type: 'fixed', value: -1 }).errors.length)
  assert.ok(core.sanitizePromoInput({ code: 'VALID1', type: 'fixed', value: 1000, quota: -1 }).errors.length)
  assert.ok(core.sanitizePromoInput({
    code: 'VALID1', type: 'fixed', value: 1000,
    startsAt: '2027-01-02', endsAt: '2027-01-01',
  }).errors.length)
  const partial = core.sanitizePromoInput({ active: false }, { partial: true })
  assert.deepEqual(partial.errors, [])
  assert.deepEqual(partial.data, { active: false })
})

// ---------- multi-admin ----------
test('admin: hash scrypt benar/salah, format salt:hash', () => {
  const stored = core.hashPassword('password-rahasia')
  assert.match(stored, /^[0-9a-f]+:[0-9a-f]+$/)
  assert.equal(core.verifyPassword('password-rahasia', stored), true)
  assert.equal(core.verifyPassword('password-salah', stored), false)
  assert.equal(core.verifyPassword('password-rahasia', 'bukan-format'), false)
  assert.equal(core.verifyPassword('password-rahasia', ''), false)
  assert.equal(core.verifyPassword('password-rahasia', null), false)
  // salt acak: dua hash password sama berbeda, keduanya valid
  const other = core.hashPassword('password-rahasia')
  assert.notEqual(stored, other)
  assert.equal(core.verifyPassword('password-rahasia', other), true)
})

test('admin: token memuat sub+role, requireOwner logic (isOwner)', () => {
  const secret = 'test-secret'
  const now = 1_700_000_000_000
  const owner = core.verifyToken(secret,
    core.signToken(secret, { now, sub: 'owner', role: 'owner' }), { now })
  assert.deepEqual({ sub: owner.sub, role: owner.role }, { sub: 'owner', role: 'owner' })
  assert.equal(core.isOwner({ username: owner.sub, role: owner.role }), true)

  const staff = core.verifyToken(secret,
    core.signToken(secret, { now, sub: 'budi', role: 'staff' }), { now })
  assert.deepEqual({ sub: staff.sub, role: staff.role }, { sub: 'budi', role: 'staff' })
  assert.equal(core.isOwner({ username: staff.sub, role: staff.role }), false)
  assert.equal(core.isOwner(null), false)
  assert.equal(core.isOwner({}), false)

  // role ngawur tidak bisa diselundupkan: signToken menurunkannya ke staff
  const forged = core.verifyToken(secret,
    core.signToken(secret, { now, sub: 'x', role: 'superadmin' }), { now })
  assert.equal(forged.role, 'staff')

  // token lama Fase 0-4 (sub admin, tanpa role) tetap diterima sebagai owner
  const payload = Buffer.from(JSON.stringify({ sub: 'admin', exp: now + 100000 }))
    .toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64')
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  const legacy = core.verifyToken(secret, `${payload}.${sig}`, { now })
  assert.deepEqual({ sub: legacy.sub, role: legacy.role }, { sub: 'admin', role: 'owner' })

  // kedaluwarsa & secret salah tetap false
  assert.equal(core.verifyToken(secret,
    core.signToken(secret, { now, sub: 'budi', role: 'staff' }),
    { now: now + 13 * 60 * 60 * 1000 }), false)
})

test('admin: username dinormalisasi dan divalidasi', () => {
  assert.equal(core.normalizeUsername('  Budi.Santoso '), 'budi.santoso')
  assert.equal(core.isValidUsername('budi.santoso'), true)
  assert.equal(core.isValidUsername('ab'), false)
  assert.equal(core.isValidUsername('budi santoso'), false)
  assert.equal(core.isValidUsername(''), false)
})
