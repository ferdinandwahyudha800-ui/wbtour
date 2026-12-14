// Sinkronkan kode backend kanonis (src/backend) ke functions/backend.
//
// Kenapa perlu: Firebase hanya mengemas folder functions/ saat deploy —
// kode di luar folder itu TIDAK ikut terkirim. Backend tetap ditulis sekali
// di src/backend (mode server lokal/Railway), lalu disalin ke sini agar
// Cloud Function bisa mengimpornya tanpa keluar folder functions/.
//
// Dijalankan otomatis oleh predeploy hook di firebase.json setiap
// `firebase deploy`. Manual: `npm run sync:functions`.
// Cek kesegaran salinan (dipakai CI): `node scripts/sync-functions.mjs --check`
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const FILES = [
  ['src/backend/index.js', 'functions/backend/index.js'],
  ['src/backend/lib/core.js', 'functions/backend/lib/core.js'],
  ['src/backend/lib/db.js', 'functions/backend/lib/db.js'],
  ['src/backend/db.json', 'functions/backend/db.json'],
]
const BANNER = '// SALINAN OTOMATIS dari src/backend — JANGAN EDIT FILE INI.\n' +
  '// Edit sumbernya di src/backend, lalu jalankan `npm run sync:functions`\n' +
  '// (atau cukup `firebase deploy`, predeploy hook menyinkronkan ulang).\n'

const checkOnly = process.argv.includes('--check')
let stale = 0
for (const [from, to] of FILES) {
  const srcPath = join(root, from)
  const dstPath = join(root, to)
  const isJs = to.endsWith('.js')
  const expected = (isJs ? BANNER : '') + readFileSync(srcPath, 'utf-8')
  const current = existsSync(dstPath) ? readFileSync(dstPath, 'utf-8') : null
  if (current === expected) continue
  stale++
  if (checkOnly) {
    console.error(`sync-functions: ${to} tidak sinkron dengan ${from}`)
  } else {
    mkdirSync(dirname(dstPath), { recursive: true })
    if (isJs) {
      const { writeFileSync } = await import('node:fs')
      writeFileSync(dstPath, expected)
    } else {
      copyFileSync(srcPath, dstPath)
    }
    console.log(`sync-functions: ${from} -> ${to}`)
  }
}
if (checkOnly && stale) {
  console.error('Jalankan: npm run sync:functions')
  process.exit(1)
}
if (!stale) console.log('sync-functions: functions/backend sudah sinkron')
