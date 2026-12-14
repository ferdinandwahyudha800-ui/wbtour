// Netlify Function: menjalankan backend Express yang sama persis
// (src/backend/index.js) di belakang server HTTP lokal yang di-cache
// antar-invocation. Cara ini menghindari bentrok adapter serverless
// dengan body-parser Express 5, dan membuat body JSON (webhook Midtrans,
// booking) serta multipart upload foto lewat apa adanya.
// Koneksi MongoDB lazy + ter-cache oleh lib/db.js di dalam backend.
// Secret dibaca backend dari process.env (diisi di dashboard Netlify).
import backend from '../../src/backend/index.js'

const { app } = backend

let serverPromise = null
function getServer() {
  if (!serverPromise) {
    serverPromise = new Promise((resolve, reject) => {
      const server = app.listen(0, '127.0.0.1', () => resolve(server))
      server.on('error', reject)
    })
  }
  return serverPromise
}

// Redirect Netlify meneruskan /api/* ke /.netlify/functions/api/* dan
// /sitemap.xml ke /.netlify/functions/api/sitemap.xml. Express mengenal
// rute /api/* dan /sitemap.xml, jadi awalan function dinormalisasi di sini.
export function normalizePath(path) {
  const prefix = '/.netlify/functions/api'
  if (path === `${prefix}/sitemap.xml`) return '/sitemap.xml'
  if (path === prefix) return '/api'
  if (path.startsWith(`${prefix}/`)) return `/api${path.slice(prefix.length)}`
  return path
}

const BINARY_TYPES = /^(image\/|application\/octet-stream|application\/pdf)/

export async function handler(event, context) {
  if (context) context.callbackWaitsForEmptyEventLoop = false
  const server = await getServer()
  const { port } = server.address()

  const path = normalizePath(event.path || '/')
  const query = event.rawQueryString
    || new URLSearchParams(event.queryStringParameters || {}).toString()
  const url = `http://127.0.0.1:${port}${path}${query ? `?${query}` : ''}`

  const headers = { ...(event.headers || {}) }
  // Host asli diteruskan lewat x-forwarded-host (dipakai cek CORS
  // same-origin backend); header host sendiri diatur fetch ke 127.0.0.1.
  if (headers.host && !headers['x-forwarded-host']) {
    headers['x-forwarded-host'] = headers.host
  }
  delete headers.host
  delete headers['content-length']

  const method = (event.httpMethod || 'GET').toUpperCase()
  let body
  if (method !== 'GET' && method !== 'HEAD' && event.body != null) {
    body = event.isBase64Encoded
      ? Buffer.from(event.body, 'base64')
      : event.body
  }

  const res = await fetch(url, { method, headers, body, redirect: 'manual' })
  const buf = Buffer.from(await res.arrayBuffer())
  const contentType = res.headers.get('content-type') || ''
  const isBinary = BINARY_TYPES.test(contentType)

  const responseHeaders = {}
  res.headers.forEach((value, key) => { responseHeaders[key] = value })
  delete responseHeaders['content-length']
  delete responseHeaders['transfer-encoding']
  delete responseHeaders.connection

  return {
    statusCode: res.status,
    headers: responseHeaders,
    body: isBinary ? buf.toString('base64') : buf.toString('utf8'),
    isBase64Encoded: isBinary,
  }
}
