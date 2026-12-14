'use strict'
// Backup database wbtour (Fase 5): ekspor SEMUA koleksi ke satu file JSON
// { exportedAt, collections: { nama: [docs] } }.
//
// Pemakaian:
//   MONGO_URI=... node scripts/backup.js [folder-tujuan]
// Folder tujuan: argumen CLI, atau env BACKUP_DIR, atau ./backups.
// URI juga diterima dari env MONGODB_URI (nama secret di GitHub Actions).
//
// PERINGATAN: file backup berisi data pelanggan dan hash password admin.
// Simpan di tempat privat/terenkripsi, jangan commit ke git.
const fs = require('fs')
const path = require('path')
const mongoose = require('mongoose')

async function main() {
  const uri = process.env.MONGO_URI || process.env.MONGODB_URI || ''
  if (!uri) {
    console.error('Backup dibatalkan: MONGO_URI (atau MONGODB_URI) belum diatur.')
    process.exit(1)
  }
  const outDir = process.argv[2] || process.env.BACKUP_DIR || './backups'
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 })
    const db = mongoose.connection.db
    const infos = await db.listCollections().toArray()
    const collections = {}
    for (const info of infos) {
      collections[info.name] = await db.collection(info.name).find({}).toArray()
    }
    const now = new Date()
    const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\..+$/, '').replace('T', '-')
    fs.mkdirSync(outDir, { recursive: true })
    const file = path.join(outDir, `wbtour-backup-${stamp}.json`)
    fs.writeFileSync(file, JSON.stringify({ exportedAt: now.toISOString(), collections }, null, 2))
    const total = Object.values(collections).reduce((s, docs) => s + docs.length, 0)
    console.log(`Backup selesai: ${file} (${Object.keys(collections).length} koleksi, ${total} dokumen)`)
  } catch (err) {
    // Jangan pernah mencetak URI (mengandung password) ke log.
    const message = String(err && err.message ? err.message : err).split(uri).join('[URI disembunyikan]')
    console.error(`Backup gagal: ${message}`)
    process.exitCode = 1
  } finally {
    await mongoose.disconnect().catch(() => {})
  }
}

main()
