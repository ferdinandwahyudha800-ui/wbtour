<template>
  <div class="overflow-x-hidden">
    <!-- HERO ±70vh, satu gambar utama (lebih cepat dari slider 3 gambar) -->
    <section id="home" class="relative flex min-h-[70vh] items-center overflow-hidden">
      <img
        :src="heroImg"
        :alt="t('home.heroAlt')"
        fetchpriority="high"
        decoding="async"
        class="absolute inset-0 h-full w-full object-cover"
      />
      <div class="absolute inset-0 bg-gradient-to-b from-black/60 via-black/40 to-black/70"></div>

      <div class="relative z-10 mx-auto w-full max-w-6xl px-6 py-28 text-center text-white">
        <span class="mb-5 inline-block rounded-full border border-white/30 bg-white/10 px-4 py-1.5 text-xs font-medium uppercase tracking-widest text-white/90 backdrop-blur-sm">
          Wahyu Bandung Tour
        </span>
        <h1 class="mx-auto mb-4 max-w-3xl text-4xl font-bold leading-tight tracking-tight md:text-6xl">
          {{ t('home.heroTitle1') }}<br />
          <span class="text-brand-400">{{ t('home.heroTitle2') }}</span>
        </h1>
        <p class="mx-auto mb-10 max-w-xl text-base leading-relaxed text-white/85 md:text-lg">
          {{ t('home.heroSubtitle') }}
        </p>

        <!-- Search terstruktur: destinasi + tanggal + peserta - Glassmorphism -->
        <form
          class="mx-auto grid w-full max-w-3xl gap-3 rounded-2xl border border-white/20 bg-white/10 p-3 text-left shadow-2xl backdrop-blur-md dark:border-white/10 dark:bg-slate-900/30 sm:grid-cols-[1fr_1fr_120px_auto]"
          @submit.prevent="goSearch"
        >
          <div>
            <label for="hero-city" class="field-label-glass">{{ t('home.destination') }}</label>
            <select id="hero-city" v-model="search.city" class="field-input-glass">
              <option value="">{{ t('home.allDestinations') }}</option>
              <option v-for="d in DESTINATIONS" :key="d.city" :value="d.city">{{ d.city }}</option>
            </select>
          </div>
          <div>
            <label for="hero-date" class="field-label-glass">{{ t('home.departureDate') }}</label>
            <input id="hero-date" v-model="search.date" type="date" :min="today" class="field-input-glass" />
          </div>
          <div>
            <label for="hero-pax" class="field-label-glass">{{ t('home.participants') }}</label>
            <input id="hero-pax" v-model.number="search.pax" type="number" min="1" max="100" class="field-input-glass" />
          </div>
          <button type="submit" class="btn btn-primary self-end px-6">{{ t('home.searchPackages') }}</button>
        </form>
      </div>
    </section>

    <!-- STRIP KEPERCAYAAN (janji layanan yang bisa diverifikasi) -->
    <section :aria-label="t('home.trustAria')" class="border-b border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
      <ul class="mx-auto grid max-w-6xl grid-cols-2 gap-4 px-6 py-7 text-center lg:grid-cols-4">
        <li v-for="item in trustItems" :key="item.title" class="px-2">
          <div class="text-sm font-bold text-ink-900 dark:text-white">{{ item.title }}</div>
          <div class="mt-0.5 text-xs text-ink-500 dark:text-slate-400">{{ item.desc }}</div>
        </li>
      </ul>
    </section>

    <!-- DESTINASI -->
    <section class="bg-white py-16 dark:bg-slate-800">
      <div class="mx-auto max-w-6xl px-6">
        <p class="mb-2 text-xs font-semibold uppercase tracking-widest text-brand-600">{{ t('home.destinationsEyebrow') }}</p>
        <h2 class="mb-8 text-3xl font-bold text-ink-900 dark:text-white md:text-4xl">{{ t('home.destinationsTitle') }}</h2>
        <div class="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
          <RouterLink
            v-for="d in DESTINATIONS"
            :key="d.city"
            :to="{ name: 'packages', query: { city: d.city } }"
            class="group relative aspect-[3/4] overflow-hidden rounded-2xl sm:aspect-[4/5]"
          >
            <img
              :src="sizedImage(d.image, 600)"
              :srcset="imageSrcset(d.image)"
              sizes="(max-width: 768px) 50vw, 220px"
              :alt="t('home.destinationAlt', { city: d.city })"
              loading="lazy"
              decoding="async"
              class="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
            />
            <span class="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent"></span>
            <span class="absolute inset-x-0 bottom-0 p-4 text-white">
              <span class="block text-base font-bold">{{ d.city }}</span>
              <span class="block text-xs text-white/85">{{ t('destinations.' + d.city) }}</span>
            </span>
          </RouterLink>
        </div>
      </div>
    </section>

    <!-- PAKET POPULER (dari API featured) -->
    <section class="bg-slate-50 py-16 dark:bg-slate-900">
      <div class="mx-auto max-w-6xl px-6">
        <div class="mb-10 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p class="mb-2 text-xs font-semibold uppercase tracking-widest text-brand-600">{{ t('home.popularEyebrow') }}</p>
            <h2 class="text-3xl font-bold text-ink-900 dark:text-white md:text-4xl">{{ t('home.popularTitle') }}</h2>
          </div>
          <RouterLink to="/packages" class="inline-flex min-h-[44px] items-center gap-1.5 self-start text-sm font-medium text-ink-600 transition hover:text-brand-700 dark:text-slate-300 md:self-auto">
            {{ t('home.viewAll') }}
            <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 8l4 4m0 0l-4 4m4-4H3"/>
            </svg>
          </RouterLink>
        </div>

        <div v-if="featuredLoading" class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          <div v-for="n in 3" :key="n" class="card animate-pulse">
            <div class="aspect-[4/3] bg-slate-200 dark:bg-slate-700"></div>
            <div class="space-y-3 p-5">
              <div class="h-4 w-3/4 rounded bg-slate-200 dark:bg-slate-700"></div>
              <div class="h-3 w-1/2 rounded bg-slate-200 dark:bg-slate-700"></div>
            </div>
          </div>
        </div>
        <div v-else-if="featuredError" class="py-10 text-center">
          <p class="mb-3 text-sm text-ink-500 dark:text-slate-400">{{ t('home.popularError') }}</p>
          <button type="button" class="btn btn-ghost" @click="fetchFeatured">{{ t('common.tryAgain') }}</button>
        </div>
        <div v-else class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <PackageCard v-for="pkg in featured" :key="pkg.slug" :pkg="pkg" />
        </div>
      </div>
    </section>

    <!-- CARA PESAN + TENTANG RINGKAS -->
    <section id="about" class="bg-white py-16 dark:bg-slate-800">
      <div class="mx-auto max-w-6xl px-6">
        <p class="mb-2 text-xs font-semibold uppercase tracking-widest text-brand-600">{{ t('home.aboutEyebrow') }}</p>
        <h2 class="mb-4 text-3xl font-bold text-ink-900 dark:text-white md:text-4xl">{{ t('home.howTitle') }}</h2>
        <p class="mb-10 max-w-2xl leading-relaxed text-ink-600 dark:text-slate-300">
          {{ t('home.aboutText') }}
        </p>
        <ol class="grid gap-6 md:grid-cols-3">
          <li v-for="(step, i) in steps" :key="step.title" class="rounded-2xl border border-slate-200 p-6 dark:border-slate-700">
            <span class="mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">{{ i + 1 }}</span>
            <h3 class="mb-1.5 font-semibold text-ink-900 dark:text-white">{{ step.title }}</h3>
            <p class="text-sm leading-relaxed text-ink-600 dark:text-slate-300">{{ step.desc }}</p>
          </li>
        </ol>
      </div>
    </section>

    <!-- TEASER TRIP PLANNER -->
    <section class="bg-brand-50 py-14 dark:bg-slate-900">
      <div class="mx-auto flex max-w-6xl flex-col items-start gap-6 px-6 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 class="mb-2 text-2xl font-bold text-ink-900 dark:text-white md:text-3xl">{{ t('home.plannerTitle') }}</h2>
          <p class="max-w-xl text-ink-600 dark:text-slate-300">
            {{ t('home.plannerText') }}
          </p>
        </div>
        <RouterLink to="/planner" class="btn btn-primary shrink-0 px-6">{{ t('home.plannerCta') }}</RouterLink>
      </div>
    </section>

    <!-- BLOG TERBARU -->
    <section class="bg-slate-50 py-16 dark:bg-slate-900">
      <div class="mx-auto max-w-6xl px-6">
        <div class="mb-10 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p class="mb-2 text-xs font-semibold uppercase tracking-widest text-brand-600">{{ t('home.blogEyebrow') }}</p>
            <h2 class="text-3xl font-bold text-ink-900 dark:text-white md:text-4xl">{{ t('home.blogTitle') }}</h2>
          </div>
          <RouterLink to="/blog" class="inline-flex min-h-[44px] items-center gap-1.5 self-start text-sm font-medium text-ink-600 transition hover:text-brand-700 dark:text-slate-300 md:self-auto">
            {{ t('home.viewAllArticles') }}
            <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 8l4 4m0 0l-4 4m4-4H3"/>
            </svg>
          </RouterLink>
        </div>

        <div v-if="blogsLoading" class="grid gap-6 md:grid-cols-3" aria-busy="true">
          <div v-for="n in 3" :key="n" class="card animate-pulse">
            <div class="aspect-[16/10] bg-slate-200 dark:bg-slate-700"></div>
            <div class="space-y-2 p-5">
              <div class="h-3 w-1/4 rounded bg-slate-200 dark:bg-slate-700"></div>
              <div class="h-4 w-3/4 rounded bg-slate-200 dark:bg-slate-700"></div>
            </div>
          </div>
        </div>
        <div v-else class="grid gap-6 md:grid-cols-3">
          <article v-for="blog in latestBlogs" :key="blog.slug" class="card group relative transition hover:shadow-lg">
            <div class="relative aspect-[16/10] overflow-hidden bg-slate-200 dark:bg-slate-700">
              <img
                v-if="blog.thumbnail"
                :src="sizedImage(blog.thumbnail, 800)"
                :srcset="imageSrcset(blog.thumbnail)"
                sizes="(max-width: 768px) 100vw, 400px"
                :alt="t('home.blogAlt', { title: blog.title })"
                loading="lazy"
                decoding="async"
                class="h-full w-full object-cover transition duration-500 group-hover:scale-105"
              />
              <span class="absolute left-3 top-3 rounded-lg bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-ink-600">{{ blog.category }}</span>
            </div>
            <div class="p-5">
              <h3 class="mb-2 line-clamp-2 text-sm font-semibold leading-snug text-ink-900 dark:text-white">
                <RouterLink
                  :to="{ name: 'blog-detail', params: { slug: blog.slug } }"
                  class="transition after:absolute after:inset-0 hover:text-brand-700 dark:hover:text-brand-400"
                >{{ blog.title }}</RouterLink>
              </h3>
              <p class="line-clamp-2 text-xs text-ink-500 dark:text-slate-400">{{ blog.excerpt }}</p>
            </div>
          </article>
        </div>
      </div>
    </section>

    <!-- TESTIMONI (hanya bila ada review approved asli) -->
    <section v-if="reviews.length" class="bg-white py-16 dark:bg-slate-800">
      <div class="mx-auto max-w-6xl px-6">
        <ReviewSection :reviews="reviews" />
      </div>
    </section>

    <!-- FAQ -->
    <section class="bg-white py-16 dark:bg-slate-800">
      <div class="mx-auto max-w-3xl px-6">
        <p class="mb-2 text-center text-xs font-semibold uppercase tracking-widest text-brand-600">{{ t('home.faqEyebrow') }}</p>
        <h2 class="mb-10 text-center text-3xl font-bold text-ink-900 dark:text-white">{{ t('home.faqTitle') }}</h2>
        <div class="space-y-3">
          <details
            v-for="faq in faqs"
            :key="faq.q"
            class="group rounded-2xl border border-slate-200 px-5 py-4 dark:border-slate-700"
          >
            <summary class="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-3 font-semibold text-ink-900 dark:text-white">
              {{ faq.q }}
              <span class="text-brand-600 transition group-open:rotate-45" aria-hidden="true">+</span>
            </summary>
            <p class="pb-2 pt-1 text-sm leading-relaxed text-ink-600 dark:text-slate-300">{{ faq.a }}</p>
          </details>
        </div>
      </div>
    </section>

    <!-- CTA PENUTUP -->
    <section class="bg-ink-900 py-16 text-center">
      <div class="mx-auto max-w-2xl px-6">
        <p class="mb-4 text-xs font-semibold uppercase tracking-widest text-brand-400">{{ t('home.ctaEyebrow') }}</p>
        <h2 class="mb-4 text-3xl font-bold leading-tight text-white md:text-4xl">{{ t('home.ctaTitle') }}</h2>
        <p class="mb-8 leading-relaxed text-slate-300">{{ t('home.ctaText') }}</p>
        <div class="flex flex-col justify-center gap-3 sm:flex-row">
          <RouterLink to="/packages" class="btn btn-primary px-7">{{ t('common.viewAllPackages') }}</RouterLink>
          <a :href="waConsult" target="_blank" rel="noopener" class="btn border-white/30 px-7 text-white hover:border-white/60" @click="trackEvent('click_wa', { location: 'home-cta' })">{{ t('home.chatWa') }}</a>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, defineAsyncComponent } from 'vue'
import { useRouter } from 'vue-router'
import heroImg from '../assets/hero.jpeg'
import PackageCard from '../components/PackageCard.vue'
import { DESTINATIONS } from '../utils/destinations.js'
import { sizedImage, imageSrcset } from '../utils/image.js'
import { apiUrl, apiFetch } from '../utils/api.js'
import { WA_NUMBER } from '../utils/wa.js'
import { FAQS, FAQS_EN } from '../data/faq.js'
import { useLanguage } from '../composables/useLanguage.js'
// Testimoni di-lazy-load agar bundle publik awal tetap kecil.
const ReviewSection = defineAsyncComponent(() => import('../components/ReviewSection.vue'))
import { trackEvent } from '../utils/analytics.js'

const router = useRouter()
const { t, currentLang } = useLanguage()
const today = new Date().toISOString().slice(0, 10)
const search = ref({ city: '', date: '', pax: 2 })

function goSearch() {
  const query = {}
  if (search.value.city) query.city = search.value.city
  if (search.value.date) query.date = search.value.date
  if (search.value.pax > 0) query.pax = search.value.pax
  trackEvent('search_package', { city: query.city || '', pax: query.pax || 0, source: 'home' })
  router.push({ name: 'packages', query })
}

const trustItems = computed(() => [
  { title: t('home.trustPriceTitle'), desc: t('home.trustPriceDesc') },
  { title: t('home.trustDpTitle'), desc: t('home.trustDpDesc') },
  { title: t('home.trustGuideTitle'), desc: t('home.trustGuideDesc') },
  { title: t('home.trustWaTitle'), desc: t('home.trustWaDesc') },
])

const steps = computed(() => [
  { title: t('home.step1Title'), desc: t('home.step1Desc') },
  { title: t('home.step2Title'), desc: t('home.step2Desc') },
  { title: t('home.step3Title'), desc: t('home.step3Desc') },
])

const faqs = computed(() => (currentLang.value === 'en' ? FAQS_EN : FAQS))

const waConsult = computed(() =>
  `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(t('home.waConsultMessage'))}`)

// Paket Populer dari API (featured), fallback 3 paket pertama
const featured = ref([])
const featuredLoading = ref(true)
const featuredError = ref(false)
async function fetchFeatured() {
  featuredLoading.value = true
  featuredError.value = false
  try {
    let res = await apiFetch(apiUrl('/api/packages?featured=1'))
    if (!res.ok) throw new Error('featured gagal')
    let data = await res.json()
    if (!Array.isArray(data) || data.length === 0) {
      res = await apiFetch(apiUrl('/api/packages'))
      if (!res.ok) throw new Error('paket gagal')
      data = await res.json()
    }
    featured.value = (Array.isArray(data) ? data : []).slice(0, 3)
  } catch {
    featuredError.value = true
  } finally {
    featuredLoading.value = false
  }
}

// Blog terbaru
const latestBlogs = ref([])
const blogsLoading = ref(true)
async function fetchBlogs() {
  try {
    const res = await apiFetch(apiUrl('/api/blogs'))
    if (res.ok) latestBlogs.value = (await res.json()).slice(0, 3)
  } catch { /* blog gagal dimuat tidak menghalangi Home */ } finally {
    blogsLoading.value = false
  }
}

// Testimoni approved saja; kosong = section tidak ditampilkan.
const reviews = ref([])
async function fetchReviews() {
  try {
    const res = await apiFetch(apiUrl('/api/reviews?limit=6'))
    if (res.ok) reviews.value = await res.json()
  } catch { /* testimoni gagal dimuat tidak menghalangi Home */ }
}

onMounted(() => { fetchFeatured(); fetchBlogs(); fetchReviews() })
</script>
