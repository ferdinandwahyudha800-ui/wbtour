<template>
  <div class="mx-auto max-w-3xl py-6">
    <p class="mb-2 text-xs font-semibold uppercase tracking-widest text-brand-600">Sering Ditanyakan</p>
    <h1 class="mb-3 text-3xl font-bold text-ink-900 dark:text-white">Pertanyaan Umum</h1>
    <p class="mb-10 text-sm leading-relaxed text-ink-500 dark:text-slate-400">
      Ringkasan cara booking, pembayaran, dan kebijakan kami. Detailnya ada di
      <RouterLink to="/kebijakan-pembatalan" class="font-medium text-brand-700 underline dark:text-brand-400">Kebijakan Pembatalan</RouterLink>
      dan
      <RouterLink to="/syarat-ketentuan" class="font-medium text-brand-700 underline dark:text-brand-400">Syarat &amp; Ketentuan</RouterLink>.
    </p>
    <div class="space-y-3">
      <details
        v-for="faq in FAQS"
        :key="faq.q"
        class="group rounded-2xl border border-slate-200 bg-white px-5 py-4 dark:border-slate-700 dark:bg-slate-800"
      >
        <summary class="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-3 font-semibold text-ink-900 dark:text-white">
          {{ faq.q }}
          <span class="text-brand-600 transition group-open:rotate-45" aria-hidden="true">+</span>
        </summary>
        <p class="pb-2 pt-1 text-sm leading-relaxed text-ink-600 dark:text-slate-300">{{ faq.a }}</p>
      </details>
    </div>
  </div>
</template>

<script setup>
import { FAQS } from '../data/faq.js'
import { faqSeo } from '../utils/seo.js'
import { useSeo } from '../composables/useSeo.js'

useSeo(faqSeo(FAQS, '/faq'))
</script>
