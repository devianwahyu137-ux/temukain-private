# KainOps — Retail & Tailoring Management System

Sistem operasional internal untuk galeri batik/lurik dan workshop jahit keluarga di Wonosari, Gunungkidul. Bahasa UI Indonesia, IDR integer, timezone `Asia/Jakarta`, dan desain **Affordable Heritage** (`#29483D`, `#F7F1E5`, `#C5A46D`, `#3D3028`).

> Prototipe awal satu-file (`index.html`) dan smoke test (`test-core.cjs`) tetap dipertahankan di root sebagai referensi.

## Fitur & Modul (12 Modul)
- **P0**: Dashboard Operasional, Kasir / POS (multi-SKU, diskon/floor guard, QRIS ref manual, idempotency, void/retur), Inventaris SKU (73 SKU opening seed, modal Rp5.410.000, potensi Rp7.770.000), Pesanan Jahit (DP minimum, reservasi SKU, kuota & cek Ibu, service-only + voucher), Keuangan & Buku Kas (ledger immutable, P&L vs arus kas, CSV injection-safe), Live CFD Tracker (+1/-1 satu tangan, KPI zero-denominator safe), Pengaturan & Backup/Restore JSON (validasi dry-run).
- **P1**: Sourcing & Pengadaan (skor supplier terbobot + red flag), Pelanggan & CRM (WA opt-in & click-to-chat), Voucher Jahit, Kalkulator Bisnis & BEP, Playbook & Pusat Cetak.

## Menjalankan Secara Lokal

1. Instal dependensi:
   ```bash
   npm install
   ```
2. Salin `.env.example` menjadi `.env.local` (opsional):
   - Jika `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY` kosong, aplikasi berjalan dalam **Mode Demo Lokal** (penyimpanan browser + banner jelas, tanpa klaim sinkronisasi cloud).
3. Jalankan mode pengembangan atau produksi:
   ```bash
   npm run dev
   # atau
   npm run build && npm run start
   ```

## Database Supabase (Opsional untuk Produksi)
- Schema & RLS + Atomic POS RPC tersedia di [0001_initial_schema.sql](supabase/migrations/0001_initial_schema.sql) dan [0002_rpc_and_rls.sql](supabase/migrations/0002_rpc_and_rls.sql).
- Seed idempoten 73 SKU tersedia di [seed.sql](supabase/seed.sql).

## Pengujian
```bash
npm test        # Unit & integration tests (Vitest)
npm run typecheck
npm run lint
npm run build
```
