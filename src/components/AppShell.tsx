'use client';

import React, { useState } from 'react';
import {
  LayoutDashboard,
  ShoppingBag,
  Package,
  Scissors,
  Wallet,
  Radio,
  Truck,
  Users,
  Ticket,
  Calculator,
  FileBarChart2,
  Globe,
  ClipboardCheck,
  Settings as SettingsIcon,
  MoreHorizontal,
  X,
  AlertTriangle,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { type ModuleId, useStore } from '@/lib/store';
import { hasPermission, normalizeRole, type Permission, type ViewMode } from '@/lib/domain/permissions';
import type { Role } from '@/lib/domain/types';

interface NavItem {
  id: ModuleId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  requiredPermission?: Permission;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Beranda', shortLabel: 'Beranda', icon: LayoutDashboard },
  { id: 'pos', label: 'Kasir', shortLabel: 'Kasir', icon: ShoppingBag, requiredPermission: 'pos_checkout' },
  { id: 'inventory', label: 'Stok Barang', shortLabel: 'Stok', icon: Package },
  { id: 'orders', label: 'Pesanan Jahit', shortLabel: 'Jahit', icon: Scissors, requiredPermission: 'manage_orders' },
  { id: 'traffic', label: 'Pantau CFD', shortLabel: 'CFD', icon: Radio, requiredPermission: 'manage_cfd' },
  { id: 'finance', label: 'Riwayat Keuangan', shortLabel: 'Keuangan', icon: Wallet, requiredPermission: 'view_finance' },
  { id: 'suppliers', label: 'Belanja Stok & Pemasok', shortLabel: 'Belanja', icon: Truck, requiredPermission: 'manage_inventory' },
  { id: 'customers', label: 'Pelanggan', shortLabel: 'Pelanggan', icon: Users, requiredPermission: 'export_customers' },
  { id: 'vouchers', label: 'Voucher Jahit', shortLabel: 'Voucher', icon: Ticket, requiredPermission: 'manage_vouchers' },
  { id: 'calculator', label: 'Kalkulator Bisnis', shortLabel: 'Kalkulator', icon: Calculator, requiredPermission: 'view_reports' },
  { id: 'reports', label: 'Pusat Laporan', shortLabel: 'Laporan', icon: FileBarChart2, requiredPermission: 'view_reports' },
  { id: 'website', label: 'Website & Katalog', shortLabel: 'Website', icon: Globe, requiredPermission: 'manage_settings' },
  { id: 'playbook', label: 'Panduan & Cetak', shortLabel: 'Panduan', icon: ClipboardCheck },
  { id: 'settings', label: 'Pengaturan', shortLabel: 'Pengaturan', icon: SettingsIcon, requiredPermission: 'manage_settings' },
];

const MOBILE_PRIMARY_IDS: ModuleId[] = ['dashboard', 'pos', 'inventory', 'orders'];

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    state,
    dataMode,
    viewMode,
    setViewMode,
    supportsMultiDevice,
    storageStatus,
    isOnline,
    activeModule,
    setActiveModule,
    setRole,
    toasts,
    dismissToast,
  } = useStore();
  const [moreOpen, setMoreOpen] = useState(false);

  const canonicalRole = normalizeRole(state.role);
  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.requiredPermission || hasPermission(canonicalRole, item.requiredPermission),
  );
  const mobilePrimaryItems = MOBILE_PRIMARY_IDS.map((id) =>
    visibleItems.find((item) => item.id === id),
  ).filter((item): item is NavItem => Boolean(item));
  const mobileMoreItems = visibleItems.filter(
    (item) => !mobilePrimaryItems.some((p) => p.id === item.id),
  );

  const businessLabel = state.settings.businessName || 'Temu Kain';

  return (
    <div className="min-h-screen bg-[#F3EBDD] text-[#293E35] lg:flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-[#D9CCB6] lg:bg-[#293E35] lg:text-[#F3EBDD]">
        <div className="border-b border-[#F3EBDD]/15 px-5 py-5">
          <div className="font-serif text-2xl tracking-wide text-[#F3EBDD]">{businessLabel}</div>
          <div className="mt-0.5 text-xs font-medium text-[#B79A67]">Sistem Pengelolaan Usaha</div>
          <div className="mt-1 text-[11px] text-[#F3EBDD]/70">
            Batik · Lurik · Jahit • Wordmark sementara
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Navigasi utama">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const active = activeModule === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveModule(item.id)}
                className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#B79A67] text-[#293E35] font-semibold'
                    : 'text-[#F3EBDD]/85 hover:bg-[#F3EBDD]/10 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-[#F3EBDD]/15 p-4">
          <div>
            <label className="block text-xs text-[#F3EBDD]/70" htmlFor="desktop-view-mode">
              Mode Tampilan (UI)
            </label>
            <select
              id="desktop-view-mode"
              value={viewMode}
              onChange={(e) => setViewMode(e.target.value as ViewMode)}
              className="mt-1 min-h-[38px] w-full rounded-lg border border-[#F3EBDD]/20 bg-[#1E2E27] px-2.5 text-xs text-[#F3EBDD]"
            >
              <option value="pengelola">Mode Pengelola (Lengkap)</option>
              <option value="sederhana">Mode Sederhana / Ibu</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-[#F3EBDD]/70" htmlFor="desktop-role">
              Simulasi Peran (Lokal, bukan auth server)
            </label>
            <select
              id="desktop-role"
              value={canonicalRole}
              onChange={(e) => {
                const nextRole = e.target.value as Role;
                setRole(nextRole);
                const allowed = NAV_ITEMS.filter(
                  (n) => !n.requiredPermission || hasPermission(nextRole, n.requiredPermission),
                ).map((n) => n.id);
                if (!allowed.includes(activeModule)) {
                  setActiveModule('dashboard');
                }
              }}
              className="mt-1 min-h-[38px] w-full rounded-lg border border-[#F3EBDD]/20 bg-[#1E2E27] px-2.5 text-xs text-[#F3EBDD]"
            >
              <option value="owner">Owner (Penuh)</option>
              <option value="ibu">Ibu (Pemilik Usaha — Penuh)</option>
              <option value="kasir">Kasir (POS &amp; CFD)</option>
            </select>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col pb-24 lg:pb-8">
        {/* Top Banner */}
        <header className="no-print sticky top-0 z-20 border-b border-[#D9CCB6] bg-[#F3EBDD]/95 px-4 py-3 backdrop-blur-sm sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 lg:hidden">
              <span className="font-serif text-xl text-[#293E35]">{businessLabel}</span>
              <span className="rounded-full bg-[#EAE0CE] px-2 py-0.5 text-xs font-medium text-[#293E35]">
                {state.role.toUpperCase()}
              </span>
            </div>

            <div className="hidden text-sm font-medium text-[#5C4E43] lg:block">
              {NAV_ITEMS.find((i) => i.id === activeModule)?.label}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium ${
                  isOnline
                    ? 'border-[#D9CCB6] bg-white text-[#293E35]'
                    : 'border-[#B53D32]/40 bg-[#FDECEB] text-[#B53D32]'
                }`}
                title="Status jaringan browser saat ini (data tetap disimpan lokal di perangkat ini)"
              >
                {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
                <span>{isOnline ? 'Online (Browser)' : 'Offline (Tanpa Koneksi)'}</span>
              </div>

              {dataMode === 'demo' ? (
                <div className="flex items-center gap-1.5 rounded-full border border-[#B79A67] bg-[#F1E7D5] px-3 py-1 text-xs font-semibold text-[#293E35]">
                  <AlertTriangle className="h-3.5 w-3.5 text-[#A66A14]" />
                  <span>MODE DEMO (DATA CONTOH)</span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 rounded-full border border-[#246A46]/40 bg-[#E8F4ED] px-3 py-1 text-xs font-semibold text-[#246A46]">
                  <span>
                    {supportsMultiDevice
                      ? 'PRODUKSI TERHUBUNG (MULTI-PERANGKAT)'
                      : 'LOKAL 1 PERANGKAT • BELUM SINKRON CLOUD (MULTI-PERANGKAT: NOT READY)'}
                  </span>
                </div>
              )}
            </div>
          </div>
          {!storageStatus.ok && (
            <div
              role="alert"
              className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#B53D32] bg-[#FDECEB] px-3 py-2 text-xs font-semibold text-[#B53D32]"
            >
              <span>
                PERINGATAN PENYIMPANAN GAGAL: {storageStatus.error ?? 'Gagal menulis ke localStorage.'} Data belum tersimpan ke perangkat — segera ekspor Backup JSON dan gunakan Fallback Nota Manual.
              </span>
            </div>
          )}
        </header>

        {/* Main Content */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6">{children}</main>
      </div>

      {/* Mobile Bottom Nav (Beranda, Kasir, Stok, Jahit, Lainnya) */}
      <nav
        aria-label="Navigasi mobile"
        className="no-print safe-pb fixed inset-x-0 bottom-0 z-30 border-t border-[#D9CCB6] bg-white/95 backdrop-blur-sm lg:hidden"
      >
        <div
          className="grid"
          style={{ gridTemplateColumns: `repeat(${mobilePrimaryItems.length + 1}, minmax(0, 1fr))` }}
        >
          {mobilePrimaryItems.map((item) => {
            const Icon = item.icon;
            const active = activeModule === item.id && !moreOpen;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  setActiveModule(item.id);
                }}
                className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 text-xs font-medium ${
                  active ? 'text-[#293E35] font-bold' : 'text-[#5C4E43]'
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? 'text-[#293E35]' : 'text-[#5C4E43]'}`} />
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-medium ${
              moreOpen ? 'text-[#293E35] font-bold' : 'text-[#5C4E43]'
            }`}
          >
            <MoreHorizontal className="h-5 w-5" />
            <span>Lainnya</span>
          </button>
        </div>
      </nav>

      {/* Mobile "Lainnya" Drawer */}
      {moreOpen && (
        <div className="no-print fixed inset-0 z-40 flex items-end bg-black/40 lg:hidden">
          <div className="safe-pb w-full rounded-t-3xl bg-[#F3EBDD] p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-serif text-xl text-[#293E35]">Menu Lainnya</h3>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Tutup menu"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#293E35]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {mobileMoreItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveModule(item.id);
                      setMoreOpen(false);
                    }}
                    className={`flex min-h-[48px] items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-sm font-medium ${
                      activeModule === item.id
                        ? 'border-[#293E35] bg-[#293E35] text-white'
                        : 'border-[#D9CCB6] bg-white text-[#293E35]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="mt-4 space-y-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#5C4E43]" htmlFor="mobile-view-mode">
                  Mode Tampilan (UI)
                </label>
                <select
                  id="mobile-view-mode"
                  value={viewMode}
                  onChange={(e) => setViewMode(e.target.value as ViewMode)}
                  className="min-h-[44px] w-full rounded-xl border border-[#D9CCB6] bg-white px-3 text-sm"
                >
                  <option value="pengelola">Mode Pengelola (Lengkap)</option>
                  <option value="sederhana">Mode Sederhana / Ibu</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#5C4E43]" htmlFor="mobile-role">
                  Simulasi Peran (Lokal, bukan auth server)
                </label>
                <select
                  id="mobile-role"
                  value={canonicalRole}
                  onChange={(e) => {
                    const nextRole = e.target.value as Role;
                    setRole(nextRole);
                  }}
                  className="min-h-[44px] w-full rounded-xl border border-[#D9CCB6] bg-white px-3 text-sm"
                >
                  <option value="owner">Owner (Penuh)</option>
                  <option value="ibu">Ibu (Pemilik Usaha — Penuh)</option>
                  <option value="kasir">Kasir (POS &amp; CFD)</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toasts */}
      <div className="no-print fixed right-4 bottom-20 z-50 flex max-w-sm flex-col gap-2 lg:bottom-6">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg ${
              t.type === 'error'
                ? 'border-[#B43C2F] bg-[#FBECE9] text-[#B43C2F]'
                : t.type === 'success'
                  ? 'border-[#246A46] bg-[#E8F4ED] text-[#246A46]'
                  : 'border-[#D9CCB6] bg-white text-[#293E35]'
            }`}
          >
            <span>{t.text}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Tutup notifikasi"
              className="text-xs opacity-70 hover:opacity-100"
            >
              ✕
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
