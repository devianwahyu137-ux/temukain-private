# Release Checklist & Gate V4 — Temu Kain (`kainops`)

Tanggal Evaluasi: 2026-12-08  
Lingkungan Uji: Lokal Node/Vitest + Next.js Production Build (`local_single_device`, tanpa koneksi Supabase aktif)

## 1. Status Keputusan Rilis (Release Gate)

| Scope Deployment | Status | Catatan / Syarat |
| :--- | :--- | :--- |
| **Mode Lokal 1 Perangkat (`local_single_device`)** | **CONDITIONAL GO (PARTIAL)** | Seluruh 22 file unit/integrasi test (51 test), `tsc --noEmit`, `eslint`, dan `next build` **PASS**. Wajib isi data bisnis yang masih `null` di **Pengaturan** sebelum transaksi fitur terkait, dan gunakan hanya **1 perangkat resmi** + Backup JSON berkala. |
| **Mode Multi-Perangkat (`supabase_shared`)** | **NO-GO (NOT READY)** | Belum ada backend Supabase/API server aktif, belum ada autentikasi server nyata, dan belum ada uji *concurrent sale* lintas perangkat. |

## 2. Audit Task 01–24 & Data Bisnis Wajib Belum Diisi
- Seluruh log Task `V4-000` sampai `V4-24` di `docs/v4-progress.md` berstatus **PASS**.
- **Data bisnis default masih `null` (menunggu input Owner/Ibu di Pengaturan)**:
  - `openingCash` (`null` → memblokir **Tutup Kas** sampai dikonfirmasi)
  - `openingBank`, `sourcingBudget`, `sourcingReserve`, `standSize` (`null`)
  - `tailoringQuotaWeekly`, `rateHem`, `rateBlus`, `rateTunik`, `rateGamis`, `rateFuring`, `estProductionCost`, `estInitialCost` (`null` → memblokir **Pesanan Jahit Final**; Draft Konsultasi tetap berjalan)
- **Aset & Verifikasi belum tersedia**:
  - Logo asli Batch 3/4 belum ada di repo (memakai wordmark teks sementara).
  - Nomor WA (`08813858262`), Instagram (`@temukain_`), URL website, dan gambar QRIS merchant belum ditandai terverifikasi oleh owner.

## 3. Matriks Pengujian Regresi E2E & Teknis

| Skenario / Pemeriksaan | Status | Bukti / File Uji |
| :--- | :--- | :--- |
| Regresi penuh Vitest (`npm test`) | **PASS** | 22 file, 51/51 test lulus |
| Typecheck (`npm run typecheck`) | **PASS** | `tsc --noEmit` 0 error |
| Lint (`npm run lint`) | **PASS** | `eslint` 0 error |
| Production Build (`npm run build`) | **PASS** | 6/6 static pages (`/`, `/_not-found`, `/manifest.webmanifest`) |
| 1 batik normal + harga V3 + kalkulator | **PASS** | `core.test.ts`, `calculator.test.ts`, `v3.test.ts` |
| Bundle 2 kain Rp230.000 / HPP Rp155.000 / laba Rp75.000 | **PASS** | `dashboard.test.ts`, `v3.test.ts` |
| Bundle tidak sah & diskon ganda / voucher stacking | **PASS** | `v3.test.ts`, `core.test.ts` |
| Transaksi double-click / idempotency & stok Reserved/Sold | **PASS** | `core.test.ts`, `pos.test.ts`, `tailoring.test.ts` |
| Retur penuh & sebagian (alokasi Rp115.000, barang cacat) | **PASS** | `returns.test.ts`, `dashboard.test.ts` |
| Kas awal `null`, setoran, transfer, QRIS, fee MDR, tutup kas | **PASS** | `finance.test.ts` |
| Pengadaan 10 kain + ongkir Rp30.000, partial receipt | **PASS** | `sourcing.test.ts` |
| DP & pelunasan jahit + antrean produksi | **PASS** | `core.test.ts`, `tailoring.test.ts` |
| Voucher sekali pakai, kedaluwarsa Jakarta, revoke saat retur | **PASS** | `vouchers.test.ts`, `core.test.ts` |
| Filter tanggal `Asia/Jakarta` & laporan XLSX/CSV/PDF | **PASS** | `reports.test.ts`, `export.test.ts`, `pdf.test.ts`, `printCenter.test.ts` |
| Backup/Restore & isolasi Demo vs Produksi | **PASS** | `backup.test.ts`, `adapter.test.ts` |
| Ekspor katalog publik tanpa HPP/PII/data private | **PASS** | `publicExport.test.ts`, `v3.test.ts` |
| Uji UI Desktop & Mobile (320/360/390/430, Safari iOS, Chrome Android) | **NOT RUN** | Belum dijalankan pada build final Task 24–25 |
| Uji UAT langsung bersama Ibu (5 aktivitas inti) | **NOT RUN** | Menunggu sesi uji langsung bersama Ibu (lihat panduan di bawah) |
| Uji *concurrent sale* multi-perangkat (Supabase live) | **NOT RUN** | Multi-device **NO-GO / NOT READY** |

## 4. Lembar Uji UAT Ibu (Siap Pakai — Status: NOT RUN)
Target: 5 aktivitas selesai tanpa bantuan developer. Catat waktu, kendala, dan istilah yang membingungkan:
1. [ ] **Jual satu barang** di menu **Kasir** (pilih 1 kain, pilih metode bayar, cek nota).
2. [ ] **Cari stok** di menu **Stok** (cari nama/motif atau kategori, cek status `Tersedia`).
3. [ ] **Buat konsultasi/pesanan jahit** di menu **Jahit** (simpan draft konsultasi atau pesanan).
4. [ ] **Catat pengeluaran** di menu **Keuangan / Buku Kas**.
5. [ ] **Lihat penjualan harian** di **Beranda (Mode Sederhana)**.

## 5. Risiko & Rencana Rollback
- **Risiko Utama**: Penyimpanan `localStorage` (~5 MB) terikat pada 1 browser/perangkat; membersihkan cache browser akan menghapus data lokal jika belum di-backup.
- **Rollback**:
  1. Sebelum memulai sesi atau update, unduh **Backup JSON** dari **Pengaturan → Backup & Restore**.
  2. Jika terjadi masalah, buka **Pengaturan → Impor Backup JSON** (dry-run validasi lalu terapkan) atau kembalikan ke **Form Nota Manual Darurat** (`Pengaturan → bagian 9`).
