import { describe, expect, it } from 'vitest';
import {
  closeCashSession,
  computeDashboardMetrics,
  recordInternalTransfer,
  recordOwnerCapitalOrDrawing,
  recordStockPurchasePayment,
  settleQris,
} from './finance';
import { checkoutPOS } from './pos';
import { createInitialState } from './seed';
import { createTailoringOrder } from './tailoring';
import { applyV3Migration, toggleBundleEligible } from './v3';

describe('Buku Kas, QRIS, dan Tutup Kas (V4 Task 11)', () => {
  it('saldo awal null tetap null dan tutup kas ditolak bila kas awal belum diisi', () => {
    const state = createInitialState();
    expect(computeDashboardMetrics(state).cashBalance).toBeNull();
    expect(() =>
      closeCashSession(state, { actualCash: 100_000, notes: 'Coba tutup' }),
    ).toThrow(/Kas awal/);
  });

  it('setoran modal, penarikan, transfer, pencairan QRIS, fee MDR, pembelian stok, DP, dan tutup kas tidak menggandakan omzet', () => {
    let state = applyV3Migration(createInitialState(), {
      approvedBy: 'Owner',
      alignFloorForBx: true,
    });
    state.settings.openingCash = 100_000;
    state.settings.rateHem = 90_000;
    state.settings.tailoringQuotaWeekly = 5;
    state.settings.estProductionCost = 60_000;

    // 1. Setoran modal & penarikan pemilik -> bukan omzet/beban
    state = recordOwnerCapitalOrDrawing(state, 'owner_capital', 'KAS_FISIK', 50_000, 'Modal tambahan');
    state = recordOwnerCapitalOrDrawing(state, 'owner_drawing', 'KAS_FISIK', 20_000, 'Prive');

    // 2. Bundle BR-001 + BP-001 via QRIS: omzet 230k, HPP 155k, laba kotor 75k
    state = toggleBundleEligible(state, 'BR-001', true);
    state = toggleBundleEligible(state, 'BP-001', true);
    state = checkoutPOS(state, {
      idempotencyKey: 'qris-230k',
      items: [
        { sku: 'BR-001', discount: 0 },
        { sku: 'BP-001', discount: 0 },
      ],
      bundlePairs: [['BR-001', 'BP-001']],
      channel: 'CFD',
      paymentMethod: 'QRIS',
      qrisRef: 'RRN-230',
      qrisVerified: true,
    });

    let m = computeDashboardMetrics(state);
    expect(m.totalRevenue).toBe(230_000);
    expect(m.totalCogs).toBe(155_000);
    expect(m.grossProfit).toBe(75_000);
    expect(m.qrisClearingBalance).toBe(230_000);

    // 3. Pencairan QRIS Rp230.000 dengan MDR Rp1.610 -> Bank +228.390, QRIS Clearing 0, omzet tetap 230k
    state = settleQris(state, { grossAmount: 230_000, mdrFee: 1_610, note: 'Batch CFD' });
    m = computeDashboardMetrics(state);
    expect(m.qrisClearingBalance).toBe(0);
    expect(m.bankBalance).toBe(228_390);
    expect(m.totalRevenue).toBe(230_000);
    expect(m.operatingExpenses).toBe(1_610);

    // 4. Transfer antar akun neto nol
    state = recordInternalTransfer(state, 'KAS_FISIK', 'BANK', 30_000, 'Setor');
    m = computeDashboardMetrics(state);
    expect(m.cashBalance).toBe(100_000); // 100k + 50k - 20k - 30k = 100k
    expect(m.bankBalance).toBe(258_390);

    // 5. Pembelian stok menambah aset (cash out, bukan beban operasional/HPP)
    state = recordStockPurchasePayment(state, {
      amount: 50_000,
      accountCode: 'BANK',
      description: 'Beli 1 lurik',
    });
    m = computeDashboardMetrics(state);
    expect(m.operatingExpenses).toBe(1_610);
    expect(m.bankBalance).toBe(208_390);

    // 6. DP pesanan jahit bukan omzet
    state = createTailoringOrder(state, {
      isServiceOnly: true,
      customerName: 'Wati',
      model: 'hem',
      deposit: 50_000,
      method: 'Tunai',
      dueDate: '2099-01-15',
      fabricCheckedByIbu: true,
    });
    m = computeDashboardMetrics(state);
    expect(m.totalRevenue).toBe(230_000);
    expect(m.depositLiability).toBe(50_000);
    expect(m.cashBalance).toBe(150_000);

    // 7. Tutup kas harian: ekspektasi 150k, aktual 148k -> selisih -2.000
    state = closeCashSession(state, {
      actualCash: 148_000,
      notes: 'Kurang uang receh',
      actor: 'owner',
    });
    expect(state.cashClosings[0].expectedCash).toBe(150_000);
    expect(state.cashClosings[0].variance).toBe(-2_000);
  });
});
