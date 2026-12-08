import { describe, expect, it } from 'vitest';
import { recordInternalTransfer } from './finance';
import { checkoutPOS, processSaleReturnOrVoid } from './pos';
import { generateReport } from './reports';
import { createInitialState } from './seed';
import { createTailoringOrder } from './tailoring';
import { applyV3Migration } from './v3';

describe('Reporting Core & Pusat Laporan (V4 Task 19)', () => {
  it('ringkasan cocok dengan detail penjualan, batas tengah malam Jakarta tepat, dan refund/DP/transfer ditangani benar', () => {
    let state = applyV3Migration(createInitialState(), {
      approvedBy: 'Owner',
      alignFloorForBx: true,
    });
    state.settings.rateHem = 80_000;
    state.settings.tailoringQuotaWeekly = 5;
    state.settings.estProductionCost = 50_000;

    // Transaksi 1: 2026-12-12 16:59:59Z = 2026-12-12 23:59:59 WIB
    state = checkoutPOS(state, {
      idempotencyKey: 'mid-1',
      items: [{ sku: 'BR-001', discount: 0 }],
      channel: 'Workshop',
      paymentMethod: 'Tunai',
      exactCash: true,
      now: new Date('2026-12-12T16:59:59Z'),
    });

    // Transaksi 2: 2026-12-12 17:00:00Z = 2026-12-13 00:00:00 WIB (2 item, 1 diretur)
    state = checkoutPOS(state, {
      idempotencyKey: 'mid-2',
      items: [
        { sku: 'BR-002', discount: 0 },
        { sku: 'BR-003', discount: 0 },
      ],
      channel: 'CFD',
      paymentMethod: 'Tunai',
      exactCash: true,
      now: new Date('2026-12-12T17:00:00Z'),
    });
    const sale2Id = state.sales[0].id;
    state = processSaleReturnOrVoid(state, {
      saleId: sale2Id,
      idempotencyKey: 'ret-mid-2',
      reason: 'Retur 1 item',
      lines: [{ sku: 'BR-003', condition: 'layak_jual' }],
    });

    // DP pesanan & transfer internal (tidak masuk omzet penjualan atau arus kas operasi)
    state = createTailoringOrder(state, {
      isServiceOnly: true,
      customerName: 'Bu Tini',
      model: 'hem',
      deposit: 40_000,
      method: 'Tunai',
      dueDate: '2026-12-20',
      fabricCheckedByIbu: true,
    });
    state = recordInternalTransfer(state, 'KAS_FISIK', 'BANK', 50_000, 'Setor');

    const rep13 = generateReport(
      state,
      { reportType: 'sales', startDate: '2026-12-13', endDate: '2026-12-13' },
      'owner',
    );
    expect(rep13.summary.jumlahTransaksi).toBe(1);
    expect(rep13.summary.omzetNeto).toBe(120_000);
    expect(rep13.summary.totalRetur).toBe(120_000);
    // Ringkasan === jumlah baris detail
    const sumDetailNeto = rep13.rows.reduce((s, r) => s + Number(r[8] ?? 0), 0);
    expect(sumDetailNeto).toBe(rep13.summary.omzetNeto);

    // Finance report tetap menjaga uangTunaiSaatIni null bila openingCash null
    const finRep = generateReport(state, { reportType: 'finance' }, 'owner');
    expect(finRep.summary.uangTunaiSaatIni).toBeNull();
    expect(finRep.summary.uangMukaPelanggan).toBe(40_000);
  });

  it('menandai laporan stok sebagai snapshot dan memblokir akses laporan sensitif bagi kasir', () => {
    const state = createInitialState();
    const invRep = generateReport(state, { reportType: 'inventory' }, 'owner');
    expect(invRep.snapshotNotice).toContain('saat diekspor');

    expect(() => generateReport(state, { reportType: 'finance' }, 'kasir')).toThrow(/Akses ditolak/);
    expect(() => generateReport(state, { reportType: 'customers' }, 'kasir')).toThrow(/Akses ditolak/);
    expect(() => generateReport(state, { reportType: 'sales' }, 'kasir')).toThrow(/Akses ditolak/);
  });
});
