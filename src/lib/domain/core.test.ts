import { describe, expect, it } from 'vitest';
import { calculateMaxSupplierPrice, calculateUnitEconomics } from './calculator';
import { computeCfdKpis, openCfdSession, recordTrafficDelta } from './cfd';
import {
  computeDashboardMetrics,
  ledgerToCsv,
  recordExpense,
  recordInternalTransfer,
} from './finance';
import { escapeCsvCell, jakartaDate } from './format';
import { adjustItemStatus } from './inventory';
import { checkoutPOS, voidSale } from './pos';
import { createInitialState } from './seed';
import {
  cancelTailoringOrder,
  createTailoringOrder,
  updateTailoringOrder,
} from './tailoring';

describe('KainOps Core Seed & Financial Engine', () => {
  it('memiliki seed awal tepat 73 SKU, HPP Rp5.410.000, potensi Rp7.770.000, laba kotor Rp2.360.000', () => {
    const state = createInitialState();
    expect(state.inventory).toHaveLength(73);
    const metrics = computeDashboardMetrics(state);
    expect(metrics.readyCount).toBe(73);
    expect(metrics.readyHppValue).toBe(5_410_000);
    expect(metrics.readyPotentialRevenue).toBe(7_770_000);
    expect(metrics.readyPotentialProfit).toBe(2_360_000);
    expect(metrics.totalRevenue).toBe(0);
    expect(metrics.cashBalance).toBeNull();
    expect(state.settings.businessName).toBe('Temu Kain');
    expect(state.settings.waNumber).toBe('08813858262');
    expect(state.settings.rateHem).toBeNull();
  });

  it('menjalankan POS: harga normal dapat 1 voucher, harga diskon tidak dapat voucher, >batas ditolak, idempotency, dan void', () => {
    let state = createInitialState();

    // 1. Jual BR-001 harga normal Rp105.000 + voucher
    state = checkoutPOS(state, {
      idempotencyKey: 'pos-1',
      items: [{ sku: 'BR-001', discount: 0, issueVoucher: true }],
      channel: 'CFD',
      paymentMethod: 'Tunai',
      cashTendered: 110_000,
    });

    expect(state.sales).toHaveLength(1);
    expect(state.sales[0].total).toBe(105_000);
    expect(state.sales[0].cashChange).toBe(5_000);
    expect(state.vouchers).toHaveLength(1);
    expect(state.vouchers[0].status).toBe('active');
    expect(state.inventory.find((i) => i.sku === 'BR-001')?.status).toBe('Sold');

    let m = computeDashboardMetrics(state);
    expect(m.posRevenue).toBe(105_000);
    expect(m.posCogs).toBe(75_000);
    expect(m.grossProfit).toBe(30_000);

    // Idempotent replay does not duplicate sale
    const replayed = checkoutPOS(state, {
      idempotencyKey: 'pos-1',
      items: [{ sku: 'BR-001', discount: 0, issueVoucher: true }],
      channel: 'CFD',
      paymentMethod: 'Tunai',
    });
    expect(replayed.sales).toHaveLength(1);

    // 2. Jual BR-002 dengan diskon Rp5.000 -> Rp100.000, TIDAK dapat voucher
    state = checkoutPOS(state, {
      idempotencyKey: 'pos-2',
      items: [{ sku: 'BR-002', discount: 5_000, issueVoucher: true }],
      channel: 'CFD',
      paymentMethod: 'QRIS',
      qrisRef: 'QR-001',
    });
    expect(state.sales).toHaveLength(2);
    expect(state.sales[0].total).toBe(100_000);
    expect(state.vouchers).toHaveLength(1);

    // 3. Diskon Rp6.000 ditolak
    expect(() =>
      checkoutPOS(state, {
        idempotencyKey: 'pos-3',
        items: [{ sku: 'BR-003', discount: 6_000 }],
        channel: 'CFD',
        paymentMethod: 'Tunai',
      }),
    ).toThrow();

    // 4. Void penjualan BR-001 mengembalikan stok ke Ready dan void voucher
    const sale1Id = state.sales[1].id;
    state = voidSale(state, sale1Id, 'Salah input');
    expect(state.inventory.find((i) => i.sku === 'BR-001')?.status).toBe('Ready');
    expect(state.vouchers[0].status).toBe('void');
    m = computeDashboardMetrics(state);
    expect(m.posRevenue).toBe(100_000);
  });

  it('menjalankan pesanan jahit: validasi DP minimum Rp115.000, liability sebelum selesai, pelunasan tidak double count, dan redeem voucher 1x', () => {
    let state = createInitialState();
    state.settings.rateHem = 90_000;
    state.settings.tailoringQuotaWeekly = 5;
    state.settings.estProductionCost = 60_000;
    state.settings.estInitialCost = 20_000;

    // DP 110.000 < 115.000 ditolak
    expect(() =>
      createTailoringOrder(state, {
        isServiceOnly: false,
        sku: 'BX-001',
        customerName: 'Budi',
        model: 'hem',
        discount: 5_000,
        deposit: 110_000,
        method: 'Tunai',
        dueDate: '2099-01-01',
        fabricCheckedByIbu: true,
      }),
    ).toThrow(/DP minimal/);

    // DP 115.000 diterima -> total 220.000, sisa 105.000
    state = createTailoringOrder(state, {
      isServiceOnly: false,
      sku: 'BX-001',
      customerName: 'Budi',
      model: 'hem',
      discount: 5_000,
      deposit: 115_000,
      method: 'Tunai',
      dueDate: '2099-01-01',
      fabricCheckedByIbu: true,
    });

    expect(state.orders).toHaveLength(1);
    expect(state.orders[0].total).toBe(220_000);
    expect(state.orders[0].minimumDp).toBe(115_000);
    expect(state.inventory.find((i) => i.sku === 'BX-001')?.status).toBe('Reserved');

    let m = computeDashboardMetrics(state);
    expect(m.orderRevenue).toBe(0);
    expect(m.depositLiability).toBe(115_000);
    expect(m.accountsReceivable).toBe(105_000);

    // Selesaikan pesanan dengan pelunasan 105.000
    const orderId = state.orders[0].id;
    state = updateTailoringOrder(state, {
      orderId,
      paymentAmount: 105_000,
      actualProdCost: 60_000,
      status: 'Selesai',
      method: 'Tunai',
    });

    expect(state.inventory.find((i) => i.sku === 'BX-001')?.status).toBe('Sold');
    m = computeDashboardMetrics(state);
    expect(m.orderRevenue).toBe(220_000);
    expect(m.orderCogs).toBe(155_000); // 95.000 + 60.000
    expect(m.depositLiability).toBe(0);

    // Pembayaran ulang setelah selesai ditolak
    expect(() =>
      updateTailoringOrder(state, {
        orderId,
        paymentAmount: 10_000,
        status: 'Selesai',
        method: 'Tunai',
      }),
    ).toThrow();

    // Voucher dari POS BR-001 untuk service-only order, hanya bisa 1x
    state = checkoutPOS(state, {
      idempotencyKey: 'pos-vch',
      items: [{ sku: 'BR-001', discount: 0, issueVoucher: true }],
      channel: 'Workshop',
      paymentMethod: 'Tunai',
      exactCash: true,
    });
    const code = state.vouchers[0].code;

    state = createTailoringOrder(state, {
      isServiceOnly: true,
      customerName: 'Sari',
      model: 'hem',
      deposit: 85_000,
      method: 'Tunai',
      dueDate: '2099-01-05',
      fabricCheckedByIbu: true,
      voucherCode: code,
    });
    expect(state.vouchers[0].status).toBe('redeemed');

    // Redeem kedua kali ditolak
    expect(() =>
      createTailoringOrder(state, {
        isServiceOnly: true,
        customerName: 'Ani',
        model: 'hem',
        deposit: 85_000,
        method: 'Tunai',
        dueDate: '2099-01-05',
        fabricCheckedByIbu: true,
        voucherCode: code,
      }),
    ).toThrow();
  });

  it('menghitung keuangan, transfer internal, pembatalan pesanan, CFD, BEP, dan sanitasi CSV', () => {
    let state = createInitialState();
    state.settings.openingCash = 150_000;
    state.settings.rateHem = 90_000;
    state.settings.tailoringQuotaWeekly = 5;
    state.settings.estProductionCost = 60_000;

    state = recordExpense(state, {
      category: 'CFD',
      description: 'Sewa stand',
      amount: 45_000,
      accountCode: 'KAS_FISIK',
      channel: 'CFD',
    });
    state = recordInternalTransfer(state, 'KAS_FISIK', 'BANK', 50_000, 'Setor bank');

    const m = computeDashboardMetrics(state);
    expect(m.cashBalance).toBe(55_000); // 150k - 45k - 50k
    expect(m.bankBalance).toBe(50_000);
    expect(m.operatingExpenses).toBe(45_000);
    expect(m.operatingCashOut).toBe(45_000); // transfer tidak masuk arus kas operasi

    // Cancel order releases SKU
    state = createTailoringOrder(state, {
      isServiceOnly: false,
      sku: 'BP-001',
      customerName: 'Dina',
      model: 'hem',
      deposit: 105_000,
      method: 'Tunai',
      dueDate: '2099-02-01',
      fabricCheckedByIbu: true,
    });
    state = cancelTailoringOrder(state, state.orders[0].id, {
      refundAmount: 100_000,
      method: 'Tunai',
      releaseSku: true,
      reason: 'Batal sebelum potong',
    });
    expect(state.inventory.find((i) => i.sku === 'BP-001')?.status).toBe('Ready');

    // Defect adjustment
    state = adjustItemStatus(state, 'BP-002', 'Defect', 'Noda tinta');
    expect(computeDashboardMetrics(state).defectCount).toBe(1);

    // Live CFD zero denominator & warning
    state = openCfdSession(state, { location: 'CFD Wonosari' });
    const sid = state.cfdSessions[0].id;
    expect(computeCfdKpis(state.cfdSessions[0]).stopRatePct).toBeNull();
    state = recordTrafficDelta(state, sid, 'stop', 1);
    state = recordTrafficDelta(state, sid, 'pass', 1);
    state = recordTrafficDelta(state, sid, 'stop', 1);
    expect(computeCfdKpis(state.cfdSessions[0]).warnings.length).toBeGreaterThan(0);

    // Calculator BEP zero/negative contribution
    const badBep = calculateUnitEconomics({
      netSellingPrice: 70_000,
      hpp: 75_000,
      variableCost: 2_000,
      fixedCost: 130_000,
    });
    expect(badBep.bepAchievable).toBe(false);
    expect(badBep.bepUnits).toBeNull();
    expect(calculateMaxSupplierPrice(110_000, 30, 2_000)).toBe(75_000);

    // CSV formula injection & Asia/Jakarta date
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(ledgerToCsv(state.ledger)).toContain('Sewa stand');
    expect(jakartaDate(new Date('2026-12-07T18:00:00Z'))).toBe('2026-12-08');
  });
});
