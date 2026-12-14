// Invoice PDF (Fase 5). jsPDF di-dynamic-import di dalam fungsi agar
// TIDAK masuk bundle publik awal — chunk-nya hanya dimuat saat pengguna
// (atau admin) benar-benar mengunduh invoice.
//
// downloadInvoice(order): order mengikuti bentuk respons POST /api/orders
// (bookingCode, customerName, customerPhone, departureDate, pax, items[],
// subtotalPrice, promoCode, discountAmount, totalPrice, dpAmount,
// paidAmount, status, paymentStatus). Field yang tidak ada ditoleransi:
// subtotal dihitung dari items/total+diskon, sisa = total - paidAmount.
// Label mengikuti bahasa aktif (useLanguage); admin default bahasa ID.
import { formatIDR } from './format.js'
import { t, formatDate } from '../composables/useLanguage.js'

function statusLabel(kind, value) {
  if (!value) return '-'
  const key = kind === 'payment' ? `payment.payStatus_${value}` : `payment.status_${value}`
  const label = t(key)
  return label === key ? String(value) : label
}

export async function downloadInvoice(order) {
  if (!order || typeof order !== 'object') throw new Error('order kosong')
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const margin = 18
  const right = pageWidth - margin
  let y = 20

  const items = Array.isArray(order.items) ? order.items : []
  const discount = Number(order.discountAmount) || 0
  const total = Number(order.totalPrice) || 0
  const subtotal = Number(order.subtotalPrice) ||
    (items.length
      ? items.reduce((s, i) => s + (Number(i.subtotal) || (Number(i.unitPrice) || 0) * (Number(i.quantity) || 0)), 0)
      : total + discount)
  const dp = Number(order.dpAmount) || Math.round(total * 0.3)
  const paid = Number(order.paidAmount) || 0
  const remaining = Math.max(0, total - paid)

  // Header
  doc.setFillColor(5, 150, 105)
  doc.rect(0, 0, pageWidth, 34, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(20)
  doc.text(t('invoice.title'), margin, 16)
  doc.setFontSize(11)
  doc.setFont('helvetica', 'normal')
  doc.text('Wahyu Bandung Tour', margin, 24)
  doc.setFontSize(10)
  doc.text(`${t('invoice.issuedAt')}: ${formatDate(new Date().toISOString())}`, right, 16, { align: 'right' })
  if (order.bookingCode) {
    doc.setFont('helvetica', 'bold')
    doc.text(String(order.bookingCode), right, 24, { align: 'right' })
  }
  doc.setTextColor(30, 41, 59)
  y = 46

  // Info pemesan
  const info = [
    [t('invoice.bookingCode'), order.bookingCode || '-'],
    [t('invoice.customer'), order.customerName || '-'],
  ]
  if (order.customerPhone) info.push([t('invoice.phone'), String(order.customerPhone)])
  info.push(
    [t('invoice.departureDate'), formatDate(order.departureDate)],
    [t('invoice.participants'), t('invoice.people', { count: order.pax || items.reduce((s, i) => s + (Number(i.quantity) || 0), 0) || '-' })],
    [t('invoice.status'), statusLabel('order', order.status)],
    [t('invoice.paymentStatus'), statusLabel('payment', order.paymentStatus)],
  )
  doc.setFontSize(10)
  for (const [label, value] of info) {
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(100, 116, 139)
    doc.text(`${label}`, margin, y)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(30, 41, 59)
    doc.text(String(value), margin + 48, y)
    y += 6
  }
  y += 4

  // Tabel item
  const colQty = right - 72
  const colUnit = right - 38
  doc.setFillColor(241, 245, 249)
  doc.rect(margin, y - 5, right - margin, 8, 'F')
  doc.setFontSize(9)
  doc.setFont('helvetica', 'bold')
  doc.text(t('invoice.package'), margin + 2, y)
  doc.text(t('invoice.qty'), colQty, y, { align: 'center' })
  doc.text(t('invoice.unitPrice'), colUnit, y, { align: 'right' })
  doc.text(t('invoice.subtotal'), right - 2, y, { align: 'right' })
  y += 8
  doc.setFont('helvetica', 'normal')
  for (const item of items) {
    const qty = Number(item.quantity) || 1
    const unit = Number(item.unitPrice ?? item.price) || 0
    const lineTotal = Number(item.subtotal) || unit * qty
    const title = item.priceOptionName ? `${item.title} (${item.priceOptionName})` : String(item.title || '-')
    const lines = doc.splitTextToSize(title, colQty - margin - 10)
    doc.text(lines, margin + 2, y)
    doc.text(String(qty), colQty, y, { align: 'center' })
    doc.text(formatIDR(unit), colUnit, y, { align: 'right' })
    doc.text(formatIDR(lineTotal), right - 2, y, { align: 'right' })
    y += Math.max(6, lines.length * 5)
  }
  y += 2
  doc.setDrawColor(226, 232, 240)
  doc.line(margin, y, right, y)
  y += 7

  // Ringkasan pembayaran
  const rows = [[t('invoice.subtotal'), formatIDR(subtotal), false]]
  if (discount > 0) {
    rows.push([t('invoice.discount', { code: order.promoCode || '' }), `-${formatIDR(discount)}`, false])
  }
  rows.push(
    [t('invoice.total'), formatIDR(total), true],
    [t('invoice.dp'), formatIDR(dp), false],
    [t('invoice.paid'), formatIDR(paid), false],
    [t('invoice.remaining'), formatIDR(remaining), true],
  )
  doc.setFontSize(10)
  for (const [label, value, bold] of rows) {
    doc.setFont('helvetica', bold ? 'bold' : 'normal')
    doc.text(label, colUnit, y, { align: 'right' })
    doc.text(value, right - 2, y, { align: 'right' })
    y += 6.5
  }

  y += 8
  doc.setFontSize(9)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(100, 116, 139)
  doc.text(doc.splitTextToSize(t('invoice.footer'), right - margin), margin, y)

  const filename = `invoice-${order.bookingCode || 'wbtour'}.pdf`
  doc.save(filename)
  return filename
}
