<template>
  <div v-if="page" class="mx-auto max-w-3xl py-6">
    <h1 class="mb-3 text-3xl font-bold text-ink-900 dark:text-white">{{ page.title }}</h1>
    <p class="mb-10 text-sm leading-relaxed text-ink-500 dark:text-slate-400">{{ page.intro }}</p>

    <section v-for="section in page.sections" :key="section.heading" class="mb-8">
      <h2 class="mb-2 text-lg font-bold text-ink-900 dark:text-white">{{ section.heading }}</h2>
      <p
        v-for="(paragraph, i) in section.paragraphs"
        :key="i"
        class="mb-3 text-sm leading-relaxed text-ink-600 dark:text-slate-300"
        :class="paragraph.includes('[DIISI:') ? 'rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-amber-900 dark:border-amber-700 dark:bg-amber-900/20 dark:text-amber-200' : ''"
      >
        {{ paragraph }}
      </p>
    </section>

    <div v-if="slug === 'privasi'" class="card mt-10 p-6">
      <h2 class="mb-2 font-bold text-ink-900 dark:text-white">Pilihan analytics Anda</h2>
      <p class="mb-4 text-sm text-ink-600 dark:text-slate-300">
        {{ optedOut
          ? 'Anda sudah menolak pelacakan analytics di browser ini.'
          : 'Anda dapat menolak pelacakan analytics (Google Analytics) di browser ini.' }}
      </p>
      <button type="button" class="btn btn-ghost" @click="toggleOptOut">
        {{ optedOut ? 'Izinkan analytics lagi' : 'Tolak analytics' }}
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import { LEGAL_PAGES } from '../data/legal.js'
import { buildSeo } from '../utils/seo.js'
import { useSeo } from '../composables/useSeo.js'
import { analyticsOptedOut, setAnalyticsOptOut } from '../utils/analytics.js'

const route = useRoute()
const slug = computed(() => route.path.replace(/^\//, ''))
const page = computed(() => LEGAL_PAGES[slug.value] || null)

useSeo(() => page.value
  ? buildSeo({ title: page.value.title, description: page.value.description, path: route.path })
  : buildSeo({ title: 'Halaman tidak ditemukan', path: route.path, noindex: true }))

const optedOut = ref(analyticsOptedOut())
watch(slug, () => { optedOut.value = analyticsOptedOut() })
function toggleOptOut() {
  setAnalyticsOptOut(!optedOut.value)
  optedOut.value = analyticsOptedOut()
}
</script>
