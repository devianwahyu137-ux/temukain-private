'use client';

import React, { useMemo, useState } from 'react';
import { Printer, Search } from 'lucide-react';
import { formatIDR, jakartaDate, jakartaDateFromIso } from '@/lib/domain/format';
import type { Voucher } from '@/lib/domain/types';
import { useStore } from '@/lib/store';
import { Badge, Button, Card, SectionTitle, Select } from '../ui';

const VOUCHER_STATUS_LABEL: Record<Voucher['status'], string> = {
  active: 'Aktif',
  redeemed: 'Digunakan',
  expired: 'Kedaluwarsa',
  void: 'Dibatalkan',
};

export function VouchersModule() {
  const { state, updateState, notify, can } = useStore();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | Voucher['status']>('ALL');
  const [previewVoucher, setPreviewVoucher] = useState<Voucher | null>(null);
  const todayJakarta = jakartaDate();

  const resolvedVouchers = useMemo(() => {
    return state.vouchers.map((v) => {
      const exp = jakartaDateFromIso(v.expiresAt);
      const effectiveStatus: Voucher['status'] =
        v.status === 'active' && exp && todayJakarta > exp ? 'expired' : v.status;
      return { ...v, effectiveStatus };
    });
  }, [state.vouchers, todayJakarta]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return resolvedVouchers.filter((v) => {
      if (statusFilter !== 'ALL' && v.effectiveStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        v.code.toLowerCase().includes(q) ||
        v.sourceSku.toLowerCase().includes(q)
      );
    });
  }, [resolvedVouchers, query, statusFilter]);

  const voidVoucher = (id: string) => {
    if (!window.confirm('Batalkan voucher ini?')) return;
    updateState((prev) => ({
      ...prev,
      vouchers: prev.vouchers.map((v) => (v.id === id ? { ...v, status: 'void' as const } : v)),
    }));
    notify('Voucher dibatalkan.', 'info');
  };

  return (
    <div className="space-y-5">
      <SectionTitle
        title="Voucher Jahit & Perlindungan Promo"
        subtitle="Hanya diterbitkan untuk pembelian kain harga normal (tanpa diskon/bundle). Sekali pakai untuk jasa jahit."
      />

      {previewVoucher && (
        <Card className="border-[#293E35]">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-lg text-[#293E35]">Bukti Voucher — {previewVoucher.code}</h3>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => window.print()}>
                <Printer className="h-4 w-4" /> Cetak
              </Button>
              <Button size="sm" variant="outline" onClick={() => setPreviewVoucher(null)}>
                Tutup
              </Button>
            </div>
          </div>
          <div className="mt-3 rounded-xl border-2 border-dashed border-[#B79A67] bg-[#F3EBDD] p-4 text-sm">
            <div className="font-serif text-lg text-[#293E35]">
              {state.settings.businessName || 'Temu Kain'} — Voucher Jasa Jahit
            </div>
            <div className="mt-1 text-2xl font-bold text-[#293E35] tabular-nums">
              {formatIDR(previewVoucher.discountAmount)}
            </div>
            <div className="mt-2 space-y-0.5 text-xs text-[#5C4E43]">
              <div>Kode: <strong className="font-mono text-[#293E35]">{previewVoucher.code}</strong></div>
              <div>Asal Barang: {previewVoucher.sourceSku} • Terbit: {jakartaDateFromIso(previewVoucher.createdAt)}</div>
              <div>Berlaku s/d: <strong>{jakartaDateFromIso(previewVoucher.expiresAt)}</strong> (WIB)</div>
              <div>Penerbit: {previewVoucher.issuedBy || 'owner'} • Status: {VOUCHER_STATUS_LABEL[previewVoucher.status]}</div>
            </div>
          </div>
        </Card>
      )}

      <Card>
        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute top-3.5 left-3 h-4 w-4 text-[#5C4E43]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari kode voucher atau kode barang..."
              className="min-h-[48px] w-full rounded-xl border border-[#D9CCB6] bg-white pr-3 pl-9 text-base"
            />
          </div>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as 'ALL' | Voucher['status'])}>
            <option value="ALL">Semua Status</option>
            <option value="active">Aktif</option>
            <option value="redeemed">Digunakan</option>
            <option value="expired">Kedaluwarsa</option>
            <option value="void">Dibatalkan</option>
          </Select>
        </div>

        {filtered.length === 0 ? (
          <p className="text-sm text-[#5C4E43]">
            Belum ada voucher yang cocok. Terbitkan dari Kasir saat menjual kain harga normal.
          </p>
        ) : (
          <div className="space-y-2.5">
            {filtered.map((v) => (
              <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D9CCB6] p-3 text-sm">
                <div>
                  <div className="font-mono font-bold text-[#293E35]">
                    {v.code}{' '}
                    <Badge
                      variant={
                        v.effectiveStatus === 'active'
                          ? 'success'
                          : v.effectiveStatus === 'redeemed'
                            ? 'primary'
                            : 'danger'
                      }
                    >
                      {VOUCHER_STATUS_LABEL[v.effectiveStatus]}
                    </Badge>
                  </div>
                  <div className="text-xs text-[#5C4E43]">
                    Asal: {v.sourceSku} • Nilai {formatIDR(v.discountAmount)} • Terbit {jakartaDateFromIso(v.createdAt)} • s/d {jakartaDateFromIso(v.expiresAt)}
                    {v.redeemedOrderId ? ` • Dipakai di Order` : ''}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => setPreviewVoucher(v)}>
                    Bukti
                  </Button>
                  {v.effectiveStatus === 'active' && can('pos_void') && (
                    <Button size="sm" variant="danger" onClick={() => voidVoucher(v.id)}>
                      Batalkan
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
