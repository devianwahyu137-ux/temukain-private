import { describe, expect, it } from 'vitest';
import {
  computeCfdKpis,
  computeCfdSessionSummary,
  openCfdSession,
  recordTrafficDelta,
} from './cfd';
import { computeDashboardMetrics } from './finance';
import { checkoutPOS } from './pos';
import { createInitialState } from './seed';

describe('Pantau CFD & Evaluasi Sesi (V4 Task 15)', () => {
  it('interval 50 lewat / 10 mampir = 20%, denominator nol N/A, dan koreksi -1 tidak negatif', () => {
    let state = createInitialState();
    state = openCfdSession(state, {
      location: 'Alun-Alun Wonosari',
      sessionDate: '2026-12-13',
      samplingStartTime: '06:00',
      samplingEndTime: '10:00',
    });
    const sid = state.cfdSessions[0].id;

    // Denominator nol -> N/A (null)
    let kpis = computeCfdKpis(state.cfdSessions[0]);
    expect(kpis.stopRatePct).toBeNull();
    expect(kpis.conversionPct).toBeNull();
    expect(kpis.consultationPct).toBeNull();

    // -1 saat 0 tidak boleh negatif
    state = recordTrafficDelta(state, sid, 'pass', -1);
    expect(state.cfdSessions[0].passCount).toBe(0);

    // 50 lewat, 10 mampir -> 20%
    for (let i = 0; i < 50; i++) state = recordTrafficDelta(state, sid, 'pass', 1);
    for (let i = 0; i < 10; i++) state = recordTrafficDelta(state, sid, 'stop', 1);

    kpis = computeCfdKpis(state.cfdSessions[0]);
    expect(kpis.stopRatePct).toBe(20);
  });

  it('POS sesi A tidak masuk ke sesi B dan anggaran tidak otomatis menjadi beban aktual', () => {
    let state = createInitialState();
    state = openCfdSession(state, { location: 'Sesi A', sessionDate: '2026-12-13' });
    const sesiA = state.cfdSessions[0].id;

    state = openCfdSession(state, { location: 'Sesi B', sessionDate: '2026-12-20' });
    const sesiB = state.cfdSessions[0].id;

    state = checkoutPOS(state, {
      idempotencyKey: 'pos-sesi-a',
      items: [{ sku: 'BR-001', discount: 0 }],
      channel: 'CFD',
      cfdSessionId: sesiA,
      paymentMethod: 'Tunai',
      exactCash: true,
    });

    const sumA = computeCfdSessionSummary(state, state.cfdSessions.find((s) => s.id === sesiA)!);
    const sumB = computeCfdSessionSummary(state, state.cfdSessions.find((s) => s.id === sesiB)!);

    expect(sumA.posTxCount).toBe(1);
    expect(sumA.posRevenue).toBe(105_000);
    expect(sumA.actualCfdExpenses).toBe(0); // Anggaran tidak otomatis menjadi beban
    expect(sumA.plannedBudget).toBe(130_000);

    expect(sumB.posTxCount).toBe(0);
    expect(sumB.posRevenue).toBe(0);

    expect(computeDashboardMetrics(state).operatingExpenses).toBe(0);
  });
});
