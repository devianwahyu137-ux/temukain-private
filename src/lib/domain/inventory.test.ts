import { describe, expect, it } from 'vitest';
import {
  adjustItemStatus,
  recordPhysicalStockCheck,
  updateItemDetails,
} from './inventory';
import { checkoutPOS } from './pos';
import { createInitialState } from './seed';
import { exportSanitizedPublicCatalog } from './v3';

describe('Stok Barang & Identitas Produk (V4 Task 07)', () => {
  it('edit detail tidak mengubah HPP atau histori dan foto invalid ditolak', () => {
    let state = createInitialState();
    const beforeHpp = state.inventory.find((i) => i.sku === 'BR-001')?.hpp;

    state = updateItemDetails(state, 'BR-001', {
      motif: 'Parang Rusak',
      color: 'Sogan',
      material: 'Katun Primis',
      location: 'Rak A',
      photoDataUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
    });

    const updated = state.inventory.find((i) => i.sku === 'BR-001')!;
    expect(updated.hpp).toBe(beforeHpp);
    expect(updated.motif).toBe('Parang Rusak');
    expect(updated.color).toBe('Sogan');
    expect(updated.material).toBe('Katun Primis');

    // Foto SVG/format tidak valid ditolak
    expect(() =>
      updateItemDetails(state, 'BR-001', {
        photoDataUrl: 'data:image/svg+xml;base64,PHN2Zz4=',
      }),
    ).toThrow(/JPEG, PNG, atau WebP/);

    // Foto privat tidak ikut ekspor katalog publik otomatis
    const pub = exportSanitizedPublicCatalog(state);
    expect(JSON.stringify(pub)).not.toContain('photoDataUrl');
  });

  it('menegakkan transisi status yang sah dan mencatat opname fisik', () => {
    let state = createInitialState();

    // Ready -> Defect -> Ready
    state = adjustItemStatus(state, 'BR-002', 'Defect', 'Benang tertarik');
    expect(state.inventory.find((i) => i.sku === 'BR-002')?.status).toBe('Defect');

    // Defect -> Reserved ditolak langsung
    expect(() => adjustItemStatus(state, 'BR-002', 'Reserved', 'Test')).toThrow();

    // Defect -> Ready sah
    state = adjustItemStatus(state, 'BR-002', 'Ready', 'Sudah diperbaiki');
    expect(state.inventory.find((i) => i.sku === 'BR-002')?.status).toBe('Ready');

    // Sold tidak bisa diubah lewat adjustment biasa
    state = checkoutPOS(state, {
      idempotencyKey: 'inv-sold-test',
      items: [{ sku: 'BR-003', discount: 0 }],
      channel: 'CFD',
      paymentMethod: 'Tunai',
      exactCash: true,
    });
    expect(() => adjustItemStatus(state, 'BR-003', 'Ready', 'Manual')).toThrow();

    // Opname fisik tercatat di auditLogs
    state = recordPhysicalStockCheck(state, ['BR-001', 'BR-002'], 'Opname pra-CFD');
    expect(state.auditLogs[0].action).toBe('physical_stock_check');
    expect(state.auditLogs[0].detail).toContain('2 SKU');
  });
});
