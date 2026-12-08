import ExcelJS from 'exceljs';
import { jakartaDate } from './format';
import { generateReport, type ReportFilter, type ReportResult, type ReportType } from './reports';
import type { AppState, Role } from './types';

const REPORT_FILE_SLUGS: Record<ReportType, string> = {
  sales: 'Penjualan',
  inventory: 'Stok',
  finance: 'Keuangan',
  tailoring: 'Jahit',
  sourcing: 'Pengadaan',
  cfd: 'CFD',
  vouchers: 'Voucher',
  customers: 'Pelanggan',
  public_catalog: 'KatalogPublik',
};

export function buildExportFilename(
  reportType: ReportType,
  ext: 'xlsx' | 'csv',
  dateStr = jakartaDate(),
): string {
  const ym = dateStr.slice(0, 7); // YYYY-MM
  return `TemuKain_${REPORT_FILE_SLUGS[reportType]}_${ym}.${ext}`;
}

/**
 * Mencegah formula injection pada Excel/CSV termasuk spasi/kontrol di awal sebelum =, +, -, @.
 */
export function sanitizeSpreadsheetText(raw: string): string {
  const strippedLeading = raw.replace(/^[\s\u0000-\u001F]+/, '');
  if (/^[=+\-@\t\r]/.test(strippedLeading) || /^[\t\r]/.test(raw)) {
    return `'${raw}`;
  }
  return raw;
}

function csvCell(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number') return String(val);
  const safe = sanitizeSpreadsheetText(val);
  if (/[",\n\r;]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function exportReportToCsv(
  state: AppState,
  filter: ReportFilter,
  role: Role | string = state.role,
): { filename: string; content: string; report: ReportResult } {
  const report = generateReport(state, filter, role);
  const lines: string[] = [
    report.columns.map((c) => csvCell(c)).join(','),
    ...report.rows.map((r) => r.map((cell) => csvCell(cell)).join(',')),
  ];
  // UTF-8 BOM untuk kompatibilitas Excel
  const content = `\uFEFF${lines.join('\n')}`;
  return {
    filename: buildExportFilename(filter.reportType, 'csv', filter.endDate || jakartaDate()),
    content,
    report,
  };
}

function isMoneyColumn(colName: string): boolean {
  return /harga|potongan|neto|retur|modal|hpp|nominal|total|dibayar|sisa|omzet|biaya/i.test(
    colName,
  );
}

function isTextForcedColumn(colName: string): boolean {
  return /kode|sku|telepon|hp|no nota|no order|public id/i.test(colName);
}

export async function exportReportToXlsxBuffer(
  state: AppState,
  filter: ReportFilter,
  role: Role | string = state.role,
): Promise<{ filename: string; buffer: Uint8Array; report: ReportResult }> {
  const report = generateReport(state, filter, role);
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Temu Kain';
  wb.created = new Date();

  // 1. Sheet Ringkasan
  const summarySheet = wb.addWorksheet('Ringkasan');
  summarySheet.addRow(['Temu Kain — Sistem Pengelolaan Usaha']);
  summarySheet.getRow(1).font = { bold: true, size: 14 };
  summarySheet.addRow(['Laporan', report.title]);
  summarySheet.addRow([
    'Periode (WIB)',
    filter.startDate || filter.endDate
      ? `${filter.startDate || '...'} s/d ${filter.endDate || '...'}`
      : 'Semua Periode',
  ]);
  summarySheet.addRow(['Waktu Ekspor (WIB)', jakartaDate()]);
  if (report.snapshotNotice) {
    summarySheet.addRow(['Catatan', report.snapshotNotice]);
  }
  summarySheet.addRow([]);
  summarySheet.addRow(['Metrik Ringkasan', 'Nilai']);
  summarySheet.getRow(summarySheet.rowCount).font = { bold: true };

  for (const [k, v] of Object.entries(report.summary)) {
    const row = summarySheet.addRow([
      k,
      v === null ? 'Belum diketahui' : typeof v === 'string' ? sanitizeSpreadsheetText(v) : v,
    ]);
    if (typeof v === 'number' && isMoneyColumn(k)) {
      row.getCell(2).numFmt = '"Rp"#,##0';
    }
  }
  summarySheet.getColumn(1).width = 30;
  summarySheet.getColumn(2).width = 28;

  // 2. Sheet Detail
  const detailSheet = wb.addWorksheet('Detail');
  const headerRow = detailSheet.addRow(report.columns);
  headerRow.font = { bold: true };
  detailSheet.views = [{ state: 'frozen', ySplit: 1 }];
  if (report.columns.length > 0) {
    detailSheet.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: report.columns.length },
    };
  }

  if (report.rows.length === 0) {
    detailSheet.addRow(['Tidak ada data untuk filter ini.']);
  } else {
    for (const r of report.rows) {
      const prepared = r.map((cell, idx) => {
        if (cell === null || cell === undefined) return '';
        if (typeof cell === 'number') {
          return isTextForcedColumn(report.columns[idx] ?? '') ? String(cell) : cell;
        }
        return sanitizeSpreadsheetText(String(cell));
      });
      const added = detailSheet.addRow(prepared);
      prepared.forEach((val, idx) => {
        const colName = report.columns[idx] ?? '';
        const c = added.getCell(idx + 1);
        if (typeof val === 'number' && isMoneyColumn(colName)) {
          c.numFmt = '"Rp"#,##0';
        } else if (isTextForcedColumn(colName)) {
          c.numFmt = '@';
        }
      });
    }
  }

  report.columns.forEach((col, idx) => {
    detailSheet.getColumn(idx + 1).width = Math.max(14, Math.min(34, col.length + 6));
  });

  const arrayBuffer = await wb.xlsx.writeBuffer();
  return {
    filename: buildExportFilename(filter.reportType, 'xlsx', filter.endDate || jakartaDate()),
    buffer: new Uint8Array(arrayBuffer),
    report,
  };
}
