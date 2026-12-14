<template>
  <!-- Loading -->
  <div v-if="loading" class="min-h-screen bg-gray-50 dark:bg-slate-900 flex items-center justify-center transition-colors duration-300">
    <div class="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
  </div>

  <!-- Not found -->
  <div v-else-if="!blog" class="min-h-[60vh] flex flex-col items-center justify-center text-center px-6 dark:bg-slate-900">
    <div class="text-5xl mb-4">📝</div>
    <h1 class="text-2xl font-bold text-gray-900 dark:text-white mb-2">Artikel Tidak Ditemukan</h1>
    <RouterLink to="/blog" class="mt-4 text-sm text-emerald-600 hover:text-emerald-500">← Kembali ke Blog</RouterLink>
  </div>

  <!-- Article -->
  <div v-else class="min-h-screen bg-gray-50 dark:bg-slate-900 pb-20 transition-colors duration-300">

    <!-- Hero -->
    <div class="relative w-full h-64 md:h-80 overflow-hidden bg-gray-200 dark:bg-slate-700">
      <img v-if="blog.thumbnail" :src="blog.thumbnail" :alt="blog.title" class="w-full h-full object-cover" />
      <div class="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"></div>
      <div class="absolute bottom-0 left-0 right-0 p-6 md:p-10">
        <div class="max-w-3xl mx-auto">
          <span class="inline-block bg-emerald-500/90 text-white text-xs font-semibold px-3 py-1 rounded-full mb-3">
            {{ blog.category }}
          </span>
          <h1 class="text-2xl md:text-3xl font-bold text-white leading-tight">{{ blog.title }}</h1>
        </div>
      </div>
    </div>

    <!-- Meta + Content -->
    <div class="max-w-3xl mx-auto px-6 mt-8">

      <!-- Meta -->
      <div class="flex items-center gap-4 text-xs text-gray-400 mb-8 pb-6 border-b border-gray-200 dark:border-slate-700">
        <span class="flex items-center gap-1.5">
          <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/>
          </svg>
          {{ blog.author }}
        </span>
        <span class="flex items-center gap-1.5">
          <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/>
          </svg>
          {{ formatDate(blog.createdAt) }}
        </span>
        <span>{{ readingTimeMinutes(blog.content) }} menit baca</span>
        <span class="ml-auto flex gap-3">
          <button type="button" class="font-medium text-emerald-600 hover:text-emerald-500" @click="copyLink">Salin Link</button>
          <a :href="shareWaLink" target="_blank" rel="noopener" class="font-medium text-emerald-600 hover:text-emerald-500"
             @click="trackEvent('click_wa', { location: 'blog-share', slug: blog.slug })">Bagikan via WA</a>
        </span>
      </div>

      <!-- Excerpt -->
      <p class="text-gray-500 dark:text-gray-400 text-base leading-relaxed mb-8 font-medium italic border-l-4 border-emerald-400 pl-4">
        {{ blog.excerpt }}
      </p>

      <!-- Content — render markdown-like -->
      <div class="prose-content text-gray-700 dark:text-gray-300 leading-relaxed space-y-4">
        <template v-for="(block, i) in parsedContent" :key="i">
          <h2 v-if="block.type === 'h2'" class="text-xl font-bold text-gray-900 dark:text-white mt-8 mb-3">{{ block.text }}</h2>
          <h3 v-else-if="block.type === 'h3'" class="text-base font-bold text-gray-900 dark:text-white mt-6 mb-2">{{ block.text }}</h3>
          <p v-else-if="block.type === 'p'" class="text-sm leading-relaxed text-gray-600 dark:text-gray-400" v-html="block.html"></p>
          <div v-else-if="block.type === 'empty'" class="h-2"></div>
        </template>
      </div>

      <!-- Paket terkait -->
      <section v-if="relatedPkgs.length" class="mt-14" aria-labelledby="blog-pkgs-title">
        <h2 id="blog-pkgs-title" class="mb-6 text-xl font-bold text-gray-900 dark:text-white">Paket Terkait</h2>
        <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <PackageCard v-for="pkg in relatedPkgs" :key="pkg.slug" :pkg="pkg" heading-tag="h3" />
        </div>
      </section>

      <!-- Artikel terkait -->
      <section v-if="related.length" class="mt-14" aria-labelledby="blog-related-title">
        <h2 id="blog-related-title" class="mb-6 text-xl font-bold text-gray-900 dark:text-white">Artikel Terkait</h2>
        <div class="grid gap-6 md:grid-cols-3">
          <article v-for="rel in related" :key="rel.slug" class="group relative rounded-2xl border border-gray-100 bg-white p-5 transition hover:shadow-lg dark:border-slate-700 dark:bg-slate-800">
            <span class="text-[11px] font-semibold uppercase tracking-wide text-emerald-600">{{ rel.category }}</span>
            <h3 class="mt-2 text-sm font-semibold leading-snug text-gray-900 dark:text-white">
              <RouterLink :to="{ name: 'blog-detail', params: { slug: rel.slug } }"
                class="transition after:absolute after:inset-0 hover:text-emerald-600">{{ rel.title }}</RouterLink>
            </h3>
            <p class="mt-2 line-clamp-2 text-xs text-gray-400">{{ rel.excerpt }}</p>
            <p class="mt-3 text-[11px] text-gray-400">{{ formatDate(rel.createdAt) }} · {{ readingTimeMinutes(rel.content) }} mnt baca</p>
          </article>
        </div>
      </section>

      <!-- Back + CTA -->
      <div class="mt-12 pt-8 border-t border-gray-200 dark:border-slate-700 flex flex-col sm:flex-row items-center justify-between gap-4">
        <RouterLink to="/blog" class="text-sm text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white flex items-center gap-2 transition-colors">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"/>
          </svg>
          Kembali ke Blog
        </RouterLink>
        <RouterLink to="/packages" class="px-5 py-2.5 bg-gray-900 dark:bg-slate-700 text-white text-sm font-semibold rounded-xl hover:bg-gray-700 dark:hover:bg-slate-600 transition-colors">
          Lihat Paket Wisata →
        </RouterLink>
      </div>

    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import PackageCard from '../components/PackageCard.vue'
import { readingTimeMinutes, relatedArticles, relatedPackagesForBlog } from '../utils/blog.js'
import { blogSeo } from '../utils/seo.js'
import { useSeo } from '../composables/useSeo.js'
import { useToastStore } from '../stores/toast.js'
import { trackEvent } from '../utils/analytics.js'
import { apiUrl, apiFetch } from '../utils/api.js'

const route = useRoute()
const blog = ref(null)
const loading = ref(true)

const toast = useToastStore()
const related = ref([])
const relatedPkgs = ref([])

useSeo(() => (blog.value ? blogSeo(blog.value) : null))

const shareWaLink = computed(() => {
  const url = typeof window !== 'undefined' ? window.location.href : ''
  return `https://wa.me/?text=${encodeURIComponent(`${blog.value?.title || ''} — ${url}`)}`
})

async function loadBlog(slug) {
  loading.value = true
  blog.value = null
  related.value = []
  relatedPkgs.value = []
  try {
    const res = await apiFetch(apiUrl(`/api/blogs/${slug}`))
    if (res.ok) blog.value = await res.json()
  } catch { /* tampilkan tidak ditemukan */ }
  loading.value = false
  if (!blog.value) return
  try {
    const [blogsRes, pkgsRes] = await Promise.all([
      apiFetch(apiUrl('/api/blogs')),
      apiFetch(apiUrl('/api/packages')),
    ])
    if (blogsRes.ok) related.value = relatedArticles(blog.value, await blogsRes.json())
    if (pkgsRes.ok) relatedPkgs.value = relatedPackagesForBlog(blog.value, await pkgsRes.json())
  } catch { /* terkait gagal dimuat tidak menghalangi artikel */ }
}

watch(() => route.params.slug, slug => { if (slug) loadBlog(slug) }, { immediate: true })

async function copyLink() {
  try {
    await navigator.clipboard.writeText(window.location.href)
    toast.showToast('Link artikel disalin')
  } catch {
    toast.showToast('Gagal menyalin link, salin dari address bar')
  }
}

// Parser sederhana untuk markdown-like content
const parsedContent = computed(() => {
  if (!blog.value?.content) return []
  return blog.value.content.split('\n').map(line => {
    if (line.startsWith('## ')) return { type: 'h2', text: line.slice(3) }
    if (line.startsWith('### ')) return { type: 'h3', text: line.slice(4) }
    if (line.trim() === '') return { type: 'empty' }
    // Escape HTML dulu, baru **bold** — HTML mentah dari konten tidak lolos
    const escaped = line.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;')
    const html = escaped.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    return { type: 'p', html }
  })
})

function formatDate(iso) {
  return new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
}
</script>
