import { describe, expect, it } from 'vitest';
import { createBackupPackage, validateAndNormalizeBackup } from './backup';
import { checkoutPOS } from './pos';
import { createInitialState } from './seed';

describe('Isolasi Demo/Produksi, Backup & Restore V4', () => {
  it('round-trip backup dan restore mempertahankan entitas dan relasi tanpa credential', () => {
    let state = createInitialState();
    state = checkoutPOS(state, {
      idempotencyKey: 'bkp-1',
      items: [{ sku: 'BR-001', discount: 0, issueVoucher: true }],
      channel: 'CFD',
      paymentMethod: 'Tunai',
      exactCash: true,
    });

    const pkg = createBackupPackage(state, 'production');
    expect(pkg.schemaVersion).toBe(2);
    expect(pkg.app).toBe('temu-kain');
    expect(pkg.environment).toBe('production');
    expect(pkg.counts.inventory).toBe(73);
    expect(pkg.counts.sales).toBe(1);
    expect(pkg.counts.vouchers).toBe(1);

    const rawJson = JSON.stringify(pkg);
    expect(rawJson).not.toContain('SERVICE_ROLE');
    expect(rawJson).not.toContain('access_token');

    const res = validateAndNormalizeBackup(JSON.parse(rawJson), {
      targetEnvironment: 'production',
    });
    expect(res.valid).toBe(true);
    expect(res.summary?.inventoryCount).toBe(73);
    expect(res.summary?.salesCount).toBe(1);
    expect(res.normalizedState?.sales[0].total).toBe(105_000);
  });

  it('menolak file versi tidak cocok, duplikat SKU, referensi rusak, dan backup demo ke produksi', () => {
    const state = createInitialState();
    const pkg = createBackupPackage(state, 'demo');

    // 1. Demo -> Production ditolak
    const demoToProd = validateAndNormalizeBackup(pkg, { targetEnvironment: 'production' });
    expect(demoToProd.valid).toBe(false);
    expect(demoToProd.errors[0]).toContain('MODE DEMO');

    // 2. Versi tidak didukung ditolak
    const badVer = validateAndNormalizeBackup({ ...pkg, schemaVersion: 99 });
    expect(badVer.valid).toBe(false);
    expect(badVer.errors[0]).toContain('tidak didukung');

    // 3. Duplikat SKU ditolak
    const dupPkg = createBackupPackage(state, 'production');
    dupPkg.data.inventory.push({ ...dupPkg.data.inventory[0] });
    const dupRes = validateAndNormalizeBackup(dupPkg, { targetEnvironment: 'production' });
    expect(dupRes.valid).toBe(false);
    expect(dupRes.errors[0]).toContain('Duplikat SKU');

    // 4. Referensi penjualan ke SKU tidak ada ditolak
    const brokenRef = createBackupPackage(state, 'production');
    brokenRef.data.sales.push({
      id: 's1',
      receiptNo: 'POS-1',
      idempotencyKey: 'k1',
      channel: 'CFD',
      customerName: '',
      lines: [
        {
          sku: 'TIDAK-ADA-999',
          name: 'X',
          kind: 'kain',
          unitPrice: 100000,
          discount: 0,
          netPrice: 100000,
          hppSnapshot: 50000,
        },
      ],
      subtotal: 100000,
      discountTotal: 0,
      total: 100000,
      totalHpp: 50000,
      paymentMethod: 'Tunai',
      cashTendered: 100000,
      cashChange: 0,
      qrisRef: null,
      qrisVerified: false,
      status: 'Completed',
      soldAt: new Date().toISOString(),
    });
    const brokenRes = validateAndNormalizeBackup(brokenRef, { targetEnvironment: 'production' });
    expect(brokenRes.valid).toBe(false);
    expect(brokenRes.errors[0]).toContain('TIDAK-ADA-999');
  });
});
