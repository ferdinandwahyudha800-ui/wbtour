<template>
  <!-- Hanya tampil bila ada review approved, atau bila form ulasan diminta
       (detail paket). Tanpa review asli tidak ada bintang karangan. -->
  <section v-if="reviews.length || showForm" class="mt-14" aria-labelledby="reviews-title">
    <div class="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 id="reviews-title" class="text-2xl font-bold text-ink-900 dark:text-white">
          {{ packageSlug ? t('review.titlePackage') : t('review.titleGeneral') }}
        </h2>
        <p v-if="summary" class="mt-1 text-sm text-ink-500 dark:text-slate-400">
          <span class="font-bold text-amber-500" aria-hidden="true">★</span>
          <strong class="text-ink-900 dark:text-white">{{ summary.average.toLocaleString(currentLang === 'en' ? 'en-GB' : 'id-ID') }}</strong>
          {{ t('review.summary', { count: summary.count }) }}
        </p>
        <p v-else class="mt-1 text-sm text-ink-500 dark:text-slate-400">
          {{ t('review.empty') }}
        </p>
      </div>
    </div>

    <div v-if="reviews.length" class="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
      <article
        v-for="review in reviews"
        :key="review._id || review.id"
        class="card flex flex-col p-5"
      >
        <div class="mb-2 text-amber-500" :aria-label="t('review.ratingAria', { rating: review.rating })">
          <span aria-hidden="true">{{ '★'.repeat(review.rating) }}<span class="text-slate-300 dark:text-slate-600">{{ '★'.repeat(5 - review.rating) }}</span></span>
        </div>
        <p class="flex-1 text-sm leading-relaxed text-ink-600 dark:text-slate-300">“{{ review.text }}”</p>
        <footer class="mt-4 text-sm">
          <strong class="text-ink-900 dark:text-white">{{ review.name }}</strong>
          <span v-if="review.city" class="text-ink-500 dark:text-slate-400"> · {{ review.city }}</span>
          <span v-if="review.createdAt" class="block text-xs text-ink-400 dark:text-slate-500">{{ formatDate(review.createdAt) }}</span>
        </footer>
      </article>
    </div>

    <form v-if="showForm" class="card mt-8 p-6" @submit.prevent="submitReview">
      <h3 class="mb-1 font-bold text-ink-900 dark:text-white">{{ t('review.writeTitle') }}</h3>
      <p class="mb-5 text-sm text-ink-500 dark:text-slate-400">
        {{ t('review.moderationNote') }}
      </p>

      <div v-if="sent" role="status" class="rounded-xl bg-brand-50 px-4 py-3 text-sm font-medium text-brand-700 dark:bg-brand-900/20 dark:text-brand-400">
        {{ t('review.sent') }}
      </div>
      <template v-else>
        <fieldset class="mb-4">
          <legend class="field-label">{{ t('review.yourRating') }}</legend>
          <div class="flex gap-1" role="radiogroup" :aria-label="t('review.pickRating')">
            <button
              v-for="star in 5"
              :key="star"
              type="button"
              role="radio"
              :aria-checked="form.rating === star"
              :aria-label="t('review.starAria', { star })"
              class="flex h-11 w-11 items-center justify-center rounded-xl text-2xl transition hover:bg-amber-50 dark:hover:bg-slate-700"
              :class="star <= (hoverRating || form.rating) ? 'text-amber-500' : 'text-slate-300 dark:text-slate-600'"
              @click="form.rating = star"
              @mouseenter="hoverRating = star"
              @mouseleave="hoverRating = 0"
            >★</button>
          </div>
        </fieldset>

        <div class="mb-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label for="review-name" class="field-label">{{ t('review.name') }}</label>
            <input id="review-name" v-model="form.name" type="text" required maxlength="80" class="field-input" :placeholder="t('review.namePlaceholder')" />
          </div>
          <div>
            <label for="review-city" class="field-label">{{ t('review.city') }}</label>
            <input id="review-city" v-model="form.city" type="text" maxlength="80" class="field-input" :placeholder="t('review.cityPlaceholder')" />
          </div>
        </div>
        <div class="mb-4">
          <label for="review-text" class="field-label">{{ t('review.text') }}</label>
          <textarea
            id="review-text" v-model="form.text" required minlength="10" maxlength="1000" rows="4"
            class="field-input resize-none" :placeholder="t('review.textPlaceholder')"
          ></textarea>
        </div>
        <!-- honeypot anti-spam -->
        <input v-model="form.website" type="text" name="website" tabindex="-1" autocomplete="off" class="hidden" aria-hidden="true" />
        <p v-if="error" role="alert" class="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-900/20 dark:text-red-300">{{ error }}</p>
        <button type="submit" class="btn btn-primary px-6" :disabled="submitting">
          {{ submitting ? t('review.sending') : t('review.submit') }}
        </button>
      </template>
    </form>
  </section>
</template>

<script setup>
import { ref, computed } from 'vue'
import { apiUrl, apiFetch } from '../utils/api.js'
import { reviewSummary } from '../utils/seo.js'
import { useLanguage } from '../composables/useLanguage.js'

const { t, currentLang, formatDate: formatLangDate } = useLanguage()

const props = defineProps({
  reviews: { type: Array, default: () => [] },
  packageSlug: { type: String, default: '' },
  showForm: { type: Boolean, default: false },
})

const summary = computed(() => reviewSummary(props.reviews))
const form = ref({ name: '', city: '', rating: 5, text: '', website: '' })
const hoverRating = ref(0)
const submitting = ref(false)
const sent = ref(false)
const error = ref('')

function formatDate(iso) { return formatLangDate(iso) }

async function submitReview() {
  error.value = ''
  submitting.value = true
  try {
    const res = await apiFetch(apiUrl('/api/reviews'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form.value, packageSlug: props.packageSlug || undefined }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.error || t('review.failed'))
    sent.value = true
  } catch (err) {
    error.value = err.message
  } finally {
    submitting.value = false
  }
}
</script>
