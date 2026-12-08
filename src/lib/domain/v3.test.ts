import { describe, expect, it } from 'vitest';
import { computeDashboardMetrics } from './finance';
import { checkoutPOS } from './pos';
import { createInitialState } from './seed';
import {
  applyV3Migration,
  exportSanitizedPublicCatalog,
  isBundleCandidate,
  previewV3Migration,
  toggleBundleEligible,
} from './v3';

describe('KainOps V3 Pricing, Migration & Bundle Rules', () => {
  it('dry-run dan migrasi V3 menghasilkan potensi Rp7.880.000 / laba Rp2.470.000 tanpa menimpa data Sold/Reserved/transaksi', () => {
    let state = createInitialState();

    // Simulasikan 1 transaksi historis v2 sebelum migrasi
    state = checkoutPOS(state, {
      idempotencyKey: 'hist-v2',
      items: [{ sku: 'BR-001', discount: 0, issueVoucher: true }],
      channel: 'Workshop',
      paymentMethod: 'Tunai',
      exactCash: true,
    });

    const preview = previewV3Migration(state);
    expect(preview).toHaveLength(72); // BR-001 Sold tidak ikut
    const bxRow = preview.find((r) => r.sku === 'BX-001');
    expect(bxRow?.needsReview).toBe(true);
    expect(bxRow?.reviewReason).toContain('Floor lama');

    // Terapkan migrasi V3
    state = applyV3Migration(state, { approvedBy: 'Owner', alignFloorForBx: true });
    // Idempotent second call
    const state2 = applyV3Migration(state, { approvedBy: 'Owner', alignFloorForBx: true });
    expect(state2).toBe(state);

    // Transaksi historis v2 tetap Rp105.000 dan BR-001 tetap Sold harga lama
    expect(state.sales[0].total).toBe(105_000);
    expect(state.inventory.find((i) => i.sku === 'BR-001')?.status).toBe('Sold');
    expect(state.inventory.find((i) => i.sku === 'BR-001')?.price).toBe(105_000);
    expect(state.vouchers).toHaveLength(1);

    // Cek total V3 penuh pada fresh opening 73 SKU
    const freshV3 = applyV3Migration(createInitialState(), {
      approvedBy: 'Owner',
      alignFloorForBx: true,
    });
    const m = computeDashboardMetrics(freshV3);
    expect(m.readyCount).toBe(73);
    expect(m.readyHppValue).toBe(5_410_000);
    expect(m.readyPotentialRevenue).toBe(7_880_000);
    expect(m.readyPotentialProfit).toBe(2_470_000);
  });

  it('menjalankan promo bundle V3 (2 kain = Rp230.000), menolak non-eligible, BX, duplicate, dan voucher stacking', () => {
    let state = applyV3Migration(createInitialState(), {
      approvedBy: 'Owner',
      alignFloorForBx: true,
    });

    expect(isBundleCandidate(state.inventory.find((i) => i.sku === 'BR-001')!)).toBe(true);
    expect(isBundleCandidate(state.inventory.find((i) => i.sku === 'BX-001')!)).toBe(false);

    // Tidak bisa tandai BX-001 sebagai bundle
    expect(() => toggleBundleEligible(state, 'BX-001', true)).toThrow();

    // Tandai BR-001, BP-001, BR-002 sebagai bundleEligible
    state = toggleBundleEligible(state, 'BR-001', true);
    state = toggleBundleEligible(state, 'BP-001', true);
    state = toggleBundleEligible(state, 'BR-002', true);

    // Bundle + voucher ditolak
    expect(() =>
      checkoutPOS(state, {
        idempotencyKey: 'bnd-vch',
        items: [
          { sku: 'BR-001', discount: 0, issueVoucher: true },
          { sku: 'BP-001', discount: 0 },
        ],
        bundlePairs: [['BR-001', 'BP-001']],
        channel: 'CFD',
        paymentMethod: 'Tunai',
      }),
    ).toThrow(/voucher/);

    // Bundle tanpa flag bundleEligible (BP-002) ditolak
    expect(() =>
      checkoutPOS(state, {
        idempotencyKey: 'bnd-noflag',
        items: [
          { sku: 'BR-001', discount: 0 },
          { sku: 'BP-002', discount: 0 },
        ],
        bundlePairs: [['BR-001', 'BP-002']],
        channel: 'CFD',
        paymentMethod: 'Tunai',
      }),
    ).toThrow();

    // 3 kain eligible dengan 1 pair -> 230k + 120k = 350k, HPP 75+80+75 = 230k, gross 120k
    state = checkoutPOS(state, {
      idempotencyKey: 'bnd-ok-3',
      items: [
        { sku: 'BR-001', discount: 0 },
        { sku: 'BP-001', discount: 0 },
        { sku: 'BR-002', discount: 0 },
      ],
      bundlePairs: [['BR-001', 'BP-001']],
      channel: 'CFD',
      paymentMethod: 'Tunai',
      exactCash: true,
    });

    expect(state.sales[0].total).toBe(350_000);
    expect(state.sales[0].totalHpp).toBe(230_000);
    expect(state.sales[0].discountTotal).toBe(10_000);
    expect(state.vouchers).toHaveLength(0);

    // Multi-pasangan (4 eligible = 2 pasang = Rp460.000)
    state = toggleBundleEligible(state, 'BP-002', true);
    state = toggleBundleEligible(state, 'BR-003', true);
    state = toggleBundleEligible(state, 'BP-003', true);
    state = toggleBundleEligible(state, 'BR-004', true);
    state = checkoutPOS(state, {
      idempotencyKey: 'bnd-multi-2',
      items: [
        { sku: 'BP-002', discount: 0 },
        { sku: 'BR-003', discount: 0 },
        { sku: 'BP-003', discount: 0 },
        { sku: 'BR-004', discount: 0 },
      ],
      bundlePairs: [
        ['BP-002', 'BR-003'],
        ['BP-003', 'BR-004'],
      ],
      channel: 'CFD',
      paymentMethod: 'Tunai',
      exactCash: true,
    });
    expect(state.sales[0].total).toBe(460_000);

    // SKU sama dalam pair atau dua pair ditolak
    state = toggleBundleEligible(state, 'BR-005', true);
    expect(() =>
      checkoutPOS(state, {
        idempotencyKey: 'bnd-same-sku',
        items: [{ sku: 'BR-005', discount: 0 }],
        bundlePairs: [['BR-005', 'BR-005']],
        channel: 'CFD',
        paymentMethod: 'Tunai',
      }),
    ).toThrow();

    // Floor Rp120.000 batik satuan menolak diskon manual Rp5.000
    expect(() =>
      checkoutPOS(state, {
        idempotencyKey: 'floor-v3',
        items: [{ sku: 'BR-005', discount: 5_000 }],
        channel: 'CFD',
        paymentMethod: 'Tunai',
      }),
    ).toThrow(/minimum/);
  });

  it('ekspor katalog publik sanitized tidak pernah membocorkan HPP, minimumPrice, atau data pelanggan', () => {
    const state = applyV3Migration(createInitialState(), {
      approvedBy: 'Owner',
      alignFloorForBx: true,
    });
    const pub = exportSanitizedPublicCatalog(state);
    expect(pub).toHaveLength(73);
    const json = JSON.stringify(pub);
    expect(json).not.toContain('hpp');
    expect(json).not.toContain('minimumPrice');
    expect(json).not.toContain('supplierId');
  });
});
