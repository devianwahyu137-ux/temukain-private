import { escapeCsvCell, jakartaDate, uid } from './format';
import type { AppState, CfdSession, NonBuyerReason, TrafficEvent } from './types';

export interface CfdKpis {
  stopRatePct: number | null;
  conversionPct: number | null;
  consultationPct: number | null;
  warnings: string[];
}

export interface CfdSessionSummary {
  posTxCount: number;
  posItemsSold: number;
  posRevenue: number;
  posCogs: number;
  posGrossProfit: number;
  actualCfdExpenses: number;
  plannedBudget: number;
}

export function computeCfdKpis(session: CfdSession): CfdKpis {
  const warnings: string[] = [];
  if (session.stopCount > session.passCount && session.passCount > 0) {
    warnings.push('Mampir > Lewat: periksa apakah mode sampling berbeda.');
  }
  if (session.askCount > session.stopCount && session.stopCount > 0) {
    warnings.push('Konsultasi > Mampir: pastikan semua yang bertanya tercatat mampir.');
  }
  if (session.uniqueBuyerCount > session.stopCount && session.stopCount > 0) {
    warnings.push('Pembeli unik > Mampir: cek ulang pencatatan.');
  }
  if (session.isSamplingMode && session.uniqueBuyerCount > 0) {
    warnings.push(
      'Mode sampling aktif: jangan membandingkan pembeli seharian dengan pengunjung sampel interval jika periode berbeda.',
    );
  }

  return {
    stopRatePct:
      session.passCount > 0 ? Math.round((session.stopCount / session.passCount) * 1000) / 10 : null,
    conversionPct:
      session.stopCount > 0
        ? Math.round((session.uniqueBuyerCount / session.stopCount) * 1000) / 10
        : null,
    consultationPct:
      session.stopCount > 0 ? Math.round((session.askCount / session.stopCount) * 1000) / 10 : null,
    warnings,
  };
}

export function computeCfdSessionSummary(state: AppState, session: CfdSession): CfdSessionSummary {
  const linkedSales = state.sales.filter(
    (s) => s.cfdSessionId === session.id && s.status !== 'Voided',
  );
  const posTxCount = linkedSales.length;
  const posItemsSold = linkedSales.reduce((sum, s) => {
    const retCount = (s.returnedSkus ?? []).length;
    return sum + Math.max(0, s.lines.length - retCount);
  }, 0);
  const posRevenue = linkedSales.reduce(
    (sum, s) => sum + (s.total - (s.refundedAmount ?? 0)),
    0,
  );
  const posCogs = linkedSales.reduce((sum, s) => {
    const returnedSet = new Set(s.returnedSkus ?? []);
    return (
      sum +
      s.lines
        .filter((l) => !returnedSet.has(l.sku))
        .reduce((acc, l) => acc + l.hppSnapshot, 0)
    );
  }, 0);

  const actualCfdExpenses = state.expenses
    .filter(
      (e) =>
        e.channel === 'CFD' &&
        e.occurredAt.slice(0, 10) === session.sessionDate,
    )
    .reduce((sum, e) => sum + e.amount, 0);

  const plannedBudget =
    state.settings.cfdRoutineFixedCost +
    (session.isLaunching ? state.settings.cfdLaunchingPropCost : 0);

  return {
    posTxCount,
    posItemsSold,
    posRevenue,
    posCogs,
    posGrossProfit: posRevenue - posCogs,
    actualCfdExpenses,
    plannedBudget,
  };
}

export function openCfdSession(
  state: AppState,
  input: {
    location: string;
    sessionDate?: string;
    isLaunching?: boolean;
    prepTime?: string;
    samplingStartTime?: string;
    samplingEndTime?: string;
    isSamplingMode?: boolean;
    samplingNote?: string;
  },
): AppState {
  const session: CfdSession = {
    id: uid('cfd'),
    sessionDate: input.sessionDate ?? jakartaDate(),
    location: input.location.trim() || 'Alun-Alun Wonosari',
    isLaunching: Boolean(input.isLaunching),
    status: 'Open',
    passCount: 0,
    stopCount: 0,
    askCount: 0,
    uniqueBuyerCount: 0,
    ...(input.prepTime ? { prepTime: input.prepTime } : {}),
    ...(input.samplingStartTime ? { samplingStartTime: input.samplingStartTime } : {}),
    ...(input.samplingEndTime ? { samplingEndTime: input.samplingEndTime } : {}),
    ...(input.isSamplingMode !== undefined ? { isSamplingMode: input.isSamplingMode } : {}),
    samplingNote: input.samplingNote?.trim() || '',
    events: [],
    observations: [],
    openedAt: new Date().toISOString(),
  };

  return {
    ...state,
    cfdSessions: [session, ...state.cfdSessions],
  };
}

export function recordTrafficDelta(
  state: AppState,
  sessionId: string,
  metric: TrafficEvent['metric'],
  delta: 1 | -1,
): AppState {
  return {
    ...state,
    cfdSessions: state.cfdSessions.map((s) => {
      if (s.id !== sessionId || s.status !== 'Open') return s;
      const key =
        metric === 'pass'
          ? 'passCount'
          : metric === 'stop'
            ? 'stopCount'
            : metric === 'ask'
              ? 'askCount'
              : 'uniqueBuyerCount';
      const nextVal = Math.max(0, s[key] + delta);
      if (nextVal === s[key]) return s;
      const event: TrafficEvent = {
        id: uid('evt'),
        metric,
        delta,
        occurredAt: new Date().toISOString(),
      };
      return {
        ...s,
        [key]: nextVal,
        events: [event, ...s.events],
      };
    }),
  };
}

export function addCfdObservation(
  state: AppState,
  sessionId: string,
  reason: NonBuyerReason,
  requestedMotif: string,
  note: string,
  extra?: { requestedColor?: string; requestedSize?: string },
): AppState {
  return {
    ...state,
    cfdSessions: state.cfdSessions.map((s) =>
      s.id === sessionId
        ? {
            ...s,
            observations: [
              {
                id: uid('obs'),
                reason,
                requestedMotif: requestedMotif.trim(),
                ...(extra?.requestedColor?.trim()
                  ? { requestedColor: extra.requestedColor.trim() }
                  : {}),
                ...(extra?.requestedSize?.trim()
                  ? { requestedSize: extra.requestedSize.trim() }
                  : {}),
                note: note.trim(),
                createdAt: new Date().toISOString(),
              },
              ...s.observations,
            ],
          }
        : s,
    ),
  };
}

export function closeCfdSession(state: AppState, sessionId: string): AppState {
  return {
    ...state,
    cfdSessions: state.cfdSessions.map((s) =>
      s.id === sessionId && s.status === 'Open'
        ? { ...s, status: 'Closed' as const, closedAt: new Date().toISOString() }
        : s,
    ),
  };
}

export function cfdSessionToCsv(session: CfdSession, summary: CfdSessionSummary): string {
  const kpis = computeCfdKpis(session);
  const rows = [
    ['Sesi ID', 'Tanggal', 'Lokasi', 'Status', 'Lewat', 'Mampir', 'Bertanya', 'Pembeli Unik', 'Rasio Mampir (%)', 'Konversi (%)', 'Tx POS', 'Barang Terjual', 'Omzet POS', 'Laba Kotor POS', 'Biaya CFD Aktual', 'Anggaran Perencanaan'],
    [
      session.id,
      session.sessionDate,
      session.location,
      session.status,
      session.passCount,
      session.stopCount,
      session.askCount,
      session.uniqueBuyerCount,
      kpis.stopRatePct ?? 'N/A',
      kpis.conversionPct ?? 'N/A',
      summary.posTxCount,
      summary.posItemsSold,
      summary.posRevenue,
      summary.posGrossProfit,
      summary.actualCfdExpenses,
      summary.plannedBudget,
    ],
  ];
  return rows.map((r) => r.map((c) => escapeCsvCell(c)).join(',')).join('\n');
}
