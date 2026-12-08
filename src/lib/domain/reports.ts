import { computeCfdKpis, computeCfdSessionSummary } from './cfd';
import { computeDashboardMetrics } from './finance';
import { jakartaDateFromIso } from './format';
import { hasPermission } from './permissions';
import { exportSanitizedPublicCatalog } from './v3';
import type { AppState, Channel, PaymentMethod, Role } from './types';

export type ReportType =
  | 'sales'
  | 'inventory'
  | 'finance'
  | 'tailoring'
  | 'sourcing'
  | 'cfd'
  | 'vouchers'
  | 'customers'
  | 'public_catalog';

export interface ReportFilter {
  reportType: ReportType;
  startDate?: string; // YYYY-MM-DD (Asia/Jakarta, inklusif)
  endDate?: string; // YYYY-MM-DD (Asia/Jakarta, inklusif)
  channel?: Channel | 'ALL';
  paymentMethod?: PaymentMethod | 'ALL';
  categoryPrefix?: string;
  status?: string;
  cfdSessionId?: string;
}

export interface ReportResult {
  reportType: ReportType;
  title: string;
  snapshotNotice?: string;
  summary: Record<string, string | number | null>;
  columns: string[];
  rows: Array<Array<string | number | null>>;
}

function inJakartaRange(iso: string, startDate?: string, endDate?: string): boolean {
  if (!startDate && !endDate) return true;
  const d = jakartaDateFromIso(iso);
  if (!d) return false;
  if (startDate && d < startDate) return false;
  if (endDate && d > endDate) return false;
  return true;
}

export function generateReport(
  state: AppState,
  filter: ReportFilter,
  role: Role | string = state.role,
): ReportResult {
  const { reportType, startDate, endDate, channel, paymentMethod, categoryPrefix, status, cfdSessionId } =
    filter;

  // Access checks
  if (
    ['sales', 'finance', 'sourcing', 'cfd'].includes(reportType) &&
    !hasPermission(role, 'view_reports')
  ) {
    throw new Error('Akses ditolak: peran tidak memiliki izin melihat laporan ini.');
  }
  if (reportType === 'finance' && !hasPermission(role, 'view_finance')) {
    throw new Error('Akses ditolak: peran tidak memiliki izin melihat laporan keuangan.');
  }
  if (reportType === 'customers' && !hasPermission(role, 'export_customers')) {
    throw new Error('Akses ditolak: peran tidak memiliki izin mengakses laporan pelanggan.');
  }

  const canSeeHpp = hasPermission(role, 'view_hpp');

  switch (reportType) {
    case 'sales': {
      const sales = state.sales.filter((s) => {
        if (!inJakartaRange(s.soldAt, startDate, endDate)) return false;
        if (channel && channel !== 'ALL' && s.channel !== channel) return false;
        if (paymentMethod && paymentMethod !== 'ALL' && s.paymentMethod !== paymentMethod) return false;
        if (cfdSessionId && s.cfdSessionId !== cfdSessionId) return false;
        if (status && status !== 'ALL' && s.status !== status) return false;
        return true;
      });

      const rows: Array<Array<string | number | null>> = [];
      let sumNetRevenue = 0;
      let sumRefund = 0;
      let sumHpp = 0;

      for (const s of sales) {
        const returnedSet = new Set(s.returnedSkus ?? []);
        for (const line of s.lines) {
          if (categoryPrefix && categoryPrefix !== 'ALL' && !line.sku.startsWith(`${categoryPrefix}-`)) {
            continue;
          }
          const isReturned = s.status === 'Voided' || returnedSet.has(line.sku);
          const netRev = isReturned ? 0 : line.netPrice;
          const netHpp = isReturned ? 0 : line.hppSnapshot;
          const refundVal = isReturned ? line.netPrice : 0;

          sumNetRevenue += netRev;
          sumRefund += refundVal;
          sumHpp += netHpp;

          rows.push([
            jakartaDateFromIso(s.soldAt),
            s.receiptNo,
            s.channel,
            s.paymentMethod,
            line.sku,
            line.name,
            line.unitPrice,
            line.discount,
            netRev,
            refundVal,
            canSeeHpp ? netHpp : null,
            s.status,
          ]);
        }
      }

      return {
        reportType,
        title: 'Laporan Penjualan (Detail & Ringkasan)',
        summary: {
          jumlahTransaksi: sales.length,
          jumlahBaris: rows.length,
          omzetNeto: sumNetRevenue,
          totalRetur: sumRefund,
          ...(canSeeHpp ? { hppTerjual: sumHpp, labaKotor: sumNetRevenue - sumHpp } : {}),
        },
        columns: [
          'Tanggal (WIB)',
          'No Nota',
          'Kanal',
          'Metode',
          'Kode Barang',
          'Produk',
          'Harga Normal',
          'Potongan',
          'Neto',
          'Retur',
          canSeeHpp ? 'Modal (HPP)' : 'Modal (Tersembunyi)',
          'Status',
        ],
        rows,
      };
    }

    case 'inventory': {
      const items = state.inventory.filter((i) => {
        if (categoryPrefix && categoryPrefix !== 'ALL' && i.categoryPrefix !== categoryPrefix) return false;
        if (status && status !== 'ALL' && i.status !== status) return false;
        return true;
      });
      const readyItems = items.filter((i) => i.status === 'Ready');
      return {
        reportType,
        title: 'Laporan Persediaan Stok',
        snapshotNotice: 'Posisi stok saat diekspor (bukan posisi historis tanggal filter).',
        summary: {
          totalSku: items.length,
          tersedia: readyItems.length,
          dipesan: items.filter((i) => i.status === 'Reserved').length,
          terjual: items.filter((i) => i.status === 'Sold').length,
          cacat: items.filter((i) => i.status === 'Defect').length,
          potensiJualTersedia: readyItems.reduce((s, i) => s + i.price, 0),
          ...(canSeeHpp ? { modalTersedia: readyItems.reduce((s, i) => s + i.hpp, 0) } : {}),
        },
        columns: ['Kode Barang', 'Nama', 'Kategori', 'Motif', 'Warna', 'Lokasi', canSeeHpp ? 'Modal (HPP)' : 'Modal', 'Harga Jual', 'Status'],
        rows: items.map((i) => [
          i.sku,
          i.name,
          i.categoryPrefix,
          i.motif,
          i.color ?? '',
          i.location,
          canSeeHpp ? i.hpp : null,
          i.price,
          i.status,
        ]),
      };
    }

    case 'finance': {
      const m = computeDashboardMetrics(state, {
        date: startDate && endDate && startDate === endDate ? startDate : undefined,
        channel: channel ?? 'ALL',
      });
      const ledger = state.ledger.filter((l) => {
        if (!inJakartaRange(l.occurredAt, startDate, endDate)) return false;
        if (channel && channel !== 'ALL' && l.channel !== channel) return false;
        return true;
      });

      // Hitung arus kas periode dari baris ledger terfilter
      const cashIn = ledger.filter((l) => l.isOperatingCashflow && l.direction === 'in').reduce((s, l) => s + l.amount, 0);
      const cashOut = ledger.filter((l) => l.isOperatingCashflow && l.direction === 'out').reduce((s, l) => s + l.amount, 0);

      return {
        reportType,
        title: 'Laporan Keuangan Manajerial & Buku Kas',
        summary: {
          uangTunaiSaatIni: m.cashBalance, // null bila kas awal kosong!
          uangDiBankSaatIni: m.bankBalance,
          qrisBelumCair: m.qrisClearingBalance,
          uangMukaPelanggan: m.depositLiability,
          arusKasMasukPeriode: cashIn,
          arusKasKeluarPeriode: cashOut,
          jumlahEntriLedger: ledger.length,
        },
        columns: ['Tanggal (WIB)', 'Tipe', 'Akun', 'Arah', 'Nominal', 'Kanal', 'Keterangan'],
        rows: ledger.map((l) => [
          jakartaDateFromIso(l.occurredAt),
          l.entryType,
          l.accountCode,
          l.direction,
          l.amount,
          l.channel,
          l.description,
        ]),
      };
    }

    case 'tailoring': {
      const orders = state.orders.filter((o) => {
        if (!inJakartaRange(o.createdAt, startDate, endDate)) return false;
        if (status && status !== 'ALL' && o.status !== status) return false;
        return true;
      });
      return {
        reportType,
        title: 'Laporan Pesanan Jahit',
        summary: {
          totalOrder: orders.length,
          totalTagihan: orders.reduce((s, o) => s + o.total, 0),
          totalDibayar: orders.reduce((s, o) => s + o.paidAmount, 0),
          sisaTagihan: orders.reduce((s, o) => s + Math.max(0, o.total - o.paidAmount), 0),
        },
        columns: ['No Order', 'Pelanggan', 'Model', 'Kode Kain', 'Total', 'Dibayar', 'Sisa', 'Tenggat', 'Status'],
        rows: orders.map((o) => [
          o.orderNo,
          o.customerName,
          o.model,
          o.isServiceOnly ? 'Jasa Saja' : o.sku ?? '-',
          o.total,
          o.paidAmount,
          Math.max(0, o.total - o.paidAmount),
          o.dueDate,
          o.status,
        ]),
      };
    }

    case 'sourcing': {
      const pos = state.purchaseOrders.filter((p) => {
        if (startDate && p.orderDate < startDate) return false;
        if (endDate && p.orderDate > endDate) return false;
        return true;
      });
      return {
        reportType,
        title: 'Laporan Belanja Stok & Pemasok',
        summary: {
          jumlahPemasok: state.suppliers.length,
          jumlahPo: pos.length,
          totalKomitmen: pos.reduce((s, p) => s + p.subtotal + p.shippingCost, 0),
          totalDibayar: pos.reduce((s, p) => s + p.paidAmount, 0),
        },
        columns: ['Tanggal', 'Pemasok', 'Ringkasan', 'Qty', 'Diterima', 'Subtotal', 'Ongkir', 'Dibayar', 'Status'],
        rows: pos.map((p) => [
          p.orderDate,
          p.supplierName,
          p.itemsSummary,
          p.qty,
          p.receivedQty ?? 0,
          p.subtotal,
          p.shippingCost,
          p.paidAmount,
          p.status,
        ]),
      };
    }

    case 'cfd': {
      const sessions = state.cfdSessions.filter((s) => {
        if (startDate && s.sessionDate < startDate) return false;
        if (endDate && s.sessionDate > endDate) return false;
        if (cfdSessionId && s.id !== cfdSessionId) return false;
        return true;
      });
      return {
        reportType,
        title: 'Laporan Sesi & Trafik CFD',
        summary: {
          jumlahSesi: sessions.length,
          totalLewat: sessions.reduce((s, x) => s + x.passCount, 0),
          totalMampir: sessions.reduce((s, x) => s + x.stopCount, 0),
          totalPembeliUnik: sessions.reduce((s, x) => s + x.uniqueBuyerCount, 0),
        },
        columns: ['Tanggal', 'Lokasi', 'Lewat', 'Mampir', 'Rasio Mampir (%)', 'Tx POS', 'Omzet POS', 'Biaya Aktual', 'Status'],
        rows: sessions.map((s) => {
          const k = computeCfdKpis(s);
          const sum = computeCfdSessionSummary(state, s);
          return [
            s.sessionDate,
            s.location,
            s.passCount,
            s.stopCount,
            k.stopRatePct ?? 'N/A',
            sum.posTxCount,
            sum.posRevenue,
            sum.actualCfdExpenses,
            s.status,
          ];
        }),
      };
    }

    case 'vouchers': {
      const vouchers = state.vouchers.filter((v) =>
        inJakartaRange(v.createdAt, startDate, endDate),
      );
      return {
        reportType,
        title: 'Laporan Voucher Jahit',
        summary: {
          totalVoucher: vouchers.length,
          aktif: vouchers.filter((v) => v.status === 'active').length,
          digunakan: vouchers.filter((v) => v.status === 'redeemed').length,
          dibatalkan: vouchers.filter((v) => v.status === 'void').length,
        },
        columns: ['Kode', 'Asal Barang', 'Nominal', 'Terbit (WIB)', 'Kedaluwarsa (WIB)', 'Status'],
        rows: vouchers.map((v) => [
          v.code,
          v.sourceSku,
          v.discountAmount,
          jakartaDateFromIso(v.createdAt),
          jakartaDateFromIso(v.expiresAt),
          v.status,
        ]),
      };
    }

    case 'customers': {
      return {
        reportType,
        title: 'Laporan Pelanggan (Minimisasi Data, Tanpa Ukuran Privat)',
        summary: {
          totalPelanggan: state.customers.length,
          izinPromosi: state.customers.filter((c) => c.waConsent && !c.optedOut).length,
          optOut: state.customers.filter((c) => c.optedOut).length,
        },
        columns: ['Nama', 'Telepon', 'Izin Promosi', 'Izin Pesanan', 'Opt-out', 'Preferensi'],
        rows: state.customers.map((c) => [
          c.name,
          c.phone,
          c.waConsent ? 'Ya' : 'Tidak',
          c.orderUpdatesConsent ? 'Ya' : 'Tidak',
          c.optedOut ? 'Ya' : 'Tidak',
          c.preferences,
        ]),
      };
    }

    case 'public_catalog': {
      const pub = exportSanitizedPublicCatalog(state);
      return {
        reportType,
        title: 'Laporan Katalog Publik (Allowlist Tanpa HPP/PII)',
        snapshotNotice: 'Hanya barang Tersedia tanpa data modal, minimum, atau pelanggan.',
        summary: {
          jumlahPublik: pub.length,
          kandidatBundle: pub.filter((p) => p.bundleEligible).length,
        },
        columns: ['Public ID', 'Kategori', 'Judul', 'Motif', 'Dimensi', 'Harga Publik', 'Bundle'],
        rows: pub.map((p) => [
          p.publicId,
          p.category,
          p.title,
          p.motif,
          p.dimensions,
          p.priceIdr,
          p.bundleEligible ? 'Ya' : 'Tidak',
        ]),
      };
    }
  }
}
