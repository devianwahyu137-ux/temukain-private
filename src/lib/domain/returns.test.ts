import { describe, expect, it } from 'vitest';
import { computeDashboardMetrics } from './finance';
import { checkoutPOS, processSaleReturnOrVoid } from './pos';
import { createInitialState } from './seed';
import { createTailoringOrder } from './tailoring';
import { applyV3Migration, toggleBundleEligible } from './v3';

describe('Retur, Pembatalan & Koreksi Transaksi (V4 Task 10)', () => {
  it('retur sebagian bundle mengembalikan alokasi historis Rp115.000, barang cacat tidak dijual ulang, dan double refund ditolak', () => {
    let state = applyV3Migration(createInitialState(), {
      approvedBy: 'Owner',
      alignFloorForBx: true,
    });
    state.settings.openingCash = 200_000;
    state = toggleBundleEligible(state, 'BR-001', true);
    state = toggleBundleEligible(state, 'BP-001', true);

    state = checkoutPOS(state, {
      idempotencyKey: 'sale-bnd',
      items: [
        { sku: 'BR-001', discount: 0 },
        { sku: 'BP-001', discount: 0 },
      ],
      bundlePairs: [['BR-001', 'BP-001']],
      channel: 'CFD',
      paymentMethod: 'Tunai',
      exactCash: true,
    });
    const saleId = state.sales[0].id;

    // Retur sebagian BR-001 dengan kondisi cacat
    state = processSaleReturnOrVoid(state, {
      saleId,
      idempotencyKey: 'ret-1',
      reason: 'Sobek bagian tepi',
      actor: 'owner',
      lines: [{ sku: 'BR-001', condition: 'cacat' }],
    });

    expect(state.sales[0].status).toBe('PartialRefund');
    expect(state.sales[0].refundedAmount).toBe(115_000);
    expect(state.inventory.find((i) => i.sku === 'BR-001')?.status).toBe('Defect');
    expect(state.inventory.find((i) => i.sku === 'BP-001')?.status).toBe('Sold');

    // Saldo, omzet, HPP konsisten (230k - 115k = 115k; HPP tersisa BP-001 = 80k; kas = 200k + 230k - 115k = 315k)
    const m = computeDashboardMetrics(state);
    expect(m.posRevenue).toBe(115_000);
    expect(m.posCogs).toBe(80_000);
    expect(m.cashBalance).toBe(315_000);

    // Double refund pada SKU yang sama ditolak
    expect(() =>
      processSaleReturnOrVoid(state, {
        saleId,
        idempotencyKey: 'ret-2-dup',
        reason: 'Coba refund ulang',
        lines: [{ sku: 'BR-001', condition: 'layak_jual' }],
      }),
    ).toThrow(/double refund/);

    // Barang cacat (BR-001) tidak bisa dijual ulang di POS
    expect(() =>
      checkoutPOS(state, {
        idempotencyKey: 'resell-defect',
        items: [{ sku: 'BR-001', discount: 0 }],
        channel: 'CFD',
        paymentMethod: 'Tunai',
        exactCash: true,
      }),
    ).toThrow(/Defect/);
  });

  it('retur penuh dengan voucher terpakai mencatat eskalasi owner dan tidak menghapus histori', () => {
    let state = applyV3Migration(createInitialState(), {
      approvedBy: 'Owner',
      alignFloorForBx: true,
    });
    state.settings.rateHem = 90_000;
    state.settings.tailoringQuotaWeekly = 5;
    state.settings.estProductionCost = 60_000;

    state = checkoutPOS(state, {
      idempotencyKey: 'sale-with-vch',
      items: [{ sku: 'BR-002', discount: 0, issueVoucher: true }],
      channel: 'Workshop',
      paymentMethod: 'Tunai',
      exactCash: true,
    });
    const saleId = state.sales[0].id;
    const vCode = state.vouchers[0].code;

    // Redeem voucher di pesanan jahit
    state = createTailoringOrder(state, {
      isServiceOnly: true,
      customerName: 'Siti',
      model: 'hem',
      deposit: 85_000,
      method: 'Tunai',
      dueDate: '2099-01-10',
      fabricCheckedByIbu: true,
      voucherCode: vCode,
    });

    // Retur penuh saleId
    state = processSaleReturnOrVoid(state, {
      saleId,
      idempotencyKey: 'ret-full-vch',
      reason: 'Pelanggan tukar',
      lines: [{ sku: 'BR-002', condition: 'layak_jual' }],
    });

    expect(state.sales[0].status).toBe('Voided');
    expect(state.inventory.find((i) => i.sku === 'BR-002')?.status).toBe('Ready');
    expect(state.orders).toHaveLength(1); // Order tetap ada
    expect(state.sales[0].returns?.[0].escalationNote).toContain('eskalasi');
  });
});
