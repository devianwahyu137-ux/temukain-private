import { describe, expect, it } from 'vitest';
import { checkoutPOS } from './pos';
import { createInitialState } from './seed';
import {
  parseNullableMoneyInput,
  parsePercentInput,
  validateAndBuildSettings,
  type SettingsFormInput,
} from './settings';

function makeForm(overrides: Partial<SettingsFormInput> = {}): SettingsFormInput {
  return {
    businessName: 'Temu Kain',
    address: 'Wukirsari, Baleharjo, Wonosari, Gunungkidul, DI Yogyakarta',
    waNumber: '08813858262',
    instagramHandle: '@temukain_',
    accountingScope: 'temu_kain',
    standSize: '',
    openingCash: '',
    openingBank: '',
    sourcingBudget: '',
    sourcingReserve: '',
    tailoringQuotaWeekly: '',
    rateHem: '',
    rateBlus: '',
    rateTunik: '',
    rateGamis: '',
    rateFuring: '',
    estProductionCost: '',
    estInitialCost: '',
    maxDiscountPerItem: '5000',
    dpPercent: '50',
    voucherValidityDays: '30',
    packagingCost: '2000',
    cfdRoutineFixedCost: '130000',
    cfdLaunchingPropCost: '145000',
    qrisMdrBps: '70',
    ...overrides,
  };
}

describe('Pengaturan Bisnis & Kebijakan Pencatatan (V4 Task 05)', () => {
  it('membedakan input kosong (null) dari nol terkonfirmasi (0)', () => {
    expect(parseNullableMoneyInput('', 'Kas')).toBeNull();
    expect(parseNullableMoneyInput('0', 'Kas')).toBe(0);

    const base = createInitialState().settings;
    const updated = validateAndBuildSettings(
      base,
      makeForm({ openingCash: '0', rateHem: '' }),
    );
    expect(updated.openingCash).toBe(0);
    expect(updated.rateHem).toBeNull();
    expect(updated.accountingScope).toBe('temu_kain');
  });

  it('menolak nilai negatif, pecahan, atau persentase di luar 0-100', () => {
    const base = createInitialState().settings;
    expect(() => parseNullableMoneyInput('-1000', 'Kas')).toThrow();
    expect(() => parseNullableMoneyInput('1000.5', 'Kas')).toThrow();
    expect(() => parsePercentInput('105', 'DP')).toThrow();
    expect(() =>
      validateAndBuildSettings(base, makeForm({ dpPercent: '120' })),
    ).toThrow();
    expect(() =>
      validateAndBuildSettings(base, makeForm({ voucherValidityDays: '0' })),
    ).toThrow();
  });

  it('penjualan kain POS tetap berjalan saat tarif jahit null dan perubahan settings tidak mengubah transaksi lama', () => {
    let state = createInitialState();
    expect(state.settings.rateHem).toBeNull();
    expect(state.settings.tailoringQuotaWeekly).toBeNull();

    state = checkoutPOS(state, {
      idempotencyKey: 'pos-null-rates',
      items: [{ sku: 'BR-001', discount: 0 }],
      channel: 'CFD',
      paymentMethod: 'Tunai',
      exactCash: true,
    });
    expect(state.sales).toHaveLength(1);
    const oldSaleTotal = state.sales[0].total;

    // Ubah settings setelah penjualan
    state = {
      ...state,
      settings: validateAndBuildSettings(
        state.settings,
        makeForm({ maxDiscountPerItem: '0', openingCash: '250000', rateHem: '90000' }),
      ),
    };
    expect(state.sales[0].total).toBe(oldSaleTotal);
    expect(state.ledger).toHaveLength(1); // Tidak ada jurnal beban otomatis
  });
});
