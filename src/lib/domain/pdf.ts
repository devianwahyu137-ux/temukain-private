import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { buildExportFilename } from './export';
import { formatIDR, jakartaDate, jakartaDateFromIso } from './format';
import { generateReport, type ReportFilter } from './reports';
import type { AppState, Role, Sale, TailoringOrder } from './types';

function businessContactLine(state: AppState): string {
  const name = state.settings.businessName || 'Temu Kain';
  const addr = state.settings.address || 'Wukirsari, Baleharjo, Wonosari, Gunungkidul';
  const wa = state.settings.waNumber || '08813858262';
  const ig = state.settings.instagramHandle || '@temukain_';
  return `${name} • ${addr} • WA ${wa} • IG ${ig}`;
}

export function exportReportToPdfBuffer(
  state: AppState,
  filter: ReportFilter,
  opts?: { role?: Role | string; dataMode?: 'demo' | 'production' },
): { filename: string; buffer: Uint8Array; pageCount: number } {
  const report = generateReport(state, filter, opts?.role ?? state.role);
  const isLandscape = report.columns.length > 6;
  const doc = new jsPDF({
    orientation: isLandscape ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  let y = 16;

  doc.setFontSize(14);
  doc.setTextColor(41, 62, 53); // #293E35 Deep Forest
  doc.text(
    `${state.settings.businessName || 'Temu Kain'} — Sistem Pengelolaan Usaha${opts?.dataMode === 'demo' ? ' [DEMO]' : ''}`,
    margin,
    y,
  );
  y += 6;

  doc.setFontSize(11);
  doc.setTextColor(60, 60, 60);
  doc.text(report.title, margin, y);
  y += 5;

  doc.setFontSize(9);
  const periodStr =
    filter.startDate || filter.endDate
      ? `${filter.startDate || '...'} s/d ${filter.endDate || '...'}`
      : 'Semua Periode';
  doc.text(`Periode (WIB): ${periodStr}  |  Diekspor: ${jakartaDate()}`, margin, y);
  y += 5;

  if (report.snapshotNotice) {
    doc.text(`Catatan: ${report.snapshotNotice}`, margin, y);
    y += 5;
  }

  // Ringkasan singkat
  const summaryPairs = Object.entries(report.summary).map(([k, v]) => {
    const isMoney = /omzet|hpp|laba|modal|potensi|uang|arus|tagihan|dibayar|komitmen|retur/i.test(k);
    const val = v === null ? 'Belum diketahui' : typeof v === 'number' && isMoney ? formatIDR(v) : String(v);
    return `${k}: ${val}`;
  });
  doc.setFontSize(8.5);
  const wrappedSummary = doc.splitTextToSize(summaryPairs.join('  •  '), pageWidth - margin * 2);
  doc.text(wrappedSummary, margin, y);
  y += wrappedSummary.length * 4 + 3;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin, bottom: 16 },
    head: [report.columns],
    body: report.rows.map((r) =>
      r.map((cell, idx) => {
        if (cell === null || cell === undefined) return '—';
        if (
          typeof cell === 'number' &&
          /harga|potongan|neto|retur|modal|hpp|nominal|total|dibayar|sisa|omzet|biaya/i.test(
            report.columns[idx] ?? '',
          )
        ) {
          return formatIDR(cell);
        }
        return String(cell);
      }),
    ),
    showHead: 'everyPage',
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [41, 62, 53], textColor: [243, 235, 221] },
  });

  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setFontSize(8);
    doc.setTextColor(110, 110, 110);
    doc.text(
      `Halaman ${p} dari ${pageCount}`,
      pageWidth - margin,
      doc.internal.pageSize.getHeight() - 8,
      { align: 'right' },
    );
  }

  const filename = buildExportFilename(filter.reportType, 'xlsx', filter.endDate || jakartaDate()).replace(
    /\.xlsx$/,
    '.pdf',
  );
  return {
    filename,
    buffer: new Uint8Array(doc.output('arraybuffer')),
    pageCount,
  };
}

/**
 * Nota Pelanggan A6 (105 x 148 mm) — TANPA HPP, margin, supplier, atau catatan internal.
 */
export function exportSaleReceiptPdfBuffer(
  state: AppState,
  sale: Sale,
  dataMode: 'demo' | 'production' = 'production',
): { filename: string; buffer: Uint8Array } {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [105, 148],
  });
  const m = 8;
  let y = 11;

  doc.setFontSize(12);
  doc.setTextColor(41, 62, 53);
  doc.text(`${state.settings.businessName || 'Temu Kain'}${dataMode === 'demo' ? ' [DEMO]' : ''}`, m, y);
  y += 4.5;

  doc.setFontSize(7.5);
  doc.setTextColor(90, 90, 90);
  const contactLines = doc.splitTextToSize(businessContactLine(state), 105 - m * 2);
  doc.text(contactLines, m, y);
  y += contactLines.length * 3.5 + 2;

  doc.setFontSize(9);
  doc.setTextColor(30, 30, 30);
  doc.text(`Nota: ${sale.receiptNo}`, m, y);
  y += 4;
  doc.setFontSize(8);
  doc.text(`Tanggal (WIB): ${jakartaDateFromIso(sale.soldAt)} • Kanal: ${sale.channel}`, m, y);
  y += 4;
  if (sale.customerName) {
    doc.text(`Pelanggan: ${sale.customerName}`, m, y);
    y += 4;
  }

  autoTable(doc, {
    startY: y + 1,
    margin: { left: m, right: m },
    head: [['Barang', 'Potongan', 'Neto']],
    body: sale.lines.map((l) => [
      `${l.sku} ${l.name}`,
      l.discount > 0 ? formatIDR(l.discount) : '-',
      formatIDR(l.netPrice),
    ]),
    styles: { fontSize: 7.5, cellPadding: 1.5 },
    headStyles: { fillColor: [41, 62, 53], textColor: [243, 235, 221] },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? y + 25;
  let fy = finalY + 5;
  doc.setFontSize(9.5);
  doc.text(`Total: ${formatIDR(sale.total)}`, m, fy);
  fy += 4.5;
  doc.setFontSize(8);
  doc.text(`Metode: ${sale.paymentMethod}`, m, fy);
  if (sale.cashChange !== null) {
    fy += 4;
    doc.text(`Kembalian: ${formatIDR(sale.cashChange)}`, m, fy);
  }
  fy += 6;
  doc.setFontSize(7.5);
  doc.text('Terima kasih — Pilih kainnya, kami jahitkan.', m, fy);

  return {
    filename: `Nota_${sale.receiptNo}.pdf`,
    buffer: new Uint8Array(doc.output('arraybuffer')),
  };
}

/**
 * Bukti Pesanan Jahit A5 (148 x 210 mm) — TANPA HPP atau biaya internal.
 */
export function exportOrderSlipPdfBuffer(
  state: AppState,
  order: TailoringOrder,
  dataMode: 'demo' | 'production' = 'production',
): { filename: string; buffer: Uint8Array } {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a5',
  });
  const m = 10;
  let y = 14;

  doc.setFontSize(13);
  doc.setTextColor(41, 62, 53);
  doc.text(`${state.settings.businessName || 'Temu Kain'} — Bukti Pesanan Jahit${dataMode === 'demo' ? ' [DEMO]' : ''}`, m, y);
  y += 5;

  doc.setFontSize(8);
  doc.setTextColor(90, 90, 90);
  const contactLines = doc.splitTextToSize(businessContactLine(state), 148 - m * 2);
  doc.text(contactLines, m, y);
  y += contactLines.length * 4 + 3;

  doc.setFontSize(9.5);
  doc.setTextColor(30, 30, 30);
  doc.text(`No Pesanan: ${order.orderNo}`, m, y);
  y += 5;
  doc.text(`Pelanggan: ${order.customerName}`, m, y);
  y += 5;
  doc.text(
    `Layanan: ${order.isServiceOnly ? 'Jasa Jahit Saja' : `Paket Kain (${order.sku}) + Jahit`} • Model: ${order.model}`,
    m,
    y,
  );
  y += 5;
  doc.text(`Target Selesai: ${order.dueDate || 'Menunggu konfirmasi'}`, m, y);
  y += 6;

  autoTable(doc, {
    startY: y,
    margin: { left: m, right: m },
    head: [['Rincian', 'Nominal']],
    body: [
      ['Kain', formatIDR(order.fabricPrice)],
      ['Jasa Jahit', formatIDR(order.tailoringRate)],
      ['Tambahan / Furing', formatIDR(order.extraCost)],
      ['Potongan', `-${formatIDR(order.discount)}`],
      ['Total Tagihan', formatIDR(order.total)],
      ['Sudah Dibayar / DP', formatIDR(order.paidAmount)],
      ['Sisa Tagihan', formatIDR(Math.max(0, order.total - order.paidAmount))],
    ],
    styles: { fontSize: 8.5, cellPadding: 2 },
    headStyles: { fillColor: [41, 62, 53], textColor: [243, 235, 221] },
  });

  return {
    filename: `BuktiJahit_${order.orderNo}.pdf`,
    buffer: new Uint8Array(doc.output('arraybuffer')),
  };
}

export async function downloadOrSharePdf(
  filename: string,
  buffer: Uint8Array,
  shareMode = false,
): Promise<void> {
  const blob = new Blob([buffer as BlobPart], { type: 'application/pdf' });
  if (shareMode && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    const file = new File([blob], filename, { type: 'application/pdf' });
    if (!navigator.canShare || navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: filename });
      return;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
