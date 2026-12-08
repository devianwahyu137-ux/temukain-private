'use client';

import React, { useState } from 'react';
import {
  computeDashboardMetrics,
  countSoldItems,
  getDailySalesTrend,
} from '@/lib/domain/finance';
import { formatIDR, jakartaDate } from '@/lib/domain/format';
import { LABELS } from '@/lib/domain/labels';
import type { Channel } from '@/lib/domain/types';
import { useStore } from '@/lib/store';
import { Badge, Button, Card, MetricCard, SectionTitle, Select } from '../ui';

export function DashboardModule() {
  const { state, setActiveModule, can, viewMode } = useStore();
  const [dateFilter, setDateFilter] = useState<string>('');
  const [channelFilter, setChannelFilter] = useState<Channel | 'ALL'>('ALL');

  const today = jakartaDate();
  const periodMetrics = computeDashboardMetrics(state, {
    date: dateFilter || undefined,
    channel: channelFilter,
  });
  const todayMetrics = computeDashboardMetrics(state, { date: today, channel: 'ALL' });
  const todaySoldCount = countSoldItems(state, { date: today, channel: 'ALL' });
  const periodSoldCount = countSoldItems(state, {
    date: dateFilter || undefined,
    channel: channelFilter,
  });

  const dueSoonOrders = state.orders.filter((o) => {
    if (o.status === 'Draft' || o.status === 'Selesai' || o.status === 'Dibatalkan') return false;
    if (!o.dueDate) return false;
    const diffDays = (Date.parse(o.dueDate) - Date.parse(today)) / 86_400_000;
    return diffDays <= 3;
  });

  const blockers: string[] = [];
  if (state.settings.openingCash === null) blockers.push('Kas awal belum diisi (Tutup Kas nonaktif, Kasir tetap jalan)');
  if (state.settings.tailoringQuotaWeekly === null || state.settings.rateHem === null) {
    blockers.push('Tarif/kuota jahit belum diisi (hanya Konsultasi/Draft yang aktif)');
  }

  const canViewFinance = can('view_finance');
  const canViewHpp = can('view_hpp');
  const canManageSettings = can('manage_settings');
  const trend = getDailySalesTrend(state);
  const maxTrendRev = Math.max(1, ...trend.map((t) => t.revenue));

  return (
    <div className="space-y-5">
      <SectionTitle
        title="Beranda Usaha"
        subtitle={`Ringkasan operasional • Hari ini (WIB): ${today} • ${viewMode === 'sederhana' ? 'Mode Sederhana' : 'Mode Pengelola'}`}
        action={
          <div className="flex flex-wrap gap-2">
            {can('pos_checkout') && (
              <Button size="sm" onClick={() => setActiveModule('pos')}>
                Jual Barang
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={() => setActiveModule('inventory')}>
              Cek Stok
            </Button>
            {can('manage_orders') && (
              <Button size="sm" variant="secondary" onClick={() => setActiveModule('orders')}>
                Pesanan Jahit Baru
              </Button>
            )}
            {can('manage_finance') && (
              <Button size="sm" variant="outline" onClick={() => setActiveModule('finance')}>
                Catat Pengeluaran
              </Button>
            )}
          </div>
        }
      />

      {blockers.length > 0 && canManageSettings && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#B79A67] bg-[#F1E7D5] p-3.5 text-sm text-[#293E35]">
          <div>
            <strong>Status Konfigurasi:</strong> {blockers.join(' • ')}
          </div>
          <Button size="sm" variant="outline" onClick={() => setActiveModule('settings')}>
            Buka Pengaturan
          </Button>
        </div>
      )}

      {/* Mode Sederhana */}
      {viewMode === 'sederhana' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard
              tone="primary"
              label="Penjualan Hari Ini"
              value={formatIDR(todayMetrics.totalRevenue)}
              hint={`Tanggal Jakarta ${today}`}
            />
            <MetricCard
              label="Barang Terjual Hari Ini"
              value={`${todaySoldCount} barang`}
            />
            <MetricCard
              tone="accent"
              label="Stok Tersedia"
              value={`${periodMetrics.readyCount} barang`}
              hint={`Dipesan ${periodMetrics.reservedCount} • Cacat ${periodMetrics.defectCount}`}
            />
            <MetricCard
              label="Pesanan Aktif / Dekat Tenggat"
              value={`${periodMetrics.activeOrderCount} aktif`}
              hint={`${dueSoonOrders.length} mendekati/lewat tenggat`}
            />
          </div>

          {dueSoonOrders.length > 0 && (
            <Card>
              <h3 className="mb-2 font-serif text-lg text-[#293E35]">Pesanan Mendekati / Lewat Tenggat</h3>
              <ul className="space-y-1.5 text-sm">
                {dueSoonOrders.slice(0, 5).map((o) => (
                  <li key={o.id} className="flex justify-between rounded-xl border border-[#D9CCB6] p-2.5">
                    <span><strong>{o.orderNo}</strong> — {o.customerName}</span>
                    <Badge variant={o.dueDate < today ? 'danger' : 'warning'}>{o.dueDate}</Badge>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      ) : (
        <>
          {/* Snapshot Saat Ini (Tidak dipengaruhi filter periode) */}
          <div>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#5C4E43]">
              Snapshot Saat Ini (Persediaan &amp; Saldo Terkini)
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <MetricCard
                tone="accent"
                label="Stok Tersedia"
                value={`${periodMetrics.readyCount} barang`}
                hint={
                  canViewHpp
                    ? `Modal ${formatIDR(periodMetrics.readyHppValue)} • Potensi ${formatIDR(periodMetrics.readyPotentialRevenue)}`
                    : `Dipesan ${periodMetrics.reservedCount} • Terjual ${periodMetrics.soldCount}`
                }
              />
              {canViewFinance && (
                <MetricCard
                  label="Uang Tunai"
                  value={formatIDR(periodMetrics.cashBalance, 'Kas awal kosong')}
                  hint={`Bank ${formatIDR(periodMetrics.bankBalance)} • ${LABELS.qrisClearing} ${formatIDR(periodMetrics.qrisClearingBalance)}`}
                />
              )}
              <MetricCard
                label="Pesanan Jahit Aktif"
                value={`${periodMetrics.activeOrderCount} Order`}
                hint={`Uang Muka ${formatIDR(periodMetrics.depositLiability)} • Sisa Tagihan ${formatIDR(periodMetrics.accountsReceivable)}`}
              />
              <MetricCard
                label="Mendekati / Lewat Tenggat"
                value={`${dueSoonOrders.length} Order`}
                hint="Batas <= 3 hari dari hari ini"
              />
            </div>
          </div>

          {/* Filter Periode & Kanal */}
          <Card>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#5C4E43]">
              Filter Transaksi Periode (Hanya Memengaruhi Angka Periode di Bawah)
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block text-sm">
                <span className="mb-1 block font-medium">Tanggal (WIB)</span>
                <input
                  type="date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  className="min-h-[48px] w-full rounded-xl border border-[#D9CCB6] px-3 text-base"
                />
              </label>
              <Select
                label="Kanal"
                value={channelFilter}
                onChange={(e) => setChannelFilter(e.target.value as Channel | 'ALL')}
              >
                <option value="ALL">Semua Kanal</option>
                <option value="CFD">CFD</option>
                <option value="Workshop">Workshop</option>
                <option value="WA">Online / WA</option>
              </Select>
              <div className="flex items-end">
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    setDateFilter('');
                    setChannelFilter('ALL');
                  }}
                >
                  Semua Periode
                </Button>
              </div>
            </div>
          </Card>

          {/* Data Transaksi Periode */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <h3 className="mb-3 font-serif text-lg text-[#293E35]">
                Ringkasan Transaksi Periode ({periodSoldCount} barang terjual)
              </h3>
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-[#5C4E43]">Penjualan Neto (Setelah Retur)</dt>
                  <dd className="font-semibold tabular-nums">{formatIDR(periodMetrics.totalRevenue)}</dd>
                </div>
                {canViewHpp && (
                  <>
                    <div className="flex justify-between">
                      <dt className="text-[#5C4E43]">{LABELS.hpp} Terjual</dt>
                      <dd className="font-semibold tabular-nums text-[#B43C2F]">-{formatIDR(periodMetrics.totalCogs)}</dd>
                    </div>
                    <div className="flex justify-between border-t border-[#D9CCB6] pt-2">
                      <dt className="font-medium">Laba Kotor Tercatat</dt>
                      <dd className="font-bold tabular-nums">{formatIDR(periodMetrics.grossProfit)}</dd>
                    </div>
                  </>
                )}
                {canViewFinance && (
                  <>
                    <div className="flex justify-between">
                      <dt className="text-[#5C4E43]">Beban Tercatat</dt>
                      <dd className="font-semibold tabular-nums text-[#B43C2F]">-{formatIDR(periodMetrics.operatingExpenses)}</dd>
                    </div>
                    <div className="flex justify-between border-t border-[#D9CCB6] pt-2 text-base">
                      <dt className="font-bold text-[#293E35]">Hasil Setelah Biaya Tercatat</dt>
                      <dd className={`font-bold tabular-nums ${periodMetrics.netProfit < 0 ? 'text-[#B43C2F]' : 'text-[#246A46]'}`}>
                        {formatIDR(periodMetrics.netProfit)}
                      </dd>
                    </div>
                    <p className="text-[11px] text-[#5C4E43]">
                      Catatan: Hasil setelah biaya tercatat bukan laba bersih final bila kas awal atau biaya operasional lain belum lengkap.
                    </p>
                  </>
                )}
              </dl>
            </Card>

            {/* Grafik Tren Mingguan Ringan */}
            <Card>
              <h3 className="mb-3 font-serif text-lg text-[#293E35]">Tren Penjualan Harian (Maks 7 Hari)</h3>
              {trend.length < 2 ? (
                <p className="py-6 text-center text-sm text-[#5C4E43]">
                  Belum cukup data transaksi harian (minimal 2 hari berbeda) untuk menampilkan grafik tren.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {trend.map((pt) => (
                    <div key={pt.date} className="space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span className="font-medium">{pt.date} ({pt.itemsSold} brg)</span>
                        <span className="font-bold tabular-nums">{formatIDR(pt.revenue)}</span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EAE0CE]">
                        <div
                          className="h-full rounded-full bg-[#293E35]"
                          style={{ width: `${Math.max(4, Math.round((pt.revenue / maxTrendRev) * 100))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
