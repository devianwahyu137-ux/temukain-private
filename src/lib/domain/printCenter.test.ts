import { describe, expect, it } from 'vitest';
import { generatePrintCenterPdfBuffer, PRINT_TEMPLATE_SPECS } from './printCenter';
import { createInitialState } from './seed';
import { applyV3Migration } from './v3';

describe('Pusat Cetak, Label Harga & Panduan (V4 Task 22)', () => {
  it('seluruh 6 ukuran cetak valid, menghasilkan PDF asli, dan tidak membocorkan HPP atau BR/BP/BX di display kategori', () => {
    const state = applyV3Migration(createInitialState(), {
      approvedBy: 'Owner',
      alignFloorForBx: true,
    });

    expect(PRINT_TEMPLATE_SPECS.category_display.widthMm).toBe(210);
    expect(PRINT_TEMPLATE_SPECS.category_display.heightMm).toBe(105);
    expect(PRINT_TEMPLATE_SPECS.fabric_label).toMatchObject({ widthMm: 30, heightMm: 50 });
    expect(PRINT_TEMPLATE_SPECS.hangtag).toMatchObject({ widthMm: 40, heightMm: 70 });
    expect(PRINT_TEMPLATE_SPECS.promo_label).toMatchObject({ widthMm: 50, heightMm: 25 });
    expect(PRINT_TEMPLATE_SPECS.voucher_card).toMatchObject({ widthMm: 90, heightMm: 55 });
    expect(PRINT_TEMPLATE_SPECS.service_a6).toMatchObject({ widthMm: 105, heightMm: 148 });

    // Display kategori tidak memuat BR/BP/BX sebagai tingkatan harga
    const catPdf = generatePrintCenterPdfBuffer(state, { template: 'category_display' });
    expect(Buffer.from(catPdf.buffer.slice(0, 5)).toString('ascii')).toBe('%PDF-');
    const catAscii = Buffer.from(catPdf.buffer).toString('latin1');
    expect(catAscii).toContain('Batik Katun');
    expect(catAscii).not.toContain('BR-');

    // Label kain / hangtag dengan salinan tepat & tanpa HPP
    const hangtagPdf = generatePrintCenterPdfBuffer(state, {
      template: 'hangtag',
      selectedSkus: ['BR-001', 'LG-001'],
      copies: 2,
    });
    expect(hangtagPdf.itemCount).toBe(4);
    expect(Buffer.from(hangtagPdf.buffer).toString('latin1')).not.toContain('75.000');

    // Service A6 memakai placeholder QR aman (tidak generate QR palsu)
    const a6Pdf = generatePrintCenterPdfBuffer(state, { template: 'service_a6' });
    expect(Buffer.from(a6Pdf.buffer).toString('latin1')).toContain('Menunggu URL Terverifikasi');
  });
});
