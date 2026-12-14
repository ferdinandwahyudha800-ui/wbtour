// Label & helper pesanan admin (Fase 4). Status lama 'confirmed' tetap
// diterima dan ditampilkan sebagai "Terkonfirmasi" agar data lama aman.
export const ORDER_STATUSES = [
  { value: 'pending', label: 'Baru' },
  { value: 'waiting_dp', label: 'Menunggu DP' },
  { value: 'dp_paid', label: 'DP Masuk' },
  { value: 'paid', label: 'Lunas' },
  { value: 'departed', label: 'Berangkat' },
  { value: 'confirmed', label: 'Terkonfirmasi' },
  { value: 'cancelled', label: 'Dibatalkan' },
]
export const PAYMENT_STATUSES = [
  { value: 'unpaid', label: 'Belum bayar' },
  { value: 'dp_paid', label: 'DP masuk' },
  { value: 'paid', label: 'Lunas' },
]

export function statusLabel(s) {
  return ORDER_STATUSES.find(x => x.value === s)?.label || s || '-'
}
export function paymentLabel(s) {
  return PAYMENT_STATUSES.find(x => x.value === s)?.label || s || 'Belum bayar'
}
export function statusClass(s) {
  return {
    pending: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',
    waiting_dp: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    dp_paid: 'bg-sky-500/10 text-sky-400 border-sky-500/20',
    paid: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    departed: 'bg-violet-500/10 text-violet-400 border-violet-500/20',
    confirmed: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    cancelled: 'bg-red-500/10 text-red-400 border-red-500/20',
  }[s] || 'bg-zinc-800 text-zinc-400 border-zinc-700'
}

export function effectivePaid(order) {
  if (!order || order.status === 'cancelled') return 0
  const paid = Number(order.paidAmount)
  if (Number.isFinite(paid) && paid > 0) return Math.min(paid, Number(order.totalPrice) || paid)
  if (order.paymentStatus === 'paid' || order.status === 'paid') return Number(order.totalPrice) || 0
  if (order.paymentStatus === 'dp_paid' || order.status === 'dp_paid') return Number(order.dpAmount) || 0
  if (order.status === 'confirmed') return Number(order.totalPrice) || 0
  return 0
}

function dateKey(value) {
  if (!value) return ''
  return String(value).slice(0, 10)
}

export function filterOrdersClient(orders, { q = '', status = 'all', from = '', to = '', sort = 'newest' } = {}) {
  const needle = q.trim().toLowerCase()
  const out = (orders || []).filter(o => {
    if (status !== 'all' && o.status !== status) return false
    const dep = dateKey(o.departureDate)
    if (from && (!dep || dep < from)) return false
    if (to && (!dep || dep > to)) return false
    if (needle) {
      const hay = [o.bookingCode, o.customerName, o.customerPhone,
        ...(o.items || []).flatMap(i => [i.title, i.slug])].join(' ').toLowerCase()
      if (!hay.includes(needle)) return false
    }
    return true
  })
  if (sort === 'departure') {
    out.sort((a, b) => (dateKey(a.departureDate) || '9999').localeCompare(dateKey(b.departureDate) || '9999'))
  } else {
    out.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
  }
  return out
}

export function customerWaLink(order, formatIDR) {
  const phone = String(order.customerPhone || '').replace(/\D/g, '')
  if (!phone) return '#'
  const paid = effectivePaid(order)
  const remaining = Math.max(0, (Number(order.totalPrice) || 0) - paid)
  const lines = [
    `Halo ${order.customerName || ''}, terima kasih sudah booking di Wahyu Bandung Tour.`,
    '',
    `Kode booking: ${order.bookingCode || '-'}`,
    `Paket: ${(order.items || []).map(i => i.title).join(', ')}`,
    order.departureDate ? `Tanggal berangkat: ${new Date(order.departureDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}` : '',
    `Total: ${formatIDR(order.totalPrice)}`,
    `Status pembayaran: ${paymentLabel(order.paymentStatus)} (sudah dibayar ${formatIDR(paid)}${remaining ? `, sisa ${formatIDR(remaining)}` : ''})`,
    '',
    'Ada yang ingin ditanyakan atau diubah? Balas pesan ini ya.',
  ].filter(Boolean)
  return `https://wa.me/${phone}?text=${encodeURIComponent(lines.join('\n'))}`
}
