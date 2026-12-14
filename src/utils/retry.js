// Logika retry untuk backend Render Free yang tidur (spin-down 15 menit,
// bangun ±1 menit). Murni & bisa di-unit-test tanpa browser.
//
// Aturan keselamatan:
// - HANYA GET/HEAD yang di-retry (idempoten). POST/PUT/PATCH/DELETE
//   (booking, pembayaran, login, upload) TIDAK PERNAH dikirim ulang
//   otomatis — risiko pesanan/pembayaran duplikat lebih buruk daripada
//   meminta pengguna memeriksa dulu.
// - Retry hanya untuk kegagalan yang masuk akal saat server bangun:
//   error jaringan, timeout per percobaan, atau status gateway 502/503/504.
// - Total waktu dibatasi deadline (default 75 detik) sejak percobaan pertama.
// - Abort dari pemanggil (mis. filter katalog berubah) langsung menghentikan
//   semuanya dan diteruskan sebagai AbortError — race protection yang sudah
//   ada di usePackages tetap bekerja.

export const RETRYABLE_STATUSES = [502, 503, 504]
export const DEFAULT_DEADLINE_MS = 75000
export const DEFAULT_ATTEMPT_TIMEOUT_MS = 20000
export const DEFAULT_DELAYS_MS = [2000, 5000, 10000, 20000]
export const SLOW_NOTICE_MS = 3000

export function isIdempotentMethod(method) {
  const m = String(method || 'GET').toUpperCase()
  return m === 'GET' || m === 'HEAD'
}

export function isRetryableStatus(status) {
  return RETRYABLE_STATUSES.includes(status)
}

function abortError() {
  const err = new Error('The operation was aborted')
  err.name = 'AbortError'
  return err
}

export class ServerTimeoutError extends Error {
  constructor(message) {
    super(message)
    this.name = 'ServerTimeoutError'
    this.code = 'SERVER_TIMEOUT'
  }
}

const defaultSleep = ms => new Promise(resolve => setTimeout(resolve, ms))

/**
 * fetch dengan retry aman + timeout per percobaan + pemberitahuan lambat.
 * deps bisa disuntik untuk test: { sleep, now, setTimer, clearTimer }.
 * onSlow dipanggil sekali bila request berjalan > slowNoticeMs;
 * onSettled selalu dipanggil di akhir (untuk menyembunyikan indikator).
 */
export async function fetchWithWakeRetry(fetchImpl, url, options = {}, deps = {}) {
  const {
    sleep = defaultSleep,
    now = () => Date.now(),
    setTimer = (fn, ms) => setTimeout(fn, ms),
    clearTimer = id => clearTimeout(id),
    deadlineMs = DEFAULT_DEADLINE_MS,
    attemptTimeoutMs = DEFAULT_ATTEMPT_TIMEOUT_MS,
    delaysMs = DEFAULT_DELAYS_MS,
    slowNoticeMs = SLOW_NOTICE_MS,
    onSlow = null,
    onSettled = null,
    timeoutMessage = 'Server tidak merespons. Periksa dulu apakah pesananmu sudah tercatat (kode booking/WhatsApp) sebelum mengirim ulang.',
  } = deps

  const method = String(options.method || 'GET').toUpperCase()
  const retryable = isIdempotentMethod(method)
  const callerSignal = options.signal || null
  const startedAt = now()

  let slowTimer = null
  if (onSlow) slowTimer = setTimer(() => onSlow(), slowNoticeMs)

  try {
    let attempt = 0
    for (;;) {
      if (callerSignal?.aborted) throw abortError()
      const elapsed = now() - startedAt
      const remaining = deadlineMs - elapsed
      if (attempt > 0 && remaining <= 0) break

      const controller = new AbortController()
      let timedOut = false
      const onCallerAbort = () => controller.abort()
      if (callerSignal) callerSignal.addEventListener('abort', onCallerAbort, { once: true })
      const timeoutMs = Math.max(1, Math.min(attemptTimeoutMs, remaining || attemptTimeoutMs))
      const timer = setTimer(() => { timedOut = true; controller.abort() }, timeoutMs)

      try {
        const res = await fetchImpl(url, { ...options, signal: controller.signal })
        clearTimer(timer)
        if (callerSignal) callerSignal.removeEventListener('abort', onCallerAbort)

        if (!retryable || !isRetryableStatus(res.status)) return res
        // Status gateway saat server bangun: coba lagi bila masih ada waktu.
        const delay = delaysMs[Math.min(attempt, delaysMs.length - 1)]
        if (now() - startedAt + delay >= deadlineMs) return res
        attempt++
        await sleep(delay)
        continue
      } catch (err) {
        clearTimer(timer)
        if (callerSignal) callerSignal.removeEventListener('abort', onCallerAbort)
        if (callerSignal?.aborted) throw abortError()

        const isTimeout = timedOut || err?.name === 'AbortError'
        if (!retryable) {
          if (isTimeout) throw new ServerTimeoutError(timeoutMessage)
          throw err
        }
        const delay = delaysMs[Math.min(attempt, delaysMs.length - 1)]
        if (now() - startedAt + delay >= deadlineMs) {
          if (isTimeout) throw new ServerTimeoutError(timeoutMessage)
          throw err
        }
        attempt++
        await sleep(delay)
      }
    }
    throw new ServerTimeoutError(timeoutMessage)
  } finally {
    if (slowTimer) clearTimer(slowTimer)
    if (onSettled) onSettled()
  }
}
