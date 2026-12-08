import { describe, expect, it } from 'vitest';
import { openCfdSession } from './cfd';
import { checkoutPOS } from './pos';
import { createInitialState } from './seed';
import { applyV3Migration, toggleBundleEligible } from './v3';

describe('Kasir Mobile & Transaksi Penjualan (V4 Task 09)', () => {
  it('menolak tunai kurang atau input tunai kosong tanpa pilihan uang pas eksplisit', () => {
    const state = applyV3Migration(createInitialState(), {
      approvedBy: 'Owner',
      alignFloorForBx: true,
    });

    // Kosong tanpa exactCash ditolak
    expect(() =>
      checkoutPOS(state, {
        idempotencyKey: 'cash-empty',
        items: [{ sku: 'BR-001', discount: 0 }],
        channel: 'CFD',
        paymentMethod: 'Tunai',
      }),
    ).toThrow(/Uang Pas/);

    // Tunai kurang ditolak
    expect(() =>
      checkoutPOS(state, {
        idempotencyKey: 'cash-short',
        items: [{ sku: 'BR-001', discount: 0 }],
        channel: 'CFD',
        paymentMethod: 'Tunai',
        cashTendered: 100_000,
      }),
    ).toThrow(/kurang/);

    // Uang pas eksplisit berhasil
    const ok = checkoutPOS(state, {
      idempotencyKey: 'cash-exact',
      items: [{ sku: 'BR-001', discount: 0 }],
      channel: 'CFD',
      paymentMethod: 'Tunai',
      exactCash: true,
    });
    expect(ok.sales[0].cashTendered).toBe(120_000);
    expect(ok.sales[0].cashChange).toBe(0);
  });

  it('membedakan QRIS pending vs terverifikasi, menautkan sesi CFD, dan menolak double-submit / SKU non-Ready', () => {
    let state = applyV3Migration(createInitialState(), {
      approvedBy: 'Owner',
      alignFloorForBx: true,
    });
    state = openCfdSession(state, { location: 'Alun-Alun Wonosari' });
    const cfdId = state.cfdSessions[0].id;

    // QRIS pending (qrisVerified: false)
    state = checkoutPOS(state, {
      idempotencyKey: 'qris-pending',
      items: [{ sku: 'BR-002', discount: 0 }],
      channel: 'CFD',
      cfdSessionId: cfdId,
      paymentMethod: 'QRIS',
      qrisRef: 'RRN-001',
      qrisVerified: false,
    });
    expect(state.sales[0].qrisVerified).toBe(false);
    expect(state.sales[0].cfdSessionId).toBe(cfdId);

    // Double submit dengan idempotencyKey yang sama tidak menggandakan penjualan
    const dup = checkoutPOS(state, {
      idempotencyKey: 'qris-pending',
      items: [{ sku: 'BR-002', discount: 0 }],
      channel: 'CFD',
      paymentMethod: 'QRIS',
      qrisRef: 'RRN-001',
      qrisVerified: false,
    });
    expect(dup.sales).toHaveLength(1);

    // SKU Sold (BR-002) ditolak
    expect(() =>
      checkoutPOS(state, {
        idempotencyKey: 'sold-retry',
        items: [{ sku: 'BR-002', discount: 0 }],
        channel: 'CFD',
        paymentMethod: 'Tunai',
        exactCash: true,
      }),
    ).toThrow(/Sold/);

    // Bundle BR-001 + BP-001 QRIS terverifikasi
    state = toggleBundleEligible(state, 'BR-001', true);
    state = toggleBundleEligible(state, 'BP-001', true);
    state = checkoutPOS(state, {
      idempotencyKey: 'qris-bundle-ok',
      items: [
        { sku: 'BR-001', discount: 0 },
        { sku: 'BP-001', discount: 0 },
      ],
      bundlePairs: [['BR-001', 'BP-001']],
      channel: 'CFD',
      paymentMethod: 'QRIS',
      qrisRef: 'RRN-002',
      qrisVerified: true,
    });
    expect(state.sales[0].total).toBe(230_000);
    expect(state.sales[0].qrisVerified).toBe(true);
  });
});
