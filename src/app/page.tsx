'use client';

import React from 'react';
import { AppShell, NAV_ITEMS } from '@/components/AppShell';
import { CalculatorModule } from '@/components/modules/CalculatorModule';
import { CustomersModule } from '@/components/modules/CustomersModule';
import { DashboardModule } from '@/components/modules/DashboardModule';
import { FinanceModule } from '@/components/modules/FinanceModule';
import { InventoryModule } from '@/components/modules/InventoryModule';
import { OrdersModule } from '@/components/modules/OrdersModule';
import { PlaybookModule } from '@/components/modules/PlaybookModule';
import { PosModule } from '@/components/modules/PosModule';
import { ReportsModule } from '@/components/modules/ReportsModule';
import { SettingsModule } from '@/components/modules/SettingsModule';
import { WebsiteCatalogModule } from '@/components/modules/WebsiteCatalogModule';
import { SourcingModule } from '@/components/modules/SourcingModule';
import { TrafficModule } from '@/components/modules/TrafficModule';
import { VouchersModule } from '@/components/modules/VouchersModule';
import { StoreProvider, useStore } from '@/lib/store';

function ModuleRouter() {
  const { activeModule, hydrated, can, setActiveModule } = useStore();

  if (!hydrated) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-56 animate-pulse rounded-xl bg-[#EAE0CE]" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-[#EAE0CE]" />
          ))}
        </div>
      </div>
    );
  }

  const navItem = NAV_ITEMS.find((n) => n.id === activeModule);
  if (navItem?.requiredPermission && !can(navItem.requiredPermission)) {
    return (
      <div className="rounded-2xl border border-[#B43C2F]/30 bg-[#FBECE9] p-6 text-center text-sm text-[#B43C2F]">
        <div className="font-serif text-xl">Akses Ditolak</div>
        <p className="mt-1">Peran aktif tidak memiliki izin untuk membuka modul {navItem.label}.</p>
        <button
          type="button"
          onClick={() => setActiveModule('dashboard')}
          className="mt-4 min-h-[44px] rounded-xl bg-[#293E35] px-4 py-2 font-semibold text-[#F3EBDD]"
        >
          Kembali ke Beranda
        </button>
      </div>
    );
  }

  switch (activeModule) {
    case 'dashboard':
      return <DashboardModule />;
    case 'pos':
      return <PosModule />;
    case 'inventory':
      return <InventoryModule />;
    case 'orders':
      return <OrdersModule />;
    case 'finance':
      return <FinanceModule />;
    case 'traffic':
      return <TrafficModule />;
    case 'suppliers':
      return <SourcingModule />;
    case 'customers':
      return <CustomersModule />;
    case 'vouchers':
      return <VouchersModule />;
    case 'calculator':
      return <CalculatorModule />;
    case 'reports':
      return <ReportsModule />;
    case 'website':
      return <WebsiteCatalogModule />;
    case 'playbook':
      return <PlaybookModule />;
    case 'settings':
      return <SettingsModule />;
  }
}

export default function HomePage() {
  return (
    <StoreProvider>
      <AppShell>
        <ModuleRouter />
      </AppShell>
    </StoreProvider>
  );
}
