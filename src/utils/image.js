// Helper ukuran gambar: kartu cukup ±800px, bukan 1600px.
// Hanya mengubah URL yang polanya dikenal (Unsplash / Cloudinary);
// URL lain dikembalikan apa adanya.

export function sizedImage(url, width = 800) {
  if (!url || typeof url !== 'string') return url || ''
  try {
    const u = new URL(url)
    if (u.hostname === 'images.unsplash.com') {
      u.searchParams.set('w', String(width))
      if (!u.searchParams.get('q')) u.searchParams.set('q', '80')
      if (!u.searchParams.get('auto')) u.searchParams.set('auto', 'format')
      if (!u.searchParams.get('fit')) u.searchParams.set('fit', 'crop')
      return u.toString()
    }
    if (u.hostname === 'res.cloudinary.com' && u.pathname.includes('/upload/')) {
      // Sisipkan transformasi setelah /upload/ bila belum ada transformasi w_
      if (/\/upload\/(?:[^/]*,)?w_\d+/.test(u.pathname)) return url
      u.pathname = u.pathname.replace('/upload/', `/upload/w_${width},c_fill,f_auto,q_auto/`)
      return u.toString()
    }
    return url
  } catch {
    return url // path relatif /uploads/… dll.
  }
}

/** srcset sederhana 400/800/1200 untuk URL yang bisa diubah ukurannya. */
export function imageSrcset(url) {
  if (!url || typeof url !== 'string') return undefined
  const small = sizedImage(url, 400)
  const mid = sizedImage(url, 800)
  const large = sizedImage(url, 1200)
  if (small === url && mid === url && large === url) return undefined
  return `${small} 400w, ${mid} 800w, ${large} 1200w`
}
