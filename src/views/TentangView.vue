<template>
  <div class="min-h-screen bg-gradient-to-b from-zinc-950 via-zinc-900 to-zinc-950">
    <section class="mx-auto max-w-4xl px-4 py-16 md:py-24">
      <h1 class="mb-6 text-3xl font-bold tracking-tight text-white md:text-4xl">Tentang Kami</h1>
      
      <div class="space-y-6 text-zinc-300">
        <p class="text-lg leading-relaxed">
          <strong class="text-white">Wahyu Bandung Tour</strong> adalah travel agent terpercaya yang melayani paket wisata 
          ke berbagai destinasi favorit di Indonesia, termasuk Bandung, Yogyakarta, Bali, Bromo, Malang, dan Labuan Bajo.
        </p>

        <p class="leading-relaxed">
          Kami berkomitmen memberikan pengalaman perjalanan yang berkesan dengan harga terjangkau, pelayanan profesional, 
          dan itinerary yang fleksibel sesuai kebutuhan Anda.
        </p>

        <div class="mt-12 rounded-2xl border border-zinc-800 bg-zinc-900 p-6 md:p-8">
          <h2 class="mb-4 text-xl font-semibold text-white">Kenapa Memilih Kami?</h2>
          <ul class="space-y-3 text-zinc-300">
            <li class="flex items-start gap-3">
              <span class="mt-1 text-emerald-400">✓</span>
              <span>Paket wisata private dan open trip dengan harga kompetitif</span>
            </li>
            <li class="flex items-start gap-3">
              <span class="mt-1 text-emerald-400">✓</span>
              <span>Driver berpengalaman dan kendaraan nyaman</span>
            </li>
            <li class="flex items-start gap-3">
              <span class="mt-1 text-emerald-400">✓</span>
              <span>Itinerary fleksibel sesuai request</span>
            </li>
            <li class="flex items-start gap-3">
              <span class="mt-1 text-emerald-400">✓</span>
              <span>Booking mudah dengan sistem pembayaran DP 30%</span>
            </li>
            <li class="flex items-start gap-3">
              <span class="mt-1 text-emerald-400">✓</span>
              <span>Customer service responsif via WhatsApp</span>
            </li>
          </ul>
        </div>

        <div class="mt-8 rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-6 md:p-8">
          <h2 class="mb-4 text-xl font-semibold text-white">Hubungi Kami</h2>
          <div class="space-y-2 text-zinc-300">
            <p><strong class="text-white">Alamat:</strong> Jl. Lengkong Besar No. 79, Bandung, Jawa Barat</p>
            <p><strong class="text-white">WhatsApp:</strong> <a href="https://wa.me/6282119702999" class="text-emerald-400 hover:underline">082119702999</a></p>
            <p><strong class="text-white">Email:</strong> <a href="mailto:info@wahyubandungtour.com" class="text-emerald-400 hover:underline">info@wahyubandungtour.com</a></p>
            <p><strong class="text-white">Jam Operasional:</strong> Senin–Minggu, 08.00–22.00 WIB</p>
          </div>
        </div>

        <div class="mt-8 text-center">
          <RouterLink to="/packages" class="inline-block rounded-xl bg-emerald-500 px-8 py-3 font-semibold text-white transition hover:bg-emerald-400">
            Lihat Paket Wisata
          </RouterLink>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup>
import { onMounted } from 'vue'
import { applySeo } from '../utils/seo.js'

onMounted(() => {
  applySeo({
    title: 'Tentang Kami – Wahyu Bandung Tour',
    description: 'Wahyu Bandung Tour adalah travel agent terpercaya untuk paket wisata Bandung, Yogyakarta, Bali, Bromo, dan destinasi lain di Indonesia.',
    path: '/tentang-kami'
  })
})
</script>
