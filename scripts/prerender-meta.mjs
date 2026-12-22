// Prerender meta (Fase 3): setelah `vite build`, salin shell dist/index.html
// menjadi dist/<route>/index.html dengan title/description/canonical/OG/
// Twitter/JSON-LD yang benar per halaman. Crawler WhatsApp/Google yang
// tidak menjalankan JS tetap melihat meta yang tepat; aplikasi Vue tetap
// termuat dari aset yang sama dan mengambil alih seperti biasa.
//
// Sumber data: bila env PRERENDER_API_URL terisi (Fase 5), paket/blog
// diambil dari API backend ({url}/api/packages, {url}/api/blogs, timeout
// 5 detik) sehingga data admin terbaru ikut ter-prerender saat build.
// Gagal/kosong -> fallback src/backend/db.json (seed); build tetap lulus.
// BATAS: paket/artikel BARU yang dibuat lewat admin baru ikut ter-prerender
// setelah build ulang; sebelum itu meta client-side (useSeo) tetap benar
// untuk browser, hanya preview crawler-nya memakai meta umum.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildSeo, packageSeo, blogSeo, faqSeo } from '../src/utils/seo.js'
import { FAQS } from '../src/data/faq.js'
import { LEGAL_PAGES } from '../src/data/legal.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
const shellPath = join(dist, 'index.html')
if (!existsSync(shellPath)) {
  console.error('prerender-meta: dist/index.html tidak ada — jalankan vite build dulu.')
  process.exit(1)
}
const shell = readFileSync(shellPath, 'utf-8')
const db = JSON.parse(readFileSync(join(root, 'src/backend/db.json'), 'utf-8'))

async function fetchJson(url) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 5000)
  try {
    const resp = await fetch(url, { signal: controller.signal })
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`)
    const data = await resp.json()
    if (!Array.isArray(data)) throw new Error('respons bukan array')
    return data
  } finally { clearTimeout(timer) }
}

// Paket/blog dari API bila PRERENDER_API_URL terisi; per sumber gagal ->
// fallback data seed untuk sumber itu, build tidak ikut gagal.
let apiPackages = null
let apiBlogs = null
const prerenderApiUrl = (process.env.PRERENDER_API_URL || '').replace(/\/$/, '')
if (prerenderApiUrl) {
  const [pkgResult, blogResult] = await Promise.allSettled([
    fetchJson(`${prerenderApiUrl}/api/packages`),
    fetchJson(`${prerenderApiUrl}/api/blogs`),
  ])
  if (pkgResult.status === 'fulfilled' && pkgResult.value.length) {
    apiPackages = pkgResult.value
  } else {
    console.warn('prerender-meta: ambil /api/packages gagal/kosong, memakai db.json')
  }
  if (blogResult.status === 'fulfilled' && blogResult.value.length) {
    apiBlogs = blogResult.value
  } else {
    console.warn('prerender-meta: ambil /api/blogs gagal/kosong, memakai db.json')
  }
  if (apiPackages || apiBlogs) {
    console.log(`prerender-meta: data dari API ${prerenderApiUrl}` +
      `${apiPackages ? ` (${apiPackages.length} paket)` : ''}` +
      `${apiBlogs ? ` (${apiBlogs.length} blog)` : ''}`)
  }
}
const sourcePackages = apiPackages || db.packages || []
const sourceBlogs = apiBlogs || db.blogs || []

const escAttr = s => String(s)
  .replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function replaceMeta(html, attr, key, value) {
  const re = new RegExp(`<meta\\s+${attr}="${key}"[^>]*>`, 'i')
  const tag = `<meta ${attr}="${key}" content="${escAttr(value)}" />`
  return re.test(html) ? html.replace(re, tag) : html.replace('</head>', `  ${tag}\n</head>`)
}

export function renderShell(seo) {
  let html = shell
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escAttr(seo.title)}</title>`)
  html = replaceMeta(html, 'name', 'description', seo.description)
  html = replaceMeta(html, 'name', 'robots', seo.robots)
  html = replaceMeta(html, 'property', 'og:type', seo.type)
  html = replaceMeta(html, 'property', 'og:title', seo.title)
  html = replaceMeta(html, 'property', 'og:description', seo.description)
  html = replaceMeta(html, 'property', 'og:image', seo.image)
  html = replaceMeta(html, 'property', 'og:url', seo.canonical)
  html = replaceMeta(html, 'name', 'twitter:title', seo.title)
  html = replaceMeta(html, 'name', 'twitter:description', seo.description)
  html = replaceMeta(html, 'name', 'twitter:image', seo.image)
  // Ukuran OG bawaan hanya benar untuk og-image.jpg umum.
  html = html.replace(/<meta\s+property="og:image:(width|height)"[^>]*>\s*/gi, '')
  html = html.replace(/<link\s+rel="canonical"[^>]*>/i,
    `<link rel="canonical" href="${escAttr(seo.canonical)}" />`)
  // Ganti JSON-LD bawaan shell dengan schema halaman ini.
  html = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\s*/gi, '')
  if (seo.jsonLd) {
    const schemas = Array.isArray(seo.jsonLd) ? seo.jsonLd : [seo.jsonLd]
    for (const schema of schemas) {
      const json = JSON.stringify(schema).replace(/</g, '\\u003c')
      html = html.replace('</head>',
        `  <script type="application/ld+json">${json}</script>\n</head>`)
    }
  }
  return html
}

const pages = [
  ['/packages', buildSeo({
    title: 'Semua Paket Wisata',
    description: 'Katalog paket wisata Bandung, Yogyakarta, Malang, Bali, Bromo, dan Labuan Bajo. Filter kota, durasi, budget, dan tipe trip.',
    path: '/packages',
  })],
  ['/planner', buildSeo({
    title: 'Trip Planner Paket Wisata',
    description: 'Rekomendasi paket wisata sesuai budget, peserta, durasi, kota, dan minat, lengkap dengan rincian estimasi biaya.',
    path: '/planner',
  })],
  ['/blog', buildSeo({
    title: 'Blog & Tips Wisata',
    description: 'Tips wisata, panduan destinasi, dan cerita perjalanan dari tim Wahyu Bandung Tour.',
    path: '/blog',
  })],
  ['/faq', faqSeo(FAQS, '/faq')],
  ['/tentang-kami', buildSeo({
    title: 'Tentang Kami – Wahyu Bandung Tour',
    description: 'Wahyu Bandung Tour adalah travel agent terpercaya untuk paket wisata Bandung, Yogyakarta, Bali, Bromo, dan destinasi lain di Indonesia.',
    path: '/tentang-kami',
  })],
  ['/kontak', buildSeo({
    title: 'Kontak Kami',
    description: 'Hubungi Wahyu Bandung Tour untuk konsultasi paket wisata. Jl. Lengkong Besar No. 79 Bandung, WhatsApp 082119702999.',
    path: '/kontak',
  })],
  ...Object.entries(LEGAL_PAGES).map(([slug, page]) => [
    `/${slug}`,
    buildSeo({ title: page.title, description: page.description, path: `/${slug}` }),
  ]),
  ...sourcePackages
    .filter(p => p && p.active !== false && p.slug)
    .map(p => [`/packages/${p.slug}`, packageSeo(p)]),
  ...sourceBlogs
    .filter(b => b && b.published === true && b.slug)
    .map(b => [`/blog/${b.slug}`, blogSeo(b)]),
]

for (const [path, seo] of pages) {
  const dir = join(dist, path)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'index.html'), renderShell(seo))
}
console.log(`prerender-meta: ${pages.length} halaman meta ditulis ke dist/`)
