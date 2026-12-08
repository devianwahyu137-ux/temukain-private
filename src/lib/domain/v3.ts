import { uid } from './format';
import type { AppState, InventoryItem } from './types';

export const V3_PRICES: Readonly<Record<string, number>> = Object.freeze({
  BR: 120000,
  BP: 120000,
  BX: 120000,
  LG: 110000,
  H: 80000,
  K: 80000,
  BM: 70000,
  BE: 60000,
});

export const V3_BUNDLE = Object.freeze({
  promoId: 'BUNDLE-230K',
  price: 230000,
  lineNet: 115000,
  lineDiscount: 5000,
  maxLandedCost: 80000,
  categories: ['BR', 'BP'] as readonly string[],
});

export const PUBLIC_CATEGORY_MAP: Readonly<Record<string, string>> = Object.freeze({
  BR: 'Batik Katun',
  BP: 'Batik Katun',
  BX: 'Batik Katun',
  LG: 'Lurik',
  H: 'Kemeja',
  K: 'Kemeja',
  BM: 'Baju',
  BE: 'Hemat',
});

export function isBundleCandidate(item: InventoryItem): boolean {
  return (
    V3_BUNDLE.categories.includes(item.categoryPrefix) &&
    Number.isSafeInteger(item.hpp) &&
    item.hpp > 0 &&
    item.hpp <= V3_BUNDLE.maxLandedCost &&
    item.status === 'Ready'
  );
}

export interface V3MigrationPreviewRow {
  sku: string;
  group: string;
  status: InventoryItem['status'];
  oldPrice: number;
  oldMinimum: number;
  newPrice: number | null;
  proposedMinimum: number | null;
  marginPct: number | null;
  bundleCandidate: boolean;
  needsReview: boolean;
  reviewReason: string;
}

export function previewV3Migration(state: AppState): V3MigrationPreviewRow[] {
  return state.inventory
    .filter((item) => item.status === 'Ready' || item.status === 'Reserved')
    .map((item) => {
      const newPrice = V3_PRICES[item.categoryPrefix] ?? null;
      const proposedMinimum = newPrice;
      const marginPct =
        newPrice && newPrice > 0
          ? Math.round(((newPrice - item.hpp) / newPrice) * 1000) / 10
          : null;

      const reasons: string[] = [];
      if (!newPrice) reasons.push('Kategori tidak dikenal');
      if (item.hpp <= 0) reasons.push('HPP tidak valid');
      if (newPrice !== null && newPrice < item.hpp) reasons.push('HPP >= harga V3');
      if (newPrice !== null && item.minimumPrice > newPrice) {
        reasons.push(`Floor lama (${item.minimumPrice}) > harga V3 (${newPrice})`);
      }
      if (item.status === 'Reserved') reasons.push('Status Reserved (dipertahankan)');

      return {
        sku: item.sku,
        group: item.categoryPrefix,
        status: item.status,
        oldPrice: item.price,
        oldMinimum: item.minimumPrice,
        newPrice,
        proposedMinimum,
        marginPct,
        bundleCandidate: isBundleCandidate(item),
        needsReview: reasons.length > 0,
        reviewReason: reasons.join('; '),
      };
    });
}

export function applyV3Migration(
  state: AppState,
  opts: { approvedBy: string; alignFloorForBx?: boolean },
): AppState {
  if (!opts.approvedBy.trim()) {
    throw new Error('Nama penyetuju (approvedBy) wajib diisi sebelum migrasi V3.');
  }
  const nowIso = new Date().toISOString();
  let updatedCount = 0;

  const nextInventory = state.inventory.map((item) => {
    // Never mutate Sold, Reserved, or Defect items
    if (item.status !== 'Ready') return item;

    const targetPrice = V3_PRICES[item.categoryPrefix];
    if (!targetPrice) return item;
    if (targetPrice < item.hpp) {
      throw new Error(`SKU ${item.sku}: harga V3 (${targetPrice}) lebih kecil dari HPP (${item.hpp}).`);
    }

    const targetMin =
      item.minimumPrice > targetPrice && !opts.alignFloorForBx
        ? item.minimumPrice
        : targetPrice;

    if (
      item.price === targetPrice &&
      item.minimumPrice === targetMin &&
      item.priceVersion === 'v3'
    ) {
      return item;
    }

    updatedCount++;
    const historyEntry = {
      oldPrice: item.price,
      newPrice: targetPrice,
      oldMin: item.minimumPrice,
      newMin: targetMin,
      changedAt: nowIso,
      approvedBy: opts.approvedBy.trim(),
    };

    return {
      ...item,
      pricingGroup: item.categoryPrefix,
      price: targetPrice,
      minimumPrice: targetMin,
      economyEligible: item.categoryPrefix === 'BE',
      bundleEligible: item.bundleEligible ?? false,
      priceVersion: 'v3' as const,
      priceHistory: [historyEntry, ...(item.priceHistory ?? [])],
    };
  });

  if (updatedCount === 0) return state;

  return {
    ...state,
    inventory: nextInventory,
    auditLogs: [
      {
        id: uid('aud'),
        action: 'v3_price_migration',
        entityType: 'inventory',
        entityId: 'v3',
        detail: `Migrasi harga V3 diterapkan pada ${updatedCount} SKU Ready oleh ${opts.approvedBy.trim()}`,
        createdAt: nowIso,
      },
      ...state.auditLogs,
    ],
  };
}

export function toggleBundleEligible(state: AppState, sku: string, eligible: boolean): AppState {
  const item = state.inventory.find((i) => i.sku === sku);
  if (!item) throw new Error(`SKU ${sku} tidak ditemukan.`);
  if (eligible && !isBundleCandidate(item)) {
    throw new Error(
      `SKU ${sku} tidak memenuhi syarat kandidat bundle (hanya Ready BR/BP dengan HPP <= Rp80.000).`,
    );
  }
  return {
    ...state,
    inventory: state.inventory.map((i) =>
      i.sku === sku ? { ...i, bundleEligible: eligible } : i,
    ),
  };
}

export interface PublicCatalogItem {
  publicId: string;
  category: string;
  title: string;
  motif: string;
  dimensions: string;
  priceIdr: number;
  bundleEligible: boolean;
  availability: 'Tersedia' | 'Direservasi' | 'Terjual' | 'Cacat';
  updatedAt: string;
}

export function exportSanitizedPublicCatalog(state: AppState): PublicCatalogItem[] {
  const nowIso = new Date().toISOString();
  const statusLabel: Record<InventoryItem['status'], PublicCatalogItem['availability']> = {
    Ready: 'Tersedia',
    Reserved: 'Direservasi',
    Sold: 'Terjual',
    Defect: 'Cacat',
  };
  return state.inventory
    .filter((i) => i.status === 'Ready')
    .map((i) => ({
      publicId: i.sku,
      category: PUBLIC_CATEGORY_MAP[i.categoryPrefix] ?? 'Lainnya',
      title: i.name,
      motif: i.motif,
      dimensions: i.dimensions,
      priceIdr: i.price,
      bundleEligible: Boolean(i.bundleEligible),
      availability: statusLabel[i.status],
      updatedAt: nowIso,
    }));
}
