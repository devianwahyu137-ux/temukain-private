# KainOps V3 — Spesifikasi perubahan dan migrasi

## Source yang diperiksa
Starter yang tersedia `/mnt/data/kainops/index.html`, README, MASTER_PROMPT. Satu HTML JS/CSS, `localStorage` key `kainops.v1`, `groups`, `initial`, `getItem`, `pos`, `posTotal`, `submit`, `quote`, `vouchers`, `settings`, `validateBackup`, `csv`. Stok dan penjualan disimpan di browser; tidak memiliki auth/backend/sinkronisasi. README menyebut pembelian belum atomik, refund/void dan ledger produksi belum lengkap. Repo yang telah dikembangkan owner tidak tersedia di sini; agent harus inspect aktual. Jangan expose starter sebagai website publik. Modul `pricing-v3.mjs` adalah referensi domain logic murni, bukan patch siap produksi.

## Keputusan harga final (harga satuan, IDR)
| Prefix | Stok opening | HPP/unit | V3 | Kandidat bundling |
|---|---:|---:|---:|---|
| BR | 13 | 75000 | 120000 | ya, setelah penandaan |
| BP | 16 | 80000 | 120000 | ya, setelah penandaan |
| BX | 10 | 95000 | 120000 | tidak pada tahap awal |
| LG | 19 | 75000 | 110000 | tidak |
| H | 6 | 60000 | 80000 | tidak |
| K | 3 | 55000 | 80000 | tidak |
| BM | 3 | 45000 | 70000 | tidak |
| BE | 3 | 40000 | 60000 | tidak; beri penanda hemat |

Opening referensi 73 unit, HPP 5.410.000, potensi omzet 7.880.000, laba kotor 2.470.000 (31,35%), tanpa promo atau biaya. 73 adalah saldo awal yang dibahas, bukan klaim stok live; lima penjualan historis sebelumnya tidak dikurangi ulang. Jangan buat transaksi contoh sebagai aktual. Stok tambahan wajib mengikuti opname dan landed cost sesungguhnya.

## Data model dan migrasi P0
Pertahankan SKU unik dan kategori HPP internal. Tambah `pricingGroup`, `priceIdr`, `bundleEligible` (default false), `economyEligible`, `priceVersion`, `effectiveAt`, `priceHistory`, `promoId`, `promotionSnapshot`, `discountIdr`, `unitNet`, `hppSnapshot`, `approvedBy`, `changedAt` menurut stack aktual. Semua integer. Map kategori publik Batik Katun (BR/BP/BX), Lurik (LG), Kemeja (H/K), Baju (BM), Hemat (BE). Jangan map hanya berdasarkan nama produk ambigu. Tambah kelompok baru hanya setelah klasifikasi owner. Validasi HPP termasuk biaya pengadaan teralokasi.

Backup sebelum migrasi, termasuk export JSON/DB, salinan file, jumlah stok/status, nilai persediaan, saldo, DP, histori transaksi. Dry-run per SKU: harga lama, minimum lama, harga baru, margin, status, kandidat promo. Khusus BX, floor lama 130k melampaui harga V3 120k; selaraskan floor dengan harga flat setelah approval. Default konservatif: minimum harga satuan = harga V3, tidak ada diskon manual sampai owner menyetujui floor; bundling merupakan pengecualian eksplisit 115k/unit. Aturan ini adalah usulan implementasi, bukan kebijakan baru yang sudah disahkan. Review SKU HPP >= harga, kategori tidak dikenal, data invalid, Reserved, Defect. Jangan ubah nilai order yang sudah disepakati, sold SKU/snapshot, voucher diterbitkan, atau transaksi lama. Commit atomik untuk Ready setelah approval, catat audit. Migrasi idempoten, rollback ke backup versi sebelum migrasi. Jika starter lokal masih dipakai, uji pada salinan export, jangan mengganti key dengan data seed; jangan reset storage bila migrasi gagal.

## Promo bundle
Dua kain batik bertanda Rp230.000 vs dua satuan Rp240.000; hemat Rp10.000. Hanya SKU Ready, ditandai explicit oleh operator setelah verifikasi. Kandidat awal BR/BP landed HPP <=80.000; BX tidak ikut. Untuk sourcing baru dengan HPP di bawah batas, owner menentukan kategori dan eligibility. Tidak auto-promote seluruh stok hanya karena HPP rendah. Pair harus dua SKU berbeda, eligible, harga 120k, status Ready. Harga per line 115k, diskon 5k, simpan pasangan dan promo snapshot. Satu SKU tidak boleh muncul pada dua pair. Sisa kain ganjil harga reguler. UI tampilkan pasangan eligible, perhitungan sebelum konfirmasi, penolakan dengan alasan. 29 kain maksimal kandidat awal, bukan otomatis 29 aktif. Margin paket: 70–80k (30,4–34,8%) jika HPP tiap kain 75–80k.

Aturan tidak stacking: transaksi dengan bundle tidak menerbitkan voucher baru dan tidak memakai diskon manual tambahan. Jasa-only voucher redemption terpisah, tidak digunakan pada bundle. Voucher hanya untuk pembelian kain harga reguler sesuai kebijakan lama, nominal fleksibel harus diisi dan disetujui saat penerbitan, kode unik, masa berlaku, paraf/operator, satu kali, tidak diuangkan, biaya jahit tetap sesuai quote. Jangan menerbitkan nominal otomatis yang belum disetujui; legacy voucher tetap sesuai ketentuan yang dijanjikan. Voucher baru hanya jika margin/biaya jasa memungkinkan; validasi kedaluwarsa, status, referensi pembelian, dan idempotency redemption.

## Checkout, order, dan finance
Server-side validasi harga terbaru dan status SKU, lock stok, idempotency key, transaksi DB atomik (atau mode satu perangkat lokal yang jelas keterbatasannya). Simpan snapshot HPP, diskon, net, channel CFD/workshop/IG/WA, waktu Asia/Jakarta. Kas/revenue bukan nilai stok opening. QRIS verifikasi aplikasi merchant; tidak mengklaim integrasi otomatis. Retur/void via reversal/audit sesuai kebijakan; refund bundle satu line perlu hitung ulang alokasi diskon dan persetujuan operator, bukan hapus transaksi. Hindari negative stock, double-submit, diskon negatif, pecahan rupiah. Uji cash tender/change dan settlement.

Tailoring: gratis konsultasi bukan gratis jahit. Tarif/biaya/kuota belum diketahui, tetap null. Gunakan model/ukuran, kecukupan kain, bahan tambahan, deadline, fitting, biaya workshop. DP kebijakan lama dapat diusulkan 50%, minimum biaya nonrecoverable mengikuti perhitungan lama, jangan memaksa asumsi jika owner belum setujui. Jangan ubah quote/order lama. DP kewajiban sampai pengakuan pendapatan sesuai serah terima; hindari double count. Catat pengeluaran biaya produksi sekali. Reservasi SKU tidak dapat dijual kembali kecuali dilepas sesuai aturan.

## Price Tag Generator P1
Gunakan artwork Batch 3 V3 sebagai referensi desain, bukan redraw logo. Template 21×10,5 cm display harga (6 jenis); A6 portrait 10,5×14,8 cm layanan dan QR; label promo 5×2,5 cm; label SKU lama 3×5 cm. Input pricingGroup/SKU, judul, harga, unit, syarat, status promo, effective date. Default ambil nilai approved dari pricing service. Preview dan export PNG/PDF exact size, logo asli, margin aman, tanpa harga coret fiktif. QRIS merchant asset manual, QR multilink hanya file asli dari production URL. Harga display dan katalog berasal dari sumber harga yang sama. Uji dimensi cetak, export tidak clipping, warna, dan text wrapping. Jangan membuat generator menjadi syarat blocking POS P0.

## Katalog export P1
Whitelist publicId, category, title, material, motif, dimensions, priceIdr, bundleEligible, availability, updatedAt, photoUrls yang disetujui publik; ekspor JSON/CSV sanitized dan validate tidak ada HPP/minimum/customer/supplier. Draft, Reserved, Sold, Defect tidak diklaim ready; gunakan status yang sesuai. Tidak buka database private melalui API publik. Preview sebelum publish. Gunakan harga V3, jangan hardcode di UI apabila pricing service tersedia.

## Kriteria penerimaan
- 73 opening fixture: HPP 5.410.000, harga 7.880.000, laba 2.470.000. Tes fixture bukan migrasi data riil.
- BR 75k + BP 80k bundle: bayar 230k, HPP 155k, gross 75k. Tidak bertanda ditolak. Premium 95k ditolak. Duplicate pair, duplicate SKU, Sold/Reserved ditolak. Dua reguler tanpa bundle 240k; tiga kain eligible dengan satu pair 350k. Bundle + voucher ditolak. Test floor lama BX. Test migration idempotent, backup/restore, historical snapshots unchanged.
- POS pada dua tab/perangkat sesuai arsitektur aktual; concurrency, retry, double-click, offline/reconnect, kas & QRIS, permission role. Jika mode lokal single device, blokir asumsi multiuser dan informasikan keterbatasan. Order DP parsial, pembatalan, refund, reservation, voucher expiry dan redemption idempotent. Test tidak membocorkan private data melalui public export.
- Jalankan lint/typecheck/unit/integration/E2E dan dokumentasikan hasil nyata. Referensi `pricing-v3.test.mjs` mencakup sebagian pure logic, tidak mencakup DB, ledger, auth, voucher issuing, atau migrasi aktual. Jangan declare P0 production-ready sebelum test aktual dan approval.
