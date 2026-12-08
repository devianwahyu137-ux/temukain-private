# Release gate — Temu Kain public & private

## P0 — public sebelum QR/cetak
- [ ] Owner verifikasi WA melalui chat percobaan dari perangkat lain. Ubah whatsappVerified=true hanya setelah berhasil. Jika gagal, tetap Instagram DM.
- [ ] Isi URL Facebook/TikTok dari profil asli; cek bukan profil orang lain. Pin Maps diverifikasi oleh owner. Tidak ada link kosong.
- [ ] Tentukan production URL permanen. Jangan membuat QR dari preview URL atau localhost.
- [ ] Build, preview browser 320/390/768/1440, keyboard, focus, zoom 200%, tidak horizontal overflow, gambar termuat, kontras, CTA, internal link, 404.
- [ ] Uji event sebelum dan sesudah waktu akhir WIB; cek jadwal CFD aktual.
- [ ] Uji katalog enam kategori, harga, ketentuan bundle, konsultasi gratis bukan biaya jahit gratis.
- [ ] Periksa metadata canonical, OG absolute HTTPS, share preview, sitemap, robots. Cek tidak ada PII, data internal, source handoff atau endpoint private pada folder deploy.
- [ ] Deploy dengan approval; tes dari jaringan seluler dan perangkat berbeda. Periksa security headers dan HTTPS.
- [ ] Generate QR PNG/SVG hanya setelah URL terverifikasi; uji scan kedua file dan ukuran fisik cetak.
- [ ] Masukkan QR ke kartu nama, X-banner, display multilink; QRIS terpisah. Jangan cetak kotak placeholder.

## P0 — KainOps sebelum CFD
- [ ] Backup dan restore test; hitung Ready/Reserved/Sold/Defect, HPP, kas, DP, order sebelum dan setelah migrasi.
- [ ] Dry-run perubahan harga, floor, histori; review SKU baru dan reserved. Owner approval.
- [ ] Test checkout satu barang, beberapa barang, bundle eligible, bundle tidak eligible, voucher stacking, barang sold, pembayaran cash/QRIS.
- [ ] Verifikasi transaksi di aplikasi merchant, struk, uang kembalian, daily close dan backup. Tidak ada double count.
- [ ] Test order jahit, DP, stok reserved, tarif dan biaya null, kuota, pelunasan, pembatalan.
- [ ] Jika sistem belum siap, gunakan nota manual dan stock opname; jangan deploy starter tanpa auth ke internet.

## Rilis
Rekam tanggal, versi/commit, hasil tiap tes (PASS/FAIL/BLOCKED/NOT RUN), URL, owner approval, rollback, dan issue yang tersisa. Jangan memberi status 'selesai' pada pekerjaan yang belum diverifikasi.
