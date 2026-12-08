'use client';

import React, { useState } from 'react';
import { Download, MessageCircle } from 'lucide-react';
import {
  buildManualWhatsAppUrl,
  createCustomer,
  exportCustomersCsv,
  getPromoEligibleCustomers,
} from '@/lib/domain/crm';
import { formatIDR, jakartaDate } from '@/lib/domain/format';
import { LABELS } from '@/lib/domain/labels';
import { useStore } from '@/lib/store';
import { Badge, Button, Card, Input, SectionTitle } from '../ui';

export function CustomersModule() {
  const { state, updateState, notify, can } = useStore();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [promoConsent, setPromoConsent] = useState(false);
  const [orderUpdatesConsent, setOrderUpdatesConsent] = useState(true);
  const [preferences, setPreferences] = useState('');
  const [targetPrice, setTargetPrice] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [customMessages, setCustomMessages] = useState<Record<string, string>>({});

  const canExport = can('export_customers');
  const promoList = getPromoEligibleCustomers(state.customers);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = updateState((prev) =>
      createCustomer(prev, {
        name,
        phone,
        promoConsent,
        orderUpdatesConsent,
        preferences,
        targetPrice: targetPrice ? Number.parseInt(targetPrice, 10) || null : null,
        followUpDate,
      }),
    );
    if (ok) {
      setName('');
      setPhone('');
      setPromoConsent(false);
      setOrderUpdatesConsent(true);
      setPreferences('');
      setTargetPrice('');
      notify('Kontak pelanggan disimpan.', 'success');
    }
  };

  const toggleOptOut = (id: string) => {
    updateState((prev) => ({
      ...prev,
      customers: prev.customers.map((c) =>
        c.id === id
          ? {
              ...c,
              optedOut: !c.optedOut,
              waConsent: c.optedOut ? c.waConsent : false,
              orderUpdatesConsent: c.optedOut ? c.orderUpdatesConsent : false,
            }
          : c,
      ),
    }));
  };

  const anonymizeCustomer = (id: string) => {
    if (!window.confirm('Anonimkan nama & nomor telepon pelanggan ini?')) return;
    updateState((prev) => ({
      ...prev,
      customers: prev.customers.map((c) =>
        c.id === id
          ? {
              ...c,
              name: 'Pelanggan Anonim',
              phone: '',
              waConsent: false,
              orderUpdatesConsent: false,
              optedOut: true,
              notes: 'Dianonimkan',
            }
          : c,
      ),
    }));
    notify('Data kontak dianonimkan.', 'info');
  };

  const handleExport = () => {
    try {
      const csv = exportCustomersCsv(state.customers, state.role);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `temukain-pelanggan-${jakartaDate()}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal ekspor', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <SectionTitle
        title={LABELS.crm}
        subtitle={`Daftar promosi aktif: ${promoList.length} kontak berizin • Pesan WA hanya manual (click-to-chat, edit sebelum kirim).`}
        action={
          canExport && (
            <Button size="sm" variant="outline" onClick={handleExport}>
              <Download className="h-4 w-4" /> Ekspor Pelanggan (CSV)
            </Button>
          )
        }
      />

      <Card>
        <h3 className="mb-3 font-serif text-lg text-[#293E35]">Tambah Pelanggan</h3>
        <form onSubmit={handleAdd} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Input label="Nama" value={name} onChange={(e) => setName(e.target.value)} required />
          <Input label="Nomor HP Indonesia (opsional, mis. 08813858262)" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="08..." />
          <Input label="Preferensi Motif / Model" value={preferences} onChange={(e) => setPreferences(e.target.value)} placeholder="Lurik gelap, Hem L" />
          <Input label="Harga Target (IDR)" type="number" inputMode="numeric" min={0} value={targetPrice} onChange={(e) => setTargetPrice(e.target.value)} />
          <Input label={LABELS.followUp} type="date" value={followUpDate} onChange={(e) => setFollowUpDate(e.target.value)} />
          <div className="flex flex-col justify-end gap-1.5 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={orderUpdatesConsent} onChange={(e) => setOrderUpdatesConsent(e.target.checked)} />
              <span>Izin info pesanan &amp; siap diambil</span>
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={promoConsent} onChange={(e) => setPromoConsent(e.target.checked)} />
              <span>Izin promosi &amp; {LABELS.followUp.toLowerCase()}</span>
            </label>
          </div>
          <div className="sm:col-span-3">
            <Button type="submit">Simpan Pelanggan</Button>
          </div>
        </form>
      </Card>

      <Card>
        <h3 className="mb-3 font-serif text-lg text-[#293E35]">Daftar Pelanggan ({state.customers.length})</h3>
        {state.customers.length === 0 ? (
          <p className="text-sm text-[#5C4E43]">Belum ada data pelanggan.</p>
        ) : (
          <div className="space-y-3">
            {state.customers.map((c) => {
              const linkedSales = state.sales.filter(
                (s) => s.customerName.toLowerCase() === c.name.toLowerCase() && s.status !== 'Voided',
              ).length;
              const linkedOrders = state.orders.filter(
                (o) => o.customerName.toLowerCase() === c.name.toLowerCase(),
              ).length;
              const defaultMsg = `Halo ${c.name}, ada informasi terbaru dari Temu Kain.`;
              const msg = customMessages[c.id] ?? defaultMsg;
              const waLink =
                !c.optedOut && (c.waConsent || c.orderUpdatesConsent) && c.phone
                  ? buildManualWhatsAppUrl(c.phone, msg)
                  : null;

              return (
                <div key={c.id} className="space-y-2 rounded-xl border border-[#D9CCB6] p-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-[#293E35]">
                        {c.name} {c.phone ? `(${c.phone})` : ''}{' '}
                        <Badge variant={c.optedOut ? 'danger' : c.waConsent ? 'success' : 'neutral'}>
                          {c.optedOut ? 'Berhenti (Opt-out)' : c.waConsent ? 'Izin Promosi' : 'Tanpa Izin Promosi'}
                        </Badge>
                      </div>
                      <div className="text-xs text-[#5C4E43]">
                        {c.preferences || 'Belum ada preferensi'} • Target {formatIDR(c.targetPrice, '—')} •
                        Riwayat: {linkedSales} belanja, {linkedOrders} jahit
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" onClick={() => toggleOptOut(c.id)}>
                        {c.optedOut ? 'Aktifkan Ulang' : 'Cabut Izin (Opt-out)'}
                      </Button>
                      <Button size="sm" variant="danger" onClick={() => anonymizeCustomer(c.id)}>
                        Anonimkan
                      </Button>
                    </div>
                  </div>

                  {waLink && (
                    <div className="flex flex-wrap items-center gap-2 rounded-xl bg-[#F3EBDD] p-2">
                      <input
                        type="text"
                        aria-label={`Pesan WA untuk ${c.name}`}
                        value={msg}
                        onChange={(e) =>
                          setCustomMessages((p) => ({ ...p, [c.id]: e.target.value }))
                        }
                        className="min-h-[40px] flex-1 rounded-lg border border-[#D9CCB6] bg-white px-2.5 text-xs"
                      />
                      <a
                        href={waLink}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#246A46] px-3 text-xs font-semibold text-white"
                      >
                        <MessageCircle className="h-3.5 w-3.5" /> Buka WA (Manual)
                      </a>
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
