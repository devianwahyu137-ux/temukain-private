import { describe, expect, it } from 'vitest';
import { computeDashboardMetrics, countSoldItems, getDailySalesTrend } from './finance';
import { checkoutPOS, processSaleReturnOrVoid } from './pos';
import { createInitialState } from './seed';
import { applyV3Migration, toggleBundleEligible } from './v3';

describe('Beranda & Ringkasan Operasional (V4 Task 18)', () => {
  it('fixture bundling BR-001 + BP-001 menghasilkan angka rekonsiliasi tepat 71 ready / Rp5.255.000 / Rp7.640.000 / Rp2.385.000', () => {
    let state = applyV3Migration(createInitialState(), {
      approvedBy: 'Owner',
      alignFloorForBx: true,
    });
    state = toggleBundleEligible(state, 'BR-001', true);
    state = toggleBundleEligible(state, 'BP-001', true);

    state = checkoutPOS(state, {
      idempotencyKey: 'dash-bnd',
      items: [
        { sku: 'BR-001', discount: 0 },
        { sku: 'BP-001', discount: 0 },
      ],
      bundlePairs: [['BR-001', 'BP-001']],
      channel: 'CFD',
      paymentMethod: 'Tunai',
      exactCash: true,
      now: new Date('2026-12-13T01:00:00Z'), // 08:00 WIB
    });

    const m = computeDashboardMetrics(state, { date: '2026-12-13', channel: 'CFD' });
    expect(m.totalRevenue).toBe(230_000);
    expect(m.totalCogs).toBe(155_000);
    expect(m.grossProfit).toBe(75_000);
    expect(m.readyCount).toBe(71);
    expect(m.readyHppValue).toBe(5_255_000);
    expect(m.readyPotentialRevenue).toBe(7_640_000);
    expect(m.readyPotentialProfit).toBe(2_385_000);
    expect(countSoldItems(state, { date: '2026-12-13' })).toBe(2);
  });

  it('filter Jakarta memisahkan hari, refund mengurangi sold count, dan tren harian terbentuk dari >=2 hari', () => {
    let state = applyV3Migration(createInitialState(), {
      approvedBy: 'Owner',
      alignFloorForBx: true,
    });

    // 2026-12-12 18:00 UTC = 2026-12-13 01:00 WIB
    state = checkoutPOS(state, {
      idempotencyKey: 'jkt-1',
      items: [
        { sku: 'BR-001', discount: 0 },
        { sku: 'BR-002', discount: 0 },
      ],
      channel: 'CFD',
      paymentMethod: 'Tunai',
      exactCash: true,
      now: new Date('2026-12-12T18:00:00Z'),
    });

    // 2026-12-14 02:00 UTC = 2026-12-14 09:00 WIB
    state = checkoutPOS(state, {
      idempotencyKey: 'jkt-2',
      items: [{ sku: 'BR-003', discount: 0 }],
      channel: 'Workshop',
      paymentMethod: 'Tunai',
      exactCash: true,
      now: new Date('2026-12-14T02:00:00Z'),
    });

    // Retur BR-002 dari transaksi pertama
    const sale1Id = state.sales[1].id;
    state = processSaleReturnOrVoid(state, {
      saleId: sale1Id,
      idempotencyKey: 'ret-dash',
      reason: 'Tukar',
      lines: [{ sku: 'BR-002', condition: 'layak_jual' }],
    });

    expect(countSoldItems(state, { date: '2026-12-13' })).toBe(1);
    expect(countSoldItems(state, { date: '2026-12-14' })).toBe(1);
    const trend = getDailySalesTrend(state);
    expect(trend).toHaveLength(2);
    expect(trend[0].date).toBe('2026-12-13');
    expect(trend[1].date).toBe('2026-12-14');
  });
});
