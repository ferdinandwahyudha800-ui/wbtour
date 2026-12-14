// Helper blog (Fase 3): waktu baca + keterkaitan artikel/paket. Murni, ter-test.
export function readingTimeMinutes(content) {
  const words = String(content || '').replace(/[#*]/g, ' ').split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.ceil(words / 200))
}

const CITY_KEYWORDS = [
  ['Bandung', ['bandung', 'lembang', 'ciwidey', 'kawah putih', 'tangkuban']],
  ['Yogyakarta', ['yogyakarta', 'jogja', 'borobudur', 'prambanan', 'malioboro']],
  ['Malang', ['malang', 'bromo', 'batu']],
  ['Bali', ['bali', 'ubud', 'kuta', 'tanah lot']],
  ['Labuan Bajo', ['labuan bajo', 'komodo', 'padar', 'pink beach']],
]

export function blogCities(blog) {
  const hay = `${blog?.title || ''} ${blog?.category || ''} ${blog?.excerpt || ''}`.toLowerCase()
  return CITY_KEYWORDS.filter(([, words]) => words.some(w => hay.includes(w))).map(([city]) => city)
}

// Paket terkait: cocokkan kota dari judul/kategori/excerpt artikel;
// fallback paket unggulan. Maks 3.
export function relatedPackagesForBlog(blog, packages, limit = 3) {
  const list = (packages || []).filter(p => p && p.active !== false)
  const cities = blogCities(blog)
  const matched = list.filter(p => cities.includes(p.city))
  const pool = matched.length ? matched : list.filter(p => p.featured)
  return (pool.length ? pool : list).slice(0, limit)
}

// Artikel terkait: kategori sama dulu, lalu terbaru; kecualikan artikel ini.
export function relatedArticles(blog, blogs, limit = 3) {
  const others = (blogs || []).filter(b => b && b.slug !== blog?.slug)
  const sameCategory = others.filter(b => b.category === blog?.category)
  const rest = others.filter(b => b.category !== blog?.category)
  return [...sameCategory, ...rest].slice(0, limit)
}
