<template>
  <div class="mx-auto w-full max-w-6xl p-4 md:p-8">
    <div class="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-xl font-bold text-white tracking-tight">Paket Wisata</h1>
        <p class="text-zinc-500 text-sm mt-1">Kelola semua paket wisata</p>
      </div>
      <button @click="openForm()" class="flex min-h-[44px] items-center gap-2 px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-white text-sm font-semibold rounded-xl transition-colors">
        + Tambah Paket
      </button>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="space-y-3">
      <div v-for="n in 3" :key="n" class="h-20 bg-zinc-900 border border-zinc-800 rounded-2xl animate-pulse"></div>
    </div>

    <!-- Kartu mobile -->
    <div v-else-if="packages.length" class="space-y-3 md:hidden">
      <article v-for="pkg in packages" :key="pkg.slug" class="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
        <div class="flex gap-3">
          <img v-if="pkg.thumbnail" :src="pkg.thumbnail" :alt="`Foto ${pkg.title}`" loading="lazy" decoding="async" class="h-16 w-20 shrink-0 rounded-xl bg-zinc-800 object-cover" />
          <div class="min-w-0 flex-1">
            <h2 class="text-sm font-semibold text-white">{{ pkg.title }}</h2>
            <p class="mt-0.5 truncate font-mono text-[11px] text-zinc-600">{{ pkg.slug }}</p>
            <p class="mt-1 text-xs text-zinc-400">{{ pkg.city }} · {{ pkg.days }}H {{ pkg.nights }}M · {{ pkg.type === 'open' ? 'Open' : 'Private' }}{{ pkg.active === false ? ' · Nonaktif' : '' }}{{ pkg.featured ? ' · Unggulan' : '' }}</p>
            <p class="mt-1 text-sm font-bold text-emerald-400">{{ regionStore.formatPrice(pkg.price) }}</p>
          </div>
        </div>
        <div class="mt-3 grid grid-cols-3 gap-2">
          <button type="button" class="min-h-[44px] rounded-xl bg-zinc-800 px-2 text-xs font-medium text-zinc-200" @click="openForm(pkg)">Edit</button>
          <button type="button" class="min-h-[44px] rounded-xl bg-zinc-800 px-2 text-xs font-medium text-sky-400" @click="toggleSchedule(pkg)">Jadwal</button>
          <button type="button" class="min-h-[44px] rounded-xl bg-zinc-800 px-2 text-xs font-medium text-zinc-200" @click="duplicatePackage(pkg)">Duplikat</button>
          <button type="button" class="min-h-[44px] rounded-xl bg-emerald-500/10 px-2 text-xs font-medium text-emerald-400" @click="exportPDF(pkg)">PDF</button>
          <button type="button" class="min-h-[44px] rounded-xl bg-red-500/10 px-2 text-xs font-medium text-red-400" @click="deletePackage(pkg)">Hapus</button>
        </div>
      </article>
    </div>
    <p v-else-if="!loading" class="rounded-2xl border border-zinc-800 bg-zinc-900 py-14 text-center text-sm text-zinc-500 md:hidden">Belum ada paket.</p>

    <!-- Table desktop -->
    <div v-if="!loading" class="hidden overflow-hidden rounded-2xl border border-zinc-800/80 bg-zinc-900 md:block">
      <table class="w-full text-sm">
        <thead>
          <tr class="border-b border-zinc-800/60">
            <th class="text-left px-6 py-3 text-[11px] font-medium text-zinc-600 uppercase tracking-wider">Paket</th>
            <th class="text-left px-6 py-3 text-[11px] font-medium text-zinc-600 uppercase tracking-wider">Kota</th>
            <th class="text-left px-6 py-3 text-[11px] font-medium text-zinc-600 uppercase tracking-wider">Durasi</th>
            <th class="text-left px-6 py-3 text-[11px] font-medium text-zinc-600 uppercase tracking-wider">Harga</th>
            <th class="text-right px-6 py-3 text-[11px] font-medium text-zinc-600 uppercase tracking-wider">Aksi</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-zinc-800/40">
          <tr v-for="pkg in packages" :key="pkg.id" class="hover:bg-zinc-800/20 transition-colors">
            <td class="px-6 py-4">
              <div class="flex items-center gap-3">
                <img v-if="pkg.thumbnail" :src="pkg.thumbnail" :alt="`Foto ${pkg.title}`" loading="lazy" decoding="async" class="w-12 h-9 object-cover rounded-lg bg-zinc-800" />
                <div v-else class="w-12 h-9 rounded-lg bg-zinc-800 flex items-center justify-center text-zinc-600 text-xs">?</div>
                <div>
                  <div class="text-white font-medium text-sm">{{ pkg.title }}</div>
                  <div class="text-zinc-600 text-xs font-mono">{{ pkg.slug }}</div>
                </div>
              </div>
            </td>
            <td class="px-6 py-4 text-zinc-400 text-sm">{{ pkg.city }}</td>
            <td class="px-6 py-4 text-zinc-400 text-sm">{{ pkg.days }}H {{ pkg.nights }}M</td>
            <td class="px-6 py-4 text-emerald-400 text-xs" title="Harga dasar (IDR / MYR)">
              <div class="font-semibold">{{ regionStore.formatPrice(pkg.price) }}</div>
              <div class="text-zinc-600 mt-0.5">{{ regionStore.formatDualPrice(pkg.price) }}</div>
            </td>
            <td class="px-6 py-4 text-right">
              <div class="flex items-center justify-end gap-1.5">
                <button @click="exportPDF(pkg)" class="px-3 py-1.5 text-xs font-medium text-emerald-400 hover:text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/15 rounded-lg transition-colors" title="Export PDF Itinerary">
                  📄 PDF
                </button>
                <button @click="openForm(pkg)" class="px-3 py-1.5 text-xs font-medium text-zinc-400 hover:text-white bg-zinc-800 hover:bg-zinc-700 rounded-lg transition-colors">Edit</button>
                <button @click="toggleSchedule(pkg)" class="px-3 py-1.5 text-xs font-medium text-sky-400 hover:text-sky-300 bg-sky-500/10 hover:bg-sky-500/15 rounded-lg transition-colors">Jadwal</button>
                <button @click="duplicatePackage(pkg)" class="px-3 py-1.5 text-xs font-medium text-zinc-400 hover:text-white bg-zinc-800 hover:bg-zinc-700 rounded-lg transition-colors">Duplikat</button>
                <button @click="deletePackage(pkg)" class="px-3 py-1.5 text-xs font-medium text-red-400 hover:text-red-300 bg-red-500/10 hover:bg-red-500/15 rounded-lg transition-colors">Hapus</button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- PANEL JADWAL & KUOTA -->
    <section v-if="schedulePkg" class="mt-4 rounded-2xl border border-sky-500/20 bg-zinc-900 p-4 md:p-5" aria-labelledby="schedule-title">
      <div class="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="schedule-title" class="text-sm font-semibold text-white">Jadwal &amp; Kuota — {{ schedulePkg.title }}</h2>
          <p class="mt-1 text-xs text-zinc-500">Booking pada tanggal berjadwal menghormati kuota. Tanggal tanpa jadwal diterima sebagai permintaan.</p>
        </div>
        <button type="button" class="min-h-[44px] rounded-xl bg-zinc-800 px-3 text-sm text-zinc-300" @click="schedulePkg = null">Tutup</button>
      </div>
      <p v-if="scheduleError" role="alert" class="mb-3 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-400">{{ scheduleError }}</p>
      <form class="mb-4 grid gap-3 sm:grid-cols-4" @submit.prevent="createDeparture">
        <label class="block"><span class="form-label">Tanggal</span>
          <input v-model="scheduleForm.date" type="date" required class="input-field" /></label>
        <label class="block"><span class="form-label">Kuota kursi</span>
          <input v-model.number="scheduleForm.quota" type="number" min="0" max="10000" required class="input-field" /></label>
        <label class="block"><span class="form-label">Catatan</span>
          <input v-model="scheduleForm.note" type="text" maxlength="300" placeholder="Mis. meeting point" class="input-field" /></label>
        <div class="flex items-end">
          <button type="submit" :disabled="scheduleSaving" class="min-h-[44px] w-full rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-400 disabled:opacity-50">
            {{ scheduleSaving ? 'Menyimpan…' : '+ Tambah Jadwal' }}
          </button>
        </div>
      </form>
      <p v-if="scheduleLoading" class="text-sm text-zinc-500">Memuat jadwal…</p>
      <p v-else-if="!departures.length" class="rounded-xl border border-dashed border-zinc-800 py-8 text-center text-sm text-zinc-600">Belum ada jadwal untuk paket ini.</p>
      <ul v-else class="space-y-2">
        <li v-for="dep in departures" :key="dep._id" class="flex flex-wrap items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-950/50 px-4 py-3">
          <div class="min-w-0 flex-1">
            <div class="text-sm font-medium text-white">{{ formatScheduleDate(dep.date) }}
              <span class="ml-1 rounded-md px-2 py-0.5 text-[11px] font-semibold" :class="dep.status === 'open' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'">{{ dep.status === 'open' ? 'Terbuka' : 'Ditutup' }}</span>
            </div>
            <div class="text-xs text-zinc-500">Terpesan {{ dep.booked }} · sisa {{ dep.remaining }} kursi<span v-if="dep.note"> · {{ dep.note }}</span></div>
          </div>
          <label class="flex items-center gap-2 text-xs text-zinc-400">Kuota
            <input v-model.number="dep.quota" type="number" min="0" class="input-field w-20" :aria-label="`Kuota ${dep.date}`" />
          </label>
          <button type="button" class="min-h-[44px] rounded-xl bg-zinc-800 px-3 text-xs font-medium text-zinc-200" @click="updateDeparture(dep)">Simpan Kuota</button>
          <button type="button" class="min-h-[44px] rounded-xl bg-zinc-800 px-3 text-xs font-medium" :class="dep.status === 'open' ? 'text-amber-400' : 'text-emerald-400'" @click="toggleDepartureStatus(dep)">
            {{ dep.status === 'open' ? 'Tutup' : 'Buka' }}
          </button>
          <button type="button" class="min-h-[44px] rounded-xl bg-red-500/10 px-3 text-xs font-medium text-red-400" @click="deleteDeparture(dep)">Hapus</button>
        </li>
      </ul>
    </section>

    <!-- MODAL PRATINJAU -->
    <div v-if="showPreview" class="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 px-4 backdrop-blur-sm" @click.self="showPreview = false">
      <div class="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-zinc-800 bg-zinc-900 p-5 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="preview-title">
        <div class="mb-4 flex items-center justify-between">
          <h2 id="preview-title" class="text-sm font-semibold text-white">Pratinjau (belum disimpan)</h2>
          <button type="button" aria-label="Tutup pratinjau" class="flex h-11 w-11 items-center justify-center rounded-xl text-zinc-400 hover:bg-zinc-800 hover:text-white" @click="showPreview = false">✕</button>
        </div>
        <div class="pointer-events-none rounded-2xl bg-white p-3">
          <PackageCard :pkg="previewPkg" />
        </div>
        <dl class="mt-4 space-y-2 text-sm">
          <div class="flex justify-between gap-3"><dt class="text-zinc-500">Kota / durasi</dt><dd class="text-right text-zinc-200">{{ previewPkg.city }} · {{ previewPkg.days }}H {{ previewPkg.nights }}M</dd></div>
          <div class="flex justify-between gap-3"><dt class="text-zinc-500">Tipe / titik kumpul</dt><dd class="text-right text-zinc-200">{{ previewPkg.type === 'open' ? 'Open trip' : 'Private' }}<span v-if="previewPkg.meetingPoint"> · {{ previewPkg.meetingPoint }}</span></dd></div>
          <div class="flex justify-between gap-3"><dt class="text-zinc-500">Highlight</dt><dd class="text-right text-zinc-200">{{ previewPkg.highlights.join(', ') || '-' }}</dd></div>
          <div class="flex justify-between gap-3"><dt class="text-zinc-500">Itinerary</dt><dd class="text-right text-zinc-200">{{ previewPkg.itinerary.length }} hari terisi</dd></div>
          <div class="flex justify-between gap-3"><dt class="text-zinc-500">Foto galeri</dt><dd class="text-right text-zinc-200">{{ previewPkg.gallery.length }} foto</dd></div>
          <div class="flex justify-between gap-3"><dt class="text-zinc-500">Status</dt><dd class="text-right text-zinc-200">{{ previewPkg.active ? 'Aktif' : 'Nonaktif' }}{{ previewPkg.featured ? ' · Unggulan' : '' }}</dd></div>
        </dl>
        <button type="button" class="mt-5 min-h-[44px] w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-semibold text-white" @click="showPreview = false">Kembali ke Form</button>
      </div>
    </div>

    <!-- MODAL FORM -->
    <div v-if="showForm" class="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 px-2 sm:px-4" @click.self="showForm = false">
      <div class="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-2xl max-h-[92vh] flex flex-col shadow-2xl">

        <!-- Header -->
        <div class="px-6 py-5 border-b border-zinc-800 flex items-center justify-between flex-shrink-0">
          <h2 class="text-sm font-semibold text-white">{{ editingPkg ? 'Edit Paket' : 'Tambah Paket Baru' }}</h2>
          <button @click="showForm = false" class="text-zinc-600 hover:text-white transition-colors text-lg leading-none">✕</button>
        </div>

        <!-- Tab nav -->
        <div class="flex border-b border-zinc-800 flex-shrink-0">
          <button
            v-for="tab in tabs" :key="tab.key"
            @click="activeTab = tab.key"
            :class="['flex-1 py-3 text-xs font-semibold transition-colors', activeTab === tab.key ? 'text-white border-b-2 border-emerald-500 -mb-px' : 'text-zinc-600 hover:text-zinc-300']"
          >
            {{ tab.label }}
          </button>
        </div>

        <!-- Scrollable body -->
        <form @submit.prevent="savePackage" class="flex-1 overflow-y-auto">
          <div class="p-6 space-y-4">

            <!-- TAB: INFO DASAR -->
            <template v-if="activeTab === 'info'">
              <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div class="sm:col-span-2">
                  <label class="form-label">Nama Paket *</label>
                  <input v-model="form.title" type="text" required class="input-field" placeholder="Bali 3D2N Budget" />
                </div>
                <div>
                  <label class="form-label">Kota *</label>
                  <input v-model="form.city" type="text" required class="input-field" placeholder="Bali" />
                </div>
                <div>
                  <label class="form-label">Harga (Rp) *</label>
                  <input v-model="form.price" type="number" required class="input-field" placeholder="1850000" />
                </div>
                <div>
                  <label class="form-label">Hari</label>
                  <input v-model="form.days" type="number" min="1" class="input-field" />
                </div>
                <div>
                  <label class="form-label">Malam</label>
                  <input v-model="form.nights" type="number" min="0" class="input-field" />
                </div>
                <div>
                  <label class="form-label" for="pkg-type">Tipe Trip</label>
                  <select id="pkg-type" v-model="form.type" class="input-field">
                    <option value="private">Private</option>
                    <option value="open">Open Trip</option>
                  </select>
                </div>
                <div>
                  <label class="form-label" for="pkg-meeting">Titik Kumpul</label>
                  <input id="pkg-meeting" v-model="form.meetingPoint" type="text" class="input-field" placeholder="Stasiun Bandung" />
                </div>
                <div class="sm:col-span-2 flex flex-wrap gap-6 pt-1">
                  <label class="flex items-center gap-2 text-sm text-zinc-300 cursor-pointer">
                    <input v-model="form.active" type="checkbox" class="accent-emerald-500 w-4 h-4" />
                    Aktif (tampil di website)
                  </label>
                  <label class="flex items-center gap-2 text-sm text-zinc-300 cursor-pointer">
                    <input v-model="form.featured" type="checkbox" class="accent-emerald-500 w-4 h-4" />
                    Unggulan (Paket Populer di Home)
                  </label>
                  <label class="flex items-center gap-2 text-sm text-zinc-300">
                    Urutan
                    <input v-model.number="form.sortOrder" type="number" class="input-field w-20" />
                  </label>
                </div>

                <!-- FOTO -->
                <div class="sm:col-span-2">
                  <label class="form-label">Foto Paket</label>
                  <div class="flex gap-2 mb-3">
                    <button type="button" @click="imageMode = 'upload'" :class="modeBtn(imageMode === 'upload')">Upload File</button>
                    <button type="button" @click="imageMode = 'url'" :class="modeBtn(imageMode === 'url')">Pakai URL</button>
                  </div>
                  <div v-if="imageMode === 'upload'">
                    <label class="flex flex-col items-center justify-center w-full h-28 border-2 border-dashed border-zinc-700 rounded-xl cursor-pointer hover:border-emerald-500/50 transition-colors relative overflow-hidden">
                      <img v-if="previewUrl" :src="previewUrl" class="absolute inset-0 w-full h-full object-cover opacity-60" />
                      <div class="relative z-10 flex flex-col items-center gap-1 text-zinc-600">
                        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>
                        <span class="text-xs">{{ previewUrl ? 'Ganti foto' : 'Klik untuk pilih foto' }}</span>
                        <span class="text-[10px] text-zinc-700">JPG, PNG, WEBP — maks 5MB</span>
                      </div>
                      <input type="file" accept="image/*" class="hidden" @change="handleFileChange" />
                    </label>
                    <p v-if="uploadError" class="text-red-400 text-xs mt-1">{{ uploadError }}</p>
                  </div>
                  <div v-else>
                    <input v-model="form.thumbnail" type="url" class="input-field" placeholder="https://images.unsplash.com/..." />
                    <div v-if="form.thumbnail" class="mt-2 rounded-xl overflow-hidden h-20 border border-zinc-700">
                      <img :src="form.thumbnail" class="w-full h-full object-cover" />
                    </div>
                  </div>
                </div>

                <div class="sm:col-span-2">
                  <label class="form-label" for="pkg-gallery">Galeri Foto <span class="text-zinc-700">(satu URL per baris, kosong = pakai foto utama)</span></label>
                  <textarea id="pkg-gallery" v-model="form.galleryRaw" rows="3" class="input-field resize-none" placeholder="https://…/foto-1.jpg&#10;https://…/foto-2.jpg"></textarea>
                  <label class="mt-2 flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border border-dashed border-zinc-700 px-4 py-2.5 text-sm font-medium text-zinc-300 transition hover:border-emerald-500/50">
                    Upload banyak foto galeri sekaligus
                    <input type="file" accept="image/*" multiple class="hidden" @change="handleGalleryFiles" />
                  </label>
                  <ul v-if="galleryUploads.length" class="mt-2 space-y-1 text-xs">
                    <li v-for="up in galleryUploads" :key="up.name" class="flex justify-between gap-2 rounded-lg bg-zinc-800 px-3 py-2">
                      <span class="truncate text-zinc-300">{{ up.name }}</span>
                      <span :class="up.status.startsWith('gagal') ? 'text-red-400' : up.status === 'selesai' ? 'text-emerald-400' : 'text-amber-400'">{{ up.status }}</span>
                    </li>
                  </ul>
                </div>
                <div class="sm:col-span-2">
                  <label class="form-label" for="pkg-seo-title">Judul SEO <span class="text-zinc-700">(opsional, kosong = otomatis)</span></label>
                  <input id="pkg-seo-title" v-model="form.seoTitle" type="text" maxlength="200" class="input-field" placeholder="Bandung 2D1N Lembang & Ciwidey — Paket Wisata" />
                </div>
                <div class="sm:col-span-2">
                  <label class="form-label" for="pkg-seo-desc">Deskripsi SEO <span class="text-zinc-700">(opsional, maks ±160 karakter)</span></label>
                  <textarea id="pkg-seo-desc" v-model="form.seoDescription" rows="2" maxlength="300" class="input-field resize-none" placeholder="Ringkasan paket untuk hasil pencarian Google & preview WhatsApp"></textarea>
                </div>
                <div class="sm:col-span-2">
                  <label class="form-label">Highlights <span class="text-zinc-700">(pisah koma)</span></label>
                  <input v-model="form.highlightsRaw" type="text" class="input-field" placeholder="Tanah Lot, Tegalalang, Pantai Pandawa" />
                </div>
                <div class="sm:col-span-2">
                  <label class="form-label">Include <span class="text-zinc-700">(pisah koma)</span></label>
                  <textarea v-model="form.includesRaw" rows="2" class="input-field resize-none" placeholder="Hotel 2 malam, Sarapan, Mobil + driver"></textarea>
                </div>
                <div class="sm:col-span-2">
                  <label class="form-label">Exclude <span class="text-zinc-700">(pisah koma)</span></label>
                  <textarea v-model="form.excludesRaw" rows="2" class="input-field resize-none" placeholder="Tiket pesawat, Pengeluaran pribadi"></textarea>
                </div>
              </div>
            </template>

            <!-- TAB: ITINERARY -->
            <template v-if="activeTab === 'itinerary'">
              <div class="flex items-center justify-between mb-2">
                <p class="text-xs text-zinc-600">Setiap hari bisa punya beberapa kegiatan.</p>
                <button type="button" @click="addDay" class="text-xs text-emerald-500 hover:text-emerald-400">+ Tambah Hari</button>
              </div>
              <div v-if="form.itinerary.length === 0" class="text-center py-10 text-zinc-700 text-sm border border-dashed border-zinc-800 rounded-xl">
                Belum ada itinerary. Klik "+ Tambah Hari" untuk mulai.
              </div>
              <div v-for="(day, di) in form.itinerary" :key="di" class="bg-zinc-800/40 border border-zinc-700/50 rounded-xl p-4 space-y-2">
                <div class="flex items-center justify-between mb-1">
                  <span class="text-xs font-semibold text-white">Hari {{ di + 1 }}</span>
                  <button type="button" @click="removeDay(di)" class="text-xs text-red-400 hover:text-red-300">Hapus Hari</button>
                </div>
                <div v-for="(activity, ai) in day" :key="ai" class="flex gap-2 items-center">
                  <input :value="activity" @input="updateActivity(di, ai, $event.target.value)" type="text" class="input-field flex-1" :placeholder="`Kegiatan ${ai + 1}...`" />
                  <button type="button" @click="removeActivity(di, ai)" class="text-zinc-700 hover:text-red-400 transition-colors flex-shrink-0">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
                  </button>
                </div>
                <button type="button" @click="addActivity(di)" class="text-xs text-zinc-600 hover:text-emerald-400 transition-colors mt-1">
                  + Tambah kegiatan
                </button>
              </div>
            </template>

            <!-- TAB: HARGA -->
            <template v-if="activeTab === 'harga'">
              <div class="flex items-center justify-between mb-2">
                <p class="text-xs text-zinc-600">Opsi harga berdasarkan jumlah peserta.</p>
                <button type="button" @click="addPriceOption" class="text-xs text-emerald-500 hover:text-emerald-400">+ Tambah Opsi</button>
              </div>
              <div v-if="form.priceOptions.length === 0" class="text-center py-10 text-zinc-700 text-sm border border-dashed border-zinc-800 rounded-xl">
                Belum ada opsi harga.
              </div>
              <div v-for="(opt, oi) in form.priceOptions" :key="oi" class="flex gap-3 items-center">
                <input v-model="opt.name" type="text" class="input-field flex-1" placeholder="2–3 Pax" />
                <input v-model="opt.price" type="number" class="input-field w-36" placeholder="1850000" />
                <button type="button" @click="removePriceOption(oi)" class="text-zinc-700 hover:text-red-400 transition-colors flex-shrink-0">
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
                </button>
              </div>
            </template>

          </div>

          <!-- Footer form -->
          <div class="px-6 pb-6 flex items-center justify-between gap-3">
            <p v-if="formError" class="text-red-400 text-xs">{{ formError }}</p>
            <div class="ml-auto flex flex-wrap gap-2">
              <button type="button" @click="showPreview = true" class="min-h-[44px] px-5 py-2.5 border border-sky-500/40 text-sky-400 text-sm font-medium rounded-xl hover:bg-sky-500/10 transition-colors">
                Pratinjau
              </button>
              <button type="button" @click="showForm = false" class="px-5 py-2.5 border border-zinc-700 text-zinc-400 text-sm font-medium rounded-xl hover:border-zinc-600 hover:text-zinc-200 transition-colors">
                Batal
              </button>
              <button type="submit" :disabled="saving" class="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition-colors">
                {{ saving ? 'Menyimpan...' : (editingPkg ? 'Simpan' : 'Tambah Paket') }}
              </button>
            </div>
          </div>
        </form>

      </div>
    </div>

  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useAdminStore } from '@/stores/admin'
import { formatIDR } from '@/utils/format.js'
import { generateItineraryPDF } from '@/utils/pdfGenerator'
import PackageCard from '@/components/PackageCard.vue'
import { apiUrl, apiFetch } from '@/utils/api.js'

const admin = useAdminStore()
const regionStore = useRegionStore()
const packages = ref([])
const loading = ref(true)
const showForm = ref(false)
const editingPkg = ref(null)
const saving = ref(false)
const formError = ref('')
const activeTab = ref('info')

const tabs = [
  { key: 'info', label: 'Info Dasar' },
  { key: 'itinerary', label: 'Itinerary' },
  { key: 'harga', label: 'Opsi Harga' },
]

const imageMode = ref('upload')
const previewUrl = ref('')
const selectedFile = ref(null)
const uploadError = ref('')

const emptyForm = () => ({
  title: '', city: '', price: '', days: 1, nights: 0,
  thumbnail: '', highlightsRaw: '', includesRaw: '', excludesRaw: '',
  itinerary: [], priceOptions: [],
  active: true, featured: false, sortOrder: 0,
  type: 'private', meetingPoint: '', galleryRaw: '', seoTitle: '', seoDescription: '',
})
const form = ref(emptyForm())
const showPreview = ref(false)
const galleryUploads = ref([])
const schedulePkg = ref(null)
const departures = ref([])
const scheduleLoading = ref(false)
const scheduleSaving = ref(false)
const scheduleError = ref('')
const scheduleForm = ref({ date: '', quota: 20, note: '' })

const previewPkg = computed(() => ({
  slug: editingPkg.value?.slug || 'pratinjau',
  title: form.value.title || 'Nama paket',
  city: form.value.city || 'Kota',
  days: Number(form.value.days) || 1,
  nights: Number(form.value.nights) || 0,
  price: Number(form.value.price) || 0,
  thumbnail: previewUrl.value?.startsWith('blob:') ? previewUrl.value : (form.value.thumbnail || previewUrl.value || ''),
  highlights: splitComma(form.value.highlightsRaw || ''),
  type: form.value.type,
  meetingPoint: form.value.meetingPoint,
  gallery: (form.value.galleryRaw || '').split('\n').map(u => u.trim()).filter(Boolean),
  itinerary: form.value.itinerary.filter(d => d.some(a => a.trim())),
  active: !!form.value.active,
  featured: !!form.value.featured,
}))


onMounted(fetchPackages)

async function fetchPackages() {
  loading.value = true
  const res = await apiFetch(apiUrl(`/api/admin/packages`), { headers: admin.authHeaders() })
  packages.value = await res.json()
  loading.value = false
}

function openForm(pkg = null) {
  editingPkg.value = pkg
  formError.value = ''
  uploadError.value = ''
  previewUrl.value = ''
  selectedFile.value = null
  activeTab.value = 'info'
  if (pkg) {
    form.value = {
      title: pkg.title, city: pkg.city, price: pkg.price,
      days: pkg.days, nights: pkg.nights, thumbnail: pkg.thumbnail || '',
      highlightsRaw: (pkg.highlights || []).join(', '),
      includesRaw: (pkg.includes || []).join(', '),
      excludesRaw: (pkg.excludes || []).join(', '),
      active: pkg.active !== false, featured: !!pkg.featured, sortOrder: pkg.sortOrder || 0,
      type: pkg.type === 'open' ? 'open' : 'private',
      meetingPoint: pkg.meetingPoint || '',
      galleryRaw: (pkg.gallery || []).join('\n'),
      seoTitle: pkg.seoTitle || '', seoDescription: pkg.seoDescription || '',
      itinerary: (pkg.itinerary || []).map(day => [...day]),
      priceOptions: (pkg.priceOptions || []).map(o => ({ ...o })),
    }
    if (pkg.thumbnail?.startsWith('/uploads/')) { imageMode.value = 'upload'; previewUrl.value = pkg.thumbnail }
    else { imageMode.value = pkg.thumbnail ? 'url' : 'upload' }
  } else {
    form.value = emptyForm()
    imageMode.value = 'upload'
  }
  showForm.value = true
}

function addDay() { form.value.itinerary.push(['']) }
function removeDay(di) { form.value.itinerary.splice(di, 1) }
function addActivity(di) { form.value.itinerary[di].push('') }
function removeActivity(di, ai) { form.value.itinerary[di].splice(ai, 1) }
function updateActivity(di, ai, val) { form.value.itinerary[di][ai] = val }
function addPriceOption() { form.value.priceOptions.push({ name: '', price: '' }) }
function removePriceOption(oi) { form.value.priceOptions.splice(oi, 1) }

function handleFileChange(e) {
  const file = e.target.files[0]
  if (!file) return
  if (file.size > 5 * 1024 * 1024) { uploadError.value = 'Ukuran file maksimal 5MB'; return }
  uploadError.value = ''
  selectedFile.value = file
  previewUrl.value = URL.createObjectURL(file)
}

function modeBtn(active) {
  return active
    ? 'px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
    : 'px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-600 border border-zinc-700 hover:text-zinc-300'
}

function splitComma(str) { return str.split(',').map(s => s.trim()).filter(Boolean) }

async function savePackage() {
  saving.value = true
  formError.value = ''
  try {
    let thumbnailUrl = form.value.thumbnail
    if (imageMode.value === 'upload' && selectedFile.value) {
      const fd = new FormData()
      fd.append('image', selectedFile.value)
      const upRes = await apiFetch(apiUrl('/api/upload'), { method: 'POST', headers: { Authorization: `Bearer ${admin.token}` }, body: fd })
      if (!upRes.ok) throw new Error('Gagal upload foto')
      thumbnailUrl = (await upRes.json()).url
    } else if (imageMode.value === 'upload' && previewUrl.value?.startsWith('/uploads/')) {
      thumbnailUrl = previewUrl.value
    }
    const payload = {
      title: form.value.title, city: form.value.city,
      price: Number(form.value.price), days: Number(form.value.days), nights: Number(form.value.nights),
      thumbnail: thumbnailUrl, thumbnailLarge: thumbnailUrl,
      highlights: splitComma(form.value.highlightsRaw),
      includes: splitComma(form.value.includesRaw),
      excludes: splitComma(form.value.excludesRaw),
      itinerary: form.value.itinerary.map(d => d.filter(a => a.trim())).filter(d => d.length),
      priceOptions: form.value.priceOptions.filter(o => o.name && o.price).map(o => ({ name: o.name, price: Number(o.price) })),
      active: !!form.value.active, featured: !!form.value.featured, sortOrder: Number(form.value.sortOrder) || 0,
      type: form.value.type === 'open' ? 'open' : 'private',
      meetingPoint: (form.value.meetingPoint || '').trim(),
      gallery: (form.value.galleryRaw || '').split('\n').map(u => u.trim()).filter(Boolean),
      seoTitle: (form.value.seoTitle || '').trim(),
      seoDescription: (form.value.seoDescription || '').trim(),
    }
    const url = editingPkg.value ? apiUrl(`/api/packages/${editingPkg.value.slug}`) : apiUrl('/api/packages')
    const method = editingPkg.value ? 'PUT' : 'POST'
    const res = await apiFetch(url, { method, headers: admin.authHeaders(), body: JSON.stringify(payload) })
    if (!res.ok) throw new Error((await res.json()).error || 'Gagal menyimpan')
    await fetchPackages()
    showForm.value = false
  } catch (e) {
    formError.value = e.message
  } finally {
    saving.value = false
  }
}

async function duplicatePackage(pkg) {
  if (!confirm(`Duplikat paket "${pkg.title}"? Salinan dibuat nonaktif agar bisa diedit dulu.`)) return
  const res = await apiFetch(apiUrl(`/api/admin/packages/${pkg.slug}/duplicate`), {
    method: 'POST', headers: admin.authHeaders(),
  })
  if (res.ok) await fetchPackages()
  else alert((await res.json().catch(() => ({}))).error || 'Gagal menduplikat paket')
}

async function handleGalleryFiles(event) {
  const files = [...(event.target.files || [])]
  event.target.value = ''
  for (const file of files) {
    const entry = { name: file.name, status: 'mengunggah…' }
    galleryUploads.value.push(entry)
    if (file.size > 5 * 1024 * 1024) { entry.status = 'gagal: maks 5MB'; continue }
    try {
      const fd = new FormData()
      fd.append('image', file)
      const res = await apiFetch(apiUrl('/api/upload'), {
        method: 'POST', headers: { Authorization: `Bearer ${admin.token}` }, body: fd,
      })
      if (!res.ok) throw new Error('upload gagal')
      const { url } = await res.json()
      form.value.galleryRaw = [form.value.galleryRaw.trim(), url].filter(Boolean).join('\n')
      entry.status = 'selesai'
    } catch {
      entry.status = 'gagal'
    }
  }
}

async function toggleSchedule(pkg) {
  if (schedulePkg.value?.slug === pkg.slug) { schedulePkg.value = null; return }
  schedulePkg.value = pkg
  scheduleError.value = ''
  scheduleLoading.value = true
  try {
    const res = await apiFetch(apiUrl(`/api/admin/departures?packageSlug=${encodeURIComponent(pkg.slug)}`), { headers: admin.authHeaders() })
    if (!res.ok) throw new Error('Gagal memuat jadwal')
    departures.value = await res.json()
  } catch (err) {
    scheduleError.value = err.message
    departures.value = []
  } finally {
    scheduleLoading.value = false
  }
}

async function createDeparture() {
  scheduleSaving.value = true
  scheduleError.value = ''
  try {
    const res = await apiFetch(apiUrl('/api/admin/departures'), {
      method: 'POST', headers: admin.authHeaders(),
      body: JSON.stringify({ packageSlug: schedulePkg.value.slug, ...scheduleForm.value }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data.error || 'Gagal menambah jadwal')
    departures.value = [...departures.value, data].sort((a, b) => a.date.localeCompare(b.date))
    scheduleForm.value = { date: '', quota: 20, note: '' }
  } catch (err) {
    scheduleError.value = err.message
  } finally {
    scheduleSaving.value = false
  }
}

async function patchDeparture(dep, patch) {
  scheduleError.value = ''
  const res = await apiFetch(apiUrl(`/api/admin/departures/${dep._id}`), {
    method: 'PATCH', headers: admin.authHeaders(), body: JSON.stringify(patch),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) { scheduleError.value = data.error || 'Gagal mengubah jadwal'; return }
  const idx = departures.value.findIndex(d => d._id === dep._id)
  if (idx !== -1) departures.value[idx] = data
}
function updateDeparture(dep) { patchDeparture(dep, { quota: Number(dep.quota) }) }
function toggleDepartureStatus(dep) { patchDeparture(dep, { status: dep.status === 'open' ? 'closed' : 'open' }) }

async function deleteDeparture(dep) {
  if (!confirm(`Hapus jadwal ${formatScheduleDate(dep.date)}?`)) return
  scheduleError.value = ''
  const res = await apiFetch(apiUrl(`/api/admin/departures/${dep._id}`), {
    method: 'DELETE', headers: admin.authHeaders(),
  })
  if (res.ok) departures.value = departures.value.filter(d => d._id !== dep._id)
  else scheduleError.value = (await res.json().catch(() => ({}))).error || 'Gagal menghapus jadwal'
}

function formatScheduleDate(key) {
  return new Date(`${key}T00:00:00`).toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
}

async function deletePackage(pkg) {
  if (!confirm(`Hapus paket "${pkg.title}"?`)) return
  await apiFetch(apiUrl(`/api/packages/${pkg.slug}`), { method: 'DELETE', headers: admin.authHeaders() })
  await fetchPackages()
}

async function exportPDF(pkg) {
  try {
    await generateItineraryPDF(pkg)
  } catch (error) {
    console.error('Error generating PDF:', error)
    alert('Gagal membuat PDF: ' + error.message)
  }
}
</script>

<style scoped>
.input-field {
  @apply w-full px-3 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl text-white placeholder-zinc-600 text-sm outline-none focus:border-emerald-500/70 focus:ring-2 focus:ring-emerald-500/10 transition-all;
}
.form-label {
  @apply block text-xs font-medium text-zinc-500 mb-1.5;
}
</style>
