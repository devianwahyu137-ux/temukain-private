# Temu Kain V4 — Audit Repository & Baseline (TASK 01)

Tanggal audit: 2026-12-08 (Asia/Jakarta)

## 1. Arsitektur & Stack Aktual
- **Framework & Bahasa**: Next.js `15.5.29` (App Router, `src/app/`), React `19.1.0`, TypeScript `^5` (`strict: true`), Tailwind CSS `^4`.
- **Routing**: Single-route client shell di `src/app/page.tsx` dengan state `activeModule` (`ModuleId`) pada `src/lib/store.tsx`. Belum ada route terpisah atau middleware auth.
- **State Management & Storage Aktual**:
  - `src/lib/store.tsx` menyimpan seluruh `AppState` (`version: 2`) ke `window.localStorage` dengan key `kainops.v2`.
  - **Temuan Mode Demo Lokal**: Banner `"Mode Demo Lokal (Browser)"` di `AppShell.tsx` **memang benar** berarti penyimpanan browser lokal (`localStorage`). `src/lib/supabase.ts` hanya mengecek `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY`, tetapi `store.tsx` **belum** memanggil query/RPC Supabase maupun IndexedDB.
- **Database Schema & Backend/API**:
  - Tidak ada API route (`src/app/api/` belum ada).
  - Skema PostgreSQL/Supabase tersedia sebagai file migrasi di `supabase/migrations/0001_initial_schema.sql`, `supabase/migrations/0002_rpc_and_rls.sql`, dan `supabase/seed.sql`, namun belum terhubung ke runtime frontend dan `.env.local` tidak ada (`.env.example` kosong).
- **Auth & Peran (`Role`)**:
  - **Temuan Role Selector**: Pemilih peran (`owner`, `ibu`, `operator`) di `src/components/AppShell.tsx` (`setRole` di `store.tsx`) saat ini **hanya state UI client-side**, tanpa login/sesi/otorisasi server. Kebijakan RLS di `0002_rpc_and_rls.sql` sudah ditulis untuk SQL, namun belum aktif di aplikasi.
- **Campur Aduk Data Demo vs Produksi**:
  - Saat ini belum ada koneksi database produksi. Namun karena `store.tsx` memakai satu key `kainops.v2` dan auto-seed 73 SKU di browser yang sama, transaksi demo dan transaksi nyata berisiko bercampur di `localStorage` jika dipakai langsung pada perangkat kasir tanpa isolasi mode/namespace (Temuan P0 -> Task 03).
- **Aset Logo & Branding**:
  - Nama tampil saat ini masih `KainOps` (`src/components/AppShell.tsx`, `src/app/layout.tsx`), belum `Temu Kain — Sistem Pengelolaan Usaha`.
  - **Lokasi Logo**: File logo asli Batch 3 (`logo.png`) **tidak ditemukan** di repository (`public/` hanya berisi ikon bawaan Next.js; `temu-kain-site/assets/logo.svg` adalah monogram SVG placeholder).
- **Cetak & Ekspor**:
  - Struk POS & Pusat Cetak memakai `window.print()` dan CSS `@media print` (`src/app/globals.css`, `PosModule.tsx`, `PlaybookModule.tsx`).
  - Ekspor: CSV ledger (`ledgerToCsv` dengan sanitasi formula injection di `src/lib/domain/finance.ts`), JSON backup (`SettingsModule.tsx`), dan JSON katalog publik sanitized (`exportSanitizedPublicCatalog` di `src/lib/domain/v3.ts`). Belum ada ekspor XLSX (`Task 20`) maupun PDF generator khusus (`Task 21`).
- **Website Publik Terpisah**:
  - Berada di folder terpisah `temu-kain-site/` (HTML/CSS/JS statis + `scripts/generate-qr.cjs`), tidak tercampur dengan `src/`.

## 2. Peta Dependensi Antar Modul
- `src/lib/domain/types.ts` & `format.ts` ← fondasi tipe data, IDR integer guard, tanggal `Asia/Jakarta`, CSV escape.
- `src/lib/domain/seed.ts` ← seed 73 SKU (HPP Rp5.410.000) & settings awal `null`.
- `src/lib/domain/inventory.ts` ← dipakai oleh `pos.ts`, `tailoring.ts`, `InventoryModule.tsx`.
- `src/lib/domain/v3.ts` ← dipakai oleh `pos.ts` (bundle), `InventoryModule.tsx`, `SettingsModule.tsx` (migrasi dry-run & ekspor katalog publik).
- `src/lib/domain/pos.ts` ← mutasi `inventory`, `movements`, `sales`, `vouchers`, `ledger`, `auditLogs` (dipakai `PosModule.tsx`).
- `src/lib/domain/tailoring.ts` ← mutasi `inventory` (`Reserved`/`Sold`/`Ready`), `orders`, `vouchers` (redeem), `ledger` (DP liability & settlement) (dipakai `OrdersModule.tsx`).
- `src/lib/domain/finance.ts` ← membaca `sales`, `orders`, `expenses`, `ledger`, `inventory`, `settings` untuk metrik `DashboardModule.tsx` & `FinanceModule.tsx`.
- Modul mandiri: `cfd.ts` (`TrafficModule`), `calculator.ts` (`CalculatorModule`), `sourcing.ts` (`SourcingModule`), `backup.ts` (`SettingsModule`), `CustomersModule`, `VouchersModule`, `PlaybookModule`.

## 3. Audit Fitur Existing & Temuan P0/P1/P2
### Fitur Existing yang Sudah Bekerja (Terverifikasi Baseline)
- 73 SKU opening seed (HPP Rp5.410.000), validasi POS (diskon, minimum price, voucher 1x kain normal, idempotency key, void), pesanan jahit (DP minimum, reservasi SKU, pelunasan tanpa double count), Live CFD `+1/-1`, serta dry-run migrasi V3 & bundle Rp230.000.

### Temuan Risiko & Kesenjangan
- **P0 (Harus diselesaikan sebelum pemakaian nyata)**:
  1. **Rebranding & Aset Logo**: UI masih bertuliskan `KainOps`, palet `#29483D/#F7F1E5` perlu diselaraskan ke palet V4 (`#293E35/#F3EBDD/#79563D/#B79A67`), dan logo asli belum tersedia.
  2. **Isolasi Demo vs Produksi**: Satu key `kainops.v2` tanpa pemisahan mode demo/uji vs data operasional nyata; belum ada proteksi reset/overwrite yang ketat.
  3. **Auth & Multi-Device**: Role selector hanya UI; belum ada autentikasi nyata atau sinkronisasi multi-perangkat (perlu pembatasan eksplisit 1 perangkat resmi atau backend auth+RPC sebelum multi-device).
  4. **Navigasi Mobile V4**: Bottom nav saat ini `Beranda / POS / CFD / Stok / Lainnya`, sedangkan aturan V4 mensyaratkan `Beranda / Kasir / Stok / Jahit / Lainnya` dengan ukuran teks dasar 16–18px dan tombol ~48px.
  5. **Harga V3 Default**: Seed awal masih memakai harga v2 (potensi Rp7.770.000) dan membutuhkan langkah migrasi manual ke V3 (potensi Rp7.880.000).
- **P1**: Ekspor XLSX (`Task 20`), PDF nota/laporan terstruktur (`Task 21`), Pusat Cetak label ukuran fisik tepat (`Task 22`), antrean jahit & ukuran detail (`Task 13`), laporan terpusat (`Task 19`).
- **P2**: Offline sync lintas perangkat & analitik lanjutan (`Task 24`).

## 4. Asumsi yang Perlu Konfirmasi Owner
1. File logo asli **Temu Kain** (Batch 3 `logo.png` / vektor) untuk header aplikasi.
2. Cakupan pembukuan awal (lini Temu Kain saja vs seluruh workshop Ibu), kas awal fisik, tarif jahit (Hem/Blus/Tunik/Gamis/Furing), kuota mingguan, plafon sourcing, dan ukuran stand CFD.
3. Apakah aplikasi internal untuk CFD 13 Desember 2026 dijalankan di **1 perangkat kasir resmi** (dengan backup JSON berkala) atau membutuhkan setup Supabase Auth + PostgreSQL aktif sebelum hari-H.

## 5. Hasil Uji Baseline Aktual (2026-12-08)
- `npm test` (`vitest run`): **PASS** — 2 test files, 7/7 tests lulus (`core.test.ts` 4/4, `v3.test.ts` 3/3).
- `npm run typecheck` (`tsc --noEmit`): **PASS** — 0 error.
- `npm run lint` (`eslint`): **PASS** — 0 error.
- `npm run build` (`next build`): **PASS** — static pages (5/5), route `/` 34.7 kB.
- Pengujian perangkat fisik iOS/Android & Supabase live: **NOT RUN** (tidak ada `.env.local` aktif maupun perangkat fisik di sesi ini).

## 6. Strategi Backup, Rollback & Urutan Eksekusi
- **Backup sebelum perubahan/migrasi**: Selalu ekspor backup JSON via Pengaturan (`kainops.v2` state) dan simpan salinan sebelum menjalankan migrasi harga atau perubahan skema.
- **Rollback**: Kembalikan state melalui fitur Import JSON (dry-run) pada salinan backup pra-migrasi, atau `git checkout` / `git revert` per task commit. Jangan pernah reset `localStorage` secara otomatis bila migrasi gagal.
- **Urutan Rekomendasi**: Ikuti urutan paket V4 (`Task 02` Rebranding → `Task 03` Isolasi Demo/Backup → `Task 04` Akses/Multi-device → `Task 05` Pengaturan → `Task 06` Mobile Shell → `Task 07–12` Stok, Pricing V3, Kasir, Retur, Buku Kas, Jahit → `Task 17, 21, 24, 25`).
