<template>
  <div class="min-h-screen bg-gradient-to-b from-zinc-950 via-zinc-900 to-zinc-950">
    <section class="mx-auto max-w-4xl px-4 py-16 md:py-24">
      <h1 class="mb-6 text-3xl font-bold tracking-tight text-white md:text-4xl">Kontak Kami</h1>
      
      <p class="mb-12 text-lg text-zinc-300">
        Ada pertanyaan atau ingin konsultasi paket wisata? Hubungi kami melalui WhatsApp atau datang langsung ke kantor kami di Bandung.
      </p>

      <div class="grid gap-6 md:grid-cols-2">
        <!-- WhatsApp -->
        <a 
          href="https://wa.me/6282119702999?text=Halo%20Wahyu%20Bandung%20Tour%2C%20saya%20ingin%20tanya%20paket%20wisata"
          target="_blank"
          rel="noopener noreferrer"
          class="group flex items-start gap-4 rounded-2xl border border-zinc-800 bg-zinc-900 p-6 transition hover:border-emerald-500/50"
        >
          <div class="rounded-xl bg-emerald-500/10 p-3 text-2xl">💬</div>
          <div>
            <h2 class="mb-2 text-lg font-semibold text-white group-hover:text-emerald-400">WhatsApp</h2>
            <p class="text-emerald-400">082119702999</p>
            <p class="mt-1 text-sm text-zinc-500">Respon cepat 08.00–22.00 WIB</p>
          </div>
        </a>

        <!-- Email -->
        <a 
          href="mailto:info@wahyubandungtour.com"
          class="group flex items-start gap-4 rounded-2xl border border-zinc-800 bg-zinc-900 p-6 transition hover:border-emerald-500/50"
        >
          <div class="rounded-xl bg-emerald-500/10 p-3 text-2xl">✉️</div>
          <div>
            <h2 class="mb-2 text-lg font-semibold text-white group-hover:text-emerald-400">Email</h2>
            <p class="text-emerald-400">info@wahyubandungtour.com</p>
            <p class="mt-1 text-sm text-zinc-500">Respon dalam 1×24 jam</p>
          </div>
        </a>

        <!-- Alamat -->
        <div class="flex items-start gap-4 rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
          <div class="rounded-xl bg-emerald-500/10 p-3 text-2xl">📍</div>
          <div>
            <h2 class="mb-2 text-lg font-semibold text-white">Alamat Kantor</h2>
            <p class="text-zinc-300">Jl. Lengkong Besar No. 79</p>
            <p class="text-zinc-300">Bandung, Jawa Barat 40261</p>
            <p class="mt-2 text-sm text-zinc-500">Senin–Minggu, 08.00–22.00 WIB</p>
          </div>
        </div>

        <!-- Pemilik -->
        <div class="flex items-start gap-4 rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
          <div class="rounded-xl bg-emerald-500/10 p-3 text-2xl">👤</div>
          <div>
            <h2 class="mb-2 text-lg font-semibold text-white">Pemilik</h2>
            <p class="text-zinc-300">Wahyu Taryana</p>
            <p class="mt-2 text-sm text-zinc-500">Siap melayani kebutuhan wisata Anda</p>
          </div>
        </div>
      </div>

      <div class="mt-12 rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-6 md:p-8">
        <h2 class="mb-4 text-xl font-semibold text-white">Cara Booking</h2>
        <ol class="space-y-3 text-zinc-300">
          <li class="flex items-start gap-3">
            <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-xs font-bold text-white">1</span>
            <span>Pilih paket wisata di website atau konsultasi via WhatsApp</span>
          </li>
          <li class="flex items-start gap-3">
            <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-xs font-bold text-white">2</span>
            <span>Isi form booking dengan data lengkap (nama, nomor WA, jumlah peserta, tanggal)</span>
          </li>
          <li class="flex items-start gap-3">
            <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-xs font-bold text-white">3</span>
            <span>Bayar DP 30% via transfer bank (BNI/BCA) dalam 1×24 jam</span>
          </li>
          <li class="flex items-start gap-3">
            <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-xs font-bold text-white">4</span>
            <span>Konfirmasi pembayaran via WhatsApp, booking Anda dikonfirmasi</span>
          </li>
          <li class="flex items-start gap-3">
            <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-xs font-bold text-white">5</span>
            <span>Pelunasan H-3 sebelum keberangkatan</span>
          </li>
        </ol>
      </div>

      <div class="mt-8 text-center">
        <RouterLink to="/packages" class="inline-block rounded-xl bg-emerald-500 px-8 py-3 font-semibold text-white transition hover:bg-emerald-400">
          Lihat Paket Wisata
        </RouterLink>
      </div>
    </section>
  </div>
</template>

<script setup>
import { onMounted } from 'vue'
import { applySeo } from '../utils/seo.js'

onMounted(() => {
  applySeo({
    title: 'Kontak Kami',
    description: 'Hubungi Wahyu Bandung Tour untuk konsultasi paket wisata. Jl. Lengkong Besar No. 79 Bandung, WhatsApp 082119702999.',
    path: '/kontak'
  })
})
</script>
