import { describe, expect, it } from 'vitest';
import {
  calculateMaxSupplierPrice,
  calculateUnitEconomics,
  V3_CALCULATOR_PRESETS,
} from './calculator';

describe('Kalkulator Bisnis & Preset V3 (V4 Task 08)', () => {
  it('default preset batik V3 adalah Rp120.000 dengan modal Rp75.000 dan menghitung ongkir/margin/markup/BEP', () => {
    const br = V3_CALCULATOR_PRESETS.find((p) => p.group === 'BR')!;
    expect(br.sellingPrice).toBe(120_000);
    expect(br.baseHpp).toBe(75_000);

    const res = calculateUnitEconomics({
      netSellingPrice: 120_000,
      hpp: 75_000,
      shippingPerUnit: 5_000,
      variableCost: 2_000,
      fixedCost: 130_000,
    });
    expect(res.landedHpp).toBe(80_000);
    expect(res.grossProfit).toBe(40_000);
    expect(res.marginPct).toBe(33.3);
    expect(res.markupPct).toBe(50);
    expect(res.contribution).toBe(38_000);
    expect(res.bepAchievable).toBe(true);
    expect(res.bepUnits).toBe(4); // ceil(130000 / 38000) = 4
  });

  it('menangani pembagi nol, input kosong, harga di bawah modal, dan harga supplier maksimal', () => {
    const zeroPrice = calculateUnitEconomics({
      netSellingPrice: 0,
      hpp: 0,
      shippingPerUnit: 0,
      variableCost: 0,
      fixedCost: 130_000,
    });
    expect(zeroPrice.marginPct).toBeNull();
    expect(zeroPrice.markupPct).toBeNull();
    expect(zeroPrice.bepAchievable).toBe(false);
    expect(zeroPrice.bepUnits).toBeNull();
    expect(zeroPrice.warnings.length).toBeGreaterThan(0);

    const loss = calculateUnitEconomics({
      netSellingPrice: 70_000,
      hpp: 75_000,
      shippingPerUnit: 2_000,
      variableCost: 2_000,
      fixedCost: 130_000,
    });
    expect(loss.bepAchievable).toBe(false);
    expect(loss.warnings.some((w) => w.includes('di bawah modal'))).toBe(true);

    expect(calculateMaxSupplierPrice(120_000, 30, 5_000)).toBe(79_000);
  });
});
