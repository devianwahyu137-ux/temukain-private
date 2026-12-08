# TEMU KAIN V3 — Master handoff Antigravity

## Mission
Bertindak sebagai product manager, UI/UX & brand designer, frontend engineer, backend/database engineer, retail accounting analyst, security engineer, dan QA engineer. Selesaikan vertical slice yang benar-benar bekerja; jangan berhenti di proposal. Gunakan Bahasa Indonesia, rupiah integer, Asia/Jakarta. Utamakan keandalan launching 13 Desember 2026, bukan menambah fitur sebelum transaksi dasar aman.

## Cara mulai
1. Baca README paket, `config.json`, `build.py`, `website/`, `02_KAINOPS_V3.md`, `03_QA_RELEASE.md`, dan modul referensi pricing. Periksa repo KainOps aktual milik owner; file starter lama hanya referensi, jangan mengasumsikan arsitektur sekarang. Buat laporan singkat perbedaan dan risiko.
2. Buat dua workspace/repo terpisah: Temu Kain public dan KainOps private. Hanya folder `website/` yang boleh dipublikasikan. Jangan mengirim ZIP handoff, config private, atau data internal sebagai aset publik.
3. Verifikasi pemilik akun, WhatsApp aktif, URL Instagram/Facebook/TikTok, lokasi Maps yang akurat, dan URL production yang akan dipertahankan. Tidak boleh menebak tautan, koordinat, stok, tarif, atau rekening. Bila belum tersedia, sembunyikan link tersebut. Instagram adalah fallback; jangan tampilkan tombol mati. Jangan meminta OTP, password, atau service role key di chat.
4. Build dan perbaiki website statis yang sudah tersedia; jangan rewrite dengan framework berat jika tidak perlu. Jalankan QA. Deploy hanya dengan persetujuan owner, pada akun milik owner, tanpa memilih paket berbayar otomatis. Lakukan tes ulang URL production sebelum membuat QR. Berikan hasil nyata, commit dan laporan QA.
5. Untuk KainOps, backup dan dry-run migrasi dulu. Pertahankan stack, transaksi, SKU, HPP, pesanan, DP, voucher lama, dan data pelanggan. Implementasi aturan V3 setelah persetujuan preview. Jangan re-seed data riil atau menimpa histori. Jika akses repo aktual belum tersedia, siapkan patch/plan dan jangan mengklaim perubahan live.

## Brand locked
Temu Kain — Batik · Lurik · Jahit. Tagline: Dari kain menjadi cerita. Sales: Pilih kainnya, kami jahitkan. Editorial Modern Heritage; Deep Forest #293E35, Natural Cotton #F3EBDD, Soga Brown #79563D, Antique Gold #B79A67. Logo file `website/assets/logo.png` sama dengan aset Batch 3 V3; gunakan langsung, tidak redraw, tidak stretch. Font guideline Cormorant Garamond dan Plus Jakarta Sans, fallback Georgia/system sans pada starter agar tanpa dependensi eksternal; bila ingin font asli gunakan sumber berlisensi resmi. Foto ilustrasi tekstil AI hanya untuk suasana, bukan bukti stok. Gunakan foto produk asli untuk katalog SKU.

## Identitas publik
- WhatsApp 0881-3858-262, format wa.me 628813858262. Status aktivasi belum diverifikasi; `whatsappVerified` false sampai tes chat berhasil.
- Instagram @temukain_; Facebook dan TikTok sudah dibuat tetapi URL persis belum diberikan.
- Workshop Wukirsari, Baleharjo, Kec. Wonosari, Kabupaten Gunungkidul, DI Yogyakarta. Pin Maps belum diverifikasi.
- CFD Alun-Alun Wonosari, Minggu 13 Desember 2026, 06.00–10.00 WIB berdasarkan rencana owner. Event dapat diedit, otomatis hilang setelah waktu akhir. Jangan mengklaim jadwal berulang tanpa konfirmasi.

## Public website P0
Homepage mobile-first dengan logo, tagline, CTA konsultasi (WA setelah verifikasi, Instagram fallback), kategori dan harga, paket kain + jahit, seragam/busana keluarga, lokasi, agenda CFD, ikon/link sosial yang sudah valid. Harga sesuai V3; biaya jahit berdasarkan konsultasi, bukan gratis. Katalog kategori sekarang bukan stok aktual. Halaman layanan dan 404 berfungsi. Tidak perlu login, payment gateway, database, checkout otomatis, tracking pihak ketiga, atau form mengumpulkan PII untuk tahap ini. Semua tautan HTTPS, navigasi keyboard, fokus terlihat, responsif 320–1440, alt text, warna kontras, loading ringan, metadata SEO/OG, sitemap/canonical hanya setelah domain final. Gunakan konfigurasi terpusat; jangan hardcode URL deployment di banyak file. Jangan menampilkan detail harga modal atau sistem admin.

## Katalog produk P1 (setelah foto riil)
Gunakan publikasi manual/whitelist atau ekspor sanitized dari KainOps. Skema publik: publicId, category, title, motif, material (terverifikasi), dimensions, priceIdr, photoUrls, availability, updatedAt, bundleEligible. Tidak pernah menyertakan HPP, supplier, margin, minimum harga, data pelanggan, order, notes internal, private storage URL, maupun akses database private. Buat filter kategori, status stok, CTA konsultasi dengan publicId dan pesan otomatis. Jika stok tidak sinkron, tampilkan waktu update dan 'konfirmasi ketersediaan'; jangan mengklaim real-time. Draft tidak ikut build. Jangan jadikan katalog manual sebagai sumber kedua untuk transaksi; KainOps sumber aktual. Gunakan file foto optimized WebP/JPEG, hapus metadata lokasi jika diperlukan.

## Deploy dan QR
Rekomendasi starter statis: Cloudflare Pages Direct Upload untuk folder `website/`, atau Cloudflare Workers Static Assets sesuai arahan platform terbaru. Pilih domain permanen yang dikontrol owner. Subdomain gratis cukup untuk mulai; domain pribadi berbiaya. Set `productionUrl` ke origin HTTPS aktual, build ulang supaya canonical, og:image dan sitemap benar. Pastikan HTTPS, buka pada jaringan seluler, uji semua link. Setelah verifikasi baru jalankan `python tools/generate_qr.py --verified-production`; QR statis tidak perlu subscription. Uji scan PNG, SVG dan hasil cetak ukuran nyata, termasuk quiet zone 4 modul; jangan menaruh logo di atas QR. Gunakan satu QR multilink pada X-banner, kartu nama, display multilink; QRIS merchant berbeda dan tidak digenerate dari website.

## Gate dan deliverables
P0 website lokal + verifikasi link + deploy approval + QA; P0 KainOps harga/discount/inventory/checkout/backup; P1 katalog ekspor, price tag generator, audit lanjutan; P2 analytics/publikasi otomatis setelah stabil. Berikan source, commit, build log, test log, screenshot 390/1440, URL production aktual, QR hasil scan, daftar perubahan/rollback, blocker, dan langkah owner. Jangan menganggap hasil unit test modul referensi sebagai bukti seluruh sistem telah aman.
