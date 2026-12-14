<template>
  <div>
    <p class="mb-2 text-xs font-semibold uppercase tracking-widest text-brand-600">{{ t('wishlist.eyebrow') }}</p>
    <h1 class="mb-3 text-3xl font-bold text-ink-900 dark:text-white md:text-4xl">{{ t('wishlist.title') }}</h1>
    <p v-if="wishlist.count" class="mb-8 text-sm text-ink-500 dark:text-slate-400">
      {{ t('wishlist.count', { count: wishlist.count }) }}
    </p>

    <div v-if="!wishlist.count" class="flex flex-col items-center justify-center py-24 text-center">
      <div class="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800">
        <svg class="h-8 w-8 text-slate-300 dark:text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"/>
        </svg>
      </div>
      <h2 class="mb-2 text-lg font-semibold text-ink-900 dark:text-white">{{ t('wishlist.emptyTitle') }}</h2>
      <p class="mb-6 max-w-sm text-sm text-ink-500 dark:text-slate-400">{{ t('wishlist.emptyText') }}</p>
      <RouterLink to="/packages" class="btn btn-primary px-6">{{ t('wishlist.viewPackages') }}</RouterLink>
    </div>

    <div v-else class="grid gap-6 pb-10 sm:grid-cols-2 lg:grid-cols-3">
      <PackageCard v-for="pkg in wishlist.items" :key="pkg.slug" :pkg="pkg" heading-tag="h2" />
    </div>
  </div>
</template>

<script setup>
import PackageCard from '../components/PackageCard.vue'
import { useWishlistStore } from '../stores/wishlist.js'
import { useLanguage } from '../composables/useLanguage.js'

const { t } = useLanguage()
const wishlist = useWishlistStore()
</script>
