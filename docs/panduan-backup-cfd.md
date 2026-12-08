# Panduan Backup & Pemulihan Data CFD — Temu Kain

## 1. Sebelum Berangkat ke CFD (Sabtu Malam / Minggu Pagi)
1. Pastikan aplikasi berada pada **Mode Produksi** (badge hijau di header atas), bukan Mode Demo.
2. Buka **Pengaturan → Backup & Restore JSON**.
3. Klik **Unduh Backup JSON** (`temukain-backup-production-YYYY-MM-DD.json`).
4. Simpan salinan file tersebut ke **Google Drive / WhatsApp ke nomor Owner / flashdisk** sebagai titik pemulihan sebelum sesi CFD.
5. Siapkan **buku nota manual & daftar stok siap** sebagai cadangan bila baterai habis atau perangkat bermasalah.

## 2. Setelah Sesi CFD Selesai (Minggu Siang)
1. Tutup sesi **Live CFD** dan lakukan pencocokan kas fisik di **Keuangan**.
2. Buka **Pengaturan → Unduh Backup JSON** dan simpan file terbaru pasca-CFD ke penyimpanan eksternal.
3. Jangan pernah menekan reset data atau menghapus cache browser sebelum file backup terbaru tersimpan aman.

## 3. Prosedur Pemulihan Jika Perangkat Bermasalah
1. Buka aplikasi di perangkat pengganti pada browser yang sama-sama mendukung penyimpanan lokal.
2. Pastikan mode aktif adalah **Mode Produksi** (Pengaturan → Isolasi Lingkungan Data → Mode Produksi).
3. Klik **Pilih File JSON (Dry-run)** dan pilih file backup produksi terakhir.
4. Periksa ringkasan jumlah SKU, penjualan, pesanan, pengeluaran, dan pelanggan pada hasil dry-run.
5. Jika valid dan sesuai, klik **Terapkan Data Import**, lalu cocokan ulang transaksi manual terakhir (jika ada) dari nota kertas.
