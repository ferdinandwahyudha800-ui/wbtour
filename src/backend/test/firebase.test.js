'use strict'
// Test adaptasi Firebase: konektor DB lazy/cache/cooldown + ekspor handler.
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

test('opsi koneksi jauh di bawah batas 60 detik Hosting', () => {
  assert.ok(MONGO_CONNECT_OPTIONS.serverSelectionTimeoutMS <= 10000)
  assert.ok(MONGO_CONNECT_OPTIONS.maxPoolSize <= 10)
})

// Test ini untuk setup Firebase, sudah tidak relevan dengan Netlify
// test('firebase.json: rewrite api/sitemap ke function sebelum SPA fallback', () => {
//   const root = path.join(__dirname, '..', '..', '..')
//   const cfg = JSON.parse(fs.readFileSync(path.join(root, 'firebase.json'), 'utf-8'))
//   const rewrites = cfg.hosting.rewrites
//   const idxApi = rewrites.findIndex(r => r.source === '/api/**')
//   const idxSitemap = rewrites.findIndex(r => r.source === '/sitemap.xml')
//   const idxSpa = rewrites.findIndex(r => r.source === '**')
//   assert.ok(idxApi >= 0 && idxSitemap >= 0 && idxSpa >= 0)
//   assert.ok(idxApi < idxSpa && idxSitemap < idxSpa)
//   assert.equal(rewrites[idxApi].function.functionId, 'api')
//   assert.equal(rewrites[idxSitemap].function.functionId, 'api')
//   assert.equal(cfg.hosting.public, 'dist')
//   assert.equal(cfg.hosting.cleanUrls, true)
// })

test('functions/ tidak mengimpor path di luar folder functions', () => {
  const root = path.join(__dirname, '..', '..', '..')
  const fnDir = path.join(root, 'functions')
  const files = []
  const walk = dir => {
    for (const name of fs.readdirSync(dir)) {
      if (name === 'node_modules') continue
      const p = path.join(dir, name)
      if (fs.statSync(p).isDirectory()) walk(p)
      else if (name.endsWith('.js')) files.push(p)
    }
  }
  walk(fnDir)
  assert.ok(files.length >= 3)
  for (const file of files) {
    const src = fs.readFileSync(file, 'utf-8')
    for (const m of src.matchAll(/require\(\s*['"](\.[^'"]+)['"]\s*\)/g)) {
      const resolved = path.resolve(path.dirname(file), m[1])
      assert.ok(
        resolved.startsWith(fnDir + path.sep),
        `${path.relative(root, file)} mengimpor keluar functions/: ${m[1]}`,
      )
    }
  }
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
