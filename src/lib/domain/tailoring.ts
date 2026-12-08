import { assertSafeNonNegativeInt, jakartaDate, jakartaDateFromIso, uid } from './format';
import { appendMovement, getItemBySku } from './inventory';
import { accountForMethod } from './pos';
import type {
  AppState,
  OrderStatus,
  PaymentMethod,
  TailoringModel,
  TailoringOrder,
} from './types';

export function ceilTo5000(amount: number): number {
  if (amount <= 0) return 0;
  return Math.ceil(amount / 5000) * 5000;
}

export function calculateMinimumDp(
  total: number,
  dpPercent: number,
  hpp: number,
  initialNonRecoverableCost: number,
): number {
  const percentBased = ceilTo5000((total * dpPercent) / 100);
  const costFloor = hpp + initialNonRecoverableCost;
  return Math.max(percentBased, costFloor);
}

export function getRateForModel(state: AppState, model: TailoringModel): number | null {
  switch (model) {
    case 'hem':
      return state.settings.rateHem;
    case 'blus':
      return state.settings.rateBlus;
    case 'tunik':
      return state.settings.rateTunik;
    case 'gamis':
      return state.settings.rateGamis;
    case 'custom':
      return null;
  }
}

export interface CreateDraftInput {
  isServiceOnly: boolean;
  sku?: string | null;
  customerName: string;
  model: TailoringModel;
  dueDate?: string;
  measurements?: string;
  measurementDetails?: Record<string, string>;
  assignee?: string;
  notes?: string;
  now?: Date;
}

/**
 * Simpan konsultasi / draft tanpa tarif final, tanpa reservasi SKU, dan tanpa jurnal kas.
 */
export function createTailoringDraft(state: AppState, input: CreateDraftInput): AppState {
  if (!input.customerName.trim()) {
    throw new Error('Nama pelanggan wajib diisi untuk menyimpan konsultasi.');
  }
  const nowDate = input.now ?? new Date();
  const nowIso = nowDate.toISOString();
  const orderId = uid('ord');
  const orderNo = `DRF-${jakartaDate(nowDate).replace(/-/g, '')}-${String(state.orders.length + 1).padStart(3, '0')}`;

  const draft: TailoringOrder = {
    id: orderId,
    orderNo,
    isServiceOnly: input.isServiceOnly,
    sku: input.sku ?? null,
    customerName: input.customerName.trim(),
    model: input.model,
    fabricPrice: 0,
    tailoringRate: 0,
    extraCost: 0,
    discount: 0,
    total: 0,
    hppSnapshot: 0,
    estimatedProdCost: 0,
    actualProdCost: 0,
    initialNonRecoverableCost: 0,
    minimumDp: 0,
    paidAmount: 0,
    payments: [],
    fabricCheckedByIbu: false,
    customerApproved: false,
    dueDate: input.dueDate ?? '',
    fittingDate: '',
    status: 'Draft',
    ...(input.assignee?.trim() ? { assignee: input.assignee.trim() } : {}),
    measurements: input.measurements?.trim() || '',
    ...(input.measurementDetails ? { measurementDetails: input.measurementDetails } : {}),
    statusHistory: [
      {
        from: 'Draft',
        to: 'Draft',
        reason: 'Konsultasi awal disimpan',
        changedAt: nowIso,
        actor: state.role,
      },
    ],
    notes: input.notes?.trim() || '',
    createdAt: nowIso,
  };

  return {
    ...state,
    orders: [draft, ...state.orders],
  };
}

export interface CreateOrderInput {
  isServiceOnly: boolean;
  sku?: string | null;
  customerName: string;
  model: TailoringModel;
  tailoringRate?: number;
  extraCost?: number;
  discount?: number;
  estimatedProdCost?: number;
  initialNonRecoverableCost?: number;
  deposit: number;
  method: PaymentMethod;
  dueDate: string;
  fittingDate?: string;
  fabricCheckedByIbu?: boolean;
  customerApproved?: boolean;
  assignee?: string;
  measurements?: string;
  measurementDetails?: Record<string, string>;
  modelPhotoDataUrl?: string;
  notes?: string;
  voucherCode?: string;
  now?: Date;
}

export function createTailoringOrder(state: AppState, input: CreateOrderInput): AppState {
  if (!input.customerName.trim()) {
    throw new Error('Nama pelanggan wajib diisi.');
  }
  if (!input.dueDate?.trim()) {
    throw new Error('Target tanggal selesai wajib diisi.');
  }
  if (!input.fabricCheckedByIbu) {
    throw new Error('Kecukupan kain harus dikonfirmasi oleh Ibu sebelum menerima pesanan final.');
  }
  if (input.customerApproved === false) {
    throw new Error('Persetujuan pelanggan atas rincian harga dan tenggat wajib dikonfirmasi.');
  }

  const nowDate = input.now ?? new Date();
  const nowIso = nowDate.toISOString();

  // Check quota & confirmed settings
  const quota = state.settings.tailoringQuotaWeekly;
  if (quota === null || quota <= 0) {
    throw new Error('Kuota jahit mingguan belum dikonfirmasi di Pengaturan.');
  }
  const activeOrders = state.orders.filter(
    (o) => o.status !== 'Draft' && o.status !== 'Selesai' && o.status !== 'Dibatalkan',
  ).length;
  if (activeOrders >= quota) {
    throw new Error(`Kuota jahit aktif sudah penuh (${activeOrders}/${quota}).`);
  }

  const rateFromSetting = getRateForModel(state, input.model);
  const tailoringRate = input.tailoringRate ?? rateFromSetting;
  if (tailoringRate === null || tailoringRate === undefined) {
    throw new Error(`Tarif jahit model ${input.model} belum dikonfirmasi di Pengaturan.`);
  }
  assertSafeNonNegativeInt(tailoringRate, 'Tarif jahit');

  const estProdCost = input.estimatedProdCost ?? state.settings.estProductionCost;
  if (estProdCost === null || estProdCost === undefined) {
    throw new Error('Estimasi biaya produksi jahit belum dikonfirmasi di Pengaturan.');
  }
  assertSafeNonNegativeInt(estProdCost, 'Estimasi biaya produksi');

  const initialCost = input.initialNonRecoverableCost ?? state.settings.estInitialCost ?? 0;
  assertSafeNonNegativeInt(initialCost, 'Biaya awal non-recoverable');

  const extraCost = assertSafeNonNegativeInt(input.extraCost ?? 0, 'Biaya tambahan/furing');
  let discount = assertSafeNonNegativeInt(input.discount ?? 0, 'Diskon');

  let fabricPrice = 0;
  let hppSnapshot = 0;
  let sku: string | null = null;

  if (!input.isServiceOnly) {
    if (!input.sku) throw new Error('Pilih SKU kain untuk paket kain + jahit.');
    const item = getItemBySku(state, input.sku);
    if (!item) throw new Error(`SKU ${input.sku} tidak ditemukan.`);
    if (item.status !== 'Ready') {
      throw new Error(`SKU ${item.sku} berstatus ${item.status}, tidak dapat direservasi.`);
    }
    fabricPrice = item.price;
    hppSnapshot = item.hpp;
    sku = item.sku;
  }

  // Handle voucher redemption for service-only orders
  let redeemedVoucherId: string | undefined;
  let voucherCodeUsed: string | undefined;
  if (input.voucherCode?.trim()) {
    if (!input.isServiceOnly) {
      throw new Error('Voucher hanya dapat ditukar untuk pesanan jasa jahit (service-only).');
    }
    if (discount > 0) {
      throw new Error('Tidak dapat menggabungkan voucher dengan diskon manual (maksimal 1 diskon).');
    }
    const code = input.voucherCode.trim().toUpperCase();
    const voucher = state.vouchers.find((v) => v.code.toUpperCase() === code);
    if (!voucher) throw new Error(`Voucher ${code} tidak ditemukan.`);
    if (voucher.status !== 'active') {
      throw new Error(`Voucher ${code} sudah ${voucher.status} dan tidak dapat dipakai lagi.`);
    }
    const todayJakarta = jakartaDate(nowDate);
    const expiryJakarta = jakartaDateFromIso(voucher.expiresAt);
    if (expiryJakarta && todayJakarta > expiryJakarta) {
      throw new Error(`Voucher ${code} sudah kedaluwarsa (${expiryJakarta}).`);
    }
    discount = voucher.discountAmount;
    redeemedVoucherId = voucher.id;
    voucherCodeUsed = voucher.code;
  } else {
    if (discount > state.settings.maxDiscountPerItem) {
      throw new Error(`Diskon melebihi batas maksimal (${state.settings.maxDiscountPerItem}).`);
    }
  }

  const total = fabricPrice + tailoringRate + extraCost - discount;
  if (total <= 0) {
    throw new Error('Total pesanan harus lebih besar dari 0.');
  }
  if (total < hppSnapshot + estProdCost) {
    throw new Error('Margin negatif: total pesanan lebih kecil dari HPP + estimasi biaya produksi.');
  }

  const minimumDp = calculateMinimumDp(total, state.settings.dpPercent, hppSnapshot, initialCost);
  if (minimumDp > total) {
    throw new Error(
      `DP minimum (${minimumDp}) melebihi total (${total}); revisi harga atau biaya awal.`,
    );
  }

  const deposit = assertSafeNonNegativeInt(input.deposit, 'DP');
  if (deposit < minimumDp) {
    throw new Error(`DP minimal adalah ${minimumDp}.`);
  }
  if (deposit > total) {
    throw new Error(`DP tidak boleh melebihi total tagihan (${total}).`);
  }

  const orderId = uid('ord');
  const orderNo = `ORD-${jakartaDate(nowDate).replace(/-/g, '')}-${String(state.orders.length + 1).padStart(3, '0')}`;

  if (
    input.modelPhotoDataUrl &&
    !/^data:image\/(jpeg|png|webp);base64,/i.test(input.modelPhotoDataUrl)
  ) {
    throw new Error('Format foto model harus JPEG, PNG, atau WebP.');
  }

  const order: TailoringOrder = {
    id: orderId,
    orderNo,
    isServiceOnly: input.isServiceOnly,
    sku,
    customerName: input.customerName.trim(),
    model: input.model,
    fabricPrice,
    tailoringRate,
    extraCost,
    discount,
    total,
    hppSnapshot,
    estimatedProdCost: estProdCost,
    actualProdCost: estProdCost,
    initialNonRecoverableCost: initialCost,
    minimumDp,
    paidAmount: deposit,
    payments:
      deposit > 0
        ? [{ id: uid('pay'), amount: deposit, method: input.method, paidAt: nowIso }]
        : [],
    fabricCheckedByIbu: Boolean(input.fabricCheckedByIbu),
    customerApproved: input.customerApproved ?? true,
    dueDate: input.dueDate,
    fittingDate: input.fittingDate ?? '',
    status: 'Antrean',
    ...(input.assignee?.trim() ? { assignee: input.assignee.trim() } : {}),
    measurements: input.measurements?.trim() || '',
    ...(input.measurementDetails ? { measurementDetails: input.measurementDetails } : {}),
    ...(input.modelPhotoDataUrl ? { modelPhotoDataUrl: input.modelPhotoDataUrl } : {}),
    statusHistory: [
      {
        from: 'Antrean',
        to: 'Antrean',
        reason: 'Pesanan final diterima',
        changedAt: nowIso,
        actor: state.role,
      },
    ],
    notes: input.notes?.trim() || '',
    voucherCode: voucherCodeUsed,
    createdAt: nowIso,
  };

  const nextInventory = sku
    ? state.inventory.map((i) => (i.sku === sku ? { ...i, status: 'Reserved' as const } : i))
    : state.inventory;

  const nextMovements = sku
    ? appendMovement(state.movements, sku, 'reserve', 'Ready', 'Reserved', `Order ${orderNo}`, orderId, nowIso)
    : state.movements;

  const nextVouchers = redeemedVoucherId
    ? state.vouchers.map((v) =>
        v.id === redeemedVoucherId
          ? { ...v, status: 'redeemed' as const, redeemedOrderId: orderId, redeemedAt: nowIso }
          : v,
      )
    : state.vouchers;

  const nextLedger =
    deposit > 0
      ? [
          {
            id: uid('led'),
            entryType: 'order_deposit' as const,
            accountCode: accountForMethod(input.method),
            direction: 'in' as const,
            amount: deposit,
            channel: 'Workshop' as const,
            lineOfBusiness: 'Jahit' as const,
            description: `DP Pesanan ${orderNo} (${order.customerName})`,
            referenceId: orderId,
            isOperatingCashflow: true,
            occurredAt: nowIso,
          },
          ...state.ledger,
        ]
      : state.ledger;

  return {
    ...state,
    inventory: nextInventory,
    movements: nextMovements,
    vouchers: nextVouchers,
    orders: [order, ...state.orders],
    ledger: nextLedger,
    auditLogs: [
      {
        id: uid('aud'),
        action: 'order_create',
        entityType: 'tailoring_order',
        entityId: orderId,
        detail: `${orderNo} (${order.customerName}) total ${total}, DP ${deposit}`,
        createdAt: nowIso,
      },
      ...state.auditLogs,
    ],
  };
}

export interface UpdateOrderInput {
  orderId: string;
  status?: Exclude<OrderStatus, 'Dibatalkan' | 'Draft'>;
  statusReason?: string;
  assignee?: string;
  paymentAmount?: number;
  method?: PaymentMethod;
  actualProdCost?: number;
  fabricCheckedByIbu?: boolean;
  notes?: string;
  now?: Date;
}

const VALID_NEXT_STATUSES: Readonly<Record<OrderStatus, readonly OrderStatus[]>> = {
  Draft: [],
  Antrean: ['Antrean', 'Dalam pengerjaan', 'Fitting', 'Siap diambil', 'Tertunda', 'Selesai'],
  'Dalam pengerjaan': ['Dalam pengerjaan', 'Fitting', 'Siap diambil', 'Tertunda', 'Selesai'],
  Fitting: ['Fitting', 'Dalam pengerjaan', 'Siap diambil', 'Tertunda', 'Selesai'],
  'Siap diambil': ['Siap diambil', 'Fitting', 'Tertunda', 'Selesai'],
  Tertunda: ['Tertunda', 'Antrean', 'Dalam pengerjaan', 'Fitting', 'Siap diambil', 'Selesai'],
  Selesai: ['Selesai'],
  Dibatalkan: [],
};

export function updateTailoringOrder(state: AppState, input: UpdateOrderInput): AppState {
  const order = state.orders.find((o) => o.id === input.orderId);
  if (!order) throw new Error('Pesanan jahit tidak ditemukan.');
  if (order.status === 'Dibatalkan') throw new Error('Pesanan sudah dibatalkan.');

  const nowDate = input.now ?? new Date();
  const nowIso = nowDate.toISOString();

  const paymentAmount = assertSafeNonNegativeInt(input.paymentAmount ?? 0, 'Pembayaran');
  if (order.status === 'Selesai' && order.paidAmount >= order.total && paymentAmount > 0) {
    throw new Error('Pesanan sudah selesai dan lunas; tidak dapat menerima pembayaran ganda.');
  }

  const nextPaid = order.paidAmount + paymentAmount;
  if (nextPaid > order.total) {
    throw new Error(`Pembayaran melebihi sisa tagihan (${order.total - order.paidAmount}).`);
  }

  const nextStatus = input.status ?? order.status;
  if (!VALID_NEXT_STATUSES[order.status].includes(nextStatus)) {
    throw new Error(`Transisi status dari "${order.status}" ke "${nextStatus}" tidak diizinkan.`);
  }
  if (nextStatus === 'Tertunda' && !input.statusReason?.trim()) {
    throw new Error('Alasan penundaan wajib diisi saat mengubah status menjadi Tertunda.');
  }
  if (nextStatus === 'Selesai' && nextPaid < order.total) {
    throw new Error(`Pesanan belum lunas (kurang ${order.total - nextPaid}) sehingga belum bisa ditandai Selesai.`);
  }

  const nextActualProd =
    input.actualProdCost !== undefined
      ? assertSafeNonNegativeInt(input.actualProdCost, 'Biaya produksi aktual')
      : order.actualProdCost;

  const nextPayments =
    paymentAmount > 0
      ? [
          ...order.payments,
          {
            id: uid('pay'),
            amount: paymentAmount,
            method: input.method ?? 'Tunai',
            paidAt: nowIso,
          },
        ]
      : order.payments;

  const nextHistory =
    nextStatus !== order.status
      ? [
          {
            from: order.status,
            to: nextStatus,
            reason: input.statusReason?.trim() || `Ubah status ke ${nextStatus}`,
            changedAt: nowIso,
            actor: state.role,
          },
          ...(order.statusHistory ?? []),
        ]
      : order.statusHistory;

  const updatedOrder: TailoringOrder = {
    ...order,
    status: nextStatus,
    ...(input.assignee !== undefined ? { assignee: input.assignee.trim() } : {}),
    paidAmount: nextPaid,
    payments: nextPayments,
    actualProdCost: nextActualProd,
    fabricCheckedByIbu:
      input.fabricCheckedByIbu !== undefined ? input.fabricCheckedByIbu : order.fabricCheckedByIbu,
    notes: input.notes !== undefined ? input.notes : order.notes,
    ...(nextHistory ? { statusHistory: nextHistory } : {}),
    completedAt: nextStatus === 'Selesai' ? order.completedAt ?? nowIso : order.completedAt,
  };

  // When completing, transition reserved SKU -> Sold
  let nextInventory = state.inventory;
  let nextMovements = state.movements;
  if (nextStatus === 'Selesai' && order.status !== 'Selesai' && order.sku) {
    nextInventory = state.inventory.map((i) =>
      i.sku === order.sku ? { ...i, status: 'Sold' as const } : i,
    );
    nextMovements = appendMovement(
      state.movements,
      order.sku,
      'sale',
      'Reserved',
      'Sold',
      `Pelunasan ${order.orderNo}`,
      order.id,
      nowIso,
    );
  }

  const nextLedger =
    paymentAmount > 0
      ? [
          {
            id: uid('led'),
            entryType: nextStatus === 'Selesai' ? ('order_settlement' as const) : ('order_deposit' as const),
            accountCode: accountForMethod(input.method ?? 'Tunai'),
            direction: 'in' as const,
            amount: paymentAmount,
            channel: 'Workshop' as const,
            lineOfBusiness: 'Jahit' as const,
            description: `Pembayaran ${order.orderNo} (${order.customerName})`,
            referenceId: order.id,
            isOperatingCashflow: true,
            occurredAt: nowIso,
          },
          ...state.ledger,
        ]
      : state.ledger;

  return {
    ...state,
    inventory: nextInventory,
    movements: nextMovements,
    orders: state.orders.map((o) => (o.id === order.id ? updatedOrder : o)),
    ledger: nextLedger,
  };
}

export function cancelTailoringOrder(
  state: AppState,
  orderId: string,
  opts: {
    refundAmount: number;
    method: PaymentMethod;
    releaseSku: boolean;
    fabricAlreadyCut?: boolean;
    reason: string;
  },
): AppState {
  const order = state.orders.find((o) => o.id === orderId);
  if (!order) throw new Error('Pesanan jahit tidak ditemukan.');
  if (order.status === 'Selesai' || order.status === 'Dibatalkan') {
    throw new Error(`Pesanan berstatus ${order.status} tidak dapat dibatalkan.`);
  }
  if (!opts.reason.trim()) throw new Error('Alasan pembatalan wajib diisi.');
  if (opts.fabricAlreadyCut && opts.releaseSku) {
    throw new Error('Kain yang sudah dipotong tidak dapat dilepas otomatis menjadi Tersedia.');
  }
  const refund = assertSafeNonNegativeInt(opts.refundAmount, 'Nominal refund');
  if (refund > order.paidAmount) {
    throw new Error(`Refund tidak boleh melebihi jumlah yang sudah dibayar (${order.paidAmount}).`);
  }

  const nowIso = new Date().toISOString();
  let nextInventory = state.inventory;
  let nextMovements = state.movements;

  if (order.sku && opts.releaseSku) {
    nextInventory = state.inventory.map((i) =>
      i.sku === order.sku ? { ...i, status: 'Ready' as const } : i,
    );
    nextMovements = appendMovement(
      state.movements,
      order.sku,
      'release',
      'Reserved',
      'Ready',
      `Batal ${order.orderNo}: ${opts.reason.trim()}`,
      order.id,
      nowIso,
    );
  }

  const nextLedger =
    refund > 0
      ? [
          {
            id: uid('led'),
            entryType: 'refund' as const,
            accountCode: accountForMethod(opts.method),
            direction: 'out' as const,
            amount: refund,
            channel: 'Workshop' as const,
            lineOfBusiness: 'Jahit' as const,
            description: `Refund Batal ${order.orderNo}: ${opts.reason.trim()}`,
            referenceId: order.id,
            isOperatingCashflow: true,
            occurredAt: nowIso,
          },
          ...state.ledger,
        ]
      : state.ledger;

  return {
    ...state,
    inventory: nextInventory,
    movements: nextMovements,
    orders: state.orders.map((o) =>
      o.id === order.id ? { ...o, status: 'Dibatalkan' as const, notes: `${o.notes} [Batal: ${opts.reason.trim()}]`.trim() } : o,
    ),
    ledger: nextLedger,
    auditLogs: [
      {
        id: uid('aud'),
        action: 'order_cancel',
        entityType: 'tailoring_order',
        entityId: order.id,
        detail: `Batal ${order.orderNo}, refund ${refund}, releaseSku=${opts.releaseSku}`,
        createdAt: nowIso,
      },
      ...state.auditLogs,
    ],
  };
}
