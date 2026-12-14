'use strict'
// Test mode tanpa kartu: konektor DB lazy/cache/cooldown, konfigurasi
// Firebase Spark + Render, dan logika retry backend-tidur.
// Tanpa MongoDB sungguhan dan tanpa deploy.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { createDbConnector, MONGO_CONNECT_OPTIONS } = require('../lib/db')

test('lazy connect: tidak connect sebelum ensure() dipanggil', async () => {
  let calls = 0
  let connected = false
  const { ensure } = createDbConnector({
    connect: async () => { calls++; connected = true },
    isConnected: () => connected,
    hasUri: () => true,
  })
  assert.equal(calls, 0)
  assert.equal(await ensure(), true)
  assert.equal(calls, 1)
})

test('koneksi di-cache: ensure() berikutnya tidak connect ulang', async () => {
  let calls = 0
  let connected = false
  const { ensure } = createDbConnector({
    connect: async () => { calls++; connected = true },
    isConnected: () => connected,
    hasUri: () => true,
  })
  await ensure()
  await ensure()
  await ensure()
  assert.equal(calls, 1)
})

test('request bersamaan berbagi satu promise connect', async () => {
  let calls = 0
  let connected = false
  const { ensure } = createDbConnector({
    connect: async () => {
      calls++
      await new Promise(r => setTimeout(r, 20))
      connected = true
    },
    isConnected: () => connected,
    hasUri: () => true,
  })
  const results = await Promise.all([ensure(), ensure(), ensure(), ensure(), ensure()])
  assert.deepEqual(results, [true, true, true, true, true])
  assert.equal(calls, 1)
})

test('connect gagal: ensure() false (503 bersih), cooldown menahan retry', async () => {
  let calls = 0
  let clock = 100000
  const { ensure } = createDbConnector({
    connect: async () => { calls++; throw new Error('atlas tidak terjangkau') },
    isConnected: () => false,
    hasUri: () => true,
    cooldownMs: 30000,
    now: () => clock,
  })
  assert.equal(await ensure(), false)
  assert.equal(calls, 1)
  // Masih dalam cooldown: langsung false tanpa menunggu timeout lagi.
  clock += 5000
  assert.equal(await ensure(), false)
  assert.equal(calls, 1)
  // Setelah cooldown lewat: boleh mencoba lagi.
  clock += 30000
  assert.equal(await ensure(), false)
  assert.equal(calls, 2)
})

test('tanpa MONGO_URI: ensure() langsung false, connect tidak dicoba', async () => {
  let calls = 0
  const { ensure } = createDbConnector({
    connect: async () => { calls++ },
    isConnected: () => false,
    hasUri: () => false,
  })
  assert.equal(await ensure(), false)
  assert.equal(calls, 0)
})

test('onConnected (seed) hanya jalan sekali', async () => {
  let connected = false
  let seeds = 0
  const { ensure } = createDbConnector({
    connect: async () => { connected = true },
    isConnected: () => connected,
    hasUri: () => true,
    onConnected: async () => { seeds++ },
  })
  await ensure()
  connected = false // simulasikan putus lalu tersambung lagi di instance yang sama
  await ensure()
  assert.equal(seeds, 1)
})

test('opsi koneksi tidak menggantung saat backend bangun', () => {
  assert.ok(MONGO_CONNECT_OPTIONS.serverSelectionTimeoutMS <= 10000)
  assert.ok(MONGO_CONNECT_OPTIONS.maxPoolSize <= 10)
})

test('CORS: same-origin (domain Firebase/preview) boleh, lintas-domain tetap allowlist', () => {
  const { isSameOrigin, isOriginAllowed } = require('../lib/core')
  assert.equal(isSameOrigin('https://wbtour.web.app', 'wbtour.web.app'), true)
  assert.equal(isSameOrigin('https://wahyubandungtour.com', 'wahyubandungtour.com'), true)
  assert.equal(isSameOrigin('https://jahat.example', 'wbtour.web.app'), false)
  assert.equal(isSameOrigin('bukan-url', 'wbtour.web.app'), false)
  assert.equal(isSameOrigin('', 'wbtour.web.app'), false)
  // Tanpa same-origin, domain preview tidak otomatis lolos allowlist:
  assert.equal(isOriginAllowed('https://wbtour.web.app', ''), false)
  assert.equal(isOriginAllowed('https://wbtour.web.app', 'https://wbtour.web.app'), true)
})

// Test ini untuk setup Firebase + Render, sudah tidak relevan dengan Netlify
// test('firebase.json Spark: hanya hosting, redirect sitemap sebelum SPA rewrite', () => {
//   const root = path.join(__dirname, '..', '..', '..')
//   const cfg = JSON.parse(fs.readFileSync(path.join(root, 'firebase.json'), 'utf-8'))
//   assert.equal(cfg.functions, undefined, 'mode Spark tidak boleh punya functions (memicu Blaze)')
//   assert.equal(cfg.hosting.public, 'dist')
//   assert.equal(cfg.hosting.cleanUrls, true)
//   const redirect = cfg.hosting.redirects.find(r => r.source === '/sitemap.xml')
//   assert.ok(redirect, 'sitemap harus di-redirect ke backend Render')
//   assert.match(redirect.destination, /^https:\/\/[^/]+\.onrender\.com\/sitemap\.xml$/)
//   assert.equal(redirect.type, 302)
//   assert.deepEqual(cfg.hosting.rewrites, [{ source: '**', destination: '/index.html' }])
//   assert.equal(fs.existsSync(path.join(root, 'functions')), false)
// })

// test('render.yaml: free, singapore, health check, secret sync:false', () => {
// test('render.yaml: free, singapore, health check, secret sync:false', () => {
//   const root = path.join(__dirname, '..', '..', '..')
//   const yaml = fs.readFileSync(path.join(root, 'render.yaml'), 'utf-8')
//   assert.match(yaml, /plan: free/)
//   assert.match(yaml, /region: singapore/)
//   assert.match(yaml, /rootDir: src\/backend/)
//   assert.match(yaml, /buildCommand: npm ci/)
//   assert.match(yaml, /startCommand: npm start/)
//   assert.match(yaml, /healthCheckPath: \/api\/health/)
//   for (const key of ['MONGO_URI', 'ADMIN_PASSWORD', 'ADMIN_TOKEN_SECRET',
//     'CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET',
//     'CORS_ORIGINS', 'ORDER_WEBHOOK_URL', 'MIDTRANS_SERVER_KEY', 'MIDTRANS_CLIENT_KEY']) {
//     assert.match(yaml, new RegExp(`- key: ${key}\\n\\s+sync: false`), `${key} harus sync:false`)
//   }
//   assert.doesNotMatch(yaml, /- key: PORT/, 'PORT disuntikkan Render, jangan di-hardcode')
// })

// --- Logika retry backend tidur (src/utils/retry.js, ESM) ---
async function loadRetry() {
  const url = require('node:url').pathToFileURL(
    path.join(__dirname, '..', '..', 'utils', 'retry.js')).href
  return import(url)
}
const noSleep = async () => { }

test('retry: GET gagal jaringan lalu berhasil di percobaan berikutnya', async () => {
  const { fetchWithWakeRetry } = await loadRetry()
  let calls = 0
  const fetchImpl = async () => {
    calls++
    if (calls < 3) throw new TypeError('fetch failed')
    return { status: 200, ok: true }
  }
  const res = await fetchWithWakeRetry(fetchImpl, 'https://x/api/packages', {}, { sleep: noSleep })
  assert.equal(res.status, 200)
  assert.equal(calls, 3)
})

test('retry: GET status 503 di-retry, 404 tidak', async () => {
  const { fetchWithWakeRetry } = await loadRetry()
  let calls = 0
  const flaky = async () => ({ status: ++calls < 2 ? 503 : 200, ok: calls >= 2 })
  assert.equal((await fetchWithWakeRetry(flaky, 'u', {}, { sleep: noSleep })).status, 200)
  assert.equal(calls, 2)
  let calls404 = 0
  const notFound = async () => { calls404++; return { status: 404, ok: false } }
  assert.equal((await fetchWithWakeRetry(notFound, 'u', {}, { sleep: noSleep })).status, 404)
  assert.equal(calls404, 1)
})

test('retry: POST booking TIDAK PERNAH di-retry (anti duplikat)', async () => {
  const { fetchWithWakeRetry } = await loadRetry()
  let calls = 0
  const failing = async () => { calls++; throw new TypeError('fetch failed') }
  await assert.rejects(
    fetchWithWakeRetry(failing, 'u', { method: 'POST', body: '{}' }, { sleep: noSleep }))
  assert.equal(calls, 1)
  let calls503 = 0
  const busy = async () => { calls503++; return { status: 503, ok: false } }
  const res = await fetchWithWakeRetry(busy, 'u', { method: 'POST' }, { sleep: noSleep })
  assert.equal(res.status, 503)
  assert.equal(calls503, 1)
})

test('retry: batas percobaan/deadline dihormati, lalu error jujur', async () => {
  const { fetchWithWakeRetry, ServerTimeoutError } = await loadRetry()
  let clock = 0
  let calls = 0
  const alwaysDown = async () => { calls++; throw new TypeError('fetch failed') }
  await assert.rejects(
    fetchWithWakeRetry(alwaysDown, 'u', {}, {
      now: () => clock,
      sleep: async ms => { clock += ms },
      deadlineMs: 75000,
      delaysMs: [2000, 5000, 10000, 20000],
    }),
    err => err instanceof TypeError || err instanceof ServerTimeoutError)
  // 2+5+10+20=37 dtk backoff; percobaan berikutnya masih dalam deadline,
  // setelah itu delay 20 dtk berikutnya melewati sisa -> berhenti.
  assert.ok(calls >= 4 && calls <= 6, `calls=${calls}`)
  assert.ok(clock <= 75000)
})

test('retry: abort pemanggil menghentikan retry (race protection utuh)', async () => {
  const { fetchWithWakeRetry } = await loadRetry()
  const controller = new AbortController()
  let calls = 0
  const fetchImpl = async (url, opts) => {
    calls++
    controller.abort()
    const err = new Error('aborted'); err.name = 'AbortError'
    throw err
  }
  await assert.rejects(
    fetchWithWakeRetry(fetchImpl, 'u', { signal: controller.signal }, { sleep: noSleep }),
    err => err.name === 'AbortError')
  assert.equal(calls, 1)
})

test('retry: indikator lambat menyala sekali dan selalu dimatikan', async () => {
  const { fetchWithWakeRetry } = await loadRetry()
  let slow = 0
  let settled = 0
  const timers = []
  const fetchImpl = async () => ({ status: 200, ok: true })
  await fetchWithWakeRetry(fetchImpl, 'u', {}, {
    sleep: noSleep,
    setTimer: (fn, ms) => { timers.push({ fn, ms }); return timers.length },
    clearTimer: () => { },
    onSlow: () => { slow++ },
    onSettled: () => { settled++ },
  })
  // Timer indikator (3000ms) terdaftar; picu manual seolah request lambat.
  const slowTimer = timers.find(t => t.ms === 3000)
  assert.ok(slowTimer)
  slowTimer.fn()
  assert.equal(slow, 1)
  assert.equal(settled, 1)
})
