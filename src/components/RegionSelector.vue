<template>
  <div class="relative inline-block">
    <button
      type="button"
      @click="isOpen = !isOpen"
      class="flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-ink-900 transition hover:border-brand-500 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
      :aria-expanded="isOpen"
      aria-haspopup="true"
    >
      <span class="text-lg">{{ currentRegion.flag }}</span>
      <span>{{ currentRegion.currency }}</span>
      <svg class="h-4 w-4 transition-transform" :class="{ 'rotate-180': isOpen }" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
      </svg>
    </button>

    <div
      v-if="isOpen"
      class="absolute right-0 z-50 mt-2 w-48 rounded-xl border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-800"
      role="menu"
    >
      <button
        v-for="region in Object.values(REGIONS)"
        :key="region.code"
        type="button"
        @click="selectRegion(region.code)"
        class="flex w-full items-center gap-3 px-4 py-3 text-left text-sm transition hover:bg-slate-50 dark:hover:bg-slate-700"
        :class="{
          'bg-brand-50 font-semibold text-brand-700 dark:bg-brand-900/20 dark:text-brand-400': selectedRegion === region.code,
          'text-ink-900 dark:text-white': selectedRegion !== region.code
        }"
        role="menuitem"
      >
        <span class="text-xl">{{ region.flag }}</span>
        <div class="flex-1">
          <div class="font-medium">{{ region.name }}</div>
          <div class="text-xs text-ink-500 dark:text-slate-400">{{ region.currency }}</div>
        </div>
        <svg v-if="selectedRegion === region.code" class="h-5 w-5 text-brand-600" fill="currentColor" viewBox="0 0 20 20">
          <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd" />
        </svg>
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRegionStore } from '../stores/region.js'

const regionStore = useRegionStore()
const { selectedRegion, currentRegion, REGIONS } = regionStore
const isOpen = ref(false)

function selectRegion(code) {
  regionStore.setRegion(code)
  isOpen.value = false
}

// Close dropdown when clicking outside
if (typeof window !== 'undefined') {
  window.addEventListener('click', (e) => {
    if (!e.target.closest('.relative')) {
      isOpen.value = false
    }
  })
}
</script>
