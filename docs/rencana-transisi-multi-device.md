# Rencana Transisi Multi-Device & Ketahanan Operasional (Task 24)

## 1. Status Aktual (Faktual)
- **Mode Aktif**: `local_single_device` (`localSingleDeviceAdapter`, `supportsMultiDevice: false`).
- **Status Multi-Perangkat**: **NOT READY**. Tidak ada sinkronisasi cloud aktif, tidak ada antrean offline multi-perangkat, dan tidak ada autentikasi server.
- **Status PWA**: `manifest.webmanifest` tersedia untuk instalasi shortcut layar utama, namun instalasi PWA **tidak** menyinkronkan data antar-perangkat.

## 2. Ketahanan Operasional Mode Lokal (Berlaku Sekarang)
1. **Perangkat Resmi Tunggal**: Gunakan hanya 1 HP/laptop kasir resmi untuk transaksi produksi. Jangan mencatat transaksi paralel di 2 perangkat.
2. **Deteksi Kegagalan Tulis**: Jika `localStorage` gagal menulis (kuota penuh / mode privat), header menampilkan peringatan merah eksplisit dan status simpan lokal berubah menjadi **GAGAL**.
3. **Backup & Restore JSON**: Lakukan ekspor Backup JSON di menu **Pengaturan** sebelum dan sesudah sesi CFD (`docs/panduan-backup-cfd.md`).
4. **Fallback Nota Manual**: Jika perangkat mati atau penyimpanan gagal, gunakan **Form Nota Manual Darurat** (dapat dicetak dari Pengaturan → bagian 9), lalu input ulang ke perangkat resmi setelah pulih.

## 3. Syarat & Rencana Transisi ke Backend Bersama (Jika Disetujui Owner)
1. **Persetujuan & Konfigurasi**: Owner menyetujui project Supabase Free Tier dan mengisi `.env.local` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
2. **Auth & RLS Nyata**: Mengaktifkan Supabase Auth untuk peran `owner`, `ibu`, dan `kasir` dengan kebijakan Row-Level Security (RLS) default-deny.
3. **Adapter & Transaksi Atomik**: Mengimplementasikan `supabaseSharedAdapter` pada kontrak `StorageAdapter` dengan:
   - `rpc_pos_checkout` atomik (satu commit per SKU, mencegah oversell/double posting saat 2 kasir menjual SKU yang sama bersamaan).
   - `idempotency_key` / unique constraint pada setiap transaksi dan pembayaran.
4. **Uji Wajib Sebelum Go-Live Multi-Device**:
   - Uji **concurrent sale** untuk 1 SKU yang sama dari 2 sesi berbeda: hanya 1 yang sukses, 1 ditolak bersih.
   - Uji refresh, restart, putus koneksi, dan kegagalan write.
