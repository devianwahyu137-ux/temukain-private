# Temu Kain V4 — Catatan Progres

## Task: V4-000 — Simpan Aturan Tetap V4
- **Tanggal**: 2026-12-08
- **Perubahan & path file**:
  - Menyimpan dokumen aturan permanen di [TEMU_KAIN_V4_RULES.md](../TEMU_KAIN_V4_RULES.md)
  - Membuat log progres [docs/v4-progress.md](./v4-progress.md)
- **Migration / config**: Tidak ada perubahan kode aplikasi, skema DB, atau konfigurasi.
- **Perintah & hasil test**:
  - `git status -s`: PASS (hanya memeriksa status kerja; tidak ada perubahan user yang ditimpa).
  - Test/lint/build aplikasi: NOT RUN (tidak ada perubahan kode aplikasi pada task ini).
- **Blocker / Risiko**: Tidak ada. Belum dilakukan perubahan branding/aturan V4 pada kode aplikasi; menunggu instruksi task berikutnya.
- **Status**: PASS

## Task: V4-01 — Audit Repository & Baseline (P0)
- **Tanggal**: 2026-12-08
- **Perubahan & path file**:
  - Membuat laporan audit & baseline di [docs/v4-baseline.md](./v4-baseline.md)
  - Memperbarui catatan progres di [docs/v4-progress.md](./v4-progress.md)
  - Tidak ada perubahan pada source aplikasi (`src/`) maupun data pengguna.
- **Migration / config**: Tidak ada.
- **Perintah & hasil test**:
  - `npm test` (`vitest run`): PASS (2 files, 7/7 tests)
  - `npm run typecheck` (`tsc --noEmit`): PASS (0 errors)
  - `npm run lint` (`eslint`): PASS (0 errors)
  - `npm run build` (`next build`): PASS (route `/` 34.7 kB)
  - Uji Supabase live & perangkat fisik iOS/Android: NOT RUN (belum ada `.env.local` aktif dan perangkat fisik)
- **Blocker / Risiko**:
  - Role selector di `AppShell.tsx` masih UI-only; penyimpanan masih `localStorage` (`kainops.v2`) tanpa isolasi demo vs produksi.
  - Logo asli Batch 3 (`logo.png`) tidak ditemukan di repo.
- **Status**: PASS

## Task: V4-02 — Rebranding Temu Kain (P0)
- **Tanggal**: 2026-12-08
- **Perubahan & path file**:
  - Design token palet V4 (`#293E35`, `#F3EBDD`, `#79563D`, `#B79A67`) & metadata/manifest: [src/app/globals.css](../src/app/globals.css), [src/app/layout.tsx](../src/app/layout.tsx), [src/app/manifest.ts](../src/app/manifest.ts), serta seluruh komponen di `src/components/`.
  - Identitas tampil `Temu Kain — Sistem Pengelolaan Usaha` & wordmark sementara (tanpa redraw logo): [src/components/AppShell.tsx](../src/components/AppShell.tsx), [src/components/modules/PlaybookModule.tsx](../src/components/modules/PlaybookModule.tsx), [src/components/modules/SettingsModule.tsx](../src/components/modules/SettingsModule.tsx).
  - Default profil terkonfirmasi (hanya mengisi field yang masih kosong saat hydration, tidak menimpa data lama): [src/lib/domain/types.ts](../src/lib/domain/types.ts), [src/lib/domain/seed.ts](../src/lib/domain/seed.ts), [src/lib/store.tsx](../src/lib/store.tsx), [src/lib/domain/core.test.ts](../src/lib/domain/core.test.ts).
  - Storage key `kainops.v2` dan `package.json` dipertahankan demi kompatibilitas data lama.
- **Migration / config**: Tidak ada migrasi DB; backfill non-destruktif untuk `businessName`, `address`, `waNumber`, `instagramHandle` bila kosong.
- **Perintah & hasil test**:
  - `grep -rn "KainOps" src/`: PASS (hanya tersisa label format backup legacy `'KainOps v2'` di `SettingsModule.tsx` dan nama deskripsi test).
  - `npm test` (`vitest run`): PASS (2 files, 7/7 tests)
  - `npm run typecheck`: PASS (0 errors)
  - `npm run lint`: PASS (0 errors)
  - `npm run build`: PASS (`/manifest.webmanifest` & `/` ter-build)
  - Uji browser visual setelah rebrand: NOT RUN pada task ini.
- **Blocker / Risiko**: File logo asli Batch 3 (`logo.png`) masih belum tersedia dari owner; saat ini memakai wordmark teks sementara.
- **Status**: PASS

## Task: V4-03 — Isolasi Demo, Backup, dan Restore (P0)
- **Tanggal**: 2026-12-08
- **Perubahan & path file**:
  - Pemisahan tegas storage `demo` (`kainops.v2`, seed 73 SKU) vs `production` (`temukain.prod.v1`, kosong tanpa salinan transaksi demo): [src/lib/store.tsx](../src/lib/store.tsx), [src/components/AppShell.tsx](../src/components/AppShell.tsx).
  - Envelope backup berversi (`schemaVersion: 2`, `environment`, `exportedAt`, `counts`, tanpa credential) dan validasi ketat (duplikat SKU, referensi SKU penjualan/pesanan, tolak backup demo ke produksi): [src/lib/domain/backup.ts](../src/lib/domain/backup.ts).
  - UI switcher lingkungan data, dry-run preview, serta pembatasan `Reset Seed Demo` hanya di `dataMode === 'demo' && role === 'owner'` dengan konfirmasi `"RESET DEMO"`: [src/components/modules/SettingsModule.tsx](../src/components/modules/SettingsModule.tsx).
  - Panduan backup sebelum/sesudah CFD & pemulihan perangkat: [docs/panduan-backup-cfd.md](./panduan-backup-cfd.md).
  - Test round-trip & penolakan file rusak/demo-to-prod: [src/lib/domain/backup.test.ts](../src/lib/domain/backup.test.ts).
- **Migration / config**: Key baru `temukain.mode` dan `temukain.prod.v1` terpisah dari `kainops.v2`.
- **Perintah & hasil test**:
  - `npm test` (`vitest run`): PASS (3 files, 9/9 tests; `backup.test.ts` 2/2)
  - `npm run typecheck`: PASS (0 errors)
  - `npm run lint`: PASS (0 errors)
  - `npm run build`: PASS (6/6 static pages)
  - Uji restore antar-perangkat & koneksi Supabase production: NOT RUN (belum ada Supabase aktif; ditandai `BELUM SINKRON CLOUD`).
- **Blocker / Risiko**: Mode Produksi saat ini masih penyimpanan browser 1 perangkat (`localStorage`); belum siap untuk multi-device sync tanpa backend/auth (Task 04).
- **Status**: PASS (untuk isolasi lokal & backup/restore; **belum siap production multi-device**)

## Task: V4-04 — Akses Pengguna dan Keputusan Multi-Device (P0)
- **Tanggal**: 2026-12-08
- **Perubahan & path file**:
  - Matriks permission eksplisit (`owner`, `ibu`, `kasir`) terpisah dari `ViewMode` (`pengelola` vs `sederhana`): [src/lib/domain/permissions.ts](../src/lib/domain/permissions.ts), [src/lib/domain/types.ts](../src/lib/domain/types.ts).
  - Kontrak `StorageAdapter` (`local_single_device`, `supportsMultiDevice: false`): [src/lib/storage/adapter.ts](../src/lib/storage/adapter.ts), [src/lib/store.tsx](../src/lib/store.tsx).
  - Penegakan `can(permission)` & pelabelan jujur *"Simulasi Peran (Lokal, bukan auth server)"*: [src/components/AppShell.tsx](../src/components/AppShell.tsx), [src/app/page.tsx](../src/app/page.tsx), [src/components/modules/DashboardModule.tsx](../src/components/modules/DashboardModule.tsx), [src/components/modules/InventoryModule.tsx](../src/components/modules/InventoryModule.tsx), [src/components/modules/PosModule.tsx](../src/components/modules/PosModule.tsx), [src/components/modules/VouchersModule.tsx](../src/components/modules/VouchersModule.tsx), [src/components/modules/SettingsModule.tsx](../src/components/modules/SettingsModule.tsx).
  - Dokumen keputusan arsitektur single-device vs shared DB (Supabase Free Tier + Vercel Hobby/CF Pages): [docs/keputusan-arsitektur-multi-device.md](./keputusan-arsitektur-multi-device.md).
  - Unit test permission matrix: [src/lib/domain/permissions.test.ts](../src/lib/domain/permissions.test.ts).
- **Migration / config**: Tidak ada migrasi cloud atau aktivasi billing; key `temukain.viewMode` ditambahkan untuk preferensi tampilan UI.
- **Perintah & hasil test**:
  - `npm test` (`vitest run`): PASS (4 files, 11/11 tests; `permissions.test.ts` 2/2)
  - `npm run typecheck`: PASS (0 errors)
  - `npm run lint`: PASS (0 errors)
  - `npm run build`: PASS (6/6 static pages)
  - Test akses API/URL server-side: NOT RUN (aplikasi masih local-only; belum ada API server/Supabase aktif).
- **Blocker / Risiko**: Belum ada autentikasi server nyata; operasional lokal wajib dibatasi 1 perangkat resmi dengan backup JSON berkala.
- **Status**: PASS

## Task: V4-05 — Pengaturan Bisnis dan Kebijakan Pencatatan (P0)
- **Tanggal**: 2026-12-08
- **Perubahan & path file**:
  - Menambahkan `accountingScope` (`temu_kain` default vs `gabungan_opsional`) dan `openingBank` (nullable) ke [src/lib/domain/types.ts](../src/lib/domain/types.ts), [src/lib/domain/seed.ts](../src/lib/domain/seed.ts), dan [src/lib/domain/finance.ts](../src/lib/domain/finance.ts).
  - Membuat validator pengaturan [src/lib/domain/settings.ts](../src/lib/domain/settings.ts) yang membedakan input kosong (`null`) dari nol terkonfirmasi (`0`) serta menolak nilai negatif, pecahan, atau persentase > 100%.
  - Merapikan [src/components/modules/SettingsModule.tsx](../src/components/modules/SettingsModule.tsx) menjadi 8 bagian berbahasa Indonesia dengan badge status konfirmasi (`Belum diisi (null)` vs `Terkonfirmasi (0)` vs `Terkonfirmasi`).
  - Mendokumentasikan kebijakan yang belum ditetapkan owner di [docs/keputusan-kebijakan-pencatatan.md](./keputusan-kebijakan-pencatatan.md).
  - Menambahkan unit test pengaturan di [src/lib/domain/settings.test.ts](../src/lib/domain/settings.test.ts).
- **Migration / config**: Field opsional baru pada `Settings` (`accountingScope`, `openingBank`); kompatibel dengan data `localStorage` lama.
- **Perintah & hasil test**:
  - `npm test` (`vitest run`): PASS (5 files, 14/14 tests; `settings.test.ts` 3/3)
  - `npm run typecheck`: PASS (0 errors)
  - `npm run lint`: PASS (0 errors)
  - `npm run build`: PASS (6/6 static pages)
- **Blocker / Risiko**: Nilai kas awal, plafon sourcing, kuota, dan tarif jahit masih `null` menunggu konfirmasi owner/ibu.
- **Status**: PASS

## Task: V4-06 — Mobile Shell dan Bahasa Sederhana (P0)
- **Tanggal**: 2026-12-08
- **Perubahan & path file**:
  - Membuat kamus label terpusat Bahasa Indonesia sederhana (enum internal tetap): [src/lib/domain/labels.ts](../src/lib/domain/labels.ts).
  - Menetapkan ukuran teks dasar `16px`, target tombol/input `min-h-[48px]`, dan navigasi mobile `Beranda / Kasir / Stok / Jahit / Lainnya`: [src/app/globals.css](../src/app/globals.css), [src/components/ui.tsx](../src/components/ui.tsx), [src/components/AppShell.tsx](../src/components/AppShell.tsx).
  - Menerapkan label status terpusat (`Tersedia`, `Dipesan`, `Terjual`, `Cacat`) di [src/components/modules/InventoryModule.tsx](../src/components/modules/InventoryModule.tsx) & [src/components/modules/DashboardModule.tsx](../src/components/modules/DashboardModule.tsx).
- **Migration / config**: Tidak ada.
- **Perintah & hasil test**:
  - `npm test` (`vitest run`): PASS (5 files, 14/14 tests)
  - `npm run typecheck`: PASS (0 errors)
  - `npm run lint`: PASS (0 errors)
  - `npm run build`: PASS (6/6 static pages)
  - Browser QA (`http://localhost:3100`): PASS — 0 overflow di `320x568` (320/320), `360x800` (360/360), `390x844` (390/390), `430x932` (430/430), dan desktop (1920/1920); navigasi semua modul berjalan; `Mode Sederhana / Ibu` dan pembatasan HPP role `Kasir` terverifikasi; 0 error aplikasi.
  - Uji perangkat fisik Safari iOS / Chrome Android: NOT RUN (hanya emulasi browser desktop).
- **Blocker / Risiko**: Tidak ada blocker; uji perangkat fisik asli disarankan sebelum CFD.
- **Status**: PASS

## Task: V4-07 — Stok Barang dan Identitas Produk (P0)
- **Tanggal**: 2026-12-08
- **Perubahan & path file**:
  - Menambahkan field `color`, `material`, `photoDataUrl` (validasi JPEG/PNG/WebP, tanpa mengubah `hpp` saat edit detail), transisi status ketat (`Ready`/`Reserved`/`Sold`/`Defect`), serta `recordPhysicalStockCheck` (opname fisik): [src/lib/domain/types.ts](../src/lib/domain/types.ts), [src/lib/domain/inventory.ts](../src/lib/domain/inventory.ts).
  - Memperbarui [src/components/modules/InventoryModule.tsx](../src/components/modules/InventoryModule.tsx) dengan pencarian kode/nama/motif/warna, panel Detail & Edit + upload foto lokal (maks 350 KB) + riwayat mutasi per SKU, pemeriksaan stok fisik (opname), penanda bundle manual, serta kartu mobile dengan placeholder foto kosong yang wajar.
  - Menambahkan unit test di [src/lib/domain/inventory.test.ts](../src/lib/domain/inventory.test.ts).
- **Migration / config**: Field opsional baru pada `InventoryItem` (`color`, `material`, `photoDataUrl`); kompatibel dengan data `localStorage` lama dan tidak diekspor ke katalog publik (`exportSanitizedPublicCatalog`).
- **Perintah & hasil test**:
  - `npm test` (`vitest run`): PASS (6 files, 16/16 tests; `inventory.test.ts` 2/2)
  - `npm run typecheck`: PASS (0 errors)
  - `npm run lint`: PASS (0 errors)
  - `npm run build`: PASS (6/6 static pages)
  - Uji browser interaksi upload foto/opname: NOT RUN pada task ini.
- **Blocker / Risiko**: Foto lokal disimpan sebagai Data URL di `localStorage` (dibatasi <= 350 KB/item); jika jumlah foto banyak, kuota `localStorage` browser (~5 MB) perlu diperhatikan hingga storage backend aktif.
- **Status**: PASS

## Task: V4-08 — Pricing Engine, Migrasi Harga V3 dan Kalkulator (P0)
- **Tanggal**: 2026-12-08
- **Perubahan & path file**:
  - Memusatkan preset V3 (`V3_CALCULATOR_PRESETS`, default Batik Rp120.000 / modal Rp75.000), `landedHpp` (modal + ongkir), margin, markup, kontribusi, BEP, harga supplier maksimal, serta penanganan pembagi nol/rugi kotor di [src/lib/domain/calculator.ts](../src/lib/domain/calculator.ts) & [src/components/modules/CalculatorModule.tsx](../src/components/modules/CalculatorModule.tsx).
  - Menambahkan ringkasan before/after pada pratinjau migrasi V3 di [src/components/modules/SettingsModule.tsx](../src/components/modules/SettingsModule.tsx).
  - Memperluas test acceptance V3 (73 fixture, multi-pasangan 460k, ganjil 350k, SKU sama, floor 120k, anti-stacking, harga lama utuh) di [src/lib/domain/v3.test.ts](../src/lib/domain/v3.test.ts) dan [src/lib/domain/calculator.test.ts](../src/lib/domain/calculator.test.ts).
- **Migration / config**: Tidak ada perubahan skema; migrasi V3 tetap membutuhkan backup & persetujuan owner di Pengaturan.
- **Perintah & hasil test**:
  - `npm test` (`vitest run`): PASS (7 files, 18/18 tests; `v3.test.ts` 3/3, `calculator.test.ts` 2/2)
  - `npm run typecheck`: PASS (0 errors)
  - `npm run lint`: PASS (0 errors)
  - `npm run build`: PASS (6/6 static pages)
- **Blocker / Risiko**: Tidak ada blocker; pastikan unduh backup JSON sebelum menjalankan migrasi V3 pada data nyata.
- **Status**: PASS

## Task: V4-09 — Kasir Mobile dan Transaksi Penjualan (P0)
- **Tanggal**: 2026-12-08
- **Perubahan & path file**:
  - Mewajibkan pilihan eksplisit `exactCash` atau nominal `cashTendered >= total` pada pembayaran Tunai (tidak lagi menganggap input kosong sebagai uang pas), rujukan wajib pada QRIS & Transfer, serta tautan `cfdSessionId` pada `Sale`: [src/lib/domain/pos.ts](../src/lib/domain/pos.ts), [src/lib/domain/types.ts](../src/lib/domain/types.ts).
  - Merancang ulang [src/components/modules/PosModule.tsx](../src/components/modules/PosModule.tsx) menjadi alur 3 langkah mobile-first (`1. Pilih Barang → 2. Periksa & Bayar → 3. Selesai`) dengan pencarian kode/motif/nama/warna/ukuran, tampilan foto & tanda `Bisa Dipaketkan`, tombol eksplisit `Pilih Uang Pas`, status QRIS/Transfer `Menunggu Verifikasi Merchant` vs `Terverifikasi`, proteksi double-submit, dan tombol `Lihat Nota` pada riwayat penjualan.
  - Menambahkan [src/lib/domain/pos.test.ts](../src/lib/domain/pos.test.ts) dan memperbarui test terkait (`core.test.ts`, `v3.test.ts`, `backup.test.ts`, `settings.test.ts`, `inventory.test.ts`) agar eksplisit menyertakan `exactCash: true`.
- **Migration / config**: Field opsional `cfdSessionId` pada `Sale`; kompatibel dengan data lama.
- **Perintah & hasil test**:
  - `npm test` (`vitest run`): PASS (8 files, 20/20 tests; `pos.test.ts` 2/2)
  - `npm run typecheck`: PASS (0 errors)
  - `npm run lint`: PASS (0 errors)
  - `npm run build`: PASS (6/6 static pages)
  - Uji interaksi browser alur 3 langkah baru: NOT RUN pada task ini.
- **Blocker / Risiko**: Mode lokal saat ini berjalan di 1 perangkat resmi (`supportsMultiDevice: false`); transaksi lintas perangkat tidak disinkronkan.
- **Status**: PASS

## Task: V4-10 — Retur, Pembatalan dan Koreksi Transaksi (P0)
- **Tanggal**: 2026-12-08
- **Perubahan & path file**:
  - Menambahkan `SaleReturnLine`, `SaleReturnRecord`, `PartialRefund`, `returnedSkus`, dan `refundedAmount` pada [src/lib/domain/types.ts](../src/lib/domain/types.ts).
  - Mengimplementasikan `processSaleReturnOrVoid` (retur penuh/sebagian idempoten, kondisi `layak_jual` → `Ready` vs `cacat` → `Defect`, alokasi refund neto historis Rp115.000 pada bundle, eskalasi voucher terpakai, serta tanpa hapus histori) di [src/lib/domain/pos.ts](../src/lib/domain/pos.ts).
  - Memperbarui perhitungan `posRevenue` dan `posCogs` pada [src/lib/domain/finance.ts](../src/lib/domain/finance.ts) agar konsisten saat `PartialRefund`.
  - Menambahkan panel Retur / Void per item & kondisi barang di [src/components/modules/PosModule.tsx](../src/components/modules/PosModule.tsx).
  - Menambahkan unit test retur penuh/sebagian, double refund, barang cacat, dan eskalasi voucher di [src/lib/domain/returns.test.ts](../src/lib/domain/returns.test.ts).
- **Migration / config**: Field opsional baru pada `Sale` (`refundedAmount`, `returnedSkus`, `returns`); kompatibel dengan data lama.
- **Perintah & hasil test**:
  - `npm test` (`vitest run`): PASS (9 files, 22/22 tests; `returns.test.ts` 2/2)
  - `npm run typecheck`: PASS (0 errors)
  - `npm run lint`: PASS (0 errors)
  - `npm run build`: PASS (6/6 static pages)
  - Uji interaksi browser panel Retur / Void: NOT RUN pada task ini.
- **Blocker / Risiko**: Retur sebagian pada bundle menggunakan alokasi neto historis (Rp115.000/kain); bila owner ingin kebijakan repricing sisa paket, perlu konfirmasi manual.
- **Status**: PASS

## Task: V4-11 — Buku Kas, QRIS, dan Tutup Kas (P0)
- **Tanggal**: 2026-12-08
- **Perubahan & path file**:
  - Menambahkan `settleQris` (pencairan QRIS ke Bank + catat biaya MDR terpisah tanpa menggandakan omzet), `recordStockPurchasePayment` (pembelian stok menambah aset/kas keluar, bukan beban operasional/HPP), dan `closeCashSession` (tutup kas harian/sesi dengan validasi `openingCash !== null`, saldo ekspektasi, aktual, selisih, dan audit log) di [src/lib/domain/finance.ts](../src/lib/domain/finance.ts).
  - Memperbarui [src/components/modules/FinanceModule.tsx](../src/components/modules/FinanceModule.tsx) dengan kartu sederhana (`Uang Tunai`, `Uang di Bank`, `QRIS Belum Cair`, `Uang Muka Pelanggan`), banner status kas awal `null`, form `Cairkan QRIS ke Bank`, dan form `Tutup Kas Harian / Sesi`.
  - Menambahkan unit test komprehensif di [src/lib/domain/finance.test.ts](../src/lib/domain/finance.test.ts).
- **Migration / config**: Tidak ada perubahan skema; memakai `cashClosings`, `ledger`, dan `expenses` yang sudah ada.
- **Perintah & hasil test**:
  - `npm test` (`vitest run`): PASS (10 files, 24/24 tests; `finance.test.ts` 2/2)
  - `npm run typecheck`: PASS (0 errors)
  - `npm run lint`: PASS (0 errors)
  - `npm run build`: PASS (6/6 static pages)
  - Uji interaksi browser untuk form Cairkan QRIS / Tutup Kas: NOT RUN pada task ini.
- **Blocker / Risiko**: Jika kas awal tunai masih `null`, Tutup Kas sengaja dinonaktifkan sampai kas awal dikonfirmasi di Pengaturan.
- **Status**: PASS

## Task: V4-12 — Pesanan Jahit, Penawaran, DP dan Reservasi (P0)
- **Tanggal**: 2026-12-08
- **Perubahan & path file**:
  - Menambahkan status `'Draft'` (`createTailoringDraft`) untuk konsultasi tanpa tarif/kuota/reservasi stok, mewajibkan `fabricCheckedByIbu`, `customerApproved`, `dueDate`, serta kuota/tarif/biaya terkonfirmasi untuk pesanan final, dan mencegah pelepasan kain yang sudah dipotong (`fabricAlreadyCut`) di [src/lib/domain/types.ts](../src/lib/domain/types.ts), [src/lib/domain/tailoring.ts](../src/lib/domain/tailoring.ts), dan [src/lib/domain/finance.ts](../src/lib/domain/finance.ts).
  - Memperbarui [src/components/modules/OrdersModule.tsx](../src/components/modules/OrdersModule.tsx) dengan tombol `Simpan Konsultasi / Draft`, checklist konfirmasi Ibu & pelanggan, dialog pembatalan berdasar kondisi potong kain, serta kartu `Bukti Pesanan` sederhana tanpa HPP.
  - Menambahkan [src/lib/domain/tailoring.test.ts](../src/lib/domain/tailoring.test.ts) dan memperbarui fixture `fabricCheckedByIbu: true` di test terkait (`core.test.ts`, `returns.test.ts`, `finance.test.ts`).
- **Migration / config**: Status `'Draft'` dan field opsional `customerApproved` pada `TailoringOrder`; kompatibel dengan data lama.
- **Perintah & hasil test**:
  - `npm test` (`vitest run`): PASS (11 files, 26/26 tests; `tailoring.test.ts` 2/2)
  - `npm run typecheck`: PASS (0 errors)
  - `npm run lint`: PASS (0 errors)
  - `npm run build`: PASS (6/6 static pages)
  - Uji interaksi browser untuk form Draft / Bukti Pesanan: NOT RUN pada task ini.
- **Blocker / Risiko**: Pesanan jahit final tetap diblokir sampai tarif model, estimasi biaya produksi, dan kuota mingguan dikonfirmasi oleh owner/ibu di Pengaturan.
- **Status**: PASS

## Task: V4-13 — Antrean Jahit, Ukuran dan Status Produksi (P1)
- **Tanggal**: 2026-12-08
- **Perubahan & path file**:
  - Menambahkan status `'Tertunda'` (wajib alasan `statusReason`), `statusHistory`, `assignee`, `measurementDetails`, `modelPhotoDataUrl` (privat maks 350 KB, JPEG/PNG/WebP), serta validasi transisi status (`VALID_NEXT_STATUSES`) di [src/lib/domain/types.ts](../src/lib/domain/types.ts), [src/lib/domain/labels.ts](../src/lib/domain/labels.ts), dan [src/lib/domain/tailoring.ts](../src/lib/domain/tailoring.ts).
  - Memperbarui [src/components/modules/OrdersModule.tsx](../src/components/modules/OrdersModule.tsx) dengan form ukuran dinamis sesuai model (`hem` vs `blus`/`tunik`/`gamis`), muat ukuran lama (dengan konfirmasi ulang), daftar antrean urut tenggat + indikator `Terlambat`, status kapasitas mingguan, tombol aksi mobile, riwayat perubahan status, dan tautan WhatsApp manual (click-to-chat).
  - Menambahkan test transisi status & `statusHistory` di [src/lib/domain/tailoring.test.ts](../src/lib/domain/tailoring.test.ts).
- **Migration / config**: Field opsional baru pada `TailoringOrder` (`assignee`, `measurementDetails`, `modelPhotoDataUrl`, `statusHistory`); kompatibel dengan data lama.
- **Perintah & hasil test**:
  - `npm test` (`vitest run`): PASS (11 files, 27/27 tests; `tailoring.test.ts` 3/3)
  - `npm run typecheck`: PASS (0 errors)
  - `npm run lint`: PASS (0 errors)
  - `npm run build`: PASS (6/6 static pages)
  - Uji interaksi browser form ukuran dinamis & antrean: NOT RUN pada task ini.
- **Blocker / Risiko**: Tidak ada blocker baru; foto model disimpan lokal dan tidak diekspor ke katalog publik.
- **Status**: PASS

## Task: V4-14 — Belanja Stok dan Pemasok (P0/P1)
- **Tanggal**: 2026-12-08
- **Perubahan & path file**:
  - Mengimplementasikan penilaian pemasok 1–5 berbobot (`Skor = Σ(bobot × rating / 5)` tanpa asumsi nilai 4 bila kosong, red flag terpisah), siklus PO (`Draft` / `Ordered` / `Partial` / `Received`), `payPurchaseOrder` idempoten (tidak mengurangi kas sebelum bayar aktual), `receivePurchaseOrder` parsial/penuh idempoten dengan `allocateIntegerCosts` (pembulatan integer tepat): [src/lib/domain/types.ts](../src/lib/domain/types.ts), [src/lib/domain/sourcing.ts](../src/lib/domain/sourcing.ts).
  - Memperbarui [src/components/modules/SourcingModule.tsx](../src/components/modules/SourcingModule.tsx) dan label menu `Belanja Stok & Pemasok` di [src/components/AppShell.tsx](../src/components/AppShell.tsx) (termasuk tampilan Uang Muka Pemasok & plafon `Belum ditetapkan` bila `null`).
  - Menambahkan unit test lengkap di [src/lib/domain/sourcing.test.ts](../src/lib/domain/sourcing.test.ts).
- **Migration / config**: Status `'Partial'` dan array idempotency `paymentKeys` / `receiptKeys` pada `PurchaseOrder`; kompatibel dengan data lama.
- **Perintah & hasil test**:
  - `npm test` (`vitest run`): PASS (12 files, 29/29 tests; `sourcing.test.ts` 2/2)
  - `npm run typecheck`: PASS (0 errors)
  - `npm run lint`: PASS (0 errors)
  - `npm run build`: PASS (6/6 static pages)
  - Uji interaksi browser form PO/QC: NOT RUN pada task ini.
- **Blocker / Risiko**: Plafon belanja (`sourcingBudget`) tetap `null` (`Belum ditetapkan`) sampai diisi owner di Pengaturan.
- **Status**: PASS

## Task: V4-15 — Pantau CFD dan Evaluasi Sesi (P1)
- **Tanggal**: 2026-12-08
- **Perubahan & path file**:
  - Menambahkan `prepTime`, `samplingStartTime`, `samplingEndTime`, `isSamplingMode`, serta `requestedColor` & `requestedSize` pada `CfdObservation` di [src/lib/domain/types.ts](../src/lib/domain/types.ts).
  - Mengimplementasikan `computeCfdSessionSummary` (menautkan transaksi POS berdasarkan `cfdSessionId`, memisahkan biaya CFD aktual dari anggaran perencanaan), peringatan mode sampling, dan `cfdSessionToCsv` di [src/lib/domain/cfd.ts](../src/lib/domain/cfd.ts).
  - Memperbarui [src/components/modules/TrafficModule.tsx](../src/components/modules/TrafficModule.tsx) dengan preset agenda 13 Des 2026 (06.00–10.00 WIB, tanpa auto-buat sesi), tombol besar +1/−1 mobile, catatan alasan tidak membeli + motif/warna/ukuran, riwayat sesi, dan ekspor CSV.
  - Menambahkan unit test di [src/lib/domain/cfd.test.ts](../src/lib/domain/cfd.test.ts).
- **Migration / config**: Field opsional baru pada `CfdSession` & `CfdObservation`; kompatibel dengan data lama.
- **Perintah & hasil test**:
  - `npm test` (`vitest run`): PASS (13 files, 31/31 tests; `cfd.test.ts` 2/2)
  - `npm run typecheck`: PASS (0 errors)
  - `npm run lint`: PASS (0 errors)
  - `npm run build`: PASS (6/6 static pages)
  - Uji interaksi browser counter CFD baru: NOT RUN pada task ini.
- **Blocker / Risiko**: Pembeli unik tetap dicatat manual terpisah dari POS; pastikan memilih channel `CFD` di Kasir saat sesi CFD aktif agar omzet tertaut ke `cfdSessionId`.
- **Status**: PASS

## Task: V4-16 — Pelanggan, Privasi dan WhatsApp (P1)
- **Tanggal**: 2026-12-08
- **Perubahan & path file**:
  - Memisahkan izin komunikasi pesanan (`orderUpdatesConsent`) vs izin promosi/follow-up (`waConsent`) pada [src/lib/domain/types.ts](../src/lib/domain/types.ts).
  - Mengimplementasikan `normalizeIndonesianPhone` (mempertahankan angka nol pada display), deteksi duplikat nomor beda nama (tanpa auto-merge), `getPromoEligibleCustomers`, `buildManualWhatsAppUrl` (click-to-chat tanpa auto-send), dan `exportCustomersCsv` (dibatasi izin `export_customers`, tanpa data ukuran privat) di [src/lib/domain/crm.ts](../src/lib/domain/crm.ts).
  - Memperbarui [src/components/modules/CustomersModule.tsx](../src/components/modules/CustomersModule.tsx) dengan pesan WA yang bisa diedit sebelum kirim, tautan riwayat belanja/jahit pelanggan, opt-out/anonimasi, dan tombol ekspor berizin.
  - Menambahkan unit test di [src/lib/domain/crm.test.ts](../src/lib/domain/crm.test.ts).
- **Migration / config**: Field opsional `orderUpdatesConsent` pada `Customer`; kompatibel dengan data lama.
- **Perintah & hasil test**:
  - `npm test` (`vitest run`): PASS (14 files, 33/33 tests; `crm.test.ts` 2/2)
  - `npm run typecheck`: PASS (0 errors)
  - `npm run lint`: PASS (0 errors)
  - `npm run build`: PASS (6/6 static pages)
  - Uji interaksi browser untuk CRM & click-to-chat: NOT RUN pada task ini.
- **Blocker / Risiko**: Nomor WhatsApp Business (`08813858262`) masih berstatus belum diverifikasi oleh owner.
- **Status**: PASS

## Task: V4-17 — Voucher Jahit dan Perlindungan Promo (P0)
- **Tanggal**: 2026-12-08
- **Perubahan & path file**:
  - Menambahkan kebijakan `voucherEnabled`, `voucherNominal` (nullable), dan `issuedBy` pada [src/lib/domain/types.ts](../src/lib/domain/types.ts), [src/lib/domain/seed.ts](../src/lib/domain/seed.ts), dan [src/lib/domain/pos.ts](../src/lib/domain/pos.ts).
  - Menegakkan validasi tanggal kedaluwarsa berdasarkan zona `Asia/Jakarta` di [src/lib/domain/tailoring.ts](../src/lib/domain/tailoring.ts) (sekali pakai, tolak expired/used/double redemption).
  - Memperbarui [src/components/modules/VouchersModule.tsx](../src/components/modules/VouchersModule.tsx) dengan pencarian kode/barang, filter status (`Aktif`, `Digunakan`, `Kedaluwarsa`, `Dibatalkan`), dan kartu `Bukti Voucher` cetak.
  - Menambahkan unit test di [src/lib/domain/vouchers.test.ts](../src/lib/domain/vouchers.test.ts).
- **Migration / config**: Field opsional baru (`voucherEnabled`, `voucherNominal`, `issuedBy`); voucher lama tidak berubah saat setting diubah.
- **Perintah & hasil test**:
  - `npm test` (`vitest run`): PASS (15 files, 35/35 tests; `vouchers.test.ts` 2/2)
  - `npm run typecheck`: PASS (0 errors)
  - `npm run lint`: PASS (0 errors)
  - `npm run build`: PASS (6/6 static pages)
  - Uji interaksi browser untuk cetak Bukti Voucher: NOT RUN pada task ini.
- **Blocker / Risiko**: Tidak ada blocker; nominal Rp5.000/30 hari adalah preset awal yang dapat disesuaikan owner.
- **Status**: PASS

## Task: V4-18 — Beranda dan Ringkasan Operasional (P1)
- **Tanggal**: 2026-12-08
- **Perubahan & path file**:
  - Menambahkan `countSoldItems` dan `getDailySalesTrend` di [src/lib/domain/finance.ts](../src/lib/domain/finance.ts).
  - Memperbarui [src/components/modules/DashboardModule.tsx](../src/components/modules/DashboardModule.tsx) untuk memisahkan `Mode Sederhana` (Penjualan Hari Ini, Barang Terjual, Stok Tersedia, Pesanan Dekat Tenggat, 4 tombol aksi cepat) vs `Mode Pengelola` (Snapshot Saat Ini terpisah dari Data Transaksi Periode, status konfigurasi yang tidak memblokir kasir, peringatan *Hasil Setelah Biaya Tercatat* bukan laba bersih final, serta grafik tren ringan / empty state jujur).
  - Menambahkan unit test di [src/lib/domain/dashboard.test.ts](../src/lib/domain/dashboard.test.ts).
- **Migration / config**: Tidak ada.
- **Perintah & hasil test**:
  - `npm test` (`vitest run`): PASS (16 files, 37/37 tests; `dashboard.test.ts` 2/2)
  - `npm run typecheck`: PASS (0 errors)
  - `npm run lint`: PASS (0 errors)
  - `npm run build`: PASS (6/6 static pages)
  - Uji tampilan visual Mode Sederhana/Pengelola di browser: NOT RUN pada task ini.
- **Blocker / Risiko**: Tidak ada blocker baru.
- **Status**: PASS

## Task: V4-19 — Reporting Core dan Pusat Laporan (P1)
- **Tanggal**: 2026-12-08
- **Perubahan & path file**:
  - Membuat service query laporan terpusat `generateReport` untuk 9 jenis laporan (`sales`, `inventory`, `finance`, `tailoring`, `sourcing`, `cfd`, `vouchers`, `customers`, `public_catalog`) dengan filter tanggal `Asia/Jakarta` inklusif, snapshot transaksi, penanganan refund/DP/transfer, penandaan snapshot stok, dan kontrol akses peran di [src/lib/domain/reports.ts](../src/lib/domain/reports.ts).
  - Membuat [src/components/modules/ReportsModule.tsx](../src/components/modules/ReportsModule.tsx) dan menautkan menu `Pusat Laporan` (`view_reports`) di [src/lib/store.tsx](../src/lib/store.tsx), [src/components/AppShell.tsx](../src/components/AppShell.tsx), serta [src/app/page.tsx](../src/app/page.tsx).
  - Menambahkan unit test di [src/lib/domain/reports.test.ts](../src/lib/domain/reports.test.ts).
- **Migration / config**: Tidak ada; tanpa tombol ekspor XLSX/PDF palsu sebelum Task 20–21.
- **Perintah & hasil test**:
  - `npm test` (`vitest run`): PASS (17 files, 39/39 tests; `reports.test.ts` 2/2)
  - `npm run typecheck`: PASS (0 errors)
  - `npm run lint`: PASS (0 errors)
  - `npm run build`: PASS (6/6 static pages)
  - Uji interaksi browser Pusat Laporan: NOT RUN pada task ini.
- **Blocker / Risiko**: Ekspor XLSX dan PDF terstruktur belum tersedia pada task ini (dijadwalkan di Task 20–21).
- **Status**: PASS

## Task: V4-20 — Ekspor Excel XLSX dan CSV (P1)
- **Tanggal**: 2026-12-08
- **Perubahan & path file**:
  - Menambahkan `exceljs` (`package.json` / `package-lock.json`) untuk menghasilkan file `.xlsx` asli (bukan CSV berganti ekstensi).
  - Membuat [src/lib/domain/export.ts](../src/lib/domain/export.ts) (`exportReportToXlsxBuffer`, `exportReportToCsv` UTF-8 BOM, `sanitizeSpreadsheetText`, `buildExportFilename`) yang memakai `generateReport` dari Reporting Core tanpa menghitung ulang total.
  - Menambahkan tombol `Ekspor CSV` dan `Ekspor Excel (.xlsx)` di [src/components/modules/ReportsModule.tsx](../src/components/modules/ReportsModule.tsx).
  - Menambahkan unit test round-trip XLSX & formula injection di [src/lib/domain/export.test.ts](../src/lib/domain/export.test.ts).
- **Migration / config**: Dependency baru `exceljs` (MIT, tanpa paket berbayar).
- **Perintah & hasil test**:
  - `npm test` (`vitest run`): PASS (18 files, 41/41 tests; `export.test.ts` 2/2 mencakup parse ulang `.xlsx`, angka numerik IDR, nol awal telepon sebagai teks, sanitasi formula injection, UTF-8 BOM CSV, dan penolakan role `kasir`)
  - `npm run typecheck`: PASS (0 errors)
  - `npm run lint`: PASS (0 errors)
  - `npm run build`: PASS (6/6 static pages; First Load JS `/` 415 kB karena `exceljs`)
  - Uji buka file di aplikasi Microsoft Excel desktop: NOT RUN (diuji via parser `ExcelJS`).
- **Blocker / Risiko**: `exceljs` menambah ukuran bundle client `/` menjadi 312 kB; dapat di-lazy-import bila diperlukan nanti.
- **Status**: PASS

## Task: V4-21 — Ekspor PDF Laporan dan Bukti Pelanggan (P0 Nota, P1 Laporan)
- **Tanggal**: 2026-12-08
- **Perubahan & path file**:
  - Menambahkan `jspdf` dan `jspdf-autotable` (`package.json`).
  - Membuat [src/lib/domain/pdf.ts](../src/lib/domain/pdf.ts): `exportReportToPdfBuffer` (A4 portrait/landscape otomatis, multi-halaman dengan header berulang `showHead: 'everyPage'`, nomor halaman `Halaman X dari Y`), `exportSaleReceiptPdfBuffer` (Nota A6 tanpa HPP/catatan internal), `exportOrderSlipPdfBuffer` (Bukti Jahit A5 tanpa HPP), label `[DEMO]` saat mode demo, serta `downloadOrSharePdf` (Web Share API opsional dengan fallback download).
  - Menambahkan tombol unduh/bagikan PDF di [src/components/modules/ReportsModule.tsx](../src/components/modules/ReportsModule.tsx), [src/components/modules/PosModule.tsx](../src/components/modules/PosModule.tsx), dan [src/components/modules/OrdersModule.tsx](../src/components/modules/OrdersModule.tsx).
  - Menambahkan unit test PDF di [src/lib/domain/pdf.test.ts](../src/lib/domain/pdf.test.ts).
- **Migration / config**: Dependency baru `jspdf` dan `jspdf-autotable` (MIT).
- **Perintah & hasil test**:
  - `npm test` (`vitest run`): PASS (19 files, 43/43 tests; `pdf.test.ts` 2/2)
  - `npm run typecheck`: PASS (0 errors)
  - `npm run lint`: PASS (0 errors)
  - `npm run build`: PASS (6/6 static pages)
  - Printer fisik (thermal 58/80mm / A4): NOT RUN (tidak ada perangkat printer fisik).
- **Blocker / Risiko**: Printer fisik belum diuji; `jspdf` + `exceljs` menaikkan First Load JS `/` menjadi 554 kB (dapat di-lazy-import bila perlu).
- **Status**: PASS

## Task: V4-22 — Pusat Cetak, Label Harga dan Panduan (P1)
- **Tanggal**: 2026-12-08
- **Perubahan & path file**:
  - Membuat generator PDF A4 ukuran nyata dengan garis potong dan pencegahan page-break di tengah label untuk 6 template (`category_display` 21×10,5 cm tanpa BR/BP/BX, `fabric_label` 3×5 cm, `hangtag` 4×7 cm, `promo_label` 5×2,5 cm, `voucher_card` 9×5,5 cm, `service_a6` 10,5×14,8 cm dengan placeholder QR aman) di [src/lib/domain/printCenter.ts](../src/lib/domain/printCenter.ts).
  - Memperbarui [src/components/modules/PlaybookModule.tsx](../src/components/modules/PlaybookModule.tsx) menjadi `Panduan Operasional & Pusat Cetak` dengan jadwal Jumat–Minggu yang bisa diedit, filter SKU Tersedia, jumlah salinan, upload gambar QRIS resmi merchant (opsional), dan pratinjau tanpa HPP.
  - Menambahkan unit test di [src/lib/domain/printCenter.test.ts](../src/lib/domain/printCenter.test.ts).
- **Migration / config**: Tidak ada.
- **Perintah & hasil test**:
  - `npm test` (`vitest run`): PASS (20 files, 44/44 tests; `printCenter.test.ts` 1/1)
  - `npm run typecheck`: PASS (0 errors)
  - `npm run lint`: PASS (0 errors)
  - `npm run build`: PASS (6/6 static pages)
  - Uji cetak fisik & pengukuran penggaris di kertas A4: NOT RUN (tidak ada perangkat printer fisik).
- **Blocker / Risiko**: Logo asli Batch 3/4 belum ada di repo (memakai wordmark teks sementara) dan QR multilink tetap placeholder sampai URL terverifikasi.
- **Status**: PASS

## V4-23 — Website & Katalog: handoff ke project multilink terpisah
- **Perubahan**:
  - `src/lib/domain/types.ts`: menambahkan `publicConfig` pada `Settings` untuk menyimpan status verifikasi tautan publik (`waVerified`, `instagramVerified`, `facebookVerified`, `tiktokVerified`, `mapsVerified`, `websiteVerified`) dan konfigurasi agenda CFD.
  - `src/lib/domain/publicExport.ts`: membuat `buildPublicCatalogDocument` (JSON terversi `schemaVersion: 1`, allowlist produk tanpa HPP/minimumPrice/supplier/note/photoDataUrl/PII, tautan unverified menjadi `null`, agenda CFD kedaluwarsa menjadi `null`, non-Ready tidak ditandai `Tersedia`) dan `generateVerifiedMultilinkQrSvg` (terkunci sampai `websiteVerified === true` dengan URL HTTPS valid).
  - `src/components/modules/WebsiteCatalogModule.tsx`, `src/lib/store.tsx`, `src/components/AppShell.tsx`, `src/app/page.tsx`: menambahkan menu owner **Website & Katalog** (`website`, izin `manage_settings`) dengan preview JSON, pilih SKU eksplisit, download `public-catalog-YYYY-MM-DD.json`, dan preview QR multilink.
  - `docs/kontrak-public-catalog.md`, `docs/sample-public-catalog.json`: dokumentasi kontrak handoff dan contoh JSON sintetis untuk project `temu-kain-site`.
  - `src/lib/domain/publicExport.test.ts`: 4 unit test verifikasi allowlist, penyembunyian tautan unverified & agenda kedaluwarsa, status non-Ready, dan gate QR multilink.
- **Test**: `npm test` (21 file, 48 test PASS), `npm run typecheck` PASS, `npm run lint` PASS, `npm run build` PASS.
- **Blocker / Risiko**: QR multilink dan tautan sosial tetap non-aktif (`null`/placeholder) sampai owner memverifikasi URL HTTPS dan nomor/akun resmi.
- **Status**: PASS

## V4-24 — Offline, akses lintas perangkat, dan ketahanan operasional
- **Perubahan**:
  - `src/lib/storage/adapter.ts`: mengubah `saveState` mengembalikan `SaveResult` (`{ ok, error, savedAt }`) agar kegagalan tulis `localStorage` (mis. `QuotaExceededError` / mode privat) tidak tertelan diam-diam; `saveMode` mengembalikan `boolean`.
  - `src/lib/store.tsx`: melacak status jaringan faktual (`isOnline` via `navigator.onLine` + event `online`/`offline`) dan status penyimpanan (`storageStatus`), serta memunculkan toast error saat gagal tulis lokal.
  - `src/components/AppShell.tsx`: menampilkan pill jaringan faktual (`Online (Browser)` / `Offline (Tanpa Koneksi)`), label penyimpanan jujur (`LOKAL 1 PERANGKAT • BELUM SINKRON CLOUD (MULTI-PERANGKAT: NOT READY)` ketika `supportsMultiDevice === false`), dan banner peringatan merah bila `!storageStatus.ok`.
  - `src/components/modules/SettingsModule.tsx`: menambahkan bagian **9. Ketahanan Operasional & Fallback Nota Manual** beserta tombol cetak **Form Nota Manual Darurat**.
  - `docs/rencana-transisi-multi-device.md`: dokumen rencana transisi ke backend bersama (Supabase Free Tier + auth/RLS + `rpc_pos_checkout` atomik + uji concurrent sale) dan SOP mode lokal.
  - `src/lib/storage/adapter.test.ts`: 3 unit test ketahanan penyimpanan lokal (status `supportsMultiDevice === false`, round-trip simpan/muat, fallback JSON rusak, dan deteksi kegagalan write).
- **Test**: `npm test` (22 file, 51 test PASS), `npm run typecheck` PASS, `npm run lint` PASS, `npm run build` PASS.
- **Blocker / Risiko**: Multi-perangkat masih **NOT READY** (belum ada backend shared/Supabase aktif yang disetujui); operasional wajib memakai 1 perangkat resmi + backup JSON + fallback nota manual.
- **Status**: PASS (hardening mode lokal & rencana transisi; multi-device NOT READY)

## V4-25 — Final QA, UAT Ibu, dan Release Gate (P0)
- **Perubahan**:
  - Tidak ada perubahan fitur aplikasi.
  - Menyusun laporan release gate di `docs/v4-release-checklist.md` dan panduan sederhana pengguna di `docs/v4-user-guide-id.md`.
- **Test**: `npm test` (22 file, 51 test PASS), `npm run typecheck` PASS, `npm run lint` PASS, `npm run build` PASS. Uji UI desktop/mobile (320/360/390/430), Safari iOS/Chrome Android, dan UAT langsung bersama Ibu berstatus **NOT RUN** (didokumentasikan jujur di release checklist).
- **Blocker / Risiko**:
  - Mode Multi-Perangkat: **NO-GO (NOT READY)**.
  - Mode Lokal 1 Perangkat: **CONDITIONAL GO (PARTIAL)** — wajib isi data bisnis `null` di Pengaturan (`openingCash` untuk Tutup Kas; tarif jahit & kuota untuk Pesanan Jahit Final) serta jalankan UAT Ibu dan smoke test mobile sebelum hari-H.
- **Status**: PARTIAL / CONDITIONAL GO (Lokal 1 Perangkat); NO-GO (Multi-Perangkat)
