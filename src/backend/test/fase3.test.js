'use strict'
// Test Fase 3: review termoderasi, sitemap dinamis, SEO/prerender helper,
// analytics no-op, helper blog. Helper frontend (ESM) diimpor dinamis.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const {
  sanitizeReviewInput, summarizeReviews, buildSitemapXml, escapeXml,
  sanitizePackageInput, sanitizeBlogInput,
} = require('../lib/core')

test('sanitizeReviewInput: valid, approved selalu false, HTML dibuang', () => {
  const { data, errors } = sanitizeReviewInput({
    packageSlug: 'bandung-2d1n-lembang',
    name: '  Budi <b>Santoso</b> ',
    city: 'Jakarta',
    rating: 5,
    text: 'Tripnya <script>alert(1)</script> seru sekali, guide ramah!',
    approved: true, // tidak boleh dipercaya dari client
  })
  assert.deepEqual(errors, [])
  assert.equal(data.approved, false)
  assert.equal(data.name, 'Budi Santoso')
  assert.ok(!data.text.includes('<script>'))
  assert.equal(data.rating, 5)
})

test('sanitizeReviewInput: rating invalid / nama kosong / ulasan pendek ditolak', () => {
  for (const rating of [0, 6, 3.5, 'lima', undefined]) {
    const { errors } = sanitizeReviewInput({ name: 'Budi', rating, text: 'Ulasan yang cukup panjang' })
    assert.ok(errors.some(e => e.includes('rating')), `rating ${rating} harus ditolak`)
  }
  assert.ok(sanitizeReviewInput({ name: '', rating: 5, text: 'Ulasan yang cukup panjang' }).errors.length)
  assert.ok(sanitizeReviewInput({ name: 'Budi', rating: 5, text: 'bagus' }).errors.length)
  assert.ok(sanitizeReviewInput({
    name: 'Budi', rating: 5, text: 'Ulasan yang cukup panjang', packageSlug: 'Slug Ngawur!',
  }).errors.length)
  // packageSlug kosong = review umum, boleh.
  assert.deepEqual(
    sanitizeReviewInput({ name: 'Budi', rating: 4, text: 'Ulasan yang cukup panjang' }).errors, [])
})

test('summarizeReviews: hanya approved; tanpa review -> average null', () => {
  assert.deepEqual(summarizeReviews([]), { count: 0, average: null })
  assert.deepEqual(
    summarizeReviews([{ rating: 5, approved: false }]), { count: 0, average: null })
  assert.deepEqual(
    summarizeReviews([
      { rating: 5, approved: true }, { rating: 4, approved: true },
      { rating: 1, approved: false },
    ]),
    { count: 2, average: 4.5 })
})

test('buildSitemapXml: route publik + paket aktif + blog terbit, tanpa route privat', () => {
  const xml = buildSitemapXml({
    packages: [
      { slug: 'bandung-2d1n-lembang', active: true, updatedAt: '2026-12-01T00:00:00Z' },
      { slug: 'paket-mati', active: false },
      { slug: 'Slug Rusak!', active: true },
    ],
    blogs: [
      { slug: 'tips-bali', published: true, createdAt: '2026-05-01T08:00:00Z' },
      { slug: 'draft-rahasia', published: false },
    ],
  })
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'))
  assert.ok(xml.includes('<loc>https://wahyubandungtour.com/</loc>'))
  assert.ok(xml.includes('/faq</loc>'))
  assert.ok(xml.includes('/kebijakan-pembatalan</loc>'))
  assert.ok(xml.includes('/packages/bandung-2d1n-lembang</loc><lastmod>2026-12-01</lastmod>'))
  assert.ok(xml.includes('/blog/tips-bali</loc><lastmod>2026-05-01</lastmod>'))
  for (const banned of ['/cart', '/booking', '/admin', 'paket-mati', 'draft-rahasia', 'Slug Rusak']) {
    assert.ok(!xml.includes(banned), `sitemap tidak boleh memuat ${banned}`)
  }
})

test('buildSitemapXml: tanpa DB (array kosong) = sitemap statis dasar; XML ter-escape', () => {
  const xml = buildSitemapXml({})
  assert.ok(xml.includes('/packages</loc>'))
  assert.equal(escapeXml('a & b <c> "d"'), 'a &amp; b &lt;c&gt; &quot;d&quot;')
})

test('sanitize paket/blog: seoTitle & seoDescription lolos whitelist dan dibatasi', () => {
  const pkg = sanitizePackageInput({
    title: 'Bandung 2D1N', city: 'Bandung', price: 850000,
    seoTitle: 'Judul SEO', seoDescription: 'x'.repeat(400), jahat: 'dibuang',
  })
  assert.deepEqual(pkg.errors, [])
  assert.equal(pkg.data.seoTitle, 'Judul SEO')
  assert.equal(pkg.data.seoDescription.length, 300)
  assert.equal(pkg.data.jahat, undefined)

  const blog = sanitizeBlogInput({
    title: 'Tips Bali', content: 'isi', seoTitle: 'Tips Bali SEO', seoDescription: 'Ringkas',
  })
  assert.deepEqual(blog.errors, [])
  assert.equal(blog.data.seoTitle, 'Tips Bali SEO')
})

test('seo helper: packageSeo tanpa review TIDAK punya aggregateRating', async () => {
  const { packageSeo, blogSeo, faqSeo, reviewSummary } = await import('../../utils/seo.js')
  const pkg = {
    slug: 'bandung-2d1n-lembang', title: 'Bandung 2D1N Lembang & Ciwidey',
    city: 'Bandung', days: 2, nights: 1, price: 850000, active: true,
    highlights: ['Tangkuban Perahu', 'Kawah Putih'],
    thumbnail: 'https://images.unsplash.com/foto.jpg',
  }
  const seo = packageSeo(pkg, [])
  assert.ok(seo.title.includes('Bandung 2D1N'))
  assert.equal(seo.canonical, 'https://wahyubandungtour.com/packages/bandung-2d1n-lembang')
  assert.equal(seo.image, 'https://images.unsplash.com/foto.jpg')
  // jsonLd is now an array: [TouristTrip, BreadcrumbList]
  assert.ok(Array.isArray(seo.jsonLd))
  assert.equal(seo.jsonLd[0]['@type'], 'TouristTrip')
  assert.equal(seo.jsonLd[0].offers.price, 850000)
  assert.equal(seo.jsonLd[0].offers.priceCurrency, 'IDR')
  assert.equal(seo.jsonLd[0].aggregateRating, undefined)
  assert.equal(seo.jsonLd[1]['@type'], 'BreadcrumbList')
  assert.equal(reviewSummary([]), null)
  assert.equal(reviewSummary([{ rating: 5, approved: false }]), null)

  const withReviews = packageSeo(pkg, [
    { rating: 5, approved: true }, { rating: 4, approved: true },
  ])
  assert.deepEqual(withReviews.jsonLd[0].aggregateRating, {
    '@type': 'AggregateRating', ratingValue: 4.5, reviewCount: 2,
  })

  const blog = blogSeo({
    slug: 'tips-bali', title: 'Tips Bali', excerpt: 'Hemat ke Bali',
    thumbnail: 'https://images.unsplash.com/bali.jpg', author: 'Tim WBTour',
    createdAt: '2026-05-01T08:00:00Z',
  })
  assert.equal(blog.jsonLd['@type'], 'BlogPosting')
  assert.equal(blog.canonical, 'https://wahyubandungtour.com/blog/tips-bali')
  assert.equal(blog.type, 'article')

  const faq = faqSeo([{ q: 'Cara booking?', a: 'Isi form.' }])
  assert.equal(faq.jsonLd['@type'], 'FAQPage')
  assert.equal(faq.jsonLd.mainEntity[0].acceptedAnswer.text, 'Isi form.')
})

test('analytics: no-op total tanpa Measurement ID / saat opt-out', async () => {
  const a = await import('../../utils/analytics.js')
  a._resetAnalyticsForTest()
  assert.equal(a.shouldLoadAnalytics('', false), false)
  assert.equal(a.shouldLoadAnalytics(undefined, false), false)
  assert.equal(a.shouldLoadAnalytics('bukan-id', false), false)
  assert.equal(a.shouldLoadAnalytics('G-ABC123XYZ', true), false) // opt-out
  assert.equal(a.shouldLoadAnalytics('G-ABC123XYZ', false), true)
  // Tanpa init ber-ID: track tidak melakukan apa-apa dan tidak melempar error.
  assert.equal(a.initAnalytics(''), false)
  assert.equal(a.trackEvent('click_wa', { location: 'test' }), false)
  assert.equal(a.trackPageView('/packages'), false)
  // Opt-out tersimpan.
  const store = new Map()
  const fakeStorage = {
    getItem: k => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
    removeItem: k => store.delete(k),
  }
  a.setAnalyticsOptOut(true, fakeStorage)
  assert.equal(a.analyticsOptedOut(fakeStorage), true)
  a.setAnalyticsOptOut(false, fakeStorage)
  assert.equal(a.analyticsOptedOut(fakeStorage), false)
})

test('blog helper: waktu baca, paket terkait sekota, artikel terkait', async () => {
  const { readingTimeMinutes, relatedPackagesForBlog, relatedArticles } =
    await import('../../utils/blog.js')
  assert.equal(readingTimeMinutes(''), 1)
  assert.equal(readingTimeMinutes('kata '.repeat(450)), 3)

  const packages = [
    { slug: 'bali-3d2n', city: 'Bali', active: true },
    { slug: 'bandung-1d', city: 'Bandung', active: true, featured: true },
    { slug: 'bali-mati', city: 'Bali', active: false },
  ]
  const related = relatedPackagesForBlog(
    { title: 'Tips hemat ke Bali', category: 'Tips Wisata', excerpt: '' }, packages)
  assert.deepEqual(related.map(p => p.slug), ['bali-3d2n'])
  // Tanpa kecocokan kota -> fallback featured.
  const fallback = relatedPackagesForBlog(
    { title: 'Checklist liburan', category: 'Umum', excerpt: '' }, packages)
  assert.deepEqual(fallback.map(p => p.slug), ['bandung-1d'])

  const articles = relatedArticles(
    { slug: 'a', category: 'Tips' },
    [
      { slug: 'a', category: 'Tips' }, { slug: 'b', category: 'Lain' },
      { slug: 'c', category: 'Tips' },
    ])
  assert.deepEqual(articles.map(b => b.slug), ['c', 'b'])
})
