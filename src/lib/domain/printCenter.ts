import { jsPDF } from 'jspdf';
import { formatIDR, jakartaDate } from './format';
import type { AppState, InventoryItem } from './types';
import { PUBLIC_CATEGORY_MAP, V3_BUNDLE, V3_PRICES } from './v3';

export type PrintTemplateType =
  | 'category_display'
  | 'fabric_label'
  | 'hangtag'
  | 'promo_label'
  | 'voucher_card'
  | 'service_a6';

export const PRINT_TEMPLATE_SPECS: Readonly<
  Record<PrintTemplateType, { label: string; widthMm: number; heightMm: number }>
> = {
  category_display: { label: 'Display Kategori (21 × 10,5 cm)', widthMm: 210, heightMm: 105 },
  fabric_label: { label: 'Label Kain (3 × 5 cm)', widthMm: 30, heightMm: 50 },
  hangtag: { label: 'Hangtag (4 × 7 cm)', widthMm: 40, heightMm: 70 },
  promo_label: { label: 'Label Promo Bundle (5 × 2,5 cm)', widthMm: 50, heightMm: 25 },
  voucher_card: { label: 'Voucher & Kartu Nama (9 × 5,5 cm)', widthMm: 90, heightMm: 55 },
  service_a6: { label: 'Display Layanan & QR A6 (10,5 × 14,8 cm)', widthMm: 105, heightMm: 148 },
};

export interface PrintExportOptions {
  template: PrintTemplateType;
  selectedSkus?: string[];
  copies?: number;
  qrisImageDataUrl?: string;
}

export function generatePrintCenterPdfBuffer(
  state: AppState,
  opts: PrintExportOptions,
): { filename: string; buffer: Uint8Array; pageCount: number; itemCount: number } {
  const spec = PRINT_TEMPLATE_SPECS[opts.template];
  const copies = Math.max(1, Math.min(20, opts.copies ?? 1));
  const readyItems = state.inventory.filter((i) => i.status === 'Ready');
  const selectedSet =
    opts.selectedSkus && opts.selectedSkus.length > 0 ? new Set(opts.selectedSkus) : null;
  const targetItems: InventoryItem[] = selectedSet
    ? readyItems.filter((i) => selectedSet.has(i.sku))
    : readyItems.slice(0, 12);

  // Use A4 portrait (210 x 297 mm), or landscape if 210x105 needs margin; 210x105 fits inside 210mm width or A4 landscape 297x210
  const isWide = opts.template === 'category_display';
  const doc = new jsPDF({
    orientation: isWide ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
  });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 10;
  const gap = 4;

  const drawCutBox = (x: number, y: number, w: number, h: number) => {
    doc.setDrawColor(183, 154, 103); // #B79A67
    doc.setLineDashPattern([1.5, 1.5], 0);
    doc.rect(x, y, w, h);
    doc.setLineDashPattern([], 0);
  };

  let itemsRendered = 0;

  if (opts.template === 'category_display') {
    for (let c = 0; c < copies; c++) {
      if (c > 0) doc.addPage();
      const x = (pageW - spec.widthMm) / 2;
      const y = (pageH - spec.heightMm) / 2;
      drawCutBox(x, y, spec.widthMm, spec.heightMm);

      doc.setFontSize(16);
      doc.setTextColor(41, 62, 53);
      doc.text(`${state.settings.businessName || 'Temu Kain'} — Daftar Harga`, x + 10, y + 14);
      doc.setFontSize(9);
      doc.setTextColor(121, 86, 61);
      doc.text('Pilih kainnya, kami jahitkan.', x + 10, y + 20);

      const rows = [
        ['Batik Katun', formatIDR(V3_PRICES.BR)],
        ['Lurik', formatIDR(V3_PRICES.LG)],
        ['Kemeja', formatIDR(V3_PRICES.H)],
        ['Baju', formatIDR(V3_PRICES.BM)],
        ['Koleksi Hemat', formatIDR(V3_PRICES.BE)],
        ['Promo Bundle (2 Kain Bertanda)', formatIDR(V3_BUNDLE.price)],
      ];
      let ry = y + 32;
      for (const [label, price] of rows) {
        doc.setFontSize(11);
        doc.setTextColor(41, 62, 53);
        doc.text(label, x + 10, ry);
        doc.text(price, x + spec.widthMm - 10, ry, { align: 'right' });
        ry += 10;
      }
      doc.setFontSize(8);
      doc.setTextColor(92, 78, 67);
      doc.text('Syarat bundle: 2 kain batik bertanda khusus (hemat Rp10.000, tanpa voucher).', x + 10, y + spec.heightMm - 8);
      itemsRendered++;
    }
  } else if (opts.template === 'service_a6') {
    for (let c = 0; c < copies; c++) {
      if (c > 0) doc.addPage();
      const x = (pageW - spec.widthMm) / 2;
      const y = (pageH - spec.heightMm) / 2;
      drawCutBox(x, y, spec.widthMm, spec.heightMm);

      doc.setFontSize(14);
      doc.setTextColor(41, 62, 53);
      doc.text(state.settings.businessName || 'Temu Kain', x + 8, y + 14);
      doc.setFontSize(9);
      doc.setTextColor(121, 86, 61);
      doc.text('Dari kain menjadi cerita. • Pilih kainnya, kami jahitkan.', x + 8, y + 20);
      doc.setFontSize(9);
      doc.setTextColor(41, 62, 53);
      doc.text('Layanan:', x + 8, y + 30);
      doc.text('• Jahit Custom Personal (Hem, Blus, Tunik, Gamis)', x + 8, y + 36);
      doc.text('• Seragam Keluarga & Komunitas', x + 8, y + 42);
      doc.text(`• IG: ${state.settings.instagramHandle || '@temukain_'}`, x + 8, y + 50);

      // Safe QR placeholder (never generates fake QR code)
      doc.setDrawColor(121, 86, 61);
      doc.rect(x + 27, y + 62, 50, 50);
      doc.setFontSize(7.5);
      doc.text('QR Multilink:\nMenunggu URL Terverifikasi', x + 52, y + 86, { align: 'center' });

      if (opts.qrisImageDataUrl && /^data:image\/(jpeg|png|webp);base64,/i.test(opts.qrisImageDataUrl)) {
        doc.addImage(opts.qrisImageDataUrl, 'PNG', x + 32, y + 116, 26, 26);
      }
      itemsRendered++;
    }
  } else {
    // Grid layout for fabric_label (30x50), hangtag (40x70), promo_label (50x25), voucher_card (90x55)
    const cards: Array<{ title: string; line1: string; line2: string; priceLine: string }> = [];

    if (opts.template === 'promo_label') {
      for (let c = 0; c < copies; c++) {
        cards.push({
          title: 'PROMO BUNDLE',
          line1: '2 Kain Batik Bertanda',
          line2: 'Hemat Rp10.000 (Tanpa Voucher)',
          priceLine: formatIDR(V3_BUNDLE.price),
        });
      }
    } else if (opts.template === 'voucher_card') {
      const activeVouchers = state.vouchers.filter((v) => v.status === 'active');
      const source = activeVouchers.length > 0 ? activeVouchers : [{ code: 'KODE: ____________', discountAmount: state.settings.voucherNominal ?? 5000, sourceSku: '________' }];
      for (const v of source) {
        for (let c = 0; c < copies; c++) {
          cards.push({
            title: `${state.settings.businessName || 'Temu Kain'} — Voucher Jahit`,
            line1: `${v.code} • IG ${state.settings.instagramHandle || '@temukain_'}`,
            line2: `Kain: ${v.sourceSku} • WA ${state.settings.waNumber || '08813858262'}`,
            priceLine: formatIDR(v.discountAmount),
          });
        }
      }
    } else {
      for (const item of targetItems) {
        const cat = PUBLIC_CATEGORY_MAP[item.categoryPrefix] ?? item.name;
        for (let c = 0; c < copies; c++) {
          cards.push({
            title: item.sku,
            line1: cat,
            line2: item.dimensions || 'Temu Kain',
            priceLine: formatIDR(item.price),
          });
        }
      }
    }

    const cols = Math.max(1, Math.floor((pageW - margin * 2 + gap) / (spec.widthMm + gap)));
    let col = 0;
    let x = margin;
    let y = margin;

    for (const card of cards) {
      if (y + spec.heightMm > pageH - margin) {
        doc.addPage();
        col = 0;
        x = margin;
        y = margin;
      }

      drawCutBox(x, y, spec.widthMm, spec.heightMm);
      doc.setFontSize(8.5);
      doc.setTextColor(41, 62, 53);
      doc.text(card.title, x + 3, y + 7, { maxWidth: spec.widthMm - 6 });
      doc.setFontSize(7.5);
      doc.setTextColor(92, 78, 67);
      doc.text(card.line1, x + 3, y + 13, { maxWidth: spec.widthMm - 6 });
      if (spec.heightMm >= 35) {
        doc.text(card.line2, x + 3, y + 18, { maxWidth: spec.widthMm - 6 });
      }
      doc.setFontSize(10);
      doc.setTextColor(121, 86, 61);
      doc.text(card.priceLine, x + 3, y + spec.heightMm - 5);

      itemsRendered++;
      col++;
      if (col >= cols) {
        col = 0;
        x = margin;
        y += spec.heightMm + gap;
      } else {
        x += spec.widthMm + gap;
      }
    }
  }

  return {
    filename: `TemuKain_Cetak_${opts.template}_${jakartaDate()}.pdf`,
    buffer: new Uint8Array(doc.output('arraybuffer')),
    pageCount: doc.getNumberOfPages(),
    itemCount: itemsRendered,
  };
}
