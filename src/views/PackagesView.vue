<template>
  <div>
    <p class="mb-2 text-xs font-semibold uppercase tracking-widest text-brand-600">{{ t('packages.eyebrow') }}</p>
    <h1 class="mb-6 text-3xl font-bold text-ink-900 dark:text-white md:text-4xl">{{ t('packages.title') }}</h1>

    <!-- FILTER BAR: sticky di desktop, chip bisa digeser di mobile -->
    <div class="sticky top-24 z-30 -mx-2 rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-sm backdrop-blur dark:border-slate-700 dark:bg-slate-800/95">
      <div class="flex flex-col gap-3 lg:flex-row lg:items-end">
        <div class="flex-1">
          <label for="pkg-search" class="field-label">{{ t('packages.searchLabel') }}</label>
          <input
            id="pkg-search"
            v-model="qInput"
            type="search"
            :placeholder="t('packages.searchPlaceholder')"
            class="field-input"
          />
        </div>
        <div class="w-full lg:w-52">
          <label for="pkg-sort" class="field-label">{{ t('packages.sortLabel') }}</label>
          <select id="pkg-sort" :value="filters.sort" class="field-input" @change="setFilter('sort', $event.target.value)">
            <option value="featured">{{ t('packages.sortFeatured') }}</option>
            <option value="price-asc">{{ t('packages.sortPriceAsc') }}</option>
            <option value="price-desc">{{ t('packages.sortPriceDesc') }}</option>
            <option value="duration-asc">{{ t('packages.sortDuration') }}</option>
          </select>
        </div>
      </div>

      <div class="mt-4 space-y-3">
        <div class="flex items-center gap-2 overflow-x-auto pb-1" role="group" :aria-label="t('packages.filterCityAria')">
          <span class="w-16 shrink-0 text-xs font-semibold uppercase tracking-wide text-ink-500 dark:text-slate-400">{{ t('packages.city') }}</span>
          <button type="button" class="chip" :class="{ 'chip-active': !filters.city }" @click="setFilter('city', '')">{{ t('packages.all') }}</button>
          <button
            v-for="d in DESTINATIONS"
            :key="d.city"
            type="button"
            class="chip"
            :class="{ 'chip-active': filters.city === d.city }"
            @click="setFilter('city', filters.city === d.city ? '' : d.city)"
          >{{ d.city }}</button>
        </div>

        <div class="flex items-center gap-2 overflow-x-auto pb-1" role="group" :aria-label="t('packages.filterDurationAria')">
          <span class="w-16 shrink-0 text-xs font-semibold uppercase tracking-wide text-ink-500 dark:text-slate-400">{{ t('packages.duration') }}</span>
          <button
            v-for="opt in DURATION_OPTIONS"
            :key="opt.value || 'all'"
            type="button"
            class="chip"
            :class="{ 'chip-active': filters.duration === opt.value }"
            @click="setFilter('duration', opt.value)"
          >{{ opt.label }}</button>
        </div>

        <div class="flex items-center gap-2 overflow-x-auto pb-1" role="group" :aria-label="t('packages.filterBudgetAria')">
          <span class="w-16 shrink-0 text-xs font-semibold uppercase tracking-wide text-ink-500 dark:text-slate-400">{{ t('packages.budget') }}</span>
          <button
            v-for="opt in BUDGET_OPTIONS"
            :key="opt.value || 'all'"
            type="button"
            class="chip"
            :class="{ 'chip-active': filters.budget === opt.value }"
            @click="setFilter('budget', opt.value)"
          >{{ opt.label }}</button>
        </div>

        <div class="flex items-center gap-2 overflow-x-auto pb-1" role="group" :aria-label="t('packages.filterTypeAria')">
          <span class="w-16 shrink-0 text-xs font-semibold uppercase tracking-wide text-ink-500 dark:text-slate-400">{{ t('packages.type') }}</span>
          <button
            v-for="opt in TYPE_OPTIONS"
            :key="opt.value || 'all'"
            type="button"
            class="chip"
            :class="{ 'chip-active': filters.type === opt.value }"
            @click="setFilter('type', opt.value)"
          >{{ opt.label }}</button>
        </div>
      </div>
    </div>

    <!-- Ringkasan hasil + chip filter aktif -->
    <div class="mt-6 flex flex-wrap items-center gap-2">
      <p class="text-sm text-ink-600 dark:text-slate-300" aria-live="polite">
        <template v-if="!loading">{{ t('packages.resultsFound', { count: packages.length }) }}</template>
        <template v-else>{{ t('packages.loadingPackages') }}</template>
        <span v-if="carry.date || carry.pax" class="text-ink-500 dark:text-slate-400">
          · {{ t('packages.forParticipants', { count: carry.pax || 1 }) }}<span v-if="carry.date">{{ t('packages.departingOn', { date: formatDate(carry.date) }) }}</span>
        </span>
      </p>
      <span v-for="chip in activeChips" :key="chip.key" class="chip chip-active !min-h-[32px] text-xs">
        {{ chip.label }}
        <button
          type="button"
          class="ml-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-white/20 font-bold"
          :aria-label="t('packages.removeFilter', { label: chip.label })"
          @click="setFilter(chip.key, chip.key === 'sort' ? 'featured' : '')"
        >×</button>
      </span>
      <button
        v-if="activeChips.length"
        type="button"
        class="text-sm font-medium text-brand-700 underline-offset-2 hover:underline dark:text-brand-400"
        @click="resetFilters"
      >{{ t('packages.resetAll') }}</button>
    </div>

    <!-- GRID -->
    <div class="py-8">
      <div v-if="loading" class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
        <div v-for="n in 6" :key="n" class="card animate-pulse">
          <div class="aspect-[4/3] bg-slate-200 dark:bg-slate-700"></div>
          <div class="space-y-3 p-5">
            <div class="h-4 w-3/4 rounded bg-slate-200 dark:bg-slate-700"></div>
            <div class="h-3 w-1/2 rounded bg-slate-200 dark:bg-slate-700"></div>
            <div class="h-3 w-full rounded bg-slate-200 dark:bg-slate-700"></div>
          </div>
        </div>
      </div>

      <div v-else-if="error" class="py-20 text-center">
        <h2 class="mb-2 text-lg font-semibold text-ink-900 dark:text-white">{{ t('packages.errorTitle') }}</h2>
        <p class="mb-5 text-sm text-ink-500 dark:text-slate-400">{{ t('packages.errorText') }}</p>
        <button type="button" class="btn btn-primary" @click="fetchFromQuery">{{ t('common.tryAgain') }}</button>
      </div>

      <div v-else-if="packages.length === 0" class="py-20 text-center">
        <h2 class="mb-2 text-lg font-semibold text-ink-900 dark:text-white">{{ t('packages.emptyTitle') }}</h2>
        <p class="mx-auto mb-5 max-w-sm text-sm text-ink-500 dark:text-slate-400">
          {{ t('packages.emptyText') }}
        </p>
        <button type="button" class="btn btn-primary" @click="resetFilters">{{ t('packages.resetFilter') }}</button>
      </div>

      <div v-else class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <PackageCard
          v-for="pkg in packages"
          :key="pkg.slug"
          :pkg="pkg"
          heading-tag="h2"
          :query="carryQuery"
        />
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PackageCard from '../components/PackageCard.vue'
import { usePackages } from '../composables/usePackages.js'
import { DESTINATIONS } from '../utils/destinations.js'
import { useLanguage } from '../composables/useLanguage.js'
import { trackEvent } from '../utils/analytics.js'

const route = useRoute()
const router = useRouter()
const { t, formatDate } = useLanguage()
const { packages, loading, error, fetchPackages } = usePackages()

const DURATION_OPTIONS = computed(() => [
  { value: '', label: t('packages.all') },
  { value: '1', label: t('packages.day1') },
  { value: '2-3', label: t('packages.days23') },
  { value: '4+', label: t('packages.days4plus') },
])
const BUDGET_OPTIONS = computed(() => [
  { value: '', label: t('packages.all') },
  { value: 'lt500', label: t('packages.budgetLt500') },
  { value: '500-1000', label: t('packages.budget5001000') },
  { value: '1000-2000', label: t('packages.budget10002000') },
  { value: 'gt2000', label: t('packages.budgetGt2000') },
])
const TYPE_OPTIONS = computed(() => [
  { value: '', label: t('packages.all') },
  { value: 'open', label: t('common.openTrip') },
  { value: 'private', label: t('common.privateTrip') },
])
const SORT_LABELS = computed(() => ({
  featured: t('packages.sortFeatured'), 'price-asc': t('packages.sortPriceAsc'),
  'price-desc': t('packages.sortPriceDesc'), 'duration-asc': t('packages.sortDuration'),
}))

// Filter adalah cerminan URL query: bisa dibagikan & tombol back bekerja.
const filters = ref({ q: '', city: '', duration: '', budget: '', type: '', sort: 'featured' })
const carry = ref({ date: '', pax: '' }) // dari pencarian Home, diteruskan ke detail/booking
const qInput = ref('')

function syncFromQuery() {
  const q = route.query
  filters.value = {
    q: q.q || '', city: q.city || '', duration: q.duration || '',
    budget: q.budget || '', type: q.type || '', sort: q.sort || 'featured',
  }
  carry.value = { date: q.date || '', pax: q.pax || '' }
  if (qInput.value !== filters.value.q) qInput.value = filters.value.q
}

function fetchFromQuery() {
  const { q, city, duration, budget, type, sort } = filters.value
  // Hanya parameter filter (tanpa data pribadi) untuk analytics.
  if (q || city || duration || budget || type) {
    trackEvent('search_package', { q, city, duration, budget, type, sort, source: 'catalog' })
  }
  fetchPackages({ q, city, duration, budget, type, sort: sort === 'featured' ? '' : sort })
}

// Satu-satunya jalur fetch: setiap perubahan query (termasuk dari UI di
// bawah yang menulis query) memicu tepat satu fetch; respons usang
// diabaikan oleh usePackages.
watch(() => route.query, () => { syncFromQuery(); fetchFromQuery() }, { immediate: true })

function pushQuery(patch) {
  const query = { ...route.query, ...patch }
  for (const k of Object.keys(query)) if (!query[k]) delete query[k]
  if (query.sort === 'featured') delete query.sort
  router.replace({ name: 'packages', query })
}

function setFilter(key, value) {
  pushQuery({ [key]: value })
}

function resetFilters() {
  const query = {}
  if (carry.value.date) query.date = carry.value.date
  if (carry.value.pax) query.pax = carry.value.pax
  qInput.value = ''
  router.replace({ name: 'packages', query })
}

// Pencarian teks: debounce, lalu tulis ke URL (fetch lewat watcher query).
let debounce = null
watch(qInput, (val) => {
  if (val === filters.value.q) return
  clearTimeout(debounce)
  debounce = setTimeout(() => pushQuery({ q: val.trim() }), 350)
})

const carryQuery = computed(() => {
  const q = {}
  if (carry.value.date) q.date = carry.value.date
  if (carry.value.pax) q.pax = carry.value.pax
  return q
})

const activeChips = computed(() => {
  const chips = []
  const f = filters.value
  if (f.q) chips.push({ key: 'q', label: `“${f.q}”` })
  if (f.city) chips.push({ key: 'city', label: f.city })
  const dur = DURATION_OPTIONS.value.find(o => o.value === f.duration && o.value)
  if (dur) chips.push({ key: 'duration', label: dur.label })
  const bud = BUDGET_OPTIONS.value.find(o => o.value === f.budget && o.value)
  if (bud) chips.push({ key: 'budget', label: bud.label })
  const typ = TYPE_OPTIONS.value.find(o => o.value === f.type && o.value)
  if (typ) chips.push({ key: 'type', label: typ.label })
  if (f.sort && f.sort !== 'featured') chips.push({ key: 'sort', label: SORT_LABELS.value[f.sort] || f.sort })
  return chips
})
</script>
