/**
 * Konfigurasi Terpusat Temu Kain V3 (Link-in-Bio Publik)
 * ---------------------------------------------------
 * - Jangan mengisi URL, koordinat, atau status verifikasi palsu.
 * - whatsappVerified HARUS tetap false sampai tes chat berhasil dari perangkat lain.
 * - Tautan kosong ("") otomatis disembunyikan oleh halaman.
 */
window.TEMU_KAIN_CONFIG = {
  brand: {
    name: "Temu Kain",
    tagline: "Dari kain menjadi cerita.",
    salesTagline: "Pilih kainnya, kami jahitkan.",
    location: "Wukirsari, Baleharjo, Kec. Wonosari, Kabupaten Gunungkidul, DI Yogyakarta",
    description:
      "Galeri batik, lurik, dan layanan jahit custom di Wonosari, Gunungkidul. Konsultasi gratis; biaya jahit sesuai model & konsultasi.",
    productionUrl: "", // Isi dengan URL HTTPS produksi final setelah deploy disetujui
  },

  contacts: {
    // WhatsApp 0881-3858-262 (628813858262) — status aktivasi belum diverifikasi
    whatsappNumber: "628813858262",
    whatsappVerified: false,
    whatsappUrl: "https://wa.me/628813858262",
    // Instagram @temukain_ sebagai kontak utama / fallback hingga WA terverifikasi
    instagramHandle: "@temukain_",
    instagramDmUrl: "https://instagram.com/temukain_",
  },

  links: {
    catalogueUrl: "", // Kosong sampai katalog publik siap
    googleMapsUrl: "", // Pin Maps belum diverifikasi owner
    instagramUrl: "https://instagram.com/temukain_",
    facebookUrl: "", // URL persis belum diberikan
    tiktokUrl: "", // URL persis belum diberikan
  },

  cfdEvent: {
    enabled: true,
    title: "Car Free Day Alun-Alun Wonosari",
    dateText: "Minggu, 13 Desember 2026",
    timeText: "06.00 – 10.00 WIB",
    // Event otomatis hilang setelah waktu akhir (Asia/Jakarta)
    endAtIso: "2026-12-13T10:00:00+07:00",
    locationNote: "Alun-Alun Wonosari, Gunungkidul",
    highlight:
      "Kunjungi stand Temu Kain: lihat koleksi batik & lurik langsung, konsultasi gratis model & ukuran (biaya jahit sesuai konsultasi).",
  },

  // Kategori & harga publik V3 (bukan klaim stok live)
  categories: [
    { name: "Batik Katun", priceText: "Rp120.000", note: "Promo bundle 2 kain bertanda Rp230.000 (hemat Rp10.000)" },
    { name: "Lurik", priceText: "Rp110.000", note: "Tenun lurik Garutan" },
    { name: "Kemeja", priceText: "Rp80.000", note: "Hem & kemeja batik jadi" },
    { name: "Baju", priceText: "Rp70.000", note: "Baju batik menengah" },
    { name: "Baju Hemat", priceText: "Rp60.000", note: "Pilihan ekonomis" },
  ],

  services: [
    {
      title: "Paket Kain + Jahit Custom",
      badge: "Pilih kainnya, kami jahitkan",
      description:
        "Konsultasi gratis untuk model (Hem, Blus, Tunik, Gamis), ukuran, dan kecukupan kain. Biaya jahit ditentukan saat konsultasi.",
    },
    {
      title: "Seragam Keluarga & Komunitas",
      badge: "Keluarga • Acara • Komunitas",
      description:
        "Pembuatan busana seragam keluarga, acara khusus, maupun komunitas dengan pilihan motif batik & lurik yang serasi.",
    },
  ],
};
