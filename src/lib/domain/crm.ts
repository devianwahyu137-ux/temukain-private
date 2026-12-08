import { escapeCsvCell, uid } from './format';
import { hasPermission } from './permissions';
import type { AppState, Customer, Role } from './types';

export interface NormalizedPhone {
  displayPhone: string; // e.g. 08813858262 (leading 0 preserved)
  waDigits: string; // e.g. 628813858262
}

export function normalizeIndonesianPhone(raw: string): NormalizedPhone | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const digits = trimmed.replace(/[^\d+]/g, '');
  let localDigits = '';

  if (digits.startsWith('+62')) {
    localDigits = `0${digits.slice(3)}`;
  } else if (digits.startsWith('62')) {
    localDigits = `0${digits.slice(2)}`;
  } else if (digits.startsWith('0')) {
    localDigits = digits;
  } else {
    throw new Error('Nomor telepon Indonesia harus diawali 0, 62, atau +62.');
  }

  if (!/^08\d{7,12}$/.test(localDigits)) {
    throw new Error('Format nomor HP Indonesia tidak valid (contoh: 08123456789).');
  }

  return {
    displayPhone: localDigits,
    waDigits: `62${localDigits.slice(1)}`,
  };
}

export function createCustomer(
  state: AppState,
  input: {
    name: string;
    phone?: string;
    promoConsent?: boolean;
    orderUpdatesConsent?: boolean;
    preferences?: string;
    targetPrice?: number | null;
    followUpDate?: string;
  },
): AppState {
  if (!input.name.trim()) throw new Error('Nama pelanggan wajib diisi.');
  const norm = normalizeIndonesianPhone(input.phone ?? '');

  if (norm) {
    const dup = state.customers.find((c) => {
      const existingNorm = c.phone ? normalizeIndonesianPhone(c.phone) : null;
      return existingNorm?.waDigits === norm.waDigits;
    });
    if (dup && dup.name.toLowerCase() !== input.name.trim().toLowerCase()) {
      throw new Error(
        `Nomor ${norm.displayPhone} sudah terdaftar atas nama "${dup.name}". Tinjau manual sebelum menyatukan data.`,
      );
    }
  }

  const customer: Customer = {
    id: uid('cust'),
    name: input.name.trim(),
    phone: norm ? norm.displayPhone : '',
    waConsent: Boolean(input.promoConsent),
    orderUpdatesConsent: Boolean(input.orderUpdatesConsent),
    optedOut: false,
    preferences: input.preferences?.trim() || '',
    targetPrice: input.targetPrice ?? null,
    followUpDate: input.followUpDate ?? '',
    notes: '',
    createdAt: new Date().toISOString(),
  };

  return {
    ...state,
    customers: [customer, ...state.customers],
  };
}

export function getPromoEligibleCustomers(customers: Customer[]): Customer[] {
  return customers.filter((c) => c.waConsent && !c.optedOut && Boolean(c.phone.trim()));
}

export function buildManualWhatsAppUrl(phone: string, message: string): string | null {
  const norm = normalizeIndonesianPhone(phone);
  if (!norm) return null;
  return `https://wa.me/${norm.waDigits}?text=${encodeURIComponent(message)}`;
}

export function exportCustomersCsv(customers: Customer[], role: Role | string): string {
  if (!hasPermission(role, 'export_customers')) {
    throw new Error('Akses ditolak: peran tidak memiliki izin mengekspor data pelanggan.');
  }
  const header = ['Nama', 'Telepon', 'Izin Promosi', 'Izin Info Pesanan', 'Opt-out', 'Preferensi', 'Hubungi Kembali'].join(',');
  const rows = customers.map((c) =>
    [
      escapeCsvCell(c.name),
      escapeCsvCell(c.phone),
      escapeCsvCell(c.waConsent ? 'Ya' : 'Tidak'),
      escapeCsvCell(c.orderUpdatesConsent ? 'Ya' : 'Tidak'),
      escapeCsvCell(c.optedOut ? 'Ya' : 'Tidak'),
      escapeCsvCell(c.preferences),
      escapeCsvCell(c.followUpDate),
    ].join(','),
  );
  return [header, ...rows].join('\n');
}
