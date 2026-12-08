import { PUBLIC_CATEGORY_MAP, V3_PRICES } from './v3';

export interface CalculatorPreset {
  group: string;
  label: string;
  sellingPrice: number;
  baseHpp: number;
}

export const V3_CALCULATOR_PRESETS: CalculatorPreset[] = [
  { group: 'BR', label: `BR — ${PUBLIC_CATEGORY_MAP.BR} Reguler`, sellingPrice: V3_PRICES.BR, baseHpp: 75000 },
  { group: 'BP', label: `BP — ${PUBLIC_CATEGORY_MAP.BP} Pilihan`, sellingPrice: V3_PRICES.BP, baseHpp: 80000 },
  { group: 'BX', label: `BX — ${PUBLIC_CATEGORY_MAP.BX} Premium`, sellingPrice: V3_PRICES.BX, baseHpp: 95000 },
  { group: 'LG', label: `LG — ${PUBLIC_CATEGORY_MAP.LG}`, sellingPrice: V3_PRICES.LG, baseHpp: 75000 },
  { group: 'H', label: `H — ${PUBLIC_CATEGORY_MAP.H} (Hem)`, sellingPrice: V3_PRICES.H, baseHpp: 60000 },
  { group: 'K', label: `K — ${PUBLIC_CATEGORY_MAP.K} (Kemeja)`, sellingPrice: V3_PRICES.K, baseHpp: 55000 },
  { group: 'BM', label: `BM — ${PUBLIC_CATEGORY_MAP.BM}`, sellingPrice: V3_PRICES.BM, baseHpp: 45000 },
  { group: 'BE', label: `BE — ${PUBLIC_CATEGORY_MAP.BE}`, sellingPrice: V3_PRICES.BE, baseHpp: 40000 },
];

export interface UnitEconomicsResult {
  landedHpp: number;
  grossProfit: number;
  marginPct: number | null;
  markupPct: number | null;
  contribution: number;
  bepUnits: number | null;
  bepAchievable: boolean;
  warnings: string[];
}

export function calculateUnitEconomics(input: {
  netSellingPrice: number;
  hpp: number;
  shippingPerUnit?: number;
  variableCost: number;
  fixedCost: number;
}): UnitEconomicsResult {
  const warnings: string[] = [];
  const netSellingPrice = Number.isFinite(input.netSellingPrice) ? Math.max(0, input.netSellingPrice) : 0;
  const baseHpp = Number.isFinite(input.hpp) ? Math.max(0, input.hpp) : 0;
  const shippingPerUnit = Number.isFinite(input.shippingPerUnit ?? 0)
    ? Math.max(0, input.shippingPerUnit ?? 0)
    : 0;
  const variableCost = Number.isFinite(input.variableCost) ? Math.max(0, input.variableCost) : 0;
  const fixedCost = Number.isFinite(input.fixedCost) ? Math.max(0, input.fixedCost) : 0;

  const landedHpp = baseHpp + shippingPerUnit;
  const grossProfit = netSellingPrice - landedHpp;

  const marginPct =
    netSellingPrice > 0
      ? Math.round((grossProfit / netSellingPrice) * 1000) / 10
      : null;
  const markupPct =
    landedHpp > 0 ? Math.round((grossProfit / landedHpp) * 1000) / 10 : null;
  const contribution = netSellingPrice - landedHpp - variableCost;

  if (netSellingPrice === 0) {
    warnings.push('Harga jual masih 0 / kosong; margin tidak dapat dihitung.');
  }
  if (netSellingPrice > 0 && netSellingPrice < landedHpp) {
    warnings.push('Harga jual di bawah modal setelah ongkir (rugi kotor).');
  }
  if (contribution <= 0) {
    warnings.push('Kontribusi per unit <= 0; BEP tidak dapat tercapai.');
  }

  const bepAchievable = contribution > 0;
  const bepUnits = bepAchievable ? Math.ceil(fixedCost / contribution) : null;

  return {
    landedHpp,
    grossProfit,
    marginPct,
    markupPct,
    contribution,
    bepUnits,
    bepAchievable,
    warnings,
  };
}

export function calculateMaxSupplierPrice(
  targetNetSellingPrice: number,
  targetMarginPct: number,
  allocatedCost: number,
): number {
  if (!Number.isFinite(targetNetSellingPrice) || targetNetSellingPrice <= 0) return 0;
  const margin = Number.isFinite(targetMarginPct) ? Math.min(100, Math.max(0, targetMarginPct)) : 0;
  const alloc = Number.isFinite(allocatedCost) ? Math.max(0, allocatedCost) : 0;
  const raw = targetNetSellingPrice * (1 - margin / 100) - alloc;
  return Math.max(0, Math.floor(raw));
}
