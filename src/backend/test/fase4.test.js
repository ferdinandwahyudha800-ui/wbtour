'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const core = require('../lib/core')

test('validasi departure: format, lampau, quota, status', () => {
  const todayKey = '2026-12-13'
  const ok = core.validateDepartureInput(
    { packageSlug: 'bandung-2d1n-lembang', date: '2026-12-20', quota: 20 },
    { todayKey },
  )
  assert.deepEqual(ok.errors, [])
  assert.equal(ok.data.status, 'open')
  assert.ok(core.validateDepartureInput({ packageSlug: 'x', date: '2026-02-30', quota: 1 }, { todayKey }).errors.length)
  assert.ok(core.validateDepartureInput({ packageSlug: 'x-y', date: '2026-12-01', quota: 1 }, { todayKey }).errors.length)
  assert.ok(core.validateDepartureInput({ packageSlug: 'x-y', date: '2026-12-20', quota: -1 }, { todayKey }).errors.length)
  assert.ok(core.validateDepartureInput({ packageSlug: 'x-y', date: '2026-12-20', quota: 1.5 }, { todayKey }).errors.length)
  assert.ok(core.validateDepartureInput({ status: 'penuh' }, { partial: true, todayKey }).errors.length)
  // partial untuk jadwal lampau tetap boleh diubah kuotanya
  assert.deepEqual(core.validateDepartureInput({ quota: 5 }, { partial: true, todayKey }).errors, [])
})

test('kuota: cukup, penuh, closed, tanpa jadwal', () => {
  assert.equal(core.checkDepartureQuota(null, 4).ok, true)
  assert.equal(core.checkDepartureQuota({ quota: 10, booked: 6, status: 'open' }, 4).ok, true)
  const full = core.checkDepartureQuota({ quota: 10, booked: 8, status: 'open' }, 4)
  assert.equal(full.ok, false); assert.equal(full.remaining, 2)
  assert.equal(core.checkDepartureQuota({ quota: 10, booked: 0, status: 'closed' }, 1).reason, 'closed')
  assert.equal(core.departureRemaining({ quota: 5, booked: 9 }), 0)
})

test('pengembalian kuota saat batal tidak dobel', () => {
  assert.equal(core.shouldReturnQuota('pending', 'cancelled'), true)
  assert.equal(core.shouldReturnQuota('dp_paid', 'cancelled'), true)
  assert.equal(core.shouldReturnQuota('cancelled', 'cancelled'), false)
  assert.equal(core.shouldReturnQuota('cancelled', 'pending'), false)
  assert.equal(core.shouldReserveQuota('cancelled', 'pending'), true)
  assert.equal(core.shouldReserveQuota('pending', 'dp_paid'), false)
})

test('status pesanan diperluas + confirmed lama tetap diterima', () => {
  const order = { totalPrice: 1000000, dpAmount: 300000, status: 'pending' }
  for (const status of ['waiting_dp', 'dp_paid', 'paid', 'departed', 'confirmed', 'cancelled']) {
    assert.deepEqual(core.sanitizeOrderPatch({ status }, order).errors, [], status)
  }
  assert.equal(core.ORDER_STATUS_LABELS.confirmed, 'Terkonfirmasi')
  assert.ok(core.sanitizeOrderPatch({ status: 'ngawur' }, order).errors.length)
  assert.ok(core.sanitizeOrderPatch({ paymentStatus: 'lunas' }, order).errors.length)
  assert.ok(core.sanitizeOrderPatch({ paidAmount: 2000000 }, order).errors.length)
  assert.ok(core.sanitizeOrderPatch({}, order).errors.length)
})

test('sinkronisasi status dan pembayaran', () => {
  const order = { totalPrice: 1000000, dpAmount: 300000, paidAmount: 0 }
  assert.deepEqual(
    core.sanitizeOrderPatch({ status: 'dp_paid' }, order).data,
    { status: 'dp_paid', paymentStatus: 'dp_paid', paidAmount: 300000 },
  )
  assert.equal(core.sanitizeOrderPatch({ paymentStatus: 'paid' }, order).data.paidAmount, 1000000)
  assert.equal(core.sanitizeOrderPatch({ paymentStatus: 'unpaid' }, order).data.paidAmount, 0)
  assert.equal(core.effectivePaidAmount({ status: 'confirmed', totalPrice: 500 }), 500)
  assert.equal(core.effectivePaidAmount({ status: 'cancelled', paidAmount: 500, totalPrice: 500 }), 0)
  assert.equal(core.effectivePaidAmount({ status: 'dp_paid', dpAmount: 150, totalPrice: 500 }), 150)
})

test('filter pesanan: cari, status, rentang tanggal, sortir', () => {
  const orders = [
    { bookingCode: 'WB-1', customerName: 'Ani', customerPhone: '6281', status: 'pending', departureDate: '2026-12-20', createdAt: '2026-12-10T00:00:00Z', items: [{ title: 'Bandung', slug: 'bandung' }] },
    { bookingCode: 'WB-2', customerName: 'Budi', customerPhone: '6282', status: 'paid', departureDate: '2026-12-18', createdAt: '2026-12-12T00:00:00Z', items: [{ title: 'Bromo', slug: 'bromo' }] },
    { bookingCode: 'WB-3', customerName: 'Citra', customerPhone: '6283', status: 'pending', departureDate: '2027-01-05', createdAt: '2026-12-11T00:00:00Z', items: [{ title: 'Bali', slug: 'bali' }] },
  ]
  assert.deepEqual(core.filterOrders(orders, { q: 'bromo' }).map(o => o.bookingCode), ['WB-2'])
  assert.deepEqual(core.filterOrders(orders, { q: '6283' }).map(o => o.bookingCode), ['WB-3'])
  assert.deepEqual(core.filterOrders(orders, { status: 'pending' }).map(o => o.bookingCode), ['WB-3', 'WB-1'])
  assert.deepEqual(core.filterOrders(orders, { from: '2026-12-19', to: '2026-12-31' }).map(o => o.bookingCode), ['WB-1'])
  assert.deepEqual(core.filterOrders(orders, { sort: 'departure' }).map(o => o.bookingCode), ['WB-2', 'WB-1', 'WB-3'])
  assert.ok(core.parseOrderFilters({ status: 'x' }).errors.length)
  assert.ok(core.parseOrderFilters({ from: '2026-12-31', to: '2026-12-01' }).errors.length)
})

test('CSV escape dan anti formula injection', () => {
  assert.equal(core.csvCell('a"b'), '"a""b"')
  assert.equal(core.csvCell('=SUM(A1:A2)'), '"\'=SUM(A1:A2)"')
  assert.equal(core.csvCell('+62812'), '"\'+62812"')
  assert.equal(core.csvCell('@nama'), '"\'@nama"')
  const csv = core.buildOrdersCsv([{
    bookingCode: 'WB-1', customerName: '=jahat', customerPhone: '62812', status: 'confirmed',
    paymentStatus: 'paid', totalPrice: 100, dpAmount: 30, paidAmount: 100,
    items: [{ title: 'Bandung, Lembang', quantity: 2 }],
  }])
  assert.ok(csv.startsWith('\uFEFF"Kode Booking"'))
  assert.ok(csv.includes('"\'=jahat"'))
  assert.ok(csv.includes('"Bandung, Lembang x2"'))
  assert.ok(csv.includes('"Terkonfirmasi"'))
})

test('agregasi stats: hari ini, pendapatan bulan, tren 30, terlaris', () => {
  const now = new Date('2026-12-13T05:00:00Z') // 12.00 WIB
  const orders = [
    { status: 'dp_paid', paymentStatus: 'dp_paid', totalPrice: 1000, dpAmount: 300, paidAmount: 300, createdAt: '2026-12-13T02:00:00Z', items: [{ slug: 'bandung', title: 'Bandung', quantity: 4, subtotal: 1000 }] },
    { status: 'paid', paymentStatus: 'paid', totalPrice: 2000, dpAmount: 600, paidAmount: 2000, createdAt: '2026-12-01T02:00:00Z', items: [{ slug: 'bandung', title: 'Bandung', quantity: 2, subtotal: 2000 }] },
    { status: 'cancelled', totalPrice: 5000, paidAmount: 5000, createdAt: '2026-12-13T03:00:00Z', items: [{ slug: 'bali', title: 'Bali', quantity: 9, subtotal: 5000 }] },
    { status: 'pending', totalPrice: 700, createdAt: '2026-11-20T02:00:00Z', items: [{ slug: 'bromo', title: 'Bromo', quantity: 1, subtotal: 700 }] },
  ]
  const departures = [
    { packageSlug: 'bandung', date: '2026-12-20', quota: 10, booked: 4, status: 'open' },
    { packageSlug: 'bali', date: '2027-01-10', quota: 10, booked: 0, status: 'open' },
  ]
  const stats = core.computeAdminStats({ orders, departures, pendingReviews: 3, now })
  assert.equal(stats.ordersToday, 2)
  assert.equal(stats.revenueThisMonth, 2300)
  assert.equal(stats.departuresNext7Days, 1)
  assert.equal(stats.pendingReviews, 3)
  assert.equal(stats.trend30Days.length, 30)
  assert.equal(stats.trend30Days[29].date, '2026-12-13')
  assert.equal(stats.trend30Days[29].count, 2)
  assert.equal(stats.topPackages[0].slug, 'bandung')
  assert.equal(stats.topPackages[0].pax, 6)
  // data kosong tidak error
  const empty = core.computeAdminStats({ now })
  assert.equal(empty.revenueThisMonth, 0)
  assert.equal(empty.trend30Days.length, 30)
})

test('payload webhook ringkas tanpa field sensitif berlebih', () => {
  const payload = core.buildOrderWebhookPayload({
    bookingCode: 'WB-261213-ABCD', customerName: 'Ani', customerPhone: '62812',
    departureDate: '2026-12-20T00:00:00.000Z', pax: 4, totalPrice: 3400000,
    dpAmount: 1020000, status: 'pending', adminNote: 'rahasia internal',
    items: [{ slug: 'bandung', title: 'Bandung', quantity: 4, subtotal: 3400000 }],
    createdAt: '2026-12-13T00:00:00Z',
  })
  assert.equal(payload.event, 'order.created')
  assert.equal(payload.departureDate, '2026-12-20')
  assert.equal(payload.items[0].slug, 'bandung')
  assert.equal(payload.adminNote, undefined)
})

test('slug duplikat unik', () => {
  assert.equal(core.uniqueCopySlug('bandung', ['bandung']), 'bandung-copy')
  assert.equal(core.uniqueCopySlug('bandung', ['bandung', 'bandung-copy']), 'bandung-copy-2')
  assert.equal(core.uniqueCopySlug('bandung', ['bandung', 'bandung-copy', 'bandung-copy-2']), 'bandung-copy-3')
})
