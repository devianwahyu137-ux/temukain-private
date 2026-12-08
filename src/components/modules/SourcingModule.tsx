'use client';

import React, { useState } from 'react';
import { formatIDR, jakartaDate, uid } from '@/lib/domain/format';
import {
  computeSupplierScore,
  createPurchaseOrder,
  payPurchaseOrder,
  receivePurchaseOrder,
} from '@/lib/domain/sourcing';
import type { AccountCode, ItemKind } from '@/lib/domain/types';
import { useStore } from '@/lib/store';
import { Badge, Button, Card, Input, MetricCard, SectionTitle, Select } from '../ui';

function parseNullableRating(val: string): number | null {
  const t = val.trim();
  if (!t) return null;
  const n = Number.parseInt(t, 10);
  if (!Number.isFinite(n) || n < 1 || n > 5) return null;
  return n;
}

export function SourcingModule() {
  const { state, updateState, notify } = useStore();

  // Pemasok form (1-5 rating, kosong = null)
  const [supName, setSupName] = useState('');
  const [supLoc, setSupLoc] = useState('Cawas / Pedan');
  const [supContact, setSupContact] = useState('');
  const [qScore, setQScore] = useState('');
  const [pScore, setPScore] = useState('');
  const [mScore, setMScore] = useState('');
  const [cScore, setCScore] = useState('');
  const [rScore, setRScore] = useState('');
  const [respScore, setRespScore] = useState('');
  const [redFlags, setRedFlags] = useState('');

  // PO form
  const [poSupplierId, setPoSupplierId] = useState('');
  const [poStatus, setPoStatus] = useState<'Draft' | 'Ordered'>('Ordered');
  const [poItems, setPoItems] = useState('');
  const [poQty, setPoQty] = useState('10');
  const [poSubtotal, setPoSubtotal] = useState('');
  const [poShipping, setPoShipping] = useState('0');
  const [poSurvey, setPoSurvey] = useState('0');

  const budget = state.settings.sourcingBudget;
  const committed = state.purchaseOrders
    .filter((p) => p.status !== 'Cancelled')
    .reduce((s, p) => s + p.subtotal + p.shippingCost, 0);
  const supplierAdvance = state.purchaseOrders
    .filter((p) => p.status !== 'Cancelled' && (p.receivedQty ?? 0) === 0 && p.paidAmount > 0)
    .reduce((s, p) => s + p.paidAmount, 0);
  const remainingBudget = budget !== null ? budget - committed : null;

  const handleAddSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supName.trim()) return;
    updateState((prev) => ({
      ...prev,
      suppliers: [
        {
          id: uid('sup'),
          name: supName.trim(),
          location: supLoc.trim(),
          contact: supContact.trim(),
          moq: null,
          leadTimeDays: null,
          scoreQuality: parseNullableRating(qScore),
          scorePrice: parseNullableRating(pScore),
          scoreMoq: parseNullableRating(mScore),
          scoreConsistency: parseNullableRating(cScore),
          scoreReturn: parseNullableRating(rScore),
          scoreResponse: parseNullableRating(respScore),
          redFlags: redFlags.trim(),
          notes: '',
        },
        ...prev.suppliers,
      ],
    }));
    setSupName('');
    setSupContact('');
    setRedFlags('');
    notify('Pemasok tersimpan (kriteria kosong tidak diasumsikan nilai).', 'success');
  };

  const handleAddPo = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = updateState((prev) =>
      createPurchaseOrder(prev, {
        supplierId: poSupplierId,
        orderDate: jakartaDate(),
        status: poStatus,
        itemsSummary: poItems,
        qty: Number.parseInt(poQty || '0', 10) || 0,
        subtotal: Number.parseInt(poSubtotal || '0', 10) || 0,
        shippingCost: Number.parseInt(poShipping || '0', 10) || 0,
        surveyCost: Number.parseInt(poSurvey || '0', 10) || 0,
      }),
    );
    if (ok) {
      setPoItems('');
      setPoSubtotal('');
      notify('Pesanan pembelian tercatat (tidak mengurangi kas sebelum pembayaran aktual).', 'success');
    }
  };

  const handlePayPo = (poId: string, defaultAmount: number) => {
    const amtStr = window.prompt('Nominal pembayaran aktual ke pemasok (IDR):', String(defaultAmount));
    if (!amtStr) return;
    const acc = window.prompt('Akun pembayaran (KAS_FISIK atau BANK):', 'BANK') as AccountCode;
    const ok = updateState((prev) =>
      payPurchaseOrder(prev, {
        purchaseOrderId: poId,
        idempotencyKey: uid('popay'),
        amount: Number.parseInt(amtStr, 10) || 0,
        accountCode: acc === 'KAS_FISIK' ? 'KAS_FISIK' : 'BANK',
      }),
    );
    if (ok) notify('Pembayaran PO tercatat di buku kas.', 'success');
  };

  const handleReceivePo = (poId: string, remainingQty: number, defaultName: string) => {
    const goodStr = window.prompt(`Jumlah barang layak jual masuk stok (maks ${remainingQty}):`, String(remainingQty));
    if (goodStr === null) return;
    const defectStr = window.prompt('Jumlah barang cacat saat QC (0 jika semua baik):', '0');
    if (defectStr === null) return;
    const prefix = window.prompt('Prefix SKU tujuan (BR/BP/BX/LG/H/K/BM/BE):', 'BR');
    if (!prefix) return;
    const priceStr = window.prompt('Harga jual satuan (IDR):', '120000');
    if (!priceStr) return;
    const kind: ItemKind = ['H', 'K', 'BM', 'BE'].includes(prefix.toUpperCase()) ? 'baju' : 'kain';
    const priceNum = Number.parseInt(priceStr, 10) || 0;

    const ok = updateState((prev) =>
      receivePurchaseOrder(prev, {
        purchaseOrderId: poId,
        idempotencyKey: uid('porec'),
        goodQty: Number.parseInt(goodStr, 10) || 0,
        defectQty: Number.parseInt(defectStr, 10) || 0,
        prefix,
        itemName: defaultName,
        kind,
        sellingPrice: priceNum,
        minimumPrice: priceNum,
      }),
    );
    if (ok) notify('Penerimaan & QC selesai; barang masuk inventaris dengan HPP teralokasi.', 'success');
  };

  return (
    <div className="space-y-5">
      <SectionTitle
        title="Belanja Stok & Pemasok"
        subtitle="Penilaian 1–5 terbobot (Kualitas 30, Harga 25, MOQ 20, Konsistensi 10, Retur 10, Respons 5), PO, pembayaran, dan penerimaan parsial."
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="Plafon Belanja" value={formatIDR(budget, 'Belum ditetapkan')} hint="Bukan Rp0" />
        <MetricCard label="Komitmen PO Aktif" value={formatIDR(committed)} />
        <MetricCard label="Uang Muka Pemasok" value={formatIDR(supplierAdvance)} hint="Dibayar sebelum barang diterima" />
        <MetricCard
          tone={remainingBudget !== null && remainingBudget < 0 ? 'danger' : 'primary'}
          label="Sisa Plafon Belanja"
          value={formatIDR(remainingBudget, 'Belum ditetapkan')}
          hint={remainingBudget !== null && remainingBudget < 0 ? 'Peringatan: Melebihi plafon!' : undefined}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <h3 className="mb-3 font-serif text-lg text-[#293E35]">Tambah &amp; Nilai Pemasok (Skala 1–5)</h3>
          <form onSubmit={handleAddSupplier} className="grid grid-cols-2 gap-2.5">
            <Input label="Nama Toko / Pengrajin" value={supName} onChange={(e) => setSupName(e.target.value)} required className="col-span-2" />
            <Input label="Lokasi" value={supLoc} onChange={(e) => setSupLoc(e.target.value)} />
            <Input label="Kontak / WA" value={supContact} onChange={(e) => setSupContact(e.target.value)} />
            <Input label="Kualitas (1-5, bobot 30)" type="number" min={1} max={5} value={qScore} onChange={(e) => setQScore(e.target.value)} placeholder="Kosong" />
            <Input label="Harga (1-5, bobot 25)" type="number" min={1} max={5} value={pScore} onChange={(e) => setPScore(e.target.value)} placeholder="Kosong" />
            <Input label="Min. Beli (1-5, bobot 20)" type="number" min={1} max={5} value={mScore} onChange={(e) => setMScore(e.target.value)} placeholder="Kosong" />
            <Input label="Konsistensi (1-5, bobot 10)" type="number" min={1} max={5} value={cScore} onChange={(e) => setCScore(e.target.value)} placeholder="Kosong" />
            <Input label="Retur (1-5, bobot 10)" type="number" min={1} max={5} value={rScore} onChange={(e) => setRScore(e.target.value)} placeholder="Kosong" />
            <Input label="Respons (1-5, bobot 5)" type="number" min={1} max={5} value={respScore} onChange={(e) => setRespScore(e.target.value)} placeholder="Kosong" />
            <Input label="Red Flag Kualitas (terpisah)" value={redFlags} onChange={(e) => setRedFlags(e.target.value)} placeholder="Mis. Luntur saat uji gosok" className="col-span-2" />
            <Button type="submit" className="col-span-2">Simpan Pemasok</Button>
          </form>
        </Card>

        <Card>
          <h3 className="mb-3 font-serif text-lg text-[#293E35]">Rencana / Pesanan Pembelian (PO)</h3>
          <form onSubmit={handleAddPo} className="grid grid-cols-2 gap-2.5">
            <Select label="Pemasok" value={poSupplierId} onChange={(e) => setPoSupplierId(e.target.value)}>
              <option value="">-- Pilih Pemasok --</option>
              {state.suppliers.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </Select>
            <Select label="Status Awal" value={poStatus} onChange={(e) => setPoStatus(e.target.value as 'Draft' | 'Ordered')}>
              <option value="Draft">Rencana (Draft)</option>
              <option value="Ordered">Pesanan Pembelian</option>
            </Select>
            <Input label="Ringkasan Barang" value={poItems} onChange={(e) => setPoItems(e.target.value)} required placeholder="10x Batik Reguler" className="col-span-2" />
            <Input label="Total Qty" type="number" min={1} value={poQty} onChange={(e) => setPoQty(e.target.value)} required />
            <Input label="Subtotal Barang (IDR)" type="number" min={0} value={poSubtotal} onChange={(e) => setPoSubtotal(e.target.value)} required />
            <Input label="Ongkir Dialokasikan (IDR)" type="number" min={0} value={poShipping} onChange={(e) => setPoShipping(e.target.value)} />
            <Input label="Biaya Survei (Terpisah HPP)" type="number" min={0} value={poSurvey} onChange={(e) => setPoSurvey(e.target.value)} />
            <Button type="submit" variant="secondary" className="col-span-2">Simpan PO</Button>
          </form>
        </Card>
      </div>

      {/* Purchase Orders List */}
      <Card>
        <h3 className="mb-3 font-serif text-lg text-[#293E35]">Daftar Pesanan Pembelian ({state.purchaseOrders.length})</h3>
        {state.purchaseOrders.length === 0 ? (
          <p className="text-sm text-[#5C4E43]">Belum ada pesanan pembelian.</p>
        ) : (
          <div className="space-y-2.5">
            {state.purchaseOrders.map((po) => {
              const total = po.subtotal + po.shippingCost;
              const remQty = po.qty - (po.receivedQty ?? 0) - (po.defectQty ?? 0);
              return (
                <div key={po.id} className="rounded-xl border border-[#D9CCB6] p-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-[#293E35]">
                        {po.itemsSummary} — {po.supplierName} <Badge>{po.status}</Badge>
                      </div>
                      <div className="text-xs text-[#5C4E43]">
                        Qty: {po.qty} (Diterima {po.receivedQty ?? 0}, Cacat {po.defectQty ?? 0}) • Total {formatIDR(total)} • Dibayar {formatIDR(po.paidAmount)}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {po.paidAmount < total && po.status !== 'Cancelled' && (
                        <Button size="sm" variant="outline" onClick={() => handlePayPo(po.id, total - po.paidAmount)}>
                          Bayar PO
                        </Button>
                      )}
                      {remQty > 0 && po.status !== 'Cancelled' && (
                        <Button size="sm" onClick={() => handleReceivePo(po.id, remQty, po.itemsSummary)}>
                          Terima &amp; QC ({remQty})
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Card>
        <h3 className="mb-3 font-serif text-lg text-[#293E35]">Daftar Pemasok ({state.suppliers.length})</h3>
        {state.suppliers.length === 0 ? (
          <p className="text-sm text-[#5C4E43]">Belum ada pemasok tercatat.</p>
        ) : (
          <div className="space-y-2">
            {state.suppliers.map((s) => {
              const sc = computeSupplierScore(s);
              return (
                <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D9CCB6] p-3 text-sm">
                  <div>
                    <div className="font-bold text-[#293E35]">{s.name} — {s.location}</div>
                    <div className="text-xs text-[#5C4E43]">{s.contact || 'Kontak kosong'}</div>
                    {sc.hasRedFlag && <div className="text-xs font-semibold text-[#B43C2F]">Red Flag: {s.redFlags}</div>}
                  </div>
                  <Badge variant={sc.hasRedFlag ? 'danger' : sc.totalScore !== null && sc.totalScore >= 75 ? 'success' : 'neutral'}>
                    {sc.totalScore !== null ? `Skor ${sc.totalScore}/100` : 'Belum dinilai lengkap'}
                  </Badge>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
