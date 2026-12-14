import { formatIDR } from './format.js'
import { t, formatDate } from '../composables/useLanguage.js'

export const WA_NUMBER = import.meta.env.VITE_WA_NUMBER || '6282227227039'

/** Normalisasi nomor WA Indonesia ke format 62…; null bila tidak valid. */
export function normalizePhoneID(input) {
  let s = String(input || '').replace(/[\s.\-()]/g, '')
  if (s.startsWith('+')) s = s.slice(1)
  if (s.startsWith('0')) s = '62' + s.slice(1)
  return /^628\d{7,12}$/.test(s) ? s : null
}

/** Link tanya-tanya umum tentang satu paket (bukan booking tercatat). */
export function getWhatsAppLink(item) {
  if (!item || typeof item !== 'object') return '#'
  const name = item.name || item.title || t('wa.unknownPackage')
  const price = item.price || 0
  const qty = item.quantity || 1
  const text = `${t('wa.askIntro')}\n\n*${name}*\n${t('wa.price')}: ${formatIDR(price)}\n${t('wa.participants')}: ${qty}\n\n${t('wa.askOutro')}`
  return `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(text)}`
}

/** Link WA berisi ringkasan booking yang sudah tersimpan di server. */
export function buildBookingWhatsAppLink(order) {
  const lines = [
    t('wa.bookingIntro'),
    '',
    `${t('wa.bookingCode')}: *${order.bookingCode}*`,
    `${t('wa.name')}: ${order.customerName}`,
    `${t('wa.departureDate')}: ${formatDate(order.departureDate)}`,
    `${t('wa.participants')}: ${t('wa.people', { count: order.pax })}`,
    '',
    ...(order.items || []).map(
      i => `• *${i.title}*${i.priceOptionName ? ` (${i.priceOptionName})` : ''} — ${i.quantity} × ${formatIDR(i.unitPrice)} = ${formatIDR(i.subtotal)}`,
    ),
    '',
  ]
  if (order.discountAmount > 0) {
    lines.push(`${t('wa.discount')}${order.promoCode ? ` (${order.promoCode})` : ''}: -${formatIDR(order.discountAmount)}`)
  }
  lines.push(
    `${t('wa.total')}: *${formatIDR(order.totalPrice)}*`,
    `${t('wa.dp')}: *${formatIDR(order.dpAmount)}*`,
  )
  if (order.pickupPoint) lines.push(`${t('wa.pickup')}: ${order.pickupPoint}`)
  if (order.note) lines.push(`${t('wa.note')}: ${order.note}`)
  lines.push('', t('wa.bookingOutro'))
  return `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(lines.join('\n'))}`
}
