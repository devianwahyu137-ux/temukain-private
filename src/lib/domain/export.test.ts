import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { createCustomer } from './crm';
import {
  buildExportFilename,
  exportReportToCsv,
  exportReportToXlsxBuffer,
  sanitizeSpreadsheetText,
} from './export';
import { checkoutPOS } from './pos';
import { createInitialState } from './seed';
import { applyV3Migration, toggleBundleEligible } from './v3';

describe('Ekspor Excel XLSX & CSV (V4 Task 20)', () => {
  it('menghasilkan file XLSX asli, dapat di-parse ulang, nilai numerik & nol awal terjaga, serta nama file konsisten', async () => {
    let state = applyV3Migration(createInitialState(), {
      approvedBy: 'Owner',
      alignFloorForBx: true,
    });
    state = toggleBundleEligible(state, 'BR-001', true);
    state = toggleBundleEligible(state, 'BP-001', true);
    state = checkoutPOS(state, {
      idempotencyKey: 'exp-1',
      items: [
        { sku: 'BR-001', discount: 0 },
        { sku: 'BP-001', discount: 0 },
      ],
      bundlePairs: [['BR-001', 'BP-001']],
      channel: 'CFD',
      paymentMethod: 'Tunai',
      exactCash: true,
      now: new Date('2026-12-13T02:00:00Z'),
    });

    const { filename, buffer, report } = await exportReportToXlsxBuffer(
      state,
      { reportType: 'sales', startDate: '2026-12-13', endDate: '2026-12-13' },
      'owner',
    );
    expect(filename).toBe('TemuKain_Penjualan_2026-12.xlsx');
    expect(buildExportFilename('inventory', 'csv', '2026-12-13')).toBe('TemuKain_Stok_2026-12.csv');

    // Parse ulang dengan ExcelJS
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(Buffer.from(buffer) as never);
    const summarySheet = wb.getWorksheet('Ringkasan');
    const detailSheet = wb.getWorksheet('Detail');
    expect(summarySheet).toBeDefined();
    expect(detailSheet).toBeDefined();
    expect(detailSheet!.rowCount).toBe(3); // 1 header + 2 baris

    // Cek angka total cocok dengan reporting core
    expect(report.summary.omzetNeto).toBe(230_000);
    expect(detailSheet!.getRow(2).getCell(9).value).toBe(115_000);

    // Cek nomor HP nol awal di sheet Pelanggan tersimpan sebagai teks
    state = createCustomer(state, {
      name: 'Ibu Ani',
      phone: '08813858262',
      promoConsent: true,
    });
    const custXlsx = await exportReportToXlsxBuffer(
      state,
      { reportType: 'customers' },
      'owner',
    );
    const wbCust = new ExcelJS.Workbook();
    await wbCust.xlsx.load(Buffer.from(custXlsx.buffer) as never);
    const custDetail = wbCust.getWorksheet('Detail')!;
    expect(custDetail.getRow(2).getCell(2).value).toBe('08813858262');
  });

  it('menetralkan formula injection (termasuk spasi awal), menyertakan BOM CSV, dan menolak role tanpa izin', async () => {
    expect(sanitizeSpreadsheetText('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(sanitizeSpreadsheetText('  +CMD()')).toBe("'  +CMD()");
    expect(sanitizeSpreadsheetText('@evil')).toBe("'@evil");

    let state = createInitialState();
    state = createCustomer(state, {
      name: '  =HYPERLINK("http://evil")',
      phone: '08123456789',
    });

    const { content } = exportReportToCsv(state, { reportType: 'customers' }, 'owner');
    expect(content.startsWith('\uFEFF')).toBe(true);
    expect(content).toContain(`"'=HYPERLINK`);

    // Role kasir ditolak ekspor sensitif
    expect(() => exportReportToCsv(state, { reportType: 'customers' }, 'kasir')).toThrow(/Akses ditolak/);
    await expect(
      exportReportToXlsxBuffer(state, { reportType: 'finance' }, 'kasir'),
    ).rejects.toThrow(/Akses ditolak/);
  });
});
