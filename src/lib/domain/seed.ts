import type { AppState, InventoryItem, ItemKind, Settings } from './types';

interface SeedGroup {
  prefix: string;
  name: string;
  kind: ItemKind;
  count: number;
  hpp: number;
  price: number;
  minimumPrice: number;
  dimensions: string;
}

export const SEED_GROUPS: SeedGroup[] = [
  { prefix: 'BR', name: 'Batik reguler', kind: 'kain', count: 13, hpp: 75000, price: 105000, minimumPrice: 100000, dimensions: '~2,4 m x 1,1-1,15 m' },
  { prefix: 'BP', name: 'Batik pilihan', kind: 'kain', count: 16, hpp: 80000, price: 115000, minimumPrice: 110000, dimensions: '~2,4 m x 1,1-1,15 m' },
  { prefix: 'BX', name: 'Batik premium', kind: 'kain', count: 10, hpp: 95000, price: 135000, minimumPrice: 130000, dimensions: '~2,4 m x 1,1-1,15 m' },
  { prefix: 'LG', name: 'Lurik Garutan', kind: 'kain', count: 19, hpp: 75000, price: 110000, minimumPrice: 105000, dimensions: '~2 m' },
  { prefix: 'H', name: 'Hem batik jadi', kind: 'baju', count: 6, hpp: 60000, price: 85000, minimumPrice: 80000, dimensions: '' },
  { prefix: 'K', name: 'Kemeja batik jadi', kind: 'baju', count: 3, hpp: 55000, price: 80000, minimumPrice: 75000, dimensions: '' },
  { prefix: 'BM', name: 'Baju batik menengah', kind: 'baju', count: 3, hpp: 45000, price: 65000, minimumPrice: 60000, dimensions: '' },
  { prefix: 'BE', name: 'Baju batik ekonomis', kind: 'baju', count: 3, hpp: 40000, price: 60000, minimumPrice: 55000, dimensions: '' },
];

export function createInitialSettings(): Settings {
  return {
    businessName: 'Temu Kain',
    address: 'Wukirsari, Baleharjo, Wonosari, Gunungkidul, DI Yogyakarta',
    waNumber: '08813858262',
    instagramHandle: '@temukain_',
    accountingScope: 'temu_kain',
    openingCash: null,
    openingBank: null,
    sourcingBudget: null,
    sourcingReserve: null,
    standSize: null,
    maxDiscountPerItem: 5000,
    dpPercent: 50,
    voucherEnabled: true,
    voucherNominal: 5000,
    voucherValidityDays: 30,
    tailoringQuotaWeekly: null,
    rateHem: null,
    rateBlus: null,
    rateTunik: null,
    rateGamis: null,
    rateFuring: null,
    estProductionCost: null,
    estInitialCost: null,
    packagingCost: 2000,
    cfdRoutineFixedCost: 130000,
    cfdLaunchingPropCost: 145000,
    qrisMdrBps: 70,
    cfdTargetStopRatePct: 15,
    cfdTargetConversionPct: 10,
  };
}

export function createSeedInventory(): InventoryItem[] {
  return SEED_GROUPS.flatMap((g) =>
    Array.from({ length: g.count }, (_, idx) => ({
      sku: `${g.prefix}-${String(idx + 1).padStart(3, '0')}`,
      name: g.name,
      categoryPrefix: g.prefix,
      kind: g.kind,
      batchCode: 'OPENING-73',
      motif: '',
      dimensions: g.dimensions,
      processType: '',
      location: 'Galeri',
      hpp: g.hpp,
      price: g.price,
      minimumPrice: g.minimumPrice,
      status: 'Ready' as const,
      supplierId: '',
      receivedDate: '',
      note: '',
    })),
  );
}

export function createInitialState(): AppState {
  return {
    version: 2,
    role: 'owner',
    settings: createInitialSettings(),
    inventory: createSeedInventory(),
    movements: [],
    sales: [],
    orders: [],
    expenses: [],
    ledger: [],
    cashClosings: [],
    vouchers: [],
    cfdSessions: [],
    suppliers: [],
    purchaseOrders: [],
    customers: [],
    checks: {},
    auditLogs: [],
  };
}
