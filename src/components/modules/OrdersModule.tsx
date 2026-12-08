'use client';

import React, { useMemo, useState } from 'react';
import { Download, MessageCircle } from 'lucide-react';
import { formatIDR, jakartaDate } from '@/lib/domain/format';
import { orderStatusLabel } from '@/lib/domain/labels';
import { downloadOrSharePdf, exportOrderSlipPdfBuffer } from '@/lib/domain/pdf';
import {
  calculateMinimumDp,
  cancelTailoringOrder,
  createTailoringDraft,
  createTailoringOrder,
  getRateForModel,
  updateTailoringOrder,
} from '@/lib/domain/tailoring';
import type { OrderStatus, PaymentMethod, TailoringModel, TailoringOrder } from '@/lib/domain/types';
import { useStore } from '@/lib/store';
import { Badge, Button, Card, Input, SectionTitle, Select } from '../ui';

const MODEL_MEASUREMENT_FIELDS: Record<TailoringModel, Array<[string, string]>> = {
  hem: [
    ['lingkarDada', 'Lingkar Dada (cm)'],
    ['lebarBahu', 'Lebar Bahu (cm)'],
    ['panjangLengan', 'Panjang Lengan (cm)'],
    ['panjangBaju', 'Panjang Baju (cm)'],
    ['fit', 'Preferensi Fit (Reguler/Slim)'],
    ['catatanDetail', 'Catatan Saku / Kerah'],
  ],
  blus: [
    ['lingkarDada', 'Lingkar Dada (cm)'],
    ['lingkarPinggang', 'Lingkar Pinggang (cm)'],
    ['lingkarPinggul', 'Lingkar Pinggul (cm)'],
    ['lebarBahu', 'Lebar Bahu (cm)'],
    ['panjangLengan', 'Panjang Lengan (cm)'],
    ['panjangBaju', 'Panjang Baju (cm)'],
    ['fit', 'Preferensi Fit'],
    ['catatanDetail', 'Catatan Furing / Kerah'],
  ],
  tunik: [
    ['lingkarDada', 'Lingkar Dada (cm)'],
    ['lingkarPinggang', 'Lingkar Pinggang (cm)'],
    ['lingkarPinggul', 'Lingkar Pinggul (cm)'],
    ['lebarBahu', 'Lebar Bahu (cm)'],
    ['panjangLengan', 'Panjang Lengan (cm)'],
    ['panjangBaju', 'Panjang Tunik (cm)'],
    ['fit', 'Preferensi Fit'],
    ['catatanDetail', 'Catatan Furing / Saku'],
  ],
  gamis: [
    ['lingkarDada', 'Lingkar Dada (cm)'],
    ['lingkarPinggang', 'Lingkar Pinggang (cm)'],
    ['lingkarPinggul', 'Lingkar Pinggul (cm)'],
    ['lebarBahu', 'Lebar Bahu (cm)'],
    ['panjangLengan', 'Panjang Lengan (cm)'],
    ['panjangBaju', 'Panjang Gamis (cm)'],
    ['fit', 'Preferensi Fit'],
    ['catatanDetail', 'Catatan Furing / Saku'],
  ],
  custom: [
    ['lingkarDada', 'Lingkar Dada (cm)'],
    ['lingkarPinggang', 'Lingkar Pinggang (cm)'],
    ['panjangBaju', 'Panjang Pakaian (cm)'],
    ['catatanDetail', 'Catatan Model & Detail'],
  ],
};

function formatMeasurementSummary(
  model: TailoringModel,
  details: Record<string, string>,
): string {
  const fields = MODEL_MEASUREMENT_FIELDS[model];
  return fields
    .map(([key, label]) => (details[key]?.trim() ? `${label.split(' (')[0]}: ${details[key].trim()}` : ''))
    .filter(Boolean)
    .join(', ');
}

export function OrdersModule() {
  const { state, dataMode, updateState, notify, setActiveModule } = useStore();
  const [isServiceOnly, setIsServiceOnly] = useState(false);
  const [sku, setSku] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [model, setModel] = useState<TailoringModel>('hem');
  const [extraCost, setExtraCost] = useState('0');
  const [discount, setDiscount] = useState('0');
  const [voucherCode, setVoucherCode] = useState('');
  const [deposit, setDeposit] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('Tunai');
  const [dueDate, setDueDate] = useState(jakartaDate());
  const [assignee, setAssignee] = useState('');
  const [measurementDetails, setMeasurementDetails] = useState<Record<string, string>>({});
  const [modelPhotoDataUrl, setModelPhotoDataUrl] = useState('');
  const [fabricCheckedByIbu, setFabricCheckedByIbu] = useState(false);
  const [customerApproved, setCustomerApproved] = useState(false);
  const [slipOrder, setSlipOrder] = useState<TailoringOrder | null>(null);

  const todayStr = jakartaDate();

  const readyFabrics = useMemo(
    () => state.inventory.filter((i) => i.status === 'Ready' && i.kind === 'kain'),
    [state.inventory],
  );

  const previousOrderWithMeasurements = useMemo(() => {
    const q = customerName.trim().toLowerCase();
    if (!q) return null;
    return (
      state.orders.find(
        (o) =>
          o.customerName.toLowerCase() === q &&
          (o.measurementDetails || o.measurements),
      ) ?? null
    );
  }, [customerName, state.orders]);

  const sortedOrders = useMemo(() => {
    return [...state.orders].sort((a, b) => {
      const aDone = a.status === 'Selesai' || a.status === 'Dibatalkan' ? 1 : 0;
      const bDone = b.status === 'Selesai' || b.status === 'Dibatalkan' ? 1 : 0;
      if (aDone !== bDone) return aDone - bDone;
      if (!a.dueDate && !b.dueDate) return 0;
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return a.dueDate.localeCompare(b.dueDate);
    });
  }, [state.orders]);

  const selectedItem = readyFabrics.find((i) => i.sku === sku) ?? null;
  const rate = getRateForModel(state, model) ?? 0;
  const fabricPrice = isServiceOnly ? 0 : selectedItem?.price ?? 0;
  const hpp = isServiceOnly ? 0 : selectedItem?.hpp ?? 0;
  const discNum = Number.parseInt(discount || '0', 10) || 0;
  const extraNum = Number.parseInt(extraCost || '0', 10) || 0;
  const totalPreview = Math.max(0, fabricPrice + rate + extraNum - discNum);
  const minDpPreview = calculateMinimumDp(
    totalPreview,
    state.settings.dpPercent,
    hpp,
    state.settings.estInitialCost ?? 0,
  );

  const activeCount = state.orders.filter(
    (o) => o.status !== 'Draft' && o.status !== 'Selesai' && o.status !== 'Dibatalkan',
  ).length;
  const quota = state.settings.tailoringQuotaWeekly;
  const settingsIncomplete =
    quota === null || state.settings.estProductionCost === null || getRateForModel(state, model) === null;

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      notify('Format foto model harus JPEG, PNG, atau WebP.', 'error');
      return;
    }
    if (file.size > 350 * 1024) {
      notify('Ukuran foto maksimal 350 KB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setModelPhotoDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveDraft = () => {
    const summary = formatMeasurementSummary(model, measurementDetails);
    const ok = updateState((prev) =>
      createTailoringDraft(prev, {
        isServiceOnly,
        sku: isServiceOnly ? null : sku || null,
        customerName,
        model,
        dueDate,
        assignee,
        measurements: summary,
        measurementDetails,
      }),
    );
    if (ok) {
      setCustomerName('');
      setMeasurementDetails({});
      notify('Konsultasi / Draft tersimpan (tanpa mengunci stok atau tarif final).', 'info');
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const summary = formatMeasurementSummary(model, measurementDetails);
    const ok = updateState((prev) =>
      createTailoringOrder(prev, {
        isServiceOnly,
        sku: isServiceOnly ? null : sku,
        customerName,
        model,
        extraCost: extraNum,
        discount: discNum,
        deposit: Number.parseInt(deposit || '0', 10) || 0,
        method,
        dueDate,
        assignee,
        measurements: summary,
        measurementDetails,
        modelPhotoDataUrl: modelPhotoDataUrl || undefined,
        fabricCheckedByIbu,
        customerApproved,
        voucherCode: voucherCode.trim() || undefined,
      }),
    );
    if (ok) {
      setCustomerName('');
      setSku('');
      setDeposit('');
      setVoucherCode('');
      setAssignee('');
      setMeasurementDetails({});
      setModelPhotoDataUrl('');
      setFabricCheckedByIbu(false);
      setCustomerApproved(false);
      notify('Pesanan jahit final berhasil dibuat & stok kain direservasi.', 'success');
    }
  };

  const handlePaymentOrStatus = (
    orderId: string,
    currentRemaining: number,
    nextStatus: Exclude<OrderStatus, 'Dibatalkan' | 'Draft'>,
    payFull: boolean,
  ) => {
    let statusReason: string | undefined;
    if (nextStatus === 'Tertunda') {
      const reason = window.prompt('Alasan menunda pesanan ini:');
      if (!reason) return;
      statusReason = reason;
    }
    const paymentAmount = payFull ? currentRemaining : 0;
    const ok = updateState((prev) =>
      updateTailoringOrder(prev, {
        orderId,
        status: nextStatus,
        statusReason,
        paymentAmount,
        method: 'Tunai',
      }),
    );
    if (ok) notify(`Status pesanan diubah ke ${orderStatusLabel(nextStatus)}.`, 'success');
  };

  const handleCancel = (orderId: string, paidAmount: number, hasSku: boolean) => {
    const reason = window.prompt('Alasan pembatalan pesanan:');
    if (!reason) return;
    const refundStr = window.prompt(
      `Nominal refund ke pelanggan (maks ${paidAmount}):`,
      String(paidAmount),
    );
    if (refundStr === null) return;
    const fabricAlreadyCut = hasSku
      ? window.confirm('Apakah kain SUDAH dipotong? (OK = Sudah dipotong/tidak bisa jadi Tersedia, Cancel = Belum dipotong)')
      : false;
    const releaseSku =
      hasSku && !fabricAlreadyCut
        ? window.confirm('Kembalikan kain ke status Tersedia?')
        : false;

    const ok = updateState((prev) =>
      cancelTailoringOrder(prev, orderId, {
        refundAmount: Number.parseInt(refundStr || '0', 10) || 0,
        method: 'Tunai',
        releaseSku,
        fabricAlreadyCut,
        reason,
      }),
    );
    if (ok) notify('Pesanan dibatalkan.', 'info');
  };

  const activeFields = MODEL_MEASUREMENT_FIELDS[model];

  return (
    <div className="space-y-5">
      <SectionTitle
        title="Pesanan Jahit & Antrean Produksi"
        subtitle={
          quota !== null
            ? `Kapasitas minggu ini: ${activeCount} / ${quota} pesanan aktif • Pendapatan diakui saat serah terima (Selesai & Lunas).`
            : `Pesanan aktif: ${activeCount} • Kuota mingguan belum diisi di Pengaturan.`
        }
      />

      {settingsIncomplete && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#B79A67] bg-[#F1E7D5] p-4 text-sm">
          <span>
            Tarif jahit model <strong>{model}</strong>, biaya produksi, atau kuota mingguan belum dikonfirmasi. Anda tetap dapat menyimpan <strong>Konsultasi / Draft</strong>.
          </span>
          <Button size="sm" variant="outline" onClick={() => setActiveModule('settings')}>
            Isi Pengaturan
          </Button>
        </div>
      )}

      <Card>
        <h3 className="mb-3 font-serif text-lg text-[#293E35]">Buat Konsultasi / Pesanan Jahit</h3>
        <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="flex flex-wrap items-center gap-4 sm:col-span-3">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="radio"
                checked={!isServiceOnly}
                onChange={() => setIsServiceOnly(false)}
              />
              Paket Kain + Jahit
            </label>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="radio"
                checked={isServiceOnly}
                onChange={() => setIsServiceOnly(true)}
              />
              Jasa Jahit Saja (Kain sudah dibeli)
            </label>
          </div>

          {!isServiceOnly && (
            <Select label="Pilih Kain Tersedia" value={sku} onChange={(e) => setSku(e.target.value)} required>
              <option value="">-- Pilih Kain --</option>
              {readyFabrics.map((f) => (
                <option key={f.sku} value={f.sku}>
                  {f.sku} — {f.name} ({formatIDR(f.price)})
                </option>
              ))}
            </Select>
          )}

          <Input
            label="Nama Pelanggan"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            required
          />

          <Select label="Model Pakaian" value={model} onChange={(e) => setModel(e.target.value as TailoringModel)}>
            <option value="hem">Hem ({formatIDR(state.settings.rateHem)})</option>
            <option value="blus">Blus ({formatIDR(state.settings.rateBlus)})</option>
            <option value="tunik">Tunik ({formatIDR(state.settings.rateTunik)})</option>
            <option value="gamis">Gamis ({formatIDR(state.settings.rateGamis)})</option>
          </Select>

          <Input
            label="Tambahan / Furing (IDR)"
            type="number"
            inputMode="numeric"
            min={0}
            value={extraCost}
            onChange={(e) => setExtraCost(e.target.value)}
          />

          {isServiceOnly ? (
            <Input
              label="Kode Voucher (opsional)"
              value={voucherCode}
              onChange={(e) => setVoucherCode(e.target.value)}
              placeholder="VCH-..."
            />
          ) : (
            <Input
              label={`Diskon Paket (maks ${formatIDR(state.settings.maxDiscountPerItem)})`}
              type="number"
              inputMode="numeric"
              min={0}
              max={state.settings.maxDiscountPerItem}
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
            />
          )}

          <Input
            label={`DP Awal (Min ${formatIDR(minDpPreview)})`}
            type="number"
            inputMode="numeric"
            min={0}
            value={deposit}
            onChange={(e) => setDeposit(e.target.value)}
            placeholder={String(minDpPreview)}
            required
          />

          <Select label="Metode DP" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
            <option value="Tunai">Tunai</option>
            <option value="QRIS">QRIS</option>
            <option value="Transfer">Transfer</option>
          </Select>

          <Input label="Target Tanggal Selesai" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required />

          <Input
            label="Penanggung Jawab / Penjahit (opsional)"
            value={assignee}
            onChange={(e) => setAssignee(e.target.value)}
            placeholder="Mis. Ibu / Penjahit 1"
          />

          {/* Dynamic Model Measurements */}
          <div className="space-y-3 rounded-xl border border-[#D9CCB6] bg-[#F3EBDD]/60 p-3 sm:col-span-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[#293E35]">
                Ukuran Khusus Model {model.toUpperCase()}
              </span>
              {previousOrderWithMeasurements && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    if (previousOrderWithMeasurements.measurementDetails) {
                      setMeasurementDetails(previousOrderWithMeasurements.measurementDetails);
                      notify('Ukuran lama dimuat — harap konfirmasi ulang ke pelanggan.', 'info');
                    }
                  }}
                >
                  Muat Ukuran Lama ({previousOrderWithMeasurements.orderNo})
                </Button>
              )}
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {activeFields.map(([key, label]) => (
                <Input
                  key={key}
                  label={label}
                  value={measurementDetails[key] ?? ''}
                  onChange={(e) =>
                    setMeasurementDetails((p) => ({ ...p, [key]: e.target.value }))
                  }
                />
              ))}
            </div>
            <div>
              <span className="mb-1 block text-xs font-medium text-[#5C4E43]">
                Foto Referensi Model (opsional, privat lokal maks 350 KB)
              </span>
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhotoUpload} className="text-xs" />
            </div>
          </div>

          <div className="space-y-2 sm:col-span-3">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={fabricCheckedByIbu}
                onChange={(e) => setFabricCheckedByIbu(e.target.checked)}
              />
              <span>Kecukupan kain &amp; model sudah dikonfirmasi oleh Ibu</span>
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={customerApproved}
                onChange={(e) => setCustomerApproved(e.target.checked)}
              />
              <span>Pelanggan menyetujui rincian harga, DP, dan target selesai</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#F3EBDD] p-3 text-sm sm:col-span-3">
            <div>
              Total Estimasi: <strong className="tabular-nums">{formatIDR(totalPreview)}</strong> • DP Minimal:{' '}
              <strong className="tabular-nums text-[#293E35]">{formatIDR(minDpPreview)}</strong>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={handleSaveDraft}>
                Simpan Konsultasi / Draft
              </Button>
              <Button type="submit" disabled={settingsIncomplete}>
                Terima Pesanan Final
              </Button>
            </div>
          </div>
        </form>
      </Card>

      {/* Bukti Pesanan Sederhana (tanpa HPP) */}
      {slipOrder && (
        <Card className="border-[#293E35]">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-lg text-[#293E35]">Bukti Pesanan — {slipOrder.orderNo}</h3>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  const { filename, buffer } = exportOrderSlipPdfBuffer(state, slipOrder, dataMode);
                  await downloadOrSharePdf(filename, buffer, false);
                }}
              >
                <Download className="h-4 w-4" /> Unduh PDF (A5)
              </Button>
              <Button size="sm" variant="outline" onClick={() => window.print()}>
                Cetak
              </Button>
              <Button size="sm" variant="outline" onClick={() => setSlipOrder(null)}>
                Tutup
              </Button>
            </div>
          </div>
          <div className="mt-3 space-y-1 rounded-xl bg-[#F3EBDD] p-3 text-sm">
            <div><strong>{state.settings.businessName || 'Temu Kain'}</strong> • WA: {state.settings.waNumber || '08813858262'} • IG: {state.settings.instagramHandle || '@temukain_'}</div>
            <div>Pelanggan: <strong>{slipOrder.customerName}</strong></div>
            <div>Layanan: {slipOrder.isServiceOnly ? 'Jasa Jahit Saja' : `Paket Kain (${slipOrder.sku}) + Jahit`} • Model {slipOrder.model}</div>
            {slipOrder.measurements && <div>Ukuran/Catatan: {slipOrder.measurements}</div>}
            <div>Target Selesai: <strong>{slipOrder.dueDate || 'Menunggu konfirmasi'}</strong></div>
            <div className="border-t border-[#D9CCB6] pt-2">
              Total: <strong className="tabular-nums">{formatIDR(slipOrder.total)}</strong> •
              DP/Dibayar: <strong className="tabular-nums">{formatIDR(slipOrder.paidAmount)}</strong> •
              Sisa Tagihan: <strong className="tabular-nums">{formatIDR(Math.max(0, slipOrder.total - slipOrder.paidAmount))}</strong>
            </div>
          </div>
        </Card>
      )}

      {/* Antrean Produksi Berdasarkan Tenggat */}
      <Card>
        <h3 className="mb-3 font-serif text-lg text-[#293E35]">
          Antrean Produksi Berdasarkan Tenggat ({sortedOrders.length})
        </h3>
        {sortedOrders.length === 0 ? (
          <p className="text-sm text-[#5C4E43]">Belum ada pesanan jahit.</p>
        ) : (
          <div className="space-y-3">
            {sortedOrders.map((o) => {
              const remaining = Math.max(0, o.total - o.paidAmount);
              const isOverdue =
                Boolean(o.dueDate) &&
                o.dueDate < todayStr &&
                o.status !== 'Draft' &&
                o.status !== 'Selesai' &&
                o.status !== 'Dibatalkan';
              const matchedCustomer = state.customers.find(
                (c) =>
                  c.name.toLowerCase() === o.customerName.toLowerCase() &&
                  c.waConsent &&
                  !c.optedOut &&
                  c.phone.replace(/\D/g, '').length >= 8,
              );

              return (
                <div key={o.id} className="rounded-xl border border-[#D9CCB6] p-3.5 text-sm">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 font-bold text-[#293E35]">
                        <span>{o.orderNo} — {o.customerName}</span>
                        <Badge
                          variant={
                            o.status === 'Selesai'
                              ? 'success'
                              : o.status === 'Dibatalkan' || o.status === 'Tertunda'
                                ? 'danger'
                                : 'warning'
                          }
                        >
                          {orderStatusLabel(o.status)}
                        </Badge>
                        {isOverdue && <Badge variant="danger">Terlambat</Badge>}
                      </div>
                      <div className="mt-0.5 text-xs text-[#5C4E43]">
                        {o.isServiceOnly ? 'Jasa Jahit Saja' : `Kode ${o.sku ?? '-'}`} • Model {o.model}
                        {o.dueDate ? ` • Tenggat ${o.dueDate}` : ''}
                        {o.assignee ? ` • Penjahit: ${o.assignee}` : ''}
                      </div>
                      {o.measurements && (
                        <div className="mt-0.5 text-xs text-[#5C4E43]">Ukuran: {o.measurements}</div>
                      )}
                    </div>
                    <div className="text-right">
                      <div className="font-bold tabular-nums">{formatIDR(o.total)}</div>
                      <div className="text-xs text-[#5C4E43]">
                        Dibayar {formatIDR(o.paidAmount)} • Sisa {formatIDR(remaining)}
                      </div>
                    </div>
                  </div>

                  {o.status !== 'Selesai' && o.status !== 'Dibatalkan' && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" onClick={() => setSlipOrder(o)}>
                        Bukti Pesanan
                      </Button>
                      {o.status === 'Antrean' && (
                        <Button size="sm" variant="outline" onClick={() => handlePaymentOrStatus(o.id, remaining, 'Dalam pengerjaan', false)}>
                          Sedang Dijahit
                        </Button>
                      )}
                      {o.status === 'Dalam pengerjaan' && (
                        <Button size="sm" variant="outline" onClick={() => handlePaymentOrStatus(o.id, remaining, 'Fitting', false)}>
                          Fitting / Periksa
                        </Button>
                      )}
                      {o.status === 'Fitting' && (
                        <Button size="sm" variant="outline" onClick={() => handlePaymentOrStatus(o.id, remaining, 'Siap diambil', false)}>
                          Siap Diambil
                        </Button>
                      )}
                      {o.status !== 'Draft' && o.status !== 'Tertunda' && (
                        <Button size="sm" variant="outline" onClick={() => handlePaymentOrStatus(o.id, remaining, 'Tertunda', false)}>
                          Tunda
                        </Button>
                      )}
                      {o.status === 'Tertunda' && (
                        <Button size="sm" variant="outline" onClick={() => handlePaymentOrStatus(o.id, remaining, 'Dalam pengerjaan', false)}>
                          Lanjutkan Jahit
                        </Button>
                      )}
                      {o.status !== 'Draft' && (
                        <Button size="sm" onClick={() => handlePaymentOrStatus(o.id, remaining, 'Selesai', true)}>
                          Lunasi ({formatIDR(remaining)}) &amp; Selesai
                        </Button>
                      )}
                      {matchedCustomer && (o.status === 'Siap diambil' || o.status === 'Fitting') && (
                        <a
                          href={`https://wa.me/${matchedCustomer.phone.replace(/\D/g, '')}?text=${encodeURIComponent(`Halo ${o.customerName}, pesanan jahit ${o.orderNo} (${o.model}) sudah ${orderStatusLabel(o.status)}.`)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#246A46] px-3 text-xs font-semibold text-white"
                        >
                          <MessageCircle className="h-3.5 w-3.5" /> Kabari WA (Manual)
                        </a>
                      )}
                      <Button size="sm" variant="danger" onClick={() => handleCancel(o.id, o.paidAmount, Boolean(o.sku))}>
                        Batalkan
                      </Button>
                    </div>
                  )}

                  {o.statusHistory && o.statusHistory.length > 0 && (
                    <div className="mt-2 border-t border-[#EAE0CE] pt-2 text-[11px] text-[#5C4E43]">
                      Riwayat terakhir: {orderStatusLabel(o.statusHistory[0].to)} ({o.statusHistory[0].reason})
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
