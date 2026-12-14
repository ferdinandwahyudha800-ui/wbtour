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
          '[DIISI: ketentuan pengembalian DP persisnya, misalnya persentase refund berdasarkan berapa hari sebelum keberangkatan, dan biaya yang tidak dapat dikembalikan seperti tiket/hotel yang sudah diterbitkan.]',
          'Pengajuan pembatalan disampaikan lewat WhatsApp resmi dengan menyebutkan kode booking. Pengembalian dana, bila berlaku, diproses ke rekening pengirim setelah verifikasi.',
        ],
      },
      {
        heading: 'Perubahan jadwal',
        paragraphs: [
          '[DIISI: batas waktu pengajuan reschedule, biaya administrasi bila ada, dan ketentuan bila harga tanggal baru berbeda.]',
          'Perubahan jadwal bergantung pada ketersediaan paket dan penyedia layanan pada tanggal baru.',
        ],
      },
      {
        heading: 'Pembatalan oleh penyelenggara & force majeure',
        paragraphs: [
          'Bila perjalanan tidak dapat dilaksanakan karena keadaan di luar kendali (misalnya bencana alam, penutupan destinasi oleh otoritas, atau kondisi keselamatan), kami akan menawarkan penjadwalan ulang atau pengembalian dana sesuai ketentuan yang berlaku untuk paket tersebut.',
          '[DIISI: ketentuan persis force majeure dan batas waktu proses pengembalian dana.]',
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
          '[DIISI: nama badan usaha/penanggung jawab data, alamat, dan kontak resmi untuk pertanyaan privasi.]',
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
          'Data booking disimpan selama diperlukan untuk operasional dan pembukuan. [DIISI: jangka waktu penyimpanan persisnya.]',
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
          '[DIISI: nama badan usaha, nomor izin usaha perjalanan wisata, alamat kantor, dan kontak resmi.]',
        ],
      },
      {
        heading: 'Pemesanan dan pembayaran',
        paragraphs: [
          'Harga yang berlaku adalah harga yang dikonfirmasi admin untuk tanggal dan jumlah peserta Anda. DP 30% mengamankan booking setelah ketersediaan dikonfirmasi; pelunasan sebelum keberangkatan sesuai kesepakatan.',
          '[DIISI: metode pembayaran resmi yang diterima dan atas nama rekening siapa. Jangan transfer ke rekening di luar yang diumumkan resmi.]',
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
          '[DIISI: ketentuan lain yang berlaku, misalnya batas tanggung jawab, asuransi perjalanan, dan hukum yang berlaku.]',
        ],
      },
    ],
  },
}
