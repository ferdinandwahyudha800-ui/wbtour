<template>
  <div class="min-h-[70vh] flex items-center justify-center px-6 py-20 bg-gray-50 dark:bg-slate-900">
    <div class="text-center max-w-md">
      <p class="text-6xl font-extrabold text-emerald-500 mb-4">404</p>
      <h1 class="text-2xl font-bold text-gray-900 dark:text-white mb-2">Halaman tidak ditemukan</h1>
      <p class="text-sm text-gray-400 mb-8">
        Link yang kamu buka mungkin sudah berubah atau paketnya sudah tidak tersedia.
      </p>
      <div class="flex flex-wrap justify-center gap-3">
        <RouterLink to="/packages" class="px-6 py-3 bg-emerald-500 hover:bg-emerald-400 text-white text-sm font-bold rounded-xl transition-colors">
          Lihat Paket Wisata
        </RouterLink>
        <a :href="waLink" target="_blank" rel="noopener"
           class="px-6 py-3 border border-gray-200 dark:border-slate-600 text-gray-600 dark:text-gray-300 text-sm font-semibold rounded-xl hover:border-emerald-400 hover:text-emerald-600 transition-colors">
          Tanya via WhatsApp
        </a>
      </div>
    </div>
  </div>
</template>

<script setup>
import { WA_NUMBER } from '../utils/wa.js'

const waLink = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent('Halo, saya mencari paket wisata di Wahyu Bandung Tour.')}`
</script>
