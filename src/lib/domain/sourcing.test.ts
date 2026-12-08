import { describe, expect, it } from 'vitest';
import { computeDashboardMetrics } from './finance';
import { createInitialState } from './seed';
import {
  allocateIntegerCosts,
  computeSupplierScore,
  createPurchaseOrder,
  payPurchaseOrder,
  receivePurchaseOrder,
} from './sourcing';

describe('Belanja Stok & Pemasok (V4 Task 14)', () => {
  it('menghitung skor pemasok 1-5 berbobot secara jujur dan tidak mengasumsikan 4 bila kosong', () => {
    const incomplete = computeSupplierScore({
      id: 's1',
      name: 'Toko A',
      location: 'Cawas',
      contact: '',
      moq: null,
      leadTimeDays: null,
      scoreQuality: 5,
      scorePrice: null,
      scoreMoq: 4,
      scoreConsistency: 4,
      scoreReturn: 4,
      scoreResponse: 4,
      redFlags: 'Luntur',
      notes: '',
    });
    expect(incomplete.isComplete).toBe(false);
    expect(incomplete.totalScore).toBeNull();
    expect(incomplete.hasRedFlag).toBe(true);

    const full = computeSupplierScore({
      id: 's2',
      name: 'Toko B',
      location: 'Pedan',
      contact: '',
      moq: 10,
      leadTimeDays: 3,
      scoreQuality: 5,
      scorePrice: 4,
      scoreMoq: 5,
      scoreConsistency: 4,
      scoreReturn: 5,
      scoreResponse: 5,
      redFlags: '',
      notes: '',
    });
    // 30*1 + 25*0.8 + 20*1 + 10*0.8 + 10*1 + 5*1 = 30 + 20 + 20 + 8 + 10 + 5 = 93
    expect(full.isComplete).toBe(true);
    expect(full.totalScore).toBe(93);
  });

  it('fixture 10 kain Rp750.000 + ongkir Rp30.000 = Rp78.000/item, partial receipt, dan kas/stok idempoten', () => {
    let state = createInitialState();
    state.settings.openingCash = 1_000_000;

    // 1. Buat PO: tidak langsung mengurangi kas
    state = createPurchaseOrder(state, {
      supplierId: '',
      orderDate: '2026-12-08',
      status: 'Ordered',
      itemsSummary: '10x Batik Reguler',
      qty: 10,
      subtotal: 750_000,
      shippingCost: 30_000,
      surveyCost: 15_000,
    });
    const poId = state.purchaseOrders[0].id;
    expect(computeDashboardMetrics(state).cashBalance).toBe(1_000_000);

    // 2. Bayar PO Rp780.000 idempoten
    state = payPurchaseOrder(state, {
      purchaseOrderId: poId,
      idempotencyKey: 'pay-po-1',
      amount: 780_000,
      accountCode: 'KAS_FISIK',
    });
    state = payPurchaseOrder(state, {
      purchaseOrderId: poId,
      idempotencyKey: 'pay-po-1',
      amount: 780_000,
      accountCode: 'KAS_FISIK',
    });
    expect(computeDashboardMetrics(state).cashBalance).toBe(220_000);
    expect(state.purchaseOrders[0].paidAmount).toBe(780_000);

    // 3. Terima penuh 10 kain -> masing-masing HPP tepat Rp78.000
    state = receivePurchaseOrder(state, {
      purchaseOrderId: poId,
      idempotencyKey: 'rec-po-1',
      goodQty: 10,
      defectQty: 0,
      prefix: 'BR',
      itemName: 'Batik reguler baru',
      kind: 'kain',
      sellingPrice: 120_000,
      minimumPrice: 120_000,
    });
    // Idempotent replay tidak menambah stok dua kali
    state = receivePurchaseOrder(state, {
      purchaseOrderId: poId,
      idempotencyKey: 'rec-po-1',
      goodQty: 10,
      defectQty: 0,
      prefix: 'BR',
      itemName: 'Batik reguler baru',
      kind: 'kain',
      sellingPrice: 120_000,
      minimumPrice: 120_000,
    });

    expect(state.inventory).toHaveLength(83);
    const added = state.inventory.slice(73);
    expect(added.every((i) => i.hpp === 78_000)).toBe(true);
    expect(state.purchaseOrders[0].status).toBe('Received');

    // 4. Uji partial receipt + defect & alokasi integer tidak pas (100000 / 3 = 33334, 33333, 33333)
    const alloc = allocateIntegerCosts(100_000, 3);
    expect(alloc).toEqual([33_334, 33_333, 33_333]);
    expect(alloc.reduce((s, n) => s + n, 0)).toBe(100_000);

    state = createPurchaseOrder(state, {
      supplierId: '',
      orderDate: '2026-12-08',
      status: 'Ordered',
      itemsSummary: '5x Lurik',
      qty: 5,
      subtotal: 375_000,
      shippingCost: 15_000,
      surveyCost: 0,
    });
    const po2Id = state.purchaseOrders[0].id;
    state = receivePurchaseOrder(state, {
      purchaseOrderId: po2Id,
      idempotencyKey: 'rec-partial-1',
      goodQty: 2,
      defectQty: 1,
      prefix: 'LG',
      itemName: 'Lurik Garutan',
      kind: 'kain',
      sellingPrice: 110_000,
      minimumPrice: 110_000,
    });
    expect(state.purchaseOrders[0].status).toBe('Partial');
    expect(state.purchaseOrders[0].receivedQty).toBe(2);
    expect(state.purchaseOrders[0].defectQty).toBe(1);
    expect(state.inventory.filter((i) => i.status === 'Defect')).toHaveLength(1);
  });
});
