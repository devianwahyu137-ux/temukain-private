import type { ItemStatus, OrderStatus } from './types';

/**
 * Kamus label terpusat Temu Kain V4 (Bahasa Indonesia sederhana).
 * Enum internal ('Ready', 'Reserved', 'Sold', 'Defect', dll.) tetap dipertahankan.
 */
export const LABELS = {
  sku: 'Kode Barang',
  hpp: 'Modal Barang',
  pos: 'Kasir',
  ledger: 'Riwayat Keuangan',
  qrisClearing: 'QRIS Belum Cair',
  moq: 'Minimum Pembelian',
  po: 'Pesanan Pembelian',
  crm: 'Pelanggan',
  followUp: 'Hubungi Kembali',
  dryRun: 'Pratinjau Perubahan',
  backup: 'Cadangkan Data',
  restore: 'Pulihkan Data',
} as const;

export const ITEM_STATUS_LABELS: Readonly<Record<ItemStatus, string>> = Object.freeze({
  Ready: 'Tersedia',
  Reserved: 'Dipesan',
  Sold: 'Terjual',
  Defect: 'Cacat',
});

export function itemStatusLabel(status: ItemStatus): string {
  return ITEM_STATUS_LABELS[status] ?? status;
}

export const ORDER_STATUS_LABELS: Readonly<Record<OrderStatus, string>> = Object.freeze({
  Draft: 'Konsultasi / Draft',
  Antrean: 'Diterima',
  'Dalam pengerjaan': 'Sedang Dijahit',
  Fitting: 'Fitting / Pemeriksaan',
  'Siap diambil': 'Siap Diambil',
  Tertunda: 'Tertunda',
  Selesai: 'Selesai',
  Dibatalkan: 'Dibatalkan',
});

export function orderStatusLabel(status: OrderStatus): string {
  return ORDER_STATUS_LABELS[status] ?? status;
}
