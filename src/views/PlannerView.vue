<template>
  <div>
    <p class="mb-2 text-xs font-semibold uppercase tracking-widest text-brand-600">{{ t('planner.eyebrow') }}</p>
    <h1 class="mb-3 text-3xl font-bold text-ink-900 dark:text-white md:text-4xl">{{ t('planner.title') }}</h1>
    <p class="mb-8 max-w-2xl leading-relaxed text-ink-600 dark:text-slate-300">{{ t('planner.subtitle') }}</p>

    <!-- FORM -->
    <form class="card mb-10 p-6" @submit.prevent="submit">
      <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label for="planner-budget" class="field-label">{{ t('planner.budgetLabel') }}</label>
          <input
            id="planner-budget"
            v-model.number="form.budgetPerPerson"
            type="number"
            min="0"
            step="50000"
            inputmode="numeric"
            :placeholder="t('planner.budgetPlaceholder')"
            class="field-input"
          />
          <p class="mt-1.5 text-xs text-ink-500 dark:text-slate-400">{{ t('planner.budgetHelp') }}</p>
        </div>
        <div>
          <label for="planner-pax" class="field-label">{{ t('planner.paxLabel') }}</label>
          <input id="planner-pax" v-model.number="form.pax" type="number" min="1" max="100" class="field-input" />
        </div>
        <div>
          <label for="planner-days" class="field-label">{{ t('planner.daysLabel') }}</label>
          <input id="planner-days" v-model.number="form.days" type="number" min="1" max="30" class="field-input" />
        </div>
        <div>
          <label for="planner-city" class="field-label">{{ t('planner.cityLabel') }}</label>
          <!-- Kota bebas + saran 5 kota utama -->
          <input
            id="planner-city"
            v-model="form.city"
            type="text"
            list="planner-cities"
            :placeholder="t('planner.cityPlaceholder')"
            class="field-input"
          />
          <datalist id="planner-cities">
            <option v-for="d in DESTINATIONS" :key="d.city" :value="d.city" />
          </datalist>
        </div>
      </div>

      <fieldset class="mt-6">
        <legend class="field-label">{{ t('planner.interestsLabel') }}</legend>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="interest in INTERESTS"
            :key="interest"
            type="button"
            class="chip"
            :class="{ 'chip-active': form.interests.includes(interest) }"
            :aria-pressed="form.interests.includes(interest)"
            @click="toggleInterest(interest)"
          >
            {{ t(`planner.interest_${interest}`) }}
          </button>
        </div>
      </fieldset>

      <fieldset class="mt-6">
        <legend class="field-label">{{ t('planner.hotelLabel') }}</legend>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="cat in HOTEL_CATEGORIES"
            :key="cat"
            type="button"
            class="chip"
            :class="{ 'chip-active': form.hotelCategory === cat }"
            :aria-pressed="form.hotelCategory === cat"
            @click="form.hotelCategory = cat"
          >
            {{ t(`planner.hotel_${cat}`) }}
          </button>
        </div>
      </fieldset>

      <p v-if="formError" class="mt-5 text-sm text-red-500" role="alert">{{ formError }}</p>
      <button type="submit" class="btn btn-primary mt-6 px-8 py-3.5" :disabled="loading">
        {{ loading ? t('planner.submitting') : t('planner.submit') }}
      </button>
    </form>

    <!-- LOADING -->
    <div v-if="loading" class="grid gap-6 md:grid-cols-2" aria-busy="true">
      <div v-for="n in 4" :key="n" class="card animate-pulse p-6">
        <div class="mb-3 h-4 w-2/3 rounded bg-slate-200 dark:bg-slate-700"></div>
        <div class="mb-2 h-3 w-1/2 rounded bg-slate-200 dark:bg-slate-700"></div>
        <div class="h-3 w-3/4 rounded bg-slate-200 dark:bg-slate-700"></div>
      </div>
    </div>

    <!-- ERROR -->
    <div v-else-if="error" class="py-16 text-center">
      <h2 class="mb-2 text-lg font-semibold text-ink-900 dark:text-white">{{ t('planner.errorTitle') }}</h2>
      <p class="mb-5 text-sm text-ink-500 dark:text-slate-400">{{ t('planner.errorText') }}</p>
      <button type="button" class="btn btn-primary" @click="submit">{{ t('common.tryAgain') }}</button>
    </div>

    <!-- EMPTY -->
    <div v-else-if="searched && !recommendations.length" class="py-16 text-center">
      <h2 class="mb-2 text-lg font-semibold text-ink-900 dark:text-white">{{ t('planner.emptyTitle') }}</h2>
      <p class="mx-auto mb-6 max-w-md text-sm text-ink-500 dark:text-slate-400">{{ t('planner.emptyText') }}</p>
      <button type="button" class="btn btn-primary" @click="loosenBudget">{{ t('planner.loosenBudget') }}</button>
    </div>

    <!-- HASIL -->
    <section v-else-if="recommendations.length" aria-labelledby="planner-results">
      <h2 id="planner-results" class="mb-6 text-2xl font-bold text-ink-900 dark:text-white">{{ t('planner.resultsTitle') }}</h2>
      <div class="grid gap-6 md:grid-cols-2">
        <article v-for="rec in recommendations" :key="rec.package.slug" class="card flex flex-col p-6">
          <div class="mb-3 flex items-start justify-between gap-3">
            <div>
              <p class="mb-1 text-xs font-medium text-ink-500 dark:text-slate-400">
                {{ rec.package.city }} · {{ t('common.daysNightsLong', { days: rec.package.days, nights: rec.package.nights }) }}
              </p>
              <h3 class="text-base font-semibold leading-snug text-ink-900 dark:text-white">
                <RouterLink
                  :to="{ name: 'package-detail', params: { slug: rec.package.slug }, query: { pax: form.pax } }"
                  class="transition hover:text-brand-700 dark:hover:text-brand-400"
                >{{ rec.package.title }}</RouterLink>
              </h3>
            </div>
            <span class="shrink-0 rounded-xl bg-brand-50 px-3 py-2 text-center dark:bg-brand-900/20">
              <span class="block text-base font-bold leading-none text-brand-700 dark:text-brand-400">{{ Math.round(rec.score) }}</span>
              <span class="mt-1 block text-[10px] font-medium uppercase tracking-wide text-brand-600 dark:text-brand-400">{{ t('planner.score') }}</span>
            </span>
          </div>

          <div v-if="(rec.reasons || []).length" class="mb-4">
            <h4 class="mb-1.5 text-xs font-semibold uppercase tracking-wide text-ink-500 dark:text-slate-400">{{ t('planner.reasonsTitle') }}</h4>
            <ul class="space-y-1">
              <li v-for="(reason, i) in rec.reasons" :key="i" class="flex items-start gap-2 text-sm text-ink-600 dark:text-slate-300">
                <span class="mt-0.5 text-brand-600" aria-hidden="true">✓</span>{{ reason }}
              </li>
            </ul>
          </div>

          <div v-if="rec.breakdown" class="mb-4 rounded-xl bg-slate-50 p-4 dark:bg-slate-700/50">
            <h4 class="mb-2.5 text-xs font-semibold uppercase tracking-wide text-ink-500 dark:text-slate-400">{{ t('planner.estimateTitle') }}</h4>
            <dl class="space-y-1.5 text-sm">
              <div v-for="key in BREAKDOWN_KEYS" :key="key" class="flex justify-between gap-3">
                <dt class="text-ink-600 dark:text-slate-300">{{ t(`planner.breakdown_${key}`) }}</dt>
                <dd class="font-medium text-ink-900 dark:text-white">{{ regionStore.formatPrice(rec.breakdown[key]) }}</dd>
              </div>
            </dl>
          </div>

          <dl class="mb-5 space-y-1.5 text-sm">
            <div class="flex justify-between gap-3">
              <dt class="text-ink-600 dark:text-slate-300">{{ t('planner.pricePerPerson') }}</dt>
              <dd class="font-semibold text-ink-900 dark:text-white">{{ regionStore.formatPrice(rec.pricePerPerson) }}</dd>
            </div>
            <div class="flex justify-between gap-3">
              <dt class="text-ink-600 dark:text-slate-300">{{ t('planner.estimatedTotal', { pax: form.pax }) }}</dt>
              <dd class="font-bold text-brand-700 dark:text-brand-400">{{ regionStore.formatPrice(rec.estimatedTotal) }}</dd>
            </div>
          </dl>
          <p class="mb-5 text-xs leading-relaxed text-ink-500 dark:text-slate-400">{{ t('planner.estimateNote') }}</p>

          <div class="mt-auto flex flex-col gap-2 sm:flex-row">
            <RouterLink
              :to="{ name: 'booking', query: { slug: rec.package.slug, pax: form.pax } }"
              class="btn btn-primary flex-1"
            >{{ t('planner.bookingCta') }}</RouterLink>
            <a
              :href="waLink(rec)"
              target="_blank"
              rel="noopener"
              class="btn btn-ghost flex-1"
              @click="trackEvent('click_wa', { location: 'planner', slug: rec.package.slug })"
            >{{ t('planner.waCta') }}</a>
          </div>
        </article>
      </div>
    </section>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { apiUrl, apiFetch } from '../utils/api.js'
import { DESTINATIONS } from '../utils/destinations.js'
import { WA_NUMBER } from '../utils/wa.js'
import { useLanguage } from '../composables/useLanguage.js'
import { useRegionStore } from '../stores/region.js'
import { trackEvent } from '../utils/analytics.js'

const regionStore = useRegionStore()
const { t } = useLanguage()

const INTERESTS = ['alam', 'budaya', 'kuliner', 'keluarga', 'petualangan', 'santai']
const HOTEL_CATEGORIES = ['budget', 'standard', 'premium']
const BREAKDOWN_KEYS = ['transport', 'hotel', 'tickets', 'meals', 'other']

const form = ref({
  budgetPerPerson: null,
  pax: 2,
  days: 3,
  city: '',
  interests: [],
  hotelCategory: 'standard',
})
const loading = ref(false)
const error = ref(false)
const formError = ref('')
const searched = ref(false)
const recommendations = ref([])

function toggleInterest(interest) {
  const list = form.value.interests
  form.value.interests = list.includes(interest)
    ? list.filter(i => i !== interest)
    : [...list, interest]
}

async function submit() {
  formError.value = ''
  if (!form.value.budgetPerPerson || form.value.budgetPerPerson <= 0) {
    formError.value = t('planner.budgetRequired')
    return
  }
  loading.value = true
  error.value = false
  // Hanya parameter perencanaan, tanpa data pribadi.
  trackEvent('use_planner', {
    budget: form.value.budgetPerPerson,
    pax: form.value.pax,
    days: form.value.days,
    city: form.value.city || '',
    interests: form.value.interests.join(','),
    hotel: form.value.hotelCategory,
  })
  try {
    const res = await apiFetch(apiUrl('/api/planner/recommend'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        budgetPerPerson: Number(form.value.budgetPerPerson),
        pax: Math.max(1, Math.min(100, Number(form.value.pax) || 1)),
        days: Math.max(1, Number(form.value.days) || 1),
        city: form.value.city.trim(),
        interests: form.value.interests,
        hotelCategory: form.value.hotelCategory,
      }),
    })
    if (!res.ok) throw new Error(`planner ${res.status}`)
    const data = await res.json()
    recommendations.value = Array.isArray(data.recommendations) ? data.recommendations : []
    searched.value = true
  } catch {
    error.value = true
    recommendations.value = []
  } finally {
    loading.value = false
  }
}

function loosenBudget() {
  form.value.budgetPerPerson = Math.round((Number(form.value.budgetPerPerson) || 0) * 1.25)
  submit()
}

function waLink(rec) {
  const text = t('planner.waMessage', {
    title: rec.package.title,
    pax: form.value.pax,
    total: regionStore.formatPrice(rec.estimatedTotal),
  })
  return `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(text)}`
}
</script>
