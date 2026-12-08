# Keputusan Arsitektur: Single-Device Lokal vs Multi-Device Bersama

Tanggal: 2026-12-08

## 1. Status Aktual Aplikasi
- **Backend & Auth**: Saat ini belum ada API server (`src/app/api/`) maupun koneksi Supabase aktif (`.env.local` kosong).
- **Penyimpanan**: Aplikasi berjalan dalam **Local Single-Device Mode** melalui `StorageAdapter` (`localSingleDeviceAdapter` di `src/lib/storage/adapter.ts`) dengan key terpisah `kainops.v2` (Demo) dan `temukain.prod.v1` (Produksi).
- **Konsekuensi Keamanan**: Pemilih peran (`owner`, `ibu`, `kasir`) di sidebar hanya **simulasi tampilan lokal** dan **bukan pengganti autentikasi server**. Jangan mengklaim sinkronisasi multi-perangkat sebelum backend aktif.

## 2. Aturan Operasional Saat Ini (Sebelum Multi-Device Aktif)
1. Gunakan **satu perangkat kasir resmi** saja untuk mencatat transaksi produksi CFD/workshop.
2. Lakukan **Backup JSON** sebelum dan sesudah sesi CFD ([panduan-backup-cfd.md](./panduan-backup-cfd.md)).
3. Pisahkan **Mode Tampilan** (`Mode Sederhana / Ibu` vs `Mode Pengelola`) dari **Role Keamanan** (`owner`, `ibu`, `kasir`), di mana **Ibu** memiliki hak penuh pemilik usaha.

## 3. Opsi Free-Tier untuk Database Bersama & Auth (Tanpa Aktivasi Billing Sekarang)
Sesuai stack existing (`Next.js` + `@supabase/supabase-js` + `@supabase/ssr` + SQL di `supabase/migrations/`):
- **Database & Auth**: **Supabase Free Tier** (PostgreSQL + Auth + RLS default-deny + `rpc_pos_checkout` sudah tersedia di `0001_initial_schema.sql` dan `0002_rpc_and_rls.sql`).
- **Hosting Aplikasi Internal**: **Vercel Hobby** atau **Cloudflare Pages** (akses privat/terproteksi login Supabase Auth; tanpa mengaktifkan paket berbayar).
- **Syarat Migrasi ke Multi-Device**:
  1. Persetujuan owner untuk membuat project Supabase & mengisi `.env.local` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
  2. Mengimplementasikan `supabaseSharedAdapter` pada kontrak `StorageAdapter` (`src/lib/storage/adapter.ts`) dan login Supabase Auth nyata.
  3. Menguji RLS lintas tenant & lintas peran (`owner`, `ibu`, `kasir`) langsung pada instance PostgreSQL sebelum hari-H.
