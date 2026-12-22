<template>
  <!-- LOADING -->
  <div v-if="loading" aria-busy="true">
    <div class="aspect-[16/9] w-full animate-pulse rounded-3xl bg-slate-200 dark:bg-slate-700"></div>
    <div class="mt-8 grid gap-6 md:grid-cols-3">
      <div class="card space-y-3 p-6 md:col-span-2">
        <div class="h-4 w-1/3 animate-pulse rounded bg-slate-200 dark:bg-slate-700"></div>
        <div class="h-4 w-2/3 animate-pulse rounded bg-slate-200 dark:bg-slate-700"></div>
        <div class="h-4 w-1/2 animate-pulse rounded bg-slate-200 dark:bg-slate-700"></div>
      </div>
      <div class="card h-64 animate-pulse p-6"></div>
    </div>
  </div>

  <!-- TIDAK DITEMUKAN / ERROR -->
  <div v-else-if="error || !pkg" class="flex min-h-[50vh] flex-col items-center justify-center text-center">
    <h1 class="mb-2 text-2xl font-bold text-ink-900 dark:text-white">{{ t('detail.notFoundTitle') }}</h1>
    <p class="mb-6 text-sm text-ink-500 dark:text-slate-400">{{ t('detail.notFoundText') }}</p>
    <RouterLink to="/packages" class="btn btn-primary">{{ t('common.viewAllPackages') }}</RouterLink>
  </div>

  <!-- DETAIL -->
  <div v-else class="pb-28 md:pb-10">
    <button
      type="button"
      class="mb-4 inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-ink-600 transition hover:text-brand-700 dark:text-slate-300"
      @click="router.back()"
    >
      <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"/>
      </svg>
      {{ t('common.back') }}
    </button>

    <!-- GALERI -->
    <section :aria-label="t('detail.galleryAria')">
      <div class="relative aspect-[16/9] overflow-hidden rounded-3xl bg-slate-200 dark:bg-slate-700">
        <img
          :src="sizedImage(gallery[activeImage], 1400)"
          :srcset="imageSrcset(gallery[activeImage])"
          sizes="(max-width: 1024px) 100vw, 900px"
          :alt="t('detail.photoAlt', { n: activeImage + 1, title: pkg.title })"
          decoding="async"
          class="h-full w-full object-cover"
        />
        <div class="absolute left-4 top-4 flex flex-wrap gap-2">
          <span class="rounded-full bg-brand-600/90 px-3 py-1 text-xs font-medium text-white">{{ pkg.city }}</span>
          <span class="rounded-full bg-black/50 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm">{{ t('common.daysNightsLong', { days: pkg.days, nights: pkg.nights }) }}</span>
          <span class="rounded-full bg-black/50 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm">{{ pkg.type === 'open' ? t('common.openTrip') : t('common.privateTrip') }}</span>
        </div>
        <span v-if="gallery.length > 1" class="absolute bottom-4 right-4 rounded-lg bg-black/55 px-2.5 py-1 text-xs font-medium text-white">
          {{ activeImage + 1 }} / {{ gallery.length }}
        </span>
      </div>
      <div v-if="gallery.length > 1" class="mt-3 flex gap-3 overflow-x-auto pb-1">
        <button
          v-for="(img, i) in gallery"
          :key="img + i"
          type="button"
          class="relative aspect-[4/3] w-24 shrink-0 overflow-hidden rounded-xl ring-offset-2 transition"
          :class="i === activeImage ? 'ring-2 ring-brand-600' : 'opacity-70 hover:opacity-100'"
          :aria-label="t('detail.viewPhotoAria', { n: i + 1, title: pkg.title })"
          :aria-current="i === activeImage ? 'true' : undefined"
          @click="activeImage = i"
        >
          <img :src="sizedImage(img, 300)" :alt="''" loading="lazy" decoding="async" class="h-full w-full object-cover" />
        </button>
      </div>
    </section>

    <div class="mt-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold text-ink-900 dark:text-white md:text-4xl">{{ pkg.title }}</h1>
        <p class="mt-2 text-sm text-ink-500 dark:text-slate-400">
          {{ pkg.city }} · {{ t('common.daysNightsLong', { days: pkg.days, nights: pkg.nights }) }} ·
          {{ pkg.type === 'open' ? t('common.openTripDesc') : t('common.privateTripDesc') }}
          <span v-if="summary">
            · <span class="font-bold text-amber-500" aria-hidden="true">★</span>
            <strong class="text-ink-900 dark:text-white">{{ summary.average.toLocaleString(currentLang === 'en' ? 'en-GB' : 'id-ID') }}</strong>
            {{ t('detail.reviewsCount', { count: summary.count }) }}
          </span>
        </p>
      </div>
      <div class="flex flex-wrap gap-2">
        <button
          type="button"
          class="btn btn-ghost"
          :aria-pressed="wishlisted"
          :aria-label="wishlisted ? t('card.wishlistRemove', { title: pkg.title }) : t('card.wishlistAdd', { title: pkg.title })"
          @click="toggleWishlist"
        >
          <svg class="h-4 w-4" :class="wishlisted ? 'text-red-500' : ''" :fill="wishlisted ? 'currentColor' : 'none'" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"/>
          </svg>
          {{ wishlisted ? t('detail.wishlistRemove') : t('detail.wishlistAdd') }}
        </button>
        <button type="button" class="btn btn-ghost" @click="copyLink">{{ t('common.copyLink') }}</button>
        <a :href="shareWaLink" target="_blank" rel="noopener" class="btn btn-ghost">{{ t('common.shareWa') }}</a>
      </div>
    </div>

    <div class="mt-8 grid gap-6 md:grid-cols-3">
      <!-- KOLOM KIRI -->
      <div class="space-y-6 md:col-span-2">
        <section v-if="(pkg.highlights || []).length" class="card p-6" aria-labelledby="hl-title">
          <h2 id="hl-title" class="mb-4 text-sm font-semibold uppercase tracking-widest text-ink-500 dark:text-slate-400">{{ t('detail.highlights') }}</h2>
          <div class="flex flex-wrap gap-2">
            <span
              v-for="h in pkg.highlights"
              :key="h"
              class="flex items-center gap-1.5 rounded-xl border border-brand-100 bg-brand-50 px-3 py-1.5 text-sm font-medium text-brand-700 dark:border-brand-800 dark:bg-brand-900/30 dark:text-brand-400"
            >
              <svg class="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"/>
              </svg>
              {{ h }}
            </span>
          </div>
        </section>

        <section class="card p-6" aria-labelledby="itin-title">
          <h2 id="itin-title" class="mb-4 text-sm font-semibold uppercase tracking-widest text-ink-500 dark:text-slate-400">{{ t('common.itinerary') }}</h2>
          <div class="space-y-3">
            <details
              v-for="(day, index) in pkg.itinerary || []"
              :key="index"
              :open="index === 0"
              class="group rounded-2xl border border-slate-200 px-5 py-3 dark:border-slate-700"
            >
              <summary class="flex min-h-[44px] cursor-pointer list-none items-center gap-3 font-semibold text-ink-900 dark:text-white">
                <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink-900 text-xs font-bold text-white dark:bg-slate-600">{{ index + 1 }}</span>
                {{ t('common.day', { n: index + 1 }) }}
                <span class="ml-auto text-brand-600 transition group-open:rotate-45" aria-hidden="true">+</span>
              </summary>
              <ul class="space-y-1.5 pb-3 pl-11">
                <li v-for="(item, i2) in day" :key="i2" class="flex items-start gap-2 text-sm text-ink-600 dark:text-slate-300">
                  <span class="mt-1 text-slate-300 dark:text-slate-600" aria-hidden="true">•</span>{{ item }}
                </li>
              </ul>
            </details>
            <p v-if="!(pkg.itinerary || []).length" class="text-sm text-ink-500 dark:text-slate-400">
              {{ t('detail.itineraryEmpty') }}
            </p>
          </div>
        </section>

        <section class="card p-6" aria-labelledby="inc-title">
          <div class="grid gap-6 sm:grid-cols-2">
            <div>
              <h2 id="inc-title" class="mb-4 text-sm font-semibold uppercase tracking-widest text-ink-500 dark:text-slate-400">{{ t('detail.includes') }}</h2>
              <ul class="space-y-2.5">
                <li v-for="(inc, i) in pkg.includes || []" :key="i" class="flex items-start gap-2.5 text-sm text-ink-700 dark:text-slate-300">
                  <span class="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700 dark:bg-brand-900/40 dark:text-brand-400" aria-hidden="true">✓</span>
                  {{ inc }}
                </li>
              </ul>
            </div>
            <div>
              <h2 class="mb-4 text-sm font-semibold uppercase tracking-widest text-ink-500 dark:text-slate-400">{{ t('detail.excludes') }}</h2>
              <ul class="space-y-2.5">
                <li v-for="(exc, i) in pkg.excludes || []" :key="i" class="flex items-start gap-2.5 text-sm text-ink-600 dark:text-slate-400">
                  <span class="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-ink-500 dark:bg-slate-700 dark:text-slate-400" aria-hidden="true">✕</span>
                  {{ exc }}
                </li>
              </ul>
            </div>
          </div>
        </section>

        <section class="card space-y-5 p-6" aria-labelledby="info-title">
          <h2 id="info-title" class="text-sm font-semibold uppercase tracking-widest text-ink-500 dark:text-slate-400">{{ t('detail.infoTitle') }}</h2>
          <div v-if="pkg.meetingPoint">
            <h3 class="mb-1 font-semibold text-ink-900 dark:text-white">{{ t('detail.meetingPoint') }}</h3>
            <p class="text-sm text-ink-600 dark:text-slate-300">{{ t('detail.meetingPointNote', { point: pkg.meetingPoint }) }}</p>
          </div>
          <div>
            <h3 class="mb-1 font-semibold text-ink-900 dark:text-white">{{ t('detail.paymentCancelTitle') }}</h3>
            <p class="text-sm leading-relaxed text-ink-600 dark:text-slate-300">
              {{ t('detail.paymentCancelText') }}
              <RouterLink to="/kebijakan-pembatalan" class="font-medium text-brand-700 underline dark:text-brand-400">{{ t('detail.cancellationLink') }}</RouterLink>.
            </p>
          </div>
        </section>
      </div>

      <!-- PANEL BOOKING (sticky desktop) -->
      <div class="md:col-span-1">
        <div class="card sticky top-24 p-6">
          <div class="mb-5">
            <div class="mb-1 text-xs text-ink-500 dark:text-slate-400">
              {{ selectedOption ? t('detail.priceOptionLabel', { name: selectedOption }) : t('detail.startingPrice') }}
            </div>
            <div class="text-2xl font-bold text-ink-900 dark:text-white">
              {{ regionStore.formatPrice(unitPrice) }}<span class="text-xs font-normal text-ink-500 dark:text-slate-400">{{ t('common.perPerson') }}</span>
            </div>
          </div>

          <fieldset v-if="(pkg.priceOptions || []).length" class="mb-4">
            <legend class="field-label">{{ t('detail.priceOptions') }}</legend>
            <div class="space-y-2">
              <label
                v-for="opt in pkg.priceOptions"
                :key="opt.name"
                class="flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-sm transition"
                :class="selectedOption === opt.name ? 'border-brand-500 bg-brand-50/60 dark:bg-brand-900/10' : 'border-slate-200 dark:border-slate-700'"
              >
                <span class="flex items-center gap-2 text-ink-700 dark:text-slate-300">
                  <input v-model="selectedOption" type="radio" name="price-option" :value="opt.name" class="accent-emerald-600" />
                  {{ opt.name }}
                </span>
                <span class="font-semibold text-brand-700 dark:text-brand-400">{{ regionStore.formatPrice(opt.price) }}</span>
              </label>
            </div>
          </fieldset>

          <div class="mb-4">
            <label for="detail-date" class="field-label">{{ t('common.departureDate') }}</label>
            <select v-if="departures.length" id="detail-date" v-model="departureDate" class="field-input">
              <option value="" disabled>{{ t('common.chooseSchedule') }}</option>
              <option
                v-for="dep in departures" :key="dep._id" :value="dep.date"
                :disabled="dep.remaining < pax"
              >{{ t('common.seatsLeft', { date: formatSchedule(dep.date), count: dep.remaining }) }}{{ dep.remaining < pax ? t('common.notEnoughSeats') : '' }}</option>
            </select>
            <input v-else id="detail-date" v-model="departureDate" type="date" :min="today" class="field-input" />
            <p v-if="departures.length" class="mt-1.5 text-xs text-ink-500 dark:text-slate-400">
              {{ t('detail.scheduleNote') }}
            </p>
          </div>

          <div class="mb-5 flex items-center justify-between">
            <span id="pax-label" class="text-sm text-ink-600 dark:text-slate-300">{{ t('common.participants') }}</span>
            <span class="flex items-center gap-3" role="group" aria-labelledby="pax-label">
              <button type="button" :aria-label="t('common.decreasePax')" class="flex h-11 w-11 items-center justify-center rounded-full border border-slate-300 font-bold text-ink-600 dark:border-slate-600 dark:text-slate-300" @click="pax = Math.max(1, pax - 1)">−</button>
              <strong class="w-6 text-center text-ink-900 dark:text-white">{{ pax }}</strong>
              <button type="button" :aria-label="t('common.increasePax')" class="flex h-11 w-11 items-center justify-center rounded-full border border-slate-300 font-bold text-ink-600 dark:border-slate-600 dark:text-slate-300" @click="pax = Math.min(100, pax + 1)">+</button>
            </span>
          </div>

          <div class="mb-1 flex justify-between text-sm">
            <span class="text-ink-600 dark:text-slate-300">{{ t('common.totalEstimate') }}</span>
            <strong class="text-ink-900 dark:text-white">{{ regionStore.formatPrice(unitPrice * pax) }}</strong>
          </div>
          <div class="mb-6 flex justify-between text-sm">
            <span class="text-ink-600 dark:text-slate-300">{{ t('common.dp30') }}</span>
            <span class="text-ink-900 dark:text-white">{{ regionStore.formatPrice(Math.round(unitPrice * pax * 0.3)) }}</span>
          </div>

          <ul class="mb-6 space-y-2 text-sm text-ink-600 dark:text-slate-300">
            <li class="flex items-center gap-2"><span class="text-brand-600" aria-hidden="true">✓</span> {{ t('detail.trustPrice') }}</li>
            <li class="flex items-center gap-2"><span class="text-brand-600" aria-hidden="true">✓</span> {{ t('detail.trustCode') }}</li>
            <li class="flex items-center gap-2"><span class="text-brand-600" aria-hidden="true">✓</span> {{ t('detail.trustGuide') }}</li>
          </ul>

          <button type="button" class="btn btn-primary mb-3 w-full py-3.5" @click="goBooking">{{ t('common.bookingNow') }}</button>
          <button type="button" class="btn btn-ghost mb-3 w-full py-3.5" @click="addToCart">{{ t('common.addToCart') }}</button>
          <a :href="askWaLink" target="_blank" rel="noopener" class="btn w-full border-wa py-3.5 text-brand-700 hover:bg-brand-50 dark:text-brand-400 dark:hover:bg-slate-700" @click="trackEvent('click_wa', { location: 'package-detail', slug: pkg.slug })">
            {{ t('common.askWa') }}
          </a>
        </div>
      </div>
    </div>

    <!-- ULASAN + FORM (form selalu ada; daftar hanya review approved) -->
    <ReviewSection :reviews="reviews" :package-slug="pkg.slug" show-form />

    <!-- PAKET TERKAIT -->
    <section v-if="related.length" class="mt-14" aria-labelledby="related-title">
      <h2 id="related-title" class="mb-6 text-2xl font-bold text-ink-900 dark:text-white">{{ t('detail.related') }}</h2>
      <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <PackageCard
          v-for="rel in related"
          :key="rel.slug"
          :pkg="rel"
          :query="carryQuery"
        />
      </div>
    </section>

    <!-- STICKY BOTTOM BAR (mobile, di atas bottom navigation) -->
    <div class="fixed inset-x-0 bottom-16 z-40 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur dark:border-slate-700 dark:bg-slate-800/95 md:hidden">
      <div class="mx-auto flex max-w-6xl items-center gap-3">
        <div class="min-w-0 flex-1">
          <div class="text-[11px] text-ink-500 dark:text-slate-400">{{ t('detail.totalForPax', { count: pax }) }}</div>
          <div class="truncate text-base font-bold text-ink-900 dark:text-white">{{ regionStore.formatPrice(unitPrice * pax) }}</div>
        </div>
        <a
          :href="askWaLink"
          target="_blank"
          rel="noopener"
          :aria-label="t('detail.askWaAria')"
          @click="trackEvent('click_wa', { location: 'package-detail-sticky', slug: pkg.slug })"
          class="btn shrink-0 border-wa px-4 text-brand-700 dark:text-brand-400"
        >WA</a>
        <button type="button" class="btn btn-primary shrink-0 px-5" @click="goBooking">{{ t('detail.booking') }}</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PackageCard from '../components/PackageCard.vue'
import { usePackageDetail } from '../composables/usePackages.js'
import { useCartStore } from '../stores/keranjang.js'
import { useWishlistStore } from '../stores/wishlist.js'
import { useRegionStore } from '../stores/region.js'
import { useLanguage } from '../composables/useLanguage.js'
import { useToastStore } from '../stores/toast.js'
import { getWhatsAppLink } from '../utils/wa.js'
import { sizedImage, imageSrcset } from '../utils/image.js'
import { apiUrl, apiFetch } from '../utils/api.js'
import ReviewSection from '../components/ReviewSection.vue'
import { packageSeo, reviewSummary } from '../utils/seo.js'
import { useSeo } from '../composables/useSeo.js'
import { trackEvent } from '../utils/analytics.js'

const route = useRoute()
const router = useRouter()
const { pkg, loading, error, fetchPackage } = usePackageDetail()
const cart = useCartStore()
const wishlist = useWishlistStore()
const regionStore = useRegionStore()
const toast = useToastStore()
const { t, currentLang, formatDate } = useLanguage()

const wishlisted = computed(() => !!pkg.value && wishlist.isWishlisted(pkg.value.slug))
function toggleWishlist() {
  const saved = wishlist.toggle(pkg.value)
  if (saved) trackEvent('add_wishlist', { slug: pkg.value.slug })
  toast.showToast(t(saved ? 'card.wishlistAdded' : 'card.wishlistRemoved', { title: pkg.value.title }))
}

const today = new Date().toISOString().slice(0, 10)
const pax = ref(Math.max(1, Math.min(100, parseInt(route.query.pax, 10) || 2)))
const departureDate = ref(route.query.date || '')
const selectedOption = ref('')
const activeImage = ref(0)
const related = ref([])
const reviews = ref([])
const departures = ref([])
const summary = computed(() => reviewSummary(reviews.value))

// SEO detail: TouristTrip + Offer; aggregateRating hanya dari review asli.
useSeo(() => (pkg.value ? packageSeo(pkg.value, reviews.value) : null))

const gallery = computed(() => {
  if (!pkg.value) return []
  const imgs = (pkg.value.gallery || []).filter(Boolean)
  if (imgs.length) return [...new Set(imgs)]
  return [...new Set([pkg.value.thumbnailLarge, pkg.value.thumbnail].filter(Boolean))]
})

const unitPrice = computed(() => {
  const opt = (pkg.value?.priceOptions || []).find(o => o.name === selectedOption.value)
  return opt ? opt.price : (pkg.value?.price || 0)
})

const carryQuery = computed(() => {
  const q = {}
  if (departureDate.value) q.date = departureDate.value
  if (pax.value) q.pax = pax.value
  return q
})

const askWaLink = computed(() => getWhatsAppLink({
  name: pkg.value?.title,
  price: unitPrice.value,
  quantity: pax.value,
}))

const shareWaLink = computed(() => {
  const url = typeof window !== 'undefined' ? window.location.href : ''
  const text = t('detail.shareText', { title: pkg.value?.title || '', url })
  return `https://wa.me/?text=${encodeURIComponent(text)}`
})

async function fetchRelated(current) {
  related.value = []
  try {
    let res = await apiFetch(apiUrl(`/api/packages?city=${encodeURIComponent(current.city)}`))
    let data = res.ok ? await res.json() : []
    let list = (Array.isArray(data) ? data : []).filter(p => p.slug !== current.slug)
    if (!list.length) {
      res = await apiFetch(apiUrl('/api/packages?featured=1'))
      data = res.ok ? await res.json() : []
      list = (Array.isArray(data) ? data : []).filter(p => p.slug !== current.slug)
    }
    related.value = list.slice(0, 3)
  } catch { /* paket terkait gagal dimuat tidak menghalangi detail */ }
}

async function fetchDepartures(slug) {
  departures.value = []
  try {
    const res = await apiFetch(apiUrl(`/api/packages/${slug}/departures`))
    if (res.ok) {
      departures.value = await res.json()
      const available = departures.value.filter(d => d.remaining >= pax.value)
      if (available.length && !available.some(d => d.date === departureDate.value)) {
        departureDate.value = available[0].date
      }
    }
  } catch { /* tanpa jadwal: input tanggal bebas tetap jalan */ }
}
function formatSchedule(key) {
  return formatDate(key, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
}

async function fetchReviews(slug) {
  reviews.value = []
  try {
    const res = await apiFetch(apiUrl(`/api/reviews?packageSlug=${encodeURIComponent(slug)}&limit=20`))
    if (res.ok) reviews.value = await res.json()
  } catch { /* ulasan gagal dimuat tidak menghalangi detail */ }
}

let viewedSlug = ''
watch(pkg, (val) => {
  activeImage.value = 0
  if (val && val.slug !== viewedSlug) {
    viewedSlug = val.slug
    trackEvent('view_package', { slug: val.slug, city: val.city, price: val.price })
    fetchReviews(val.slug)
    fetchDepartures(val.slug)
  }
  if (val?.priceOptions?.length && !val.priceOptions.some(o => o.name === selectedOption.value)) {
    selectedOption.value = val.priceOptions[0].name
  }
  if (val) fetchRelated(val)
})

// Navigasi antar-detail (paket terkait) tanpa reload halaman.
watch(() => route.params.slug, (slug) => { if (slug) fetchPackage(slug) }, { immediate: true })

function addToCart() {
  cart.addToCart(pkg.value, {
    quantity: pax.value,
    priceOptionName: selectedOption.value,
    unitPrice: unitPrice.value,
  })
  toast.showToast(t('common.addedToCart', { title: pkg.value.title }))
}

function goBooking() {
  router.push({
    name: 'booking',
    query: {
      slug: pkg.value.slug,
      pax: pax.value,
      option: selectedOption.value || undefined,
      date: departureDate.value || undefined,
    },
  })
}

async function copyLink() {
  try {
    await navigator.clipboard.writeText(window.location.href)
    toast.showToast(t('common.linkCopied'))
  } catch {
    toast.showToast(t('common.copyFailed'))
  }
}
</script>
