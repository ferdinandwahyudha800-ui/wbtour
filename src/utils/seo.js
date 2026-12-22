// SEO terpusat (Fase 3): pembangun meta/JSON-LD murni (ter-test) +
// applySeo untuk DOM. Dipakai composable useSeo di browser dan
// scripts/prerender-meta.mjs saat build.
export const SITE_URL = 'https://wahyubandungtour.com'
export const SITE_NAME = 'Wahyu Bandung Tour'
export const DEFAULT_OG_IMAGE = `${SITE_URL}/og-image.jpg`
export const DEFAULT_DESCRIPTION =
  'Paket wisata Bandung, Yogyakarta, Malang, Bali, Bromo, dan Labuan Bajo ' +
  'dengan harga transparan, DP ringan, dan booking mudah via WhatsApp.'

export function absoluteUrl(pathOrUrl) {
  if (!pathOrUrl) return SITE_URL + '/'
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl
  return SITE_URL + (pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`)
}

function trimText(s, max = 160) {
  const t = String(s || '').replace(/\s+/g, ' ').trim()
  return t.length > max ? `${t.slice(0, max - 1).trim()}…` : t
}

// Meta satu halaman. jsonLd: object/array/null. noindex untuk cart/booking/admin/404.
export function buildSeo({
  title,
  description = DEFAULT_DESCRIPTION,
  path = '/',
  image = DEFAULT_OG_IMAGE,
  type = 'website',
  jsonLd = null,
  noindex = false,
} = {}) {
  const fullTitle = title
    ? (title.includes(SITE_NAME) ? title : `${title} | ${SITE_NAME}`)
    : `${SITE_NAME} – Paket Wisata Bandung, Yogyakarta & Malang`
  return {
    title: fullTitle,
    description: trimText(description),
    canonical: absoluteUrl(path),
    image: absoluteUrl(image),
    type,
    jsonLd,
    robots: noindex ? 'noindex, nofollow' : 'index, follow',
  }
}

// Ringkasan review approved saja. Tanpa review asli -> null (jangan
// pernah menampilkan rating/aggregateRating karangan).
export function reviewSummary(reviews) {
  const approved = (reviews || []).filter(r => r && r.approved !== false && Number(r.rating) >= 1)
  // Catatan: API publik hanya mengembalikan yang approved; filter di atas
  // menjaga bila data campuran (mis. dari admin) ikut masuk.
  const real = (reviews || []).filter(r => r && r.approved === true)
  const list = real.length ? real : approved.filter(r => r.approved === undefined)
  if (!list.length) return null
  const avg = list.reduce((s, r) => s + Number(r.rating), 0) / list.length
  return { count: list.length, average: Math.round(avg * 10) / 10 }
}

export function packageSeo(pkg, reviews = []) {
  if (!pkg) return buildSeo({ title: 'Paket Wisata', path: '/packages' })
  const path = `/packages/${pkg.slug}`
  const description = pkg.seoDescription ||
    `${pkg.title} ${pkg.days} hari ${pkg.nights} malam di ${pkg.city}. ` +
    `${(pkg.highlights || []).slice(0, 3).join(', ')}. Harga mulai Rp${Number(pkg.price || 0).toLocaleString('id-ID')} per orang, DP 30%.`
  const summary = reviewSummary(reviews)

  // TouristTrip schema
  const touristTrip = {
    '@context': 'https://schema.org',
    '@type': 'TouristTrip',
    name: pkg.title,
    description: trimText(description, 300),
    url: absoluteUrl(path),
    image: absoluteUrl(pkg.thumbnailLarge || pkg.thumbnail || DEFAULT_OG_IMAGE),
    touristType: pkg.type === 'open' ? 'Open trip' : 'Private trip',
    provider: { '@type': 'TravelAgency', name: SITE_NAME, url: SITE_URL },
    offers: {
      '@type': 'Offer',
      price: Number(pkg.price) || 0,
      priceCurrency: 'IDR',
      availability: pkg.active === false
        ? 'https://schema.org/OutOfStock'
        : 'https://schema.org/InStock',
      url: absoluteUrl(path),
    },
  }
  if (summary) {
    touristTrip.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: summary.average,
      reviewCount: summary.count,
    }
  }

  // BreadcrumbList schema
  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Beranda', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: 'Paket Wisata', item: absoluteUrl('/packages') },
      { '@type': 'ListItem', position: 3, name: pkg.title, item: absoluteUrl(path) },
    ],
  }

  return buildSeo({
    title: pkg.seoTitle || `${pkg.title} – Paket Wisata ${pkg.city}`,
    description,
    path,
    image: pkg.thumbnailLarge || pkg.thumbnail || DEFAULT_OG_IMAGE,
    type: 'product',
    jsonLd: [touristTrip, breadcrumb],
  })
}

export function blogSeo(blog) {
  if (!blog) return buildSeo({ title: 'Blog & Tips Wisata', path: '/blog' })
  const path = `/blog/${blog.slug}`
  const description = blog.seoDescription || blog.excerpt ||
    trimText(String(blog.content || '').replace(/[#*]/g, ' '), 160)
  return buildSeo({
    title: blog.seoTitle || blog.title,
    description,
    path,
    image: blog.thumbnail || DEFAULT_OG_IMAGE,
    type: 'article',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: blog.title,
      description: trimText(description, 300),
      image: absoluteUrl(blog.thumbnail || DEFAULT_OG_IMAGE),
      author: { '@type': 'Organization', name: blog.author || SITE_NAME },
      publisher: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
      datePublished: blog.createdAt || undefined,
      dateModified: blog.updatedAt || blog.createdAt || undefined,
      mainEntityOfPage: absoluteUrl(path),
    },
  })
}

export function faqSeo(faqs, path = '/faq') {
  return buildSeo({
    title: 'Pertanyaan Umum (FAQ)',
    description: 'Cara booking, DP 30%, pelunasan, perubahan jadwal, dan kebijakan pembatalan paket wisata Wahyu Bandung Tour.',
    path,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: (faqs || []).map(f => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a },
      })),
    },
  })
}

// ---------- terapkan ke DOM (browser saja) ----------
const MANAGED = 'data-wbtour-seo'
function setMeta(doc, selector, create, value) {
  let el = doc.head.querySelector(selector)
  if (!el) {
    el = create(doc)
    el.setAttribute(MANAGED, '1')
    doc.head.appendChild(el)
  }
  return el
}

export function applySeo(seo, doc = typeof document !== 'undefined' ? document : null) {
  if (!doc || !seo) return
  doc.title = seo.title
  const meta = (attr, key, value) => {
    const el = setMeta(doc, `meta[${attr}="${key}"]`, d => {
      const m = d.createElement('meta'); m.setAttribute(attr, key); return m
    })
    el.setAttribute('content', value)
  }
  meta('name', 'description', seo.description)
  meta('name', 'robots', seo.robots)
  meta('property', 'og:type', seo.type)
  meta('property', 'og:site_name', SITE_NAME)
  meta('property', 'og:title', seo.title)
  meta('property', 'og:description', seo.description)
  meta('property', 'og:image', seo.image)
  meta('property', 'og:url', seo.canonical)
  meta('name', 'twitter:card', 'summary_large_image')
  meta('name', 'twitter:title', seo.title)
  meta('name', 'twitter:description', seo.description)
  meta('name', 'twitter:image', seo.image)

  const canonical = setMeta(doc, 'link[rel="canonical"]', d => {
    const l = d.createElement('link'); l.setAttribute('rel', 'canonical'); return l
  })
  canonical.setAttribute('href', seo.canonical)

  // JSON-LD terkelola: hapus yang lama (termasuk bawaan shell) lalu pasang baru.
  doc.head.querySelectorAll('script[type="application/ld+json"]').forEach(el => el.remove())
  if (seo.jsonLd) {
    const schemas = Array.isArray(seo.jsonLd) ? seo.jsonLd : [seo.jsonLd]
    for (const schema of schemas) {
      const script = doc.createElement('script')
      script.setAttribute('type', 'application/ld+json')
      script.setAttribute(MANAGED, '1')
      script.textContent = JSON.stringify(schema)
      doc.head.appendChild(script)
    }
  }
}
