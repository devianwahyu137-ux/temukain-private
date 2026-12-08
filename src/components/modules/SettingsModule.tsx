'use client';

import React, { useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { createBackupPackage, validateAndNormalizeBackup } from '@/lib/domain/backup';
import { formatIDR, jakartaDate } from '@/lib/domain/format';
import { roleLabel, type ViewMode } from '@/lib/domain/permissions';
import { createInitialState } from '@/lib/domain/seed';
import { validateAndBuildSettings, type SettingsFormInput } from '@/lib/domain/settings';
import {
  applyV3Migration,
  exportSanitizedPublicCatalog,
  previewV3Migration,
  type V3MigrationPreviewRow,
} from '@/lib/domain/v3';
import { useStore } from '@/lib/store';
import { Badge, Button, Card, Input, SectionTitle, Select } from '../ui';

function ConfirmBadge({ value }: { value: number | string | null | undefined }) {
  if (value === null || value === undefined || value === '') {
    return <Badge variant="warning">Belum diisi (null)</Badge>;
  }
  if (value === 0) {
    return <Badge variant="neutral">Terkonfirmasi (0)</Badge>;
  }
  return <Badge variant="success">Terkonfirmasi</Badge>;
}

export function SettingsModule() {
  const {
    state,
    dataMode,
    setDataMode,
    viewMode,
    setViewMode,
    supportsMultiDevice,
    storageStatus,
    isOnline,
    updateState,
    replaceState,
    notify,
    can,
  } = useStore();
  const s = state.settings;

  const [form, setForm] = useState<SettingsFormInput>({
    businessName: s.businessName ?? 'Temu Kain',
    address: s.address ?? '',
    waNumber: s.waNumber ?? '',
    instagramHandle: s.instagramHandle ?? '',
    accountingScope: s.accountingScope ?? 'temu_kain',
    standSize: s.standSize ?? '',
    openingCash: s.openingCash !== null ? String(s.openingCash) : '',
    openingBank: s.openingBank !== null && s.openingBank !== undefined ? String(s.openingBank) : '',
    sourcingBudget: s.sourcingBudget !== null ? String(s.sourcingBudget) : '',
    sourcingReserve: s.sourcingReserve !== null ? String(s.sourcingReserve) : '',
    tailoringQuotaWeekly: s.tailoringQuotaWeekly !== null ? String(s.tailoringQuotaWeekly) : '',
    rateHem: s.rateHem !== null ? String(s.rateHem) : '',
    rateBlus: s.rateBlus !== null ? String(s.rateBlus) : '',
    rateTunik: s.rateTunik !== null ? String(s.rateTunik) : '',
    rateGamis: s.rateGamis !== null ? String(s.rateGamis) : '',
    rateFuring: s.rateFuring !== null ? String(s.rateFuring) : '',
    estProductionCost: s.estProductionCost !== null ? String(s.estProductionCost) : '',
    estInitialCost: s.estInitialCost !== null ? String(s.estInitialCost) : '',
    maxDiscountPerItem: String(s.maxDiscountPerItem),
    dpPercent: String(s.dpPercent),
    voucherValidityDays: String(s.voucherValidityDays),
    packagingCost: String(s.packagingCost),
    cfdRoutineFixedCost: String(s.cfdRoutineFixedCost),
    cfdLaunchingPropCost: String(s.cfdLaunchingPropCost),
    qrisMdrBps: String(s.qrisMdrBps),
  });

  const [importPreview, setImportPreview] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<ReturnType<typeof validateAndNormalizeBackup> | null>(null);
  const [v3Preview, setV3Preview] = useState<V3MigrationPreviewRow[] | null>(null);
  const [v3ApprovedBy, setV3ApprovedBy] = useState('');
  const [alignBxFloor, setAlignBxFloor] = useState(true);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = updateState((prev) => ({
      ...prev,
      settings: validateAndBuildSettings(prev.settings, form),
    }));
    if (ok) {
      notify('Pengaturan berhasil divalidasi & disimpan (transaksi lama tidak berubah).', 'success');
    }
  };

  const handleExportJson = () => {
    const pkg = createBackupPackage(state, dataMode);
    const json = JSON.stringify(pkg, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `temukain-backup-${dataMode}-${jakartaDate()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify(`Backup ${dataMode} berhasil diunduh.`, 'success');
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const result = validateAndNormalizeBackup(parsed, { targetEnvironment: dataMode });
      setPendingImport(result);
      if (result.valid && result.summary) {
        setImportPreview(
          `Dry-run valid (v${result.summary.schemaVersion}, sumber: ${result.sourceEnvironment}): ${result.summary.inventoryCount} SKU, ${result.summary.salesCount} penjualan, ${result.summary.ordersCount} pesanan, ${result.summary.expensesCount} pengeluaran, ${result.summary.customersCount} pelanggan, ${result.summary.vouchersCount} voucher.`,
        );
      } else {
        setImportPreview(`Ditolak: ${result.errors.join('; ')}`);
      }
    } catch {
      setImportPreview('Ditolak: File bukan JSON yang valid.');
      setPendingImport(null);
    }
  };

  return (
    <div className="space-y-5">
      <SectionTitle
        title="Pengaturan Usaha & Kebijakan Pencatatan"
        subtitle="Field kosong tetap null (berbeda dari Rp0 terkonfirmasi). Perubahan pengaturan tidak mengubah transaksi historis."
      />

      <form onSubmit={handleSave} className="space-y-5">
        {/* 1. Profil Usaha */}
        <Card>
          <h3 className="mb-1 font-serif text-lg text-[#293E35]">1. Profil Usaha</h3>
          <p className="mb-3 text-xs text-[#5C4E43]">
            Identitas usaha dan cakupan pembukuan awal. Default lini Temu Kain; tidak membagi laba otomatis.
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Input label="Nama Usaha" value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} required />
            <Input label="Alamat Workshop" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            <Input label="Nomor WhatsApp" value={form.waNumber} onChange={(e) => setForm({ ...form, waNumber: e.target.value })} />
            <Input label="Instagram" value={form.instagramHandle} onChange={(e) => setForm({ ...form, instagramHandle: e.target.value })} />
            <Select
              label="Cakupan Pembukuan"
              value={form.accountingScope}
              onChange={(e) =>
                setForm({
                  ...form,
                  accountingScope: e.target.value as 'temu_kain' | 'gabungan_opsional',
                })
              }
            >
              <option value="temu_kain">Lini Temu Kain (Default)</option>
              <option value="gabungan_opsional">Gabungan Kain &amp; Workshop (Opsional)</option>
            </Select>
          </div>
        </Card>

        {/* 2. Harga & Promo */}
        <Card>
          <h3 className="mb-1 font-serif text-lg text-[#293E35]">2. Harga &amp; Promo</h3>
          <p className="mb-3 text-xs text-[#5C4E43]">
            Preset perencanaan promo. Diskon manual tetap tidak boleh menembus floor harga satuan V3 (kecuali pasangan bundle sah).
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input label="Batas Diskon Manual / Item (IDR)" type="number" min={0} value={form.maxDiscountPerItem} onChange={(e) => setForm({ ...form, maxDiscountPerItem: e.target.value })} />
            <Input label="Masa Berlaku Voucher (hari)" type="number" min={1} value={form.voucherValidityDays} onChange={(e) => setForm({ ...form, voucherValidityDays: e.target.value })} />
          </div>
        </Card>

        {/* 3. Jasa Jahit */}
        <Card>
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-serif text-lg text-[#293E35]">3. Jasa Jahit</h3>
            <ConfirmBadge value={s.rateHem} />
          </div>
          <p className="mb-3 text-xs text-[#5C4E43]">
            Kosongkan bila tarif/kuota/biaya belum dikonfirmasi Ibu. Penjualan kain di Kasir tetap berjalan meski tarif jahit masih kosong.
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Input label="Kuota Jahit / Minggu" type="number" min={0} value={form.tailoringQuotaWeekly} onChange={(e) => setForm({ ...form, tailoringQuotaWeekly: e.target.value })} placeholder="Belum diisi (null)" />
            <Input label="Tarif Hem (IDR)" type="number" min={0} value={form.rateHem} onChange={(e) => setForm({ ...form, rateHem: e.target.value })} placeholder="Belum diisi (null)" />
            <Input label="Tarif Blus (IDR)" type="number" min={0} value={form.rateBlus} onChange={(e) => setForm({ ...form, rateBlus: e.target.value })} placeholder="Belum diisi (null)" />
            <Input label="Tarif Tunik (IDR)" type="number" min={0} value={form.rateTunik} onChange={(e) => setForm({ ...form, rateTunik: e.target.value })} placeholder="Belum diisi (null)" />
            <Input label="Tarif Gamis (IDR)" type="number" min={0} value={form.rateGamis} onChange={(e) => setForm({ ...form, rateGamis: e.target.value })} placeholder="Belum diisi (null)" />
            <Input label="Tarif Furing (IDR)" type="number" min={0} value={form.rateFuring} onChange={(e) => setForm({ ...form, rateFuring: e.target.value })} placeholder="Belum diisi (null)" />
            <Input label="Est. Biaya Produksi Jahit" type="number" min={0} value={form.estProductionCost} onChange={(e) => setForm({ ...form, estProductionCost: e.target.value })} placeholder="Belum diisi (null)" />
            <Input label="Biaya Awal Non-Recoverable" type="number" min={0} value={form.estInitialCost} onChange={(e) => setForm({ ...form, estInitialCost: e.target.value })} placeholder="Belum diisi (null)" />
            <Input label="Persentase DP Default (%)" type="number" min={0} max={100} value={form.dpPercent} onChange={(e) => setForm({ ...form, dpPercent: e.target.value })} />
          </div>
        </Card>

        {/* 4. Kas & Pembayaran */}
        <Card>
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-serif text-lg text-[#293E35]">4. Kas &amp; Pembayaran</h3>
            <ConfirmBadge value={s.openingCash} />
          </div>
          <p className="mb-3 text-xs text-[#5C4E43]">
            Bedakan Rp0 terkonfirmasi (ketik 0) dengan belum diketahui (biarkan kosong).
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input label="Kas Awal Tunai Fisik (IDR)" type="number" min={0} value={form.openingCash} onChange={(e) => setForm({ ...form, openingCash: e.target.value })} placeholder="Belum diisi (null)" />
            <Input label="Kas Awal Rekening Bank (IDR)" type="number" min={0} value={form.openingBank} onChange={(e) => setForm({ ...form, openingBank: e.target.value })} placeholder="Belum diisi (null)" />
            <Input label="Biaya MDR QRIS (bps, 70 = 0,7%)" type="number" min={0} max={10000} value={form.qrisMdrBps} onChange={(e) => setForm({ ...form, qrisMdrBps: e.target.value })} />
          </div>
        </Card>

        {/* 5. Anggaran */}
        <Card>
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-serif text-lg text-[#293E35]">5. Anggaran &amp; Perencanaan</h3>
            <ConfirmBadge value={s.sourcingBudget} />
          </div>
          <p className="mb-3 text-xs text-[#5C4E43]">
            Nilai perencanaan saja — tidak otomatis membuat transaksi pengeluaran di Buku Kas.
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input label="Plafon Budget Sourcing (IDR)" type="number" min={0} value={form.sourcingBudget} onChange={(e) => setForm({ ...form, sourcingBudget: e.target.value })} placeholder="Belum diisi (null)" />
            <Input label="Cadangan Sourcing (IDR)" type="number" min={0} value={form.sourcingReserve} onChange={(e) => setForm({ ...form, sourcingReserve: e.target.value })} placeholder="Belum diisi (null)" />
            <Input label="Ukuran Stand CFD" value={form.standSize} onChange={(e) => setForm({ ...form, standSize: e.target.value })} placeholder="Belum diisi" />
            <Input label="Preset Kemasan / Unit (IDR)" type="number" min={0} value={form.packagingCost} onChange={(e) => setForm({ ...form, packagingCost: e.target.value })} />
            <Input label="Preset Anggaran CFD Rutin" type="number" min={0} value={form.cfdRoutineFixedCost} onChange={(e) => setForm({ ...form, cfdRoutineFixedCost: e.target.value })} />
            <Input label="Preset Properti Launching" type="number" min={0} value={form.cfdLaunchingPropCost} onChange={(e) => setForm({ ...form, cfdLaunchingPropCost: e.target.value })} />
          </div>
          <div className="mt-4 flex justify-end">
            <Button type="submit" size="lg">Simpan Semua Pengaturan</Button>
          </div>
        </Card>
      </form>

      {/* 6. Akses & Lingkungan Data */}
      <Card>
        <h3 className="mb-1 font-serif text-lg text-[#293E35]">6. Akses &amp; Lingkungan Data</h3>
        <p className="mb-3 text-xs text-[#5C4E43]">
          Peran aktif: <strong>{roleLabel(state.role)}</strong> • Mode Demo (`kainops.v2`) dan Produksi (`temukain.prod.v1`) terpisah penuh.
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select
            label="Mode Tampilan UI"
            value={viewMode}
            onChange={(e) => setViewMode(e.target.value as ViewMode)}
          >
            <option value="pengelola">Mode Pengelola (Lengkap)</option>
            <option value="sederhana">Mode Sederhana / Ibu</option>
          </Select>
          <div className="flex items-end gap-2">
            <Button
              type="button"
              variant={dataMode === 'demo' ? 'primary' : 'outline'}
              onClick={() => {
                setDataMode('demo');
                notify('Beralih ke Mode Demo (data contoh terisolasi).', 'info');
              }}
            >
              Mode Demo
            </Button>
            <Button
              type="button"
              variant={dataMode === 'production' ? 'primary' : 'outline'}
              onClick={() => {
                setDataMode('production');
                notify('Beralih ke Mode Produksi Lokal.', 'info');
              }}
            >
              Mode Produksi
            </Button>
          </div>
        </div>
      </Card>

      {/* 7. Data & Cadangan */}
      <Card>
        <h3 className="mb-2 font-serif text-lg text-[#293E35]">7. Data &amp; Cadangan ({dataMode.toUpperCase()})</h3>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="outline" onClick={handleExportJson}>
            <Download className="h-4 w-4" /> Unduh Backup JSON
          </Button>
          <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-[#D9CCB6] bg-white px-4 py-2 text-sm font-semibold hover:bg-[#EAE0CE]">
            <Upload className="h-4 w-4" />
            <span>Pilih File JSON (Dry-run)</span>
            <input type="file" accept="application/json" onChange={handleFileSelect} className="hidden" />
          </label>
          <Button
            type="button"
            variant="secondary"
            onClick={() => setV3Preview(previewV3Migration(state))}
          >
            Preview Dry-Run Migrasi V3
          </Button>
          {dataMode === 'demo' && can('restore_backup') && (
            <Button
              type="button"
              variant="danger"
              onClick={() => {
                const confirmText = window.prompt(
                  'Khusus Maintenance Demo: Ketik "RESET DEMO" untuk mengembalikan data demo ke seed awal 73 SKU:',
                );
                if (confirmText === 'RESET DEMO') {
                  replaceState(createInitialState());
                  notify('Data demo direset ke seed awal 73 SKU.', 'info');
                }
              }}
            >
              Reset Seed Demo (73 SKU)
            </Button>
          )}
        </div>

        {importPreview && (
          <div className="mt-3 rounded-xl border border-[#D9CCB6] bg-[#F3EBDD] p-3 text-sm">
            <div>{importPreview}</div>
            {pendingImport?.valid && pendingImport.normalizedState && (
              <Button
                size="sm"
                className="mt-2"
                onClick={() => {
                  replaceState(pendingImport.normalizedState!);
                  setImportPreview(null);
                  setPendingImport(null);
                  notify('Backup JSON berhasil diimpor.', 'success');
                }}
              >
                Terapkan Data Import
              </Button>
            )}
          </div>
        )}

        {v3Preview && (
          <div className="mt-4 space-y-3 rounded-xl border border-[#D9CCB6] bg-[#F3EBDD] p-3 text-xs">
            <div className="font-semibold text-[#293E35]">
              Pratinjau Migrasi V3: {v3Preview.filter((r) => r.status === 'Ready').length} Tersedia •{' '}
              {v3Preview.filter((r) => r.status === 'Reserved').length} Dipesan (tidak diubah) • Perlu Tinjauan:{' '}
              {v3Preview.filter((r) => r.needsReview).length} SKU
            </div>
            <div className="text-[#5C4E43]">
              Potensi Sebelum:{' '}
              <strong>
                {formatIDR(v3Preview.filter((r) => r.status === 'Ready').reduce((s, r) => s + r.oldPrice, 0))}
              </strong>{' '}
              → Potensi V3:{' '}
              <strong>
                {formatIDR(v3Preview.filter((r) => r.status === 'Ready').reduce((s, r) => s + (r.newPrice ?? 0), 0))}
              </strong>{' '}
              (Unduh Backup JSON terlebih dahulu sebelum menerapkan).
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <Input
                label="Disetujui Oleh (Owner)"
                value={v3ApprovedBy}
                onChange={(e) => setV3ApprovedBy(e.target.value)}
                placeholder="Nama Owner"
              />
              <label className="flex min-h-[44px] items-center gap-2">
                <input
                  type="checkbox"
                  checked={alignBxFloor}
                  onChange={(e) => setAlignBxFloor(e.target.checked)}
                />
                <span>Selaraskan floor BX (Rp130rb → Rp120rb)</span>
              </label>
              <Button
                type="button"
                onClick={() => {
                  const ok = updateState((prev) =>
                    applyV3Migration(prev, {
                      approvedBy: v3ApprovedBy,
                      alignFloorForBx: alignBxFloor,
                    }),
                  );
                  if (ok) {
                    setV3Preview(null);
                    notify('Migrasi harga V3 berhasil diterapkan pada SKU Ready.', 'success');
                  }
                }}
              >
                Terapkan Migrasi V3
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* 8. Website & Katalog */}
      <Card>
        <h3 className="mb-1 font-serif text-lg text-[#293E35]">8. Website &amp; Katalog Publik</h3>
        <p className="mb-3 text-xs text-[#5C4E43]">
          Ekspor JSON katalog ter-sanitasi (hanya SKU Ready, tanpa HPP, harga minimum, atau data pelanggan) untuk project website terpisah.
        </p>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            const data = exportSanitizedPublicCatalog(state);
            const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `temukain-katalog-publik-${jakartaDate()}.json`;
            a.click();
            URL.revokeObjectURL(url);
            notify(`Ekspor ${data.length} item katalog publik (tanpa HPP/PII).`, 'success');
          }}
        >
          <Download className="h-4 w-4" /> Ekspor Katalog Publik (Sanitized JSON)
        </Button>
      </Card>

      {/* 9. Ketahanan Operasional & Fallback Nota Manual */}
      <Card>
        <h3 className="mb-1 font-serif text-lg text-[#293E35]">
          9. Ketahanan Operasional &amp; Fallback Nota Manual
        </h3>
        <div className="mb-3 space-y-1 text-xs text-[#5C4E43]">
          <div>
            Mode Penyimpanan:{' '}
            <strong>
              {supportsMultiDevice
                ? 'Backend Bersama Aktif'
                : 'Lokal 1 Perangkat (Multi-Perangkat: NOT READY — jangan transaksi paralel di 2 HP)'}
            </strong>
          </div>
          <div>
            Koneksi Browser: <strong>{isOnline ? 'Online' : 'Offline (Tanpa Koneksi)'}</strong> • Status Simpan Lokal:{' '}
            <strong className={storageStatus.ok ? 'text-[#246A46]' : 'text-[#B53D32]'}>
              {storageStatus.ok
                ? `Tersimpan (${storageStatus.savedAt ? storageStatus.savedAt.slice(11, 19) : 'aktif'})`
                : `GAGAL (${storageStatus.error ?? 'error tulis'})`}
            </strong>
          </div>
          <div>
            Jika penyimpanan perangkat gagal atau perangkat mati saat CFD, catat penjualan di nota kertas manual lalu input ulang ke perangkat kasir resmi setelah pulih.
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            const w = window.open('', '_blank', 'width=680,height=840');
            if (!w) {
              notify('Pop-up diblokir browser; izinkan pop-up untuk mencetak form nota manual.', 'error');
              return;
            }
            w.document.write(`<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Form Nota Manual Darurat — Temu Kain</title><style>body{font-family:sans-serif;padding:24px;color:#293E35}h2{margin:0 0 4px}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border:1px solid #888;padding:8px;font-size:12px;text-align:left;height:28px}.meta{font-size:12px;margin:8px 0}</style></head><body><h2>TEMU KAIN — FORM NOTA MANUAL DARURAT</h2><div class="meta">Tanggal: ____________ | Lokasi/Sesi: ________________ | Kasir: ____________</div><div class="meta">Nama/WA Pelanggan (opsional): ________________________ | Metode: Tunai / QRIS / Transfer</div><table><thead><tr><th>No</th><th>SKU / Nama Kain</th><th>Qty</th><th>Harga (Rp)</th><th>Diskon/Voucher</th><th>Subtotal (Rp)</th></tr></thead><tbody>${Array.from({ length: 6 }, (_, i) => `<tr><td>${i + 1}</td><td></td><td></td><td></td><td></td><td></td></tr>`).join('')}</tbody></table><div class="meta" style="margin-top:16px"><strong>Total Bayar: Rp ________________</strong> | Input ke sistem resmi setelah pulih (1 perangkat saja).</div><script>window.print();</script></body></html>`);
            w.document.close();
          }}
        >
          Cetak Form Nota Manual Darurat
        </Button>
      </Card>
    </div>
  );
}
