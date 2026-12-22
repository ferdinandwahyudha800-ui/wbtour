<template>
  <!-- Satu-satunya kartu paket: dipakai Home, Katalog, dan Paket Terkait.
       Seluruh kartu adalah link (stretched link di judul); tombol
       "+ Keranjang" berada di atasnya dengan z-index. -->
  <article class="card group relative flex h-full flex-col transition hover:shadow-xl">
    <div class="relative aspect-[4/3] overflow-hidden bg-slate-100 dark:bg-slate-700">
      <img
        v-if="pkg.thumbnail"
        :src="sizedImage(pkg.thumbnail, 800)"
        :srcset="imageSrcset(pkg.thumbnail)"
        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 400px"
        :alt="t('card.photoAlt', { title: pkg.title })"
        loading="lazy"
        decoding="async"
        class="h-full w-full object-cover transition duration-500 group-hover:scale-105"
      />
      <span class="absolute left-3 top-3 rounded-lg bg-black/60 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-sm">
        {{ t('common.daysNights', { days: pkg.days, nights: pkg.nights }) }}
      </span>
      <button
        type="button"
        class="absolute right-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/90 shadow-sm backdrop-blur-sm transition hover:bg-white dark:bg-slate-800/90"
        :aria-pressed="wishlisted"
        :aria-label="wishlisted ? t('card.wishlistRemove', { title: pkg.title }) : t('card.wishlistAdd', { title: pkg.title })"
        @click="toggleWishlist"
      >
        <svg class="h-5 w-5" :class="wishlisted ? 'text-red-500' : 'text-ink-500 dark:text-slate-300'" :fill="wishlisted ? 'currentColor' : 'none'" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"/>
        </svg>
      </button>
      <span
        class="absolute right-3 top-16 rounded-lg px-2.5 py-1 text-xs font-semibold text-white"
        :class="pkg.type === 'open' ? 'bg-brand-600/90' : 'bg-ink-900/70 backdrop-blur-sm'"
      >
        {{ pkg.type === 'open' ? t('common.openTrip') : t('common.privateTrip') }}
      </span>
    </div>

    <div class="flex flex-1 flex-col p-5">
      <p class="mb-1.5 flex items-center gap-1 text-xs font-medium text-ink-500 dark:text-slate-400">
        <svg class="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/>
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/>
        </svg>
        {{ pkg.city }}
      </p>

      <component :is="headingTag" class="text-base font-semibold leading-snug text-ink-900 dark:text-white">
        <RouterLink
          :to="detailTo"
          class="transition after:absolute after:inset-0 hover:text-brand-700 dark:hover:text-brand-400"
        >
          {{ pkg.title }}
        </RouterLink>
      </component>

      <div v-if="(pkg.highlights || []).length" class="mb-4 mt-3 flex flex-wrap gap-1.5">
        <span
          v-for="h in pkg.highlights.slice(0, 3)"
          :key="h"
          class="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-ink-600 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-300"
        >{{ h }}</span>
      </div>

      <div class="mt-auto flex items-end justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-700">
        <div>
          <div class="mb-0.5 text-xs text-ink-500 dark:text-slate-400">{{ t('common.startingFrom') }}</div>
          <div class="text-base font-bold text-ink-900 dark:text-white">
            {{ regionStore.formatPrice(pkg.price) }}<span class="text-xs font-normal text-ink-500 dark:text-slate-400">{{ t('common.perPerson') }}</span>
          </div>
        </div>
        <button
          type="button"
          class="btn btn-ghost relative z-10 !min-h-[40px] px-3 text-xs"
          :aria-label="t('card.addToCartAria', { title: pkg.title })"
          @click="addToCart"
        >
          {{ t('card.addToCart') }}
        </button>
      </div>
    </div>
  </article>
</template>

<script setup>
import { computed } from 'vue'
import { useCartStore } from '../stores/keranjang.js'
import { useWishlistStore } from '../stores/wishlist.js'
import { useToastStore } from '../stores/toast.js'
import { useRegionStore } from '../stores/region.js'
import { useLanguage } from '../composables/useLanguage.js'
import { trackEvent } from '../utils/analytics.js'
import { sizedImage, imageSrcset } from '../utils/image.js'

const props = defineProps({
  pkg: { type: Object, required: true },
  // Query yang diteruskan ke detail (mis. date & pax dari pencarian Home)
  query: { type: Object, default: () => ({}) },
  headingTag: { type: String, default: 'h3' },
})

const regionStore = useRegionStore()

const cart = useCartStore()
const wishlist = useWishlistStore()
const toast = useToastStore()
const { t } = useLanguage()

const wishlisted = computed(() => wishlist.isWishlisted(props.pkg.slug))

function toggleWishlist() {
  const saved = wishlist.toggle(props.pkg)
  if (saved) trackEvent('add_wishlist', { slug: props.pkg.slug })
  toast.showToast(t(saved ? 'card.wishlistAdded' : 'card.wishlistRemoved', { title: props.pkg.title }))
}

const detailTo = computed(() => ({
  name: 'package-detail',
  params: { slug: props.pkg.slug },
  query: props.query,
}))

function addToCart() {
  cart.addToCart(props.pkg)
  toast.showToast(t('common.addedToCart', { title: props.pkg.title }))
}
</script>
