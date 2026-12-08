'use client';

import React, { useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { formatIDR } from '@/lib/domain/format';
import { downloadOrSharePdf } from '@/lib/domain/pdf';
import {
  generatePrintCenterPdfBuffer,
  PRINT_TEMPLATE_SPECS,
  type PrintTemplateType,
} from '@/lib/domain/printCenter';
import { PUBLIC_CATEGORY_MAP, V3_BUNDLE, V3_PRICES } from '@/lib/domain/v3';
import { useStore } from '@/lib/store';
import { Button, Card, Input, SectionTitle, Select } from '../ui';

const SOP_GROUPS = [
  {
    id: 'jumat',
    defaultTitle: 'Jumat — Belanja & Kurasi (Cawas/Pedan, BTC, PGS, Klewer)',
    tasks: [
      ['jumat_budget', 'Cek plafon belanja & uang tunai sebelum berangkat'],
      ['jumat_qc', 'Uji kerapatan tenun, handfeel, dimensi efektif & izin uji gosok'],
      ['jumat_catat', 'Catat pemasok, minimum pembelian, harga seri & biaya ongkir/survei terpisah'],
    ],
  },
  {
    id: 'sabtu',
    defaultTitle: 'Sabtu — Persiapan Display & Workshop',
    tasks: [
      ['sabtu_sku', 'Tempel hangtag / label harga pada seluruh stok Tersedia'],
      ['sabtu_setting', 'Pastikan kas awal, tarif jahit & kuota mingguan sudah dicek'],
      ['sabtu_pack', 'Siapkan kemasan, meteran kain, nota cetak, kartu nama & QRIS resmi'],
    ],
  },
  {
    id: 'minggu',
    defaultTitle: 'Minggu — Operasional CFD',
    tasks: [
      ['minggu_open', 'Buka sesi Pantau CFD & catat interval pengamatan'],
      ['minggu_role', 'Kasir: POS, uang & counter +1/−1 • Ibu: QC ukuran, kain & jadwal'],
      ['minggu_close', 'Tutup sesi CFD, tutup kas harian & unduh Cadangan Data JSON'],
    ],
  },
];

export function PlaybookModule() {
  const { state, updateState, notify } = useStore();
  const [template, setTemplate] = useState<PrintTemplateType>('category_display');
  const [copies, setCopies] = useState('1');
  const [selectedSkus, setSelectedSkus] = useState<Record<string, boolean>>({});
  const [qrisDataUrl, setQrisDataUrl] = useState('');

  // Editable schedule (not hard-coded permanent)
  const [jumatDate, setJumatDate] = useState('2026-12-11');
  const [sabtuDate, setSabtuDate] = useState('2026-12-12');
  const [mingguDate, setMingguDate] = useState('2026-12-13');
  const [cfdWindow, setCfdWindow] = useState('06.00 – 10.00 WIB');

  const toggleCheck = (key: string) => {
    updateState((prev) => ({
      ...prev,
      checks: { ...prev.checks, [key]: !prev.checks[key] },
    }));
  };

  const handleQrisUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      notify('Gambar QRIS resmi harus JPEG, PNG, atau WebP.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setQrisDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleExportPdf = async () => {
    const skuList = Object.keys(selectedSkus).filter((k) => selectedSkus[k]);
    const { filename, buffer, itemCount, pageCount } = generatePrintCenterPdfBuffer(state, {
      template,
      selectedSkus: skuList,
      copies: Number.parseInt(copies || '1', 10) || 1,
      qrisImageDataUrl: qrisDataUrl || undefined,
    });
    await downloadOrSharePdf(filename, buffer);
    notify(`PDF Pusat Cetak dibuat (${itemCount} label, ${pageCount} halaman A4).`, 'success');
  };

  const readyItems = state.inventory.filter((i) => i.status === 'Ready');
  const scheduleMap: Record<string, string> = {
    jumat: jumatDate,
    sabtu: sabtuDate,
    minggu: `${mingguDate} (${cfdWindow})`,
  };

  return (
    <div className="space-y-5">
      <SectionTitle
        title="Panduan Operasional & Pusat Cetak"
        subtitle="Checklist Jumat–Minggu yang dapat disesuaikan serta ekspor PDF ukuran nyata di atas A4 (tanpa HPP)."
        action={
          <Button size="sm" variant="outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> Cetak Layar
          </Button>
        }
      />

      {/* Editable Schedule */}
      <Card className="no-print">
        <h3 className="mb-3 font-serif text-lg text-[#293E35]">Jadwal Sesi Operasional (Dapat Disesuaikan)</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <Input label="Tanggal Jumat (Belanja)" type="date" value={jumatDate} onChange={(e) => setJumatDate(e.target.value)} />
          <Input label="Tanggal Sabtu (Persiapan)" type="date" value={sabtuDate} onChange={(e) => setSabtuDate(e.target.value)} />
          <Input label="Tanggal Minggu (CFD)" type="date" value={mingguDate} onChange={(e) => setMingguDate(e.target.value)} />
          <Input label="Jam Operasional CFD" value={cfdWindow} onChange={(e) => setCfdWindow(e.target.value)} />
        </div>
      </Card>

      <div className="no-print grid grid-cols-1 gap-4 lg:grid-cols-3">
        {SOP_GROUPS.map((group) => (
          <Card key={group.id}>
            <div className="mb-1 text-xs font-semibold text-[#79563D]">{scheduleMap[group.id]}</div>
            <h3 className="mb-3 font-serif text-lg text-[#293E35]">{group.defaultTitle}</h3>
            <div className="space-y-2.5">
              {group.tasks.map(([key, label]) => (
                <label key={key} className="flex cursor-pointer items-start gap-2.5 text-sm">
                  <input
                    type="checkbox"
                    checked={Boolean(state.checks[key])}
                    onChange={() => toggleCheck(key)}
                    className="mt-1 h-4 w-4 accent-[#293E35]"
                  />
                  <span className={state.checks[key] ? 'line-through text-[#5C4E43]' : ''}>
                    {label}
                  </span>
                </label>
              ))}
            </div>
          </Card>
        ))}
      </div>

      {/* Print Center */}
      <Card>
        <div className="no-print space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-serif text-lg text-[#293E35]">Pusat Cetak Label &amp; Display (Ukuran Nyata A4)</h3>
            <Button onClick={handleExportPdf}>
              <Download className="h-4 w-4" /> Unduh PDF Siap Cetak
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Select
              label="Jenis Template"
              value={template}
              onChange={(e) => setTemplate(e.target.value as PrintTemplateType)}
            >
              {Object.entries(PRINT_TEMPLATE_SPECS).map(([key, spec]) => (
                <option key={key} value={key}>{spec.label}</option>
              ))}
            </Select>
            <Input
              label="Jumlah Salinan / Item"
              type="number"
              inputMode="numeric"
              min={1}
              max={20}
              value={copies}
              onChange={(e) => setCopies(e.target.value)}
            />
            <div>
              <span className="mb-1 block text-sm font-medium text-[#293E35]">
                Unggah QRIS Resmi Merchant (opsional)
              </span>
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleQrisUpload} className="text-xs" />
            </div>
          </div>

          {(template === 'fabric_label' || template === 'hangtag') && (
            <div>
              <div className="mb-1.5 text-xs font-semibold text-[#5C4E43]">
                Filter Kode Barang Tersedia (kosongkan = 12 item pertama)
              </div>
              <div className="flex max-h-32 flex-wrap gap-2 overflow-y-auto rounded-xl border border-[#D9CCB6] p-2.5 text-xs">
                {readyItems.map((i) => (
                  <label key={i.sku} className="flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedSkus[i.sku])}
                      onChange={(e) =>
                        setSelectedSkus((p) => ({ ...p, [i.sku]: e.target.checked }))
                      }
                    />
                    <span>{i.sku}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Live Preview */}
        <div className="print-area mt-4 rounded-xl border border-[#D9CCB6] bg-[#F3EBDD]/50 p-4">
          <div className="mb-2 text-xs font-semibold text-[#5C4E43]">
            Pratinjau: {PRINT_TEMPLATE_SPECS[template].label} (Tanpa HPP)
          </div>
          {template === 'category_display' ? (
            <div className="rounded-xl border-2 border-[#293E35] bg-white p-4 text-sm">
              <div className="font-serif text-xl text-[#293E35]">
                {state.settings.businessName || 'Temu Kain'} — Daftar Harga
              </div>
              <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                <div>Batik Katun: <strong>{formatIDR(V3_PRICES.BR)}</strong></div>
                <div>Lurik: <strong>{formatIDR(V3_PRICES.LG)}</strong></div>
                <div>Kemeja: <strong>{formatIDR(V3_PRICES.H)}</strong></div>
                <div>Baju: <strong>{formatIDR(V3_PRICES.BM)}</strong></div>
                <div>Koleksi Hemat: <strong>{formatIDR(V3_PRICES.BE)}</strong></div>
                <div>Bundle 2 Kain Bertanda: <strong>{formatIDR(V3_BUNDLE.price)}</strong></div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {readyItems.slice(0, 4).map((item) => (
                <div key={item.sku} className="rounded-xl border border-dashed border-[#B79A67] bg-white p-3 text-center text-xs">
                  <div className="font-bold text-[#293E35]">{item.sku}</div>
                  <div className="text-[#5C4E43]">{PUBLIC_CATEGORY_MAP[item.categoryPrefix] ?? item.name}</div>
                  <div className="mt-1 font-bold text-[#79563D] tabular-nums">{formatIDR(item.price)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
