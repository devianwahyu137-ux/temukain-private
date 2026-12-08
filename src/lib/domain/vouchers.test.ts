import { describe, expect, it } from 'vitest';
import { checkoutPOS, processSaleReturnOrVoid } from './pos';
import { createInitialState } from './seed';
import { createTailoringOrder } from './tailoring';
import { applyV3Migration, toggleBundleEligible } from './v3';

describe('Voucher Jahit & Perlindungan Promo (V4 Task 17)', () => {
  it('kain normal eligible, bundle/nonaktif tidak eligible, dan perubahan setting tidak mengubah voucher terbit', () => {
    let state = applyV3Migration(createInitialState(), {
      approvedBy: 'Owner',
      alignFloorForBx: true,
    });

    // 1. Kain normal -> terbit 1 voucher Rp5.000
    state = checkoutPOS(state, {
      idempotencyKey: 'vch-norm',
      items: [{ sku: 'BR-001', discount: 0, issueVoucher: true }],
      channel: 'CFD',
      paymentMethod: 'Tunai',
      exactCash: true,
      now: new Date('2026-12-13T02:00:00Z'), // 09:00 WIB
    });
    expect(state.vouchers).toHaveLength(1);
    const oldExp = state.vouchers[0].expiresAt;

    // Ubah setting voucher setelah terbit -> voucher lama tidak berubah
    state.settings.voucherNominal = 10_000;
    state.settings.voucherValidityDays = 7;
    expect(state.vouchers[0].discountAmount).toBe(5_000);
    expect(state.vouchers[0].expiresAt).toBe(oldExp);

    // 2. Bundle tidak boleh terbit voucher
    state = toggleBundleEligible(state, 'BR-002', true);
    state = toggleBundleEligible(state, 'BP-001', true);
    expect(() =>
      checkoutPOS(state, {
        idempotencyKey: 'vch-bnd',
        items: [
          { sku: 'BR-002', discount: 0, issueVoucher: true },
          { sku: 'BP-001', discount: 0 },
        ],
        bundlePairs: [['BR-002', 'BP-001']],
        channel: 'CFD',
        paymentMethod: 'Tunai',
        exactCash: true,
      }),
    ).toThrow(/voucher/);

    // 3. Kebijakan voucher nonaktif -> tolak penerbitan
    state.settings.voucherEnabled = false;
    expect(() =>
      checkoutPOS(state, {
        idempotencyKey: 'vch-disabled',
        items: [{ sku: 'BR-003', discount: 0, issueVoucher: true }],
        channel: 'CFD',
        paymentMethod: 'Tunai',
        exactCash: true,
      }),
    ).toThrow(/belum diaktifkan/);
  });

  it('menolak voucher expired (Jakarta), double redemption, dan membatalkan voucher aktif saat retur', () => {
    let state = applyV3Migration(createInitialState(), {
      approvedBy: 'Owner',
      alignFloorForBx: true,
    });
    state.settings.tailoringQuotaWeekly = 5;
    state.settings.rateHem = 80_000;
    state.settings.estProductionCost = 50_000;

    state = checkoutPOS(state, {
      idempotencyKey: 'vch-exp-test',
      items: [{ sku: 'BR-001', discount: 0, issueVoucher: true }],
      channel: 'Workshop',
      paymentMethod: 'Tunai',
      exactCash: true,
      now: new Date('2026-12-01T02:00:00Z'),
    });
    const code = state.vouchers[0].code;

    // Expired pada 2027-02-01 WIB ditolak
    expect(() =>
      createTailoringOrder(state, {
        isServiceOnly: true,
        customerName: 'Ibu Ani',
        model: 'hem',
        deposit: 75_000,
        method: 'Tunai',
        dueDate: '2027-02-10',
        fabricCheckedByIbu: true,
        voucherCode: code,
        now: new Date('2027-02-01T02:00:00Z'),
      }),
    ).toThrow(/kedaluwarsa/);

    // Redeem sah sebelum expired
    state = createTailoringOrder(state, {
      isServiceOnly: true,
      customerName: 'Ibu Ani',
      model: 'hem',
      deposit: 75_000,
      method: 'Tunai',
      dueDate: '2026-12-20',
      fabricCheckedByIbu: true,
      voucherCode: code,
      now: new Date('2026-12-10T02:00:00Z'),
    });
    expect(state.vouchers[0].status).toBe('redeemed');

    // Double redemption ditolak
    expect(() =>
      createTailoringOrder(state, {
        isServiceOnly: true,
        customerName: 'Pak Budi',
        model: 'hem',
        deposit: 75_000,
        method: 'Tunai',
        dueDate: '2026-12-20',
        fabricCheckedByIbu: true,
        voucherCode: code,
        now: new Date('2026-12-10T02:00:00Z'),
      }),
    ).toThrow(/redeemed/);

    // Retur penjualan asal membatalkan voucher yang masih aktif
    state = checkoutPOS(state, {
      idempotencyKey: 'vch-ret-src',
      items: [{ sku: 'BR-002', discount: 0, issueVoucher: true }],
      channel: 'Workshop',
      paymentMethod: 'Tunai',
      exactCash: true,
    });
    const sale2Id = state.sales[0].id;
    state = processSaleReturnOrVoid(state, {
      saleId: sale2Id,
      idempotencyKey: 'ret-vch-2',
      reason: 'Batal beli',
      lines: [{ sku: 'BR-002', condition: 'layak_jual' }],
    });
    expect(state.vouchers[0].status).toBe('void');
  });
});
