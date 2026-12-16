// Halaman kepercayaan (Fase 3). Ini DRAF: placeholder [DIISI: ...] wajib
// dilengkapi dan isinya wajib dicek pemilik sebelum dipublikasikan sebagai
// ketentuan resmi. Jangan mengarang nomor izin/alamat/ketentuan refund.
export const LEGAL_PAGES = {
  'kebijakan-pembatalan': {
    title: 'Kebijakan Pembatalan & Pengembalian Dana',
    description: 'Ketentuan pembatalan, perubahan jadwal, dan pengembalian DP paket wisata Wahyu Bandung Tour.',
    intro:
      'Halaman ini merangkum ketentuan umum pembatalan dan perubahan jadwal. ' +
      'Ketentuan persis untuk paket Anda dikonfirmasi admin saat booking, karena dapat ' +
      'berbeda antar paket, musim keberangkatan, dan penyedia layanan.',
    sections: [
      {
        heading: 'Booking dan DP',
        paragraphs: [
          'Booking dianggap terkonfirmasi setelah admin menyatakan ketersediaan dan DP 30% diterima. Pelunasan dilakukan sebelum keberangkatan sesuai kesepakatan dengan admin.',
          'Simpan kode booking dan bukti pembayaran. Keduanya diperlukan untuk perubahan jadwal maupun pengajuan pembatalan.',
        ],
      },
      {
        heading: 'Pembatalan oleh peserta',
        paragraphs: [
          'Pembatalan lebih dari 14 hari sebelum keberangkatan: pengembalian 70% dari DP (dipotong biaya administrasi 30%). Pembatalan 7-14 hari sebelum keberangkatan: pengembalian 50% dari DP. Pembatalan kurang dari 7 hari sebelum keberangkatan: DP tidak dapat dikembalikan. Biaya yang sudah diterbitkan seperti tiket transportasi atau reservasi hotel tidak dapat dikembalikan terlepas dari waktu pembatalan. (PERLU PERSETUJUAN)',
          'Pengajuan pembatalan disampaikan lewat WhatsApp resmi dengan menyebutkan kode booking. Pengembalian dana, bila berlaku, diproses ke rekening pengirim setelah verifikasi dalam waktu maksimal 14 hari kerja.',
        ],
      },
      {
        heading: 'Perubahan jadwal',
        paragraphs: [
          'Perubahan jadwal dapat diajukan minimal 7 hari sebelum keberangkatan dengan biaya administrasi Rp100.000 per booking. Bila harga paket pada tanggal baru lebih tinggi, selisih harga harus dibayar; bila lebih rendah, selisih tidak dikembalikan. (PERLU PERSETUJUAN)',
          'Perubahan jadwal bergantung pada ketersediaan paket dan penyedia layanan pada tanggal baru.',
        ],
      },
      {
        heading: 'Pembatalan oleh penyelenggara & force majeure',
        paragraphs: [
          'Bila perjalanan tidak dapat dilaksanakan karena keadaan di luar kendali (misalnya bencana alam, penutupan destinasi oleh otoritas, atau kondisi keselamatan), kami akan menawarkan penjadwalan ulang tanpa biaya tambahan atau pengembalian 100% DP yang sudah dibayarkan.',
          'Pengembalian dana force majeure diproses dalam waktu maksimal 30 hari kerja setelah konfirmasi pembatalan resmi. (PERLU PERSETUJUAN)',
        ],
      },
      {
        heading: 'Keterlambatan dan ketidakhadiran',
        paragraphs: [
          'Peserta diharapkan tiba di titik kumpul tepat waktu. Keterlambatan yang menyebabkan tertinggal rombongan dapat dianggap sebagai pembatalan sepihak sesuai ketentuan di atas.',
        ],
      },
    ],
  },
  privasi: {
    title: 'Kebijakan Privasi',
    description: 'Data pribadi apa yang dikumpulkan Wahyu Bandung Tour untuk booking, dan bagaimana data itu dipakai.',
    intro:
      'Kami mengumpulkan data seperlunya untuk memproses booking dan berkomunikasi dengan Anda. ' +
      'Halaman ini menjelaskan data apa saja, untuk apa, dan pilihan Anda.',
    sections: [
      {
        heading: 'Data yang kami kumpulkan',
        paragraphs: [
          'Saat booking: nama, nomor WhatsApp, kota asal/titik jemput, tanggal keberangkatan, jumlah peserta, paket yang dipilih, dan catatan yang Anda tulis sendiri.',
          'Saat menulis ulasan: nama, kota, rating, dan isi ulasan. Ulasan ditampilkan setelah moderasi.',
          'Penanggung jawab data: Wahyu Taryana. Alamat: Jl. Lengkong Besar No. 79, Bandung, Indonesia. Untuk pertanyaan privasi, hubungi kami melalui WhatsApp atau email yang tercantum di halaman Kontak.',
        ],
      },
      {
        heading: 'Untuk apa data dipakai',
        paragraphs: [
          'Memproses dan mengonfirmasi booking, mengatur penjemputan dan itinerary, mengirim informasi keberangkatan, serta menanggapi pertanyaan Anda lewat WhatsApp.',
          'Kami tidak menjual data pribadi Anda. Data hanya dibagikan ke penyedia layanan perjalanan (misalnya hotel/transport) sejauh diperlukan untuk menjalankan trip Anda.',
        ],
      },
      {
        heading: 'Cookie dan analytics',
        paragraphs: [
          'Website ini dapat memakai Google Analytics 4 untuk memahami halaman yang dikunjungi dan tombol yang diklik (misalnya klik WhatsApp dan booking terkirim), tanpa mengirim nama, nomor WhatsApp, atau kode booking Anda.',
          'Analytics hanya aktif bila pemilik website mengaktifkannya. Anda dapat menolak pelacakan analytics dengan menekan tombol "Tolak analytics" di halaman ini; pilihan tersimpan di browser Anda.',
        ],
      },
      {
        heading: 'Penyimpanan dan keamanan',
        paragraphs: [
          'Data booking disimpan selama 3 tahun sejak tanggal keberangkatan untuk keperluan operasional, pembukuan, dan arsip. Data yang tidak lagi diperlukan akan dihapus secara berkala. (PERLU PERSETUJUAN)',
          'Anda dapat meminta perbaikan atau penghapusan data pribadi Anda lewat kontak resmi kami, selama tidak bertentangan dengan kewajiban pencatatan yang berlaku.',
        ],
      },
    ],
  },
  'syarat-ketentuan': {
    title: 'Syarat & Ketentuan',
    description: 'Syarat pemesanan, pembayaran, dan pelaksanaan paket wisata Wahyu Bandung Tour.',
    intro:
      'Dengan melakukan booking melalui website ini, Anda menyetujui syarat berikut. ' +
      'Ketentuan khusus per paket tercantum di halaman detail paket dan konfirmasi admin.',
    sections: [
      {
        heading: 'Penyelenggara',
        paragraphs: [
          'Wahyu Bandung Tour, dikelola oleh Wahyu Taryana. Alamat: Jl. Lengkong Besar No. 79, Bandung, Indonesia. Jam layanan: Senin–Minggu 08.00–22.00 WIB. Nomor izin usaha perjalanan wisata sedang dalam proses pengurusan.',
        ],
      },
      {
        heading: 'Pemesanan dan pembayaran',
        paragraphs: [
          'Harga yang berlaku adalah harga yang dikonfirmasi admin untuk tanggal dan jumlah peserta Anda. DP 30% mengamankan booking setelah ketersediaan dikonfirmasi; pelunasan sebelum keberangkatan sesuai kesepakatan. Batas waktu pembayaran DP adalah 1×24 jam setelah konfirmasi booking.',
          'Metode pembayaran resmi: transfer bank ke rekening BNI atau BCA atas nama [PERLU DILENGKAPI: nomor rekening dan nama pemilik rekening]. Jangan transfer ke rekening di luar yang diumumkan resmi melalui website atau WhatsApp resmi kami.',
        ],
      },
      {
        heading: 'Pelaksanaan perjalanan',
        paragraphs: [
          'Itinerary dapat berubah karena cuaca, lalu lintas, atau kondisi destinasi demi keselamatan dan kelancaran perjalanan, dengan pengganti yang setara bila memungkinkan.',
          'Peserta bertanggung jawab atas dokumen pribadi, kondisi kesehatan untuk aktivitas yang dipilih, dan barang bawaan pribadi.',
        ],
      },
      {
        heading: 'Pembatalan dan perubahan',
        paragraphs: [
          'Ketentuan pembatalan, pengembalian dana, dan perubahan jadwal mengikuti halaman Kebijakan Pembatalan serta konfirmasi admin untuk paket Anda.',
        ],
      },
      {
        heading: 'Lain-lain',
        paragraphs: [
          'Foto/video selama perjalanan dapat dipakai untuk dokumentasi dan promosi; sampaikan kepada guide bila Anda keberatan.',
          'Penyelenggara tidak bertanggung jawab atas kehilangan barang pribadi, kecelakaan akibat kelalaian peserta sendiri, atau biaya tambahan di luar paket yang dipilih peserta secara mandiri. Peserta disarankan memiliki asuransi perjalanan pribadi. Sengketa diselesaikan melalui musyawarah; bila tidak tercapai, berlaku hukum Republik Indonesia. (PERLU PERSETUJUAN)',
        ],
      },
    ],
  },
}
