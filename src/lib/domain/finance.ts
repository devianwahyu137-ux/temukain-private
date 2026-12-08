import { assertSafeNonNegativeInt, escapeCsvCell, jakartaDate, jakartaDateFromIso, uid } from './format';
import type {
  AccountCode,
  AppState,
  CashClosing,
  Channel,
  ExpenseCategory,
  LedgerEntry,
} from './types';

export interface DashboardMetrics {
  readyCount: number;
  reservedCount: number;
  soldCount: number;
  defectCount: number;
  readyHppValue: number;
  readyPotentialRevenue: number;
  readyPotentialProfit: number;
  reservedHppValue: number;
  defectHppValue: number;
  posRevenue: number;
  posCogs: number;
  orderRevenue: number;
  orderCogs: number;
  totalRevenue: number;
  totalCogs: number;
  grossProfit: number;
  operatingExpenses: number;
  netProfit: number;
  depositLiability: number;
  accountsReceivable: number;
  activeOrderCount: number;
  cashBalance: number | null;
  bankBalance: number;
  qrisClearingBalance: number;
  operatingCashIn: number;
  operatingCashOut: number;
  operatingCashNet: number;
}

export function computeDashboardMetrics(
  state: AppState,
  filter?: { date?: string; channel?: Channel | 'ALL' },
): DashboardMetrics {
  const ready = state.inventory.filter((i) => i.status === 'Ready');
  const reserved = state.inventory.filter((i) => i.status === 'Reserved');
  const sold = state.inventory.filter((i) => i.status === 'Sold');
  const defect = state.inventory.filter((i) => i.status === 'Defect');

  const readyHppValue = ready.reduce((s, i) => s + i.hpp, 0);
  const readyPotentialRevenue = ready.reduce((s, i) => s + i.price, 0);
  const readyPotentialProfit = readyPotentialRevenue - readyHppValue;
  const reservedHppValue = reserved.reduce((s, i) => s + i.hpp, 0);
  const defectHppValue = defect.reduce((s, i) => s + i.hpp, 0);

  const matchDate = (iso: string) =>
    !filter?.date || jakartaDateFromIso(iso) === filter.date;
  const matchChannel = (ch: Channel | 'Umum') =>
    !filter?.channel || filter.channel === 'ALL' || ch === filter.channel;

  const activeSales = state.sales.filter(
    (s) => s.status !== 'Voided' && matchDate(s.soldAt) && matchChannel(s.channel),
  );
  const posRevenue = activeSales.reduce(
    (s, x) => s + (x.total - (x.refundedAmount ?? 0)),
    0,
  );
  const posCogs = activeSales.reduce((s, x) => {
    const returnedSet = new Set(x.returnedSkus ?? []);
    const activeHpp = x.lines
      .filter((l) => !returnedSet.has(l.sku))
      .reduce((sum, l) => sum + l.hppSnapshot, 0);
    return s + activeHpp;
  }, 0);

  const completedOrders = state.orders.filter(
    (o) =>
      o.status === 'Selesai' &&
      (!filter?.date || (o.completedAt ? matchDate(o.completedAt) : true)) &&
      matchChannel('Workshop'),
  );
  const orderRevenue = completedOrders.reduce((s, o) => s + o.total, 0);
  const orderCogs = completedOrders.reduce(
    (s, o) => s + o.hppSnapshot + o.actualProdCost,
    0,
  );

  const totalRevenue = posRevenue + orderRevenue;
  const totalCogs = posCogs + orderCogs;
  const grossProfit = totalRevenue - totalCogs;

  const filteredExpenses = state.expenses.filter(
    (e) => matchDate(e.occurredAt) && matchChannel(e.channel),
  );
  const operatingExpenses = filteredExpenses.reduce((s, e) => s + e.amount, 0);
  const netProfit = grossProfit - operatingExpenses;

  const activeOrders = state.orders.filter(
    (o) => o.status !== 'Draft' && o.status !== 'Selesai' && o.status !== 'Dibatalkan',
  );
  const depositLiability = activeOrders.reduce((s, o) => s + o.paidAmount, 0);
  const accountsReceivable = activeOrders.reduce(
    (s, o) => s + Math.max(0, o.total - o.paidAmount),
    0,
  );

  const sumAccount = (code: AccountCode) =>
    state.ledger
      .filter((l) => l.accountCode === code)
      .reduce((s, l) => s + (l.direction === 'in' ? l.amount : -l.amount), 0);

  const cashLedgerNet = sumAccount('KAS_FISIK');
  const cashBalance =
    state.settings.openingCash !== null ? state.settings.openingCash + cashLedgerNet : null;
  const bankLedgerNet = sumAccount('BANK');
  const bankBalance =
    state.settings.openingBank !== null && state.settings.openingBank !== undefined
      ? state.settings.openingBank + bankLedgerNet
      : bankLedgerNet;
  const qrisClearingBalance = sumAccount('QRIS_CLEARING');

  const opLedger = state.ledger.filter(
    (l) => l.isOperatingCashflow && matchDate(l.occurredAt) && matchChannel(l.channel),
  );
  const operatingCashIn = opLedger
    .filter((l) => l.direction === 'in')
    .reduce((s, l) => s + l.amount, 0);
  const operatingCashOut = opLedger
    .filter((l) => l.direction === 'out')
    .reduce((s, l) => s + l.amount, 0);

  return {
    readyCount: ready.length,
    reservedCount: reserved.length,
    soldCount: sold.length,
    defectCount: defect.length,
    readyHppValue,
    readyPotentialRevenue,
    readyPotentialProfit,
    reservedHppValue,
    defectHppValue,
    posRevenue,
    posCogs,
    orderRevenue,
    orderCogs,
    totalRevenue,
    totalCogs,
    grossProfit,
    operatingExpenses,
    netProfit,
    depositLiability,
    accountsReceivable,
    activeOrderCount: activeOrders.length,
    cashBalance,
    bankBalance,
    qrisClearingBalance,
    operatingCashIn,
    operatingCashOut,
    operatingCashNet: operatingCashIn - operatingCashOut,
  };
}

export function recordExpense(
  state: AppState,
  input: {
    category: ExpenseCategory;
    description: string;
    amount: number;
    accountCode: AccountCode;
    channel: Channel;
  },
): AppState {
  if (!input.description.trim()) throw new Error('Deskripsi pengeluaran wajib diisi.');
  const amount = assertSafeNonNegativeInt(input.amount, 'Nominal pengeluaran');
  if (amount <= 0) throw new Error('Nominal pengeluaran harus lebih dari 0.');

  const nowIso = new Date().toISOString();
  const expenseId = uid('exp');

  return {
    ...state,
    expenses: [
      {
        id: expenseId,
        category: input.category,
        description: input.description.trim(),
        amount,
        accountCode: input.accountCode,
        channel: input.channel,
        occurredAt: nowIso,
      },
      ...state.expenses,
    ],
    ledger: [
      {
        id: uid('led'),
        entryType: 'expense',
        accountCode: input.accountCode,
        direction: 'out',
        amount,
        channel: input.channel,
        lineOfBusiness: 'Umum',
        description: `[${input.category}] ${input.description.trim()}`,
        referenceId: expenseId,
        isOperatingCashflow: true,
        occurredAt: nowIso,
      },
      ...state.ledger,
    ],
  };
}

export function recordInternalTransfer(
  state: AppState,
  from: AccountCode,
  to: AccountCode,
  amount: number,
  note: string,
): AppState {
  if (from === to) throw new Error('Akun asal dan tujuan tidak boleh sama.');
  const val = assertSafeNonNegativeInt(amount, 'Nominal transfer');
  if (val <= 0) throw new Error('Nominal transfer harus lebih dari 0.');
  const nowIso = new Date().toISOString();
  const ref = uid('trf');

  const outEntry: LedgerEntry = {
    id: uid('led'),
    entryType: 'transfer',
    accountCode: from,
    direction: 'out',
    amount: val,
    channel: 'Umum',
    lineOfBusiness: 'Umum',
    description: `Transfer ke ${to}: ${note.trim() || 'Internal'}`,
    referenceId: ref,
    isOperatingCashflow: false,
    occurredAt: nowIso,
  };
  const inEntry: LedgerEntry = {
    id: uid('led'),
    entryType: 'transfer',
    accountCode: to,
    direction: 'in',
    amount: val,
    channel: 'Umum',
    lineOfBusiness: 'Umum',
    description: `Transfer dari ${from}: ${note.trim() || 'Internal'}`,
    referenceId: ref,
    isOperatingCashflow: false,
    occurredAt: nowIso,
  };

  return {
    ...state,
    ledger: [inEntry, outEntry, ...state.ledger],
  };
}

export function recordOwnerCapitalOrDrawing(
  state: AppState,
  type: 'owner_capital' | 'owner_drawing',
  accountCode: AccountCode,
  amount: number,
  note: string,
): AppState {
  const val = assertSafeNonNegativeInt(amount, 'Nominal');
  if (val <= 0) throw new Error('Nominal harus lebih dari 0.');
  const nowIso = new Date().toISOString();

  return {
    ...state,
    ledger: [
      {
        id: uid('led'),
        entryType: type,
        accountCode,
        direction: type === 'owner_capital' ? 'in' : 'out',
        amount: val,
        channel: 'Umum',
        lineOfBusiness: 'Umum',
        description:
          type === 'owner_capital'
            ? `Setoran modal: ${note.trim() || '-'}`
            : `Penarikan pemilik: ${note.trim() || '-'}`,
        isOperatingCashflow: false,
        occurredAt: nowIso,
      },
      ...state.ledger,
    ],
  };
}

export function settleQris(
  state: AppState,
  input: { grossAmount: number; mdrFee: number; note?: string },
): AppState {
  const gross = assertSafeNonNegativeInt(input.grossAmount, 'Nominal pencairan QRIS');
  const mdrFee = assertSafeNonNegativeInt(input.mdrFee, 'Biaya MDR QRIS');
  if (gross <= 0) throw new Error('Nominal pencairan QRIS harus lebih dari 0.');
  if (mdrFee > gross) throw new Error('Biaya MDR tidak boleh melebihi nominal pencairan.');

  const netToBank = gross - mdrFee;
  const nowIso = new Date().toISOString();
  const ref = uid('qrs');

  const outClearing: LedgerEntry = {
    id: uid('led'),
    entryType: 'qris_settlement',
    accountCode: 'QRIS_CLEARING',
    direction: 'out',
    amount: gross,
    channel: 'Umum',
    lineOfBusiness: 'Umum',
    description: `Pencairan QRIS ke Bank${input.note?.trim() ? `: ${input.note.trim()}` : ''}`,
    referenceId: ref,
    isOperatingCashflow: false,
    occurredAt: nowIso,
  };

  const inBank: LedgerEntry = {
    id: uid('led'),
    entryType: 'qris_settlement',
    accountCode: 'BANK',
    direction: 'in',
    amount: netToBank,
    channel: 'Umum',
    lineOfBusiness: 'Umum',
    description: `Dana cair QRIS (neto setelah MDR ${mdrFee})`,
    referenceId: ref,
    isOperatingCashflow: false,
    occurredAt: nowIso,
  };

  const nextExpenses =
    mdrFee > 0
      ? [
          {
            id: uid('exp'),
            category: 'Pembayaran Fee' as const,
            description: `Biaya MDR QRIS (${input.note?.trim() || 'Settlement'})`,
            amount: mdrFee,
            accountCode: 'QRIS_CLEARING' as const,
            channel: 'Workshop' as const,
            occurredAt: nowIso,
          },
          ...state.expenses,
        ]
      : state.expenses;

  return {
    ...state,
    expenses: nextExpenses,
    ledger: [inBank, outClearing, ...state.ledger],
  };
}

export function recordStockPurchasePayment(
  state: AppState,
  input: { amount: number; accountCode: AccountCode; description: string; purchaseOrderId?: string },
): AppState {
  const amount = assertSafeNonNegativeInt(input.amount, 'Nominal pembelian stok');
  if (amount <= 0) throw new Error('Nominal pembelian stok harus lebih dari 0.');
  if (!input.description.trim()) throw new Error('Keterangan pembelian stok wajib diisi.');
  const nowIso = new Date().toISOString();

  return {
    ...state,
    ledger: [
      {
        id: uid('led'),
        entryType: 'purchase_payment',
        accountCode: input.accountCode,
        direction: 'out',
        amount,
        channel: 'Workshop',
        lineOfBusiness: 'Kain',
        description: `Pembelian stok: ${input.description.trim()}`,
        referenceId: input.purchaseOrderId,
        isOperatingCashflow: true,
        occurredAt: nowIso,
      },
      ...state.ledger,
    ],
  };
}

export function closeCashSession(
  state: AppState,
  input: { actualCash: number; notes: string; actor?: string },
): AppState {
  if (state.settings.openingCash === null) {
    throw new Error('Kas awal tunai belum diisi di Pengaturan; saldo ekspektasi belum dapat dihitung.');
  }
  const actualCash = assertSafeNonNegativeInt(input.actualCash, 'Uang fisik aktual');
  const metrics = computeDashboardMetrics(state);
  const expectedCash = metrics.cashBalance!;
  const variance = actualCash - expectedCash;
  const nowIso = new Date().toISOString();

  const closing: CashClosing = {
    id: uid('cls'),
    closingDate: jakartaDate(),
    openingCash: state.settings.openingCash,
    expectedCash,
    actualCash,
    variance,
    status: 'Closed',
    notes: `${input.notes.trim() || '-'}${input.actor ? ` (oleh ${input.actor})` : ''}`,
    closedAt: nowIso,
  };

  return {
    ...state,
    cashClosings: [closing, ...state.cashClosings],
    auditLogs: [
      {
        id: uid('aud'),
        action: 'cash_closing',
        entityType: 'cash_closing',
        entityId: closing.id,
        detail: `Tutup kas ${closing.closingDate}: ekspektasi ${expectedCash}, aktual ${actualCash}, selisih ${variance}`,
        createdAt: nowIso,
      },
      ...state.auditLogs,
    ],
  };
}

export interface DailySalesPoint {
  date: string;
  revenue: number;
  itemsSold: number;
}

export function countSoldItems(
  state: AppState,
  filter?: { date?: string; channel?: Channel | 'ALL' },
): number {
  const matchDate = (iso: string) =>
    !filter?.date || jakartaDateFromIso(iso) === filter.date;
  const matchChannel = (ch: Channel | 'Umum') =>
    !filter?.channel || filter.channel === 'ALL' || ch === filter.channel;

  const posCount = state.sales
    .filter((s) => s.status !== 'Voided' && matchDate(s.soldAt) && matchChannel(s.channel))
    .reduce((sum, s) => sum + Math.max(0, s.lines.length - (s.returnedSkus ?? []).length), 0);

  const orderCount = state.orders.filter(
    (o) =>
      o.status === 'Selesai' &&
      (!filter?.date || (o.completedAt ? matchDate(o.completedAt) : true)) &&
      matchChannel('Workshop'),
  ).length;

  return posCount + orderCount;
}

export function getDailySalesTrend(state: AppState): DailySalesPoint[] {
  const byDate = new Map<string, DailySalesPoint>();

  for (const s of state.sales) {
    if (s.status === 'Voided') continue;
    const d = jakartaDateFromIso(s.soldAt);
    if (!d) continue;
    const cur = byDate.get(d) ?? { date: d, revenue: 0, itemsSold: 0 };
    cur.revenue += s.total - (s.refundedAmount ?? 0);
    cur.itemsSold += Math.max(0, s.lines.length - (s.returnedSkus ?? []).length);
    byDate.set(d, cur);
  }

  for (const o of state.orders) {
    if (o.status !== 'Selesai' || !o.completedAt) continue;
    const d = jakartaDateFromIso(o.completedAt);
    if (!d) continue;
    const cur = byDate.get(d) ?? { date: d, revenue: 0, itemsSold: 0 };
    cur.revenue += o.total;
    cur.itemsSold += 1;
    byDate.set(d, cur);
  }

  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-7);
}

export function ledgerToCsv(entries: LedgerEntry[]): string {
  const header = ['Waktu', 'Tipe', 'Akun', 'Arah', 'Nominal', 'Channel', 'Lini', 'Deskripsi'].join(',');
  const rows = entries.map((e) =>
    [
      escapeCsvCell(e.occurredAt),
      escapeCsvCell(e.entryType),
      escapeCsvCell(e.accountCode),
      escapeCsvCell(e.direction),
      escapeCsvCell(e.amount),
      escapeCsvCell(e.channel),
      escapeCsvCell(e.lineOfBusiness),
      escapeCsvCell(e.description),
    ].join(','),
  );
  return [header, ...rows].join('\n');
}
