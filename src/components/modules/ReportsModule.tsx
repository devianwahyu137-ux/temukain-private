'use client';

import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { exportReportToCsv, exportReportToXlsxBuffer } from '@/lib/domain/export';
import { downloadOrSharePdf, exportReportToPdfBuffer } from '@/lib/domain/pdf';
import { formatIDR } from '@/lib/domain/format';
import { generateReport, type ReportType } from '@/lib/domain/reports';
import type { Channel } from '@/lib/domain/types';
import { useStore } from '@/lib/store';
import { Badge, Button, Card, MetricCard, SectionTitle, Select } from '../ui';

const REPORT_OPTIONS: Array<{ value: ReportType; label: string }> = [
  { value: 'sales', label: 'Penjualan (Ringkasan & Detail)' },
  { value: 'inventory', label: 'Persediaan Stok (Snapshot)' },
  { value: 'finance', label: 'Keuangan & Buku Kas' },
  { value: 'tailoring', label: 'Pesanan Jahit' },
  { value: 'sourcing', label: 'Belanja Stok & Pemasok' },
  { value: 'cfd', label: 'Pantau CFD & Sesi' },
  { value: 'vouchers', label: 'Voucher Jahit' },
  { value: 'customers', label: 'Pelanggan (Khusus Izin)' },
  { value: 'public_catalog', label: 'Katalog Publik (Sanitized)' },
];

export function ReportsModule() {
  const { state, dataMode, notify } = useStore();
  const [reportType, setReportType] = useState<ReportType>('sales');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [channel, setChannel] = useState<Channel | 'ALL'>('ALL');
  const [categoryPrefix, setCategoryPrefix] = useState('ALL');

  const outcome = useMemo(() => {
    try {
      const result = generateReport(
        state,
        {
          reportType,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          channel,
          categoryPrefix,
        },
        state.role,
      );
      return { result, error: null as string | null };
    } catch (err) {
      return {
        result: null,
        error: err instanceof Error ? err.message : 'Gagal memuat laporan.',
      };
    }
  }, [state, reportType, startDate, endDate, channel, categoryPrefix]);

  const handleExportCsv = () => {
    try {
      const { filename, content } = exportReportToCsv(
        state,
        {
          reportType,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          channel,
          categoryPrefix,
        },
        state.role,
      );
      const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      notify(`Ekspor CSV berhasil: ${filename}`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal ekspor CSV', 'error');
    }
  };

  const handleExportXlsx = async () => {
    try {
      const { filename, buffer } = await exportReportToXlsxBuffer(
        state,
        {
          reportType,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          channel,
          categoryPrefix,
        },
        state.role,
      );
      const blob = new Blob([buffer as BlobPart], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      notify(`Ekspor Excel XLSX berhasil: ${filename}`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal ekspor XLSX', 'error');
    }
  };

  const handleExportPdf = async () => {
    try {
      const { filename, buffer } = exportReportToPdfBuffer(
        state,
        {
          reportType,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          channel,
          categoryPrefix,
        },
        { role: state.role, dataMode },
      );
      await downloadOrSharePdf(filename, buffer);
      notify(`Ekspor PDF berhasil: ${filename}`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal ekspor PDF', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <SectionTitle
        title="Pusat Laporan"
        subtitle="Query terpusat untuk pratinjau, ekspor Excel (.xlsx), CSV (UTF-8 BOM), dan PDF A4."
        action={
          !outcome.error && (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={handleExportCsv}>
                <Download className="h-4 w-4" /> CSV
              </Button>
              <Button size="sm" variant="secondary" onClick={handleExportXlsx}>
                <Download className="h-4 w-4" /> Excel (.xlsx)
              </Button>
              <Button size="sm" onClick={handleExportPdf}>
                <Download className="h-4 w-4" /> PDF (A4)
              </Button>
            </div>
          )
        }
      />

      <Card>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Select
            label="Jenis Laporan"
            value={reportType}
            onChange={(e) => setReportType(e.target.value as ReportType)}
          >
            {REPORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </Select>
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Tanggal Awal (WIB)</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="min-h-[48px] w-full rounded-xl border border-[#D9CCB6] px-3 text-base"
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Tanggal Akhir (WIB)</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="min-h-[48px] w-full rounded-xl border border-[#D9CCB6] px-3 text-base"
            />
          </label>
          <Select label="Kanal" value={channel} onChange={(e) => setChannel(e.target.value as Channel | 'ALL')}>
            <option value="ALL">Semua Kanal</option>
            <option value="CFD">CFD</option>
            <option value="Workshop">Workshop</option>
            <option value="WA">Online / WA</option>
          </Select>
          <div className="flex items-end">
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={() => {
                setStartDate('');
                setEndDate('');
                setChannel('ALL');
                setCategoryPrefix('ALL');
              }}
            >
              Reset Filter
            </Button>
          </div>
        </div>
        <div className="mt-3 text-xs text-[#5C4E43]">
          Format tersedia: <strong>Pratinjau Layar</strong>, <strong>CSV (UTF-8 BOM)</strong>, <strong>Excel (.xlsx)</strong>, dan <strong>PDF A4</strong>.
        </div>
      </Card>

      {outcome.error ? (
        <div className="rounded-2xl border border-[#B43C2F]/30 bg-[#FBECE9] p-4 text-sm text-[#B43C2F]">
          {outcome.error}
        </div>
      ) : (
        outcome.result && (
          <>
            {outcome.result.snapshotNotice && (
              <div className="rounded-2xl border border-[#B79A67] bg-[#F1E7D5] p-3.5 text-sm text-[#293E35]">
                <strong>Catatan:</strong> {outcome.result.snapshotNotice}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {Object.entries(outcome.result.summary).map(([key, val]) => {
                const isMoney =
                  /omzet|hpp|laba|modal|potensi|uang|arus|tagihan|dibayar|komitmen|retur/i.test(
                    key,
                  );
                const display =
                  val === null
                    ? 'Belum diketahui'
                    : typeof val === 'number' && isMoney
                      ? formatIDR(val)
                      : String(val);
                return <MetricCard key={key} label={key} value={display} />;
              })}
            </div>

            <Card>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-serif text-lg text-[#293E35]">{outcome.result.title}</h3>
                <Badge>{outcome.result.rows.length} baris</Badge>
              </div>
              {outcome.result.rows.length === 0 ? (
                <p className="text-sm text-[#5C4E43]">Tidak ada data pada filter yang dipilih.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="border-b border-[#D9CCB6] text-[#5C4E43]">
                      <tr>
                        {outcome.result.columns.map((col) => (
                          <th key={col} className="py-2 pr-3">{col}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EAE0CE]">
                      {outcome.result.rows.slice(0, 50).map((row, idx) => (
                        <tr key={idx}>
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} className="py-2 pr-3 tabular-nums">
                              {cell === null ? '—' : String(cell)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </>
        )
      )}
    </div>
  );
}
