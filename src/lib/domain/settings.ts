import type { Settings } from './types';

export function parseNullableMoneyInput(raw: string, label: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  if (!/^-?\d+$/.test(trimmed)) {
    throw new Error(`${label} harus berupa bilangan bulat (rupiah integer).`);
  }
  const n = Number(trimmed);
  if (!Number.isSafeInteger(n) || n < 0) {
    throw new Error(`${label} harus berupa angka non-negatif (>= 0).`);
  }
  return n;
}

export function parseRequiredMoneyInput(raw: string, label: string): number {
  const val = parseNullableMoneyInput(raw, label);
  if (val === null) {
    throw new Error(`${label} wajib diisi.`);
  }
  return val;
}

export function parsePercentInput(raw: string, label: string): number {
  const trimmed = raw.trim();
  if (!/^-?\d+$/.test(trimmed)) {
    throw new Error(`${label} harus berupa bilangan bulat 0–100.`);
  }
  const n = Number(trimmed);
  if (n < 0 || n > 100) {
    throw new Error(`${label} harus berada di antara 0 dan 100%.`);
  }
  return n;
}

export function parsePositiveIntInput(raw: string, label: string): number {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    throw new Error(`${label} harus berupa bilangan bulat positif.`);
  }
  const n = Number(trimmed);
  if (!Number.isSafeInteger(n) || n <= 0) {
    throw new Error(`${label} harus lebih besar dari 0.`);
  }
  return n;
}

export interface SettingsFormInput {
  businessName: string;
  address: string;
  waNumber: string;
  instagramHandle: string;
  accountingScope: 'temu_kain' | 'gabungan_opsional';
  standSize: string;
  openingCash: string;
  openingBank: string;
  sourcingBudget: string;
  sourcingReserve: string;
  tailoringQuotaWeekly: string;
  rateHem: string;
  rateBlus: string;
  rateTunik: string;
  rateGamis: string;
  rateFuring: string;
  estProductionCost: string;
  estInitialCost: string;
  maxDiscountPerItem: string;
  dpPercent: string;
  voucherValidityDays: string;
  packagingCost: string;
  cfdRoutineFixedCost: string;
  cfdLaunchingPropCost: string;
  qrisMdrBps: string;
}

export function validateAndBuildSettings(
  prev: Settings,
  form: SettingsFormInput,
): Settings {
  if (!form.businessName.trim()) {
    throw new Error('Nama usaha wajib diisi.');
  }
  const qrisMdrBps = parseRequiredMoneyInput(form.qrisMdrBps, 'MDR QRIS (bps)');
  if (qrisMdrBps > 10000) {
    throw new Error('MDR QRIS (bps) tidak boleh melebihi 10000 (100%).');
  }

  return {
    ...prev,
    businessName: form.businessName.trim(),
    address: form.address.trim() || null,
    waNumber: form.waNumber.trim() || null,
    instagramHandle: form.instagramHandle.trim() || null,
    accountingScope: form.accountingScope,
    standSize: form.standSize.trim() || null,
    openingCash: parseNullableMoneyInput(form.openingCash, 'Kas awal tunai'),
    openingBank: parseNullableMoneyInput(form.openingBank, 'Kas awal bank'),
    sourcingBudget: parseNullableMoneyInput(form.sourcingBudget, 'Plafon sourcing'),
    sourcingReserve: parseNullableMoneyInput(form.sourcingReserve, 'Cadangan sourcing'),
    tailoringQuotaWeekly: parseNullableMoneyInput(form.tailoringQuotaWeekly, 'Kuota jahit mingguan'),
    rateHem: parseNullableMoneyInput(form.rateHem, 'Tarif Hem'),
    rateBlus: parseNullableMoneyInput(form.rateBlus, 'Tarif Blus'),
    rateTunik: parseNullableMoneyInput(form.rateTunik, 'Tarif Tunik'),
    rateGamis: parseNullableMoneyInput(form.rateGamis, 'Tarif Gamis'),
    rateFuring: parseNullableMoneyInput(form.rateFuring, 'Tarif Furing'),
    estProductionCost: parseNullableMoneyInput(form.estProductionCost, 'Est. biaya produksi'),
    estInitialCost: parseNullableMoneyInput(form.estInitialCost, 'Biaya awal non-recoverable'),
    maxDiscountPerItem: parseRequiredMoneyInput(form.maxDiscountPerItem, 'Diskon maksimal/item'),
    dpPercent: parsePercentInput(form.dpPercent, 'Persentase DP'),
    voucherValidityDays: parsePositiveIntInput(form.voucherValidityDays, 'Masa berlaku voucher'),
    packagingCost: parseRequiredMoneyInput(form.packagingCost, 'Biaya kemasan'),
    cfdRoutineFixedCost: parseRequiredMoneyInput(form.cfdRoutineFixedCost, 'Anggaran CFD rutin'),
    cfdLaunchingPropCost: parseRequiredMoneyInput(form.cfdLaunchingPropCost, 'Anggaran properti launching'),
    qrisMdrBps,
  };
}
