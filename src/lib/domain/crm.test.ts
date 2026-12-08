import { describe, expect, it } from 'vitest';
import {
  buildManualWhatsAppUrl,
  createCustomer,
  exportCustomersCsv,
  getPromoEligibleCustomers,
  normalizeIndonesianPhone,
} from './crm';
import { checkoutPOS } from './pos';
import { createInitialState } from './seed';

describe('Pelanggan, Privasi & WhatsApp (V4 Task 16)', () => {
  it('normalisasi nomor Indonesia mempertahankan nol di display dan menolak format invalid', () => {
    const n1 = normalizeIndonesianPhone('+62 881-3858-262')!;
    expect(n1.displayPhone).toBe('08813858262');
    expect(n1.waDigits).toBe('628813858262');

    expect(() => normalizeIndonesianPhone('12345')).toThrow();
    expect(() => normalizeIndonesianPhone('021-abc')).toThrow();
  });

  it('kontak tanpa izin promosi tidak masuk kampanye, role tanpa izin ditolak ekspor, dan pembeli anonim bisa transaksi', () => {
    let state = createInitialState();

    // Pembeli anonim bisa transaksi POS
    state = checkoutPOS(state, {
      idempotencyKey: 'anon-pos',
      items: [{ sku: 'BR-001', discount: 0 }],
      channel: 'CFD',
      paymentMethod: 'Tunai',
      exactCash: true,
    });
    expect(state.sales[0].customerName).toBe('');

    // Pelanggan 1: hanya izin info pesanan, TANPA izin promosi
    state = createCustomer(state, {
      name: 'Ibu Sari',
      phone: '+628123456789',
      promoConsent: false,
      orderUpdatesConsent: true,
    });

    // Pelanggan 2: dengan izin promosi
    state = createCustomer(state, {
      name: 'Pak Budi',
      phone: '081298765432',
      promoConsent: true,
      orderUpdatesConsent: true,
    });

    // Nomor sama beda nama ditolak tanpa review manual
    expect(() =>
      createCustomer(state, {
        name: 'Orang Lain',
        phone: '6281298765432',
      }),
    ).toThrow(/terdaftar/);

    const promoList = getPromoEligibleCustomers(state.customers);
    expect(promoList).toHaveLength(1);
    expect(promoList[0].name).toBe('Pak Budi');

    // Role kasir tidak bisa ekspor pelanggan
    expect(() => exportCustomersCsv(state.customers, 'kasir')).toThrow(/Akses ditolak/);
    expect(exportCustomersCsv(state.customers, 'ibu')).toContain('Ibu Sari');

    // Click-to-chat menghasilkan URL wa.me manual (tidak auto-send)
    const waUrl = buildManualWhatsAppUrl('08813858262', 'Halo Temu Kain');
    expect(waUrl).toBe('https://wa.me/628813858262?text=Halo%20Temu%20Kain');
  });
});
