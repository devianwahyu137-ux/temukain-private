import { describe, expect, it } from 'vitest';
import {
  exportOrderSlipPdfBuffer,
  exportReportToPdfBuffer,
  exportSaleReceiptPdfBuffer,
} from './pdf';
import { checkoutPOS } from './pos';
import { createInitialState } from './seed';
import { createTailoringOrder } from './tailoring';
import { applyV3Migration } from './v3';

describe('Ekspor PDF Laporan A4 & Bukti Pelanggan A6/A5 (V4 Task 21)', () => {
  it('menghasilkan PDF A4 multi-halaman untuk laporan stok 73 SKU dengan header %PDF- dan label DEMO', () => {
    const state = createInitialState();
    const { filename, buffer, pageCount } = exportReportToPdfBuffer(
      state,
      { reportType: 'inventory' },
      { role: 'owner', dataMode: 'demo' },
    );
    expect(filename).toMatch(/^TemuKain_Stok_\d{4}-\d{2}\.pdf$/);
    expect(Buffer.from(buffer.slice(0, 5)).toString('ascii')).toBe('%PDF-');
    expect(pageCount).toBeGreaterThanOrEqual(2);

    // Role kasir ditolak untuk laporan keuangan
    expect(() =>
      exportReportToPdfBuffer(state, { reportType: 'finance' }, { role: 'kasir' }),
    ).toThrow(/Akses ditolak/);
  });

  it('menghasilkan Nota A6 & Bukti Jahit A5 berformat PDF tanpa membocorkan HPP', () => {
    let state = applyV3Migration(createInitialState(), {
      approvedBy: 'Owner',
      alignFloorForBx: true,
    });
    state.settings.tailoringQuotaWeekly = 5;
    state.settings.rateHem = 80_000;
    state.settings.estProductionCost = 50_000;

    state = checkoutPOS(state, {
      idempotencyKey: 'pdf-pos-1',
      items: [{ sku: 'BR-001', discount: 0 }],
      channel: 'CFD',
      paymentMethod: 'Tunai',
      exactCash: true,
    });
    const sale = state.sales[0];
    const receiptPdf = exportSaleReceiptPdfBuffer(state, sale, 'demo');
    expect(receiptPdf.filename).toBe(`Nota_${sale.receiptNo}.pdf`);
    expect(Buffer.from(receiptPdf.buffer.slice(0, 5)).toString('ascii')).toBe('%PDF-');
    const receiptAscii = Buffer.from(receiptPdf.buffer).toString('latin1');
    expect(receiptAscii).toContain('DEMO');
    expect(receiptAscii).not.toContain('75.000'); // HPP tidak bocor ke nota

    state = createTailoringOrder(state, {
      isServiceOnly: false,
      sku: 'BR-002',
      customerName: 'Ibu Rina',
      model: 'hem',
      deposit: 100_000,
      method: 'Tunai',
      dueDate: '2026-12-20',
      fabricCheckedByIbu: true,
    });
    const order = state.orders[0];
    const slipPdf = exportOrderSlipPdfBuffer(state, order, 'production');
    expect(slipPdf.filename).toBe(`BuktiJahit_${order.orderNo}.pdf`);
    expect(Buffer.from(slipPdf.buffer.slice(0, 5)).toString('ascii')).toBe('%PDF-');
    const slipAscii = Buffer.from(slipPdf.buffer).toString('latin1');
    expect(slipAscii).not.toContain('75.000');
  });
});
