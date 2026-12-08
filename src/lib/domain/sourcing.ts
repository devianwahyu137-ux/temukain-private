import { assertSafeNonNegativeInt, uid } from './format';
import { appendMovement } from './inventory';
import { recordStockPurchasePayment } from './finance';
import type {
  AccountCode,
  AppState,
  InventoryItem,
  ItemKind,
  PurchaseOrder,
  Supplier,
} from './types';

export interface SupplierScoreSummary {
  totalScore: number | null;
  isComplete: boolean;
  hasRedFlag: boolean;
}

const CRITERIA_WEIGHTS = [
  { key: 'scoreQuality', weight: 30 },
  { key: 'scorePrice', weight: 25 },
  { key: 'scoreMoq', weight: 20 },
  { key: 'scoreConsistency', weight: 10 },
  { key: 'scoreReturn', weight: 10 },
  { key: 'scoreResponse', weight: 5 },
] as const;

/**
 * Hitung skor pemasok dari rating 1-5 per kriteria: Skor = Σ(bobot × rating / 5).
 * Kriteria yang belum dinilai (null) TIDAK diasumsikan 4.
 */
export function computeSupplierScore(s: Supplier): SupplierScoreSummary {
  const hasRedFlag = s.redFlags.trim().length > 0;
  let total = 0;

  for (const { key, weight } of CRITERIA_WEIGHTS) {
    const rating = s[key];
    if (rating === null || rating === undefined) {
      return { totalScore: null, isComplete: false, hasRedFlag };
    }
    if (rating < 1 || rating > 5) {
      return { totalScore: null, isComplete: false, hasRedFlag };
    }
    total += (weight * rating) / 5;
  }

  return {
    totalScore: Math.round(total * 10) / 10,
    isComplete: true,
    hasRedFlag,
  };
}

/**
 * Alokasi biaya total ke N unit secara integer tepat sehingga sum(unitHpp) === totalCost.
 */
export function allocateIntegerCosts(totalCost: number, qty: number): number[] {
  const safeTotal = assertSafeNonNegativeInt(totalCost, 'Total biaya');
  const safeQty = assertSafeNonNegativeInt(qty, 'Jumlah unit');
  if (safeQty <= 0) throw new Error('Jumlah unit harus lebih dari 0.');
  const base = Math.floor(safeTotal / safeQty);
  const remainder = safeTotal % safeQty;
  return Array.from({ length: safeQty }, (_, idx) => (idx < remainder ? base + 1 : base));
}

export function createPurchaseOrder(
  state: AppState,
  input: {
    supplierId: string;
    orderDate: string;
    status: 'Draft' | 'Ordered';
    itemsSummary: string;
    qty: number;
    subtotal: number;
    shippingCost: number;
    surveyCost: number;
    notes?: string;
  },
): AppState {
  if (!input.itemsSummary.trim()) throw new Error('Ringkasan barang wajib diisi.');
  const qty = assertSafeNonNegativeInt(input.qty, 'Jumlah qty');
  if (qty <= 0) throw new Error('Jumlah qty harus lebih dari 0.');
  const subtotal = assertSafeNonNegativeInt(input.subtotal, 'Subtotal barang');
  const shippingCost = assertSafeNonNegativeInt(input.shippingCost, 'Ongkos kirim');
  const surveyCost = assertSafeNonNegativeInt(input.surveyCost, 'Biaya survei');
  const sup = state.suppliers.find((s) => s.id === input.supplierId);

  const po: PurchaseOrder = {
    id: uid('po'),
    supplierId: input.supplierId,
    supplierName: sup?.name ?? 'Pemasok Umum',
    orderDate: input.orderDate,
    status: input.status,
    itemsSummary: input.itemsSummary.trim(),
    qty,
    receivedQty: 0,
    defectQty: 0,
    subtotal,
    shippingCost,
    surveyCost,
    paidAmount: 0,
    paymentKeys: [],
    receiptKeys: [],
    notes: input.notes?.trim() || '',
  };

  // Rencana/komitmen TIDAK otomatis mengurangi kas
  return {
    ...state,
    purchaseOrders: [po, ...state.purchaseOrders],
  };
}

export function payPurchaseOrder(
  state: AppState,
  input: {
    purchaseOrderId: string;
    idempotencyKey: string;
    amount: number;
    accountCode: AccountCode;
  },
): AppState {
  if (!input.idempotencyKey.trim()) throw new Error('Referensi pembayaran wajib diisi.');
  const po = state.purchaseOrders.find((p) => p.id === input.purchaseOrderId);
  if (!po) throw new Error('Pesanan pembelian tidak ditemukan.');
  if (po.status === 'Cancelled') throw new Error('Pesanan pembelian sudah dibatalkan.');
  if ((po.paymentKeys ?? []).includes(input.idempotencyKey)) {
    return state;
  }

  const amount = assertSafeNonNegativeInt(input.amount, 'Nominal pembayaran');
  if (amount <= 0) throw new Error('Nominal pembayaran harus lebih dari 0.');

  const totalCommitment = po.subtotal + po.shippingCost;
  if (po.paidAmount + amount > totalCommitment) {
    throw new Error(`Pembayaran melebihi total komitmen (${totalCommitment}).`);
  }

  const nextState = recordStockPurchasePayment(state, {
    amount,
    accountCode: input.accountCode,
    description: `${po.itemsSummary} (${po.supplierName})`,
    purchaseOrderId: po.id,
  });

  return {
    ...nextState,
    purchaseOrders: nextState.purchaseOrders.map((p) =>
      p.id === po.id
        ? {
            ...p,
            paidAmount: p.paidAmount + amount,
            paymentKeys: [...(p.paymentKeys ?? []), input.idempotencyKey],
          }
        : p,
    ),
  };
}

export interface ReceivePoInput {
  purchaseOrderId: string;
  idempotencyKey: string;
  goodQty: number;
  defectQty: number;
  prefix: string;
  itemName: string;
  kind: ItemKind;
  sellingPrice: number;
  minimumPrice: number;
  allocatedShipping?: number;
}

export function receivePurchaseOrder(state: AppState, input: ReceivePoInput): AppState {
  if (!input.idempotencyKey.trim()) throw new Error('Referensi penerimaan wajib diisi.');
  const po = state.purchaseOrders.find((p) => p.id === input.purchaseOrderId);
  if (!po) throw new Error('Pesanan pembelian tidak ditemukan.');
  if ((po.receiptKeys ?? []).includes(input.idempotencyKey)) {
    return state;
  }
  if (po.status === 'Cancelled' || po.status === 'Received') {
    throw new Error(`Pesanan berstatus ${po.status} tidak dapat menerima barang lagi.`);
  }

  const goodQty = assertSafeNonNegativeInt(input.goodQty, 'Jumlah layak jual');
  const defectQty = assertSafeNonNegativeInt(input.defectQty, 'Jumlah cacat');
  const batchQty = goodQty + defectQty;
  if (batchQty <= 0) throw new Error('Jumlah diterima harus lebih dari 0.');

  const prevReceived = (po.receivedQty ?? 0) + (po.defectQty ?? 0);
  if (prevReceived + batchQty > po.qty) {
    throw new Error(`Total diterima (${prevReceived + batchQty}) melebihi qty pesanan (${po.qty}).`);
  }

  const sellingPrice = assertSafeNonNegativeInt(input.sellingPrice, 'Harga jual');
  const minimumPrice = assertSafeNonNegativeInt(input.minimumPrice, 'Harga minimum');
  if (minimumPrice > sellingPrice) {
    throw new Error('Harga minimum tidak boleh lebih tinggi dari harga jual.');
  }

  // Proporsi subtotal barang untuk batch ini + ongkir yang dialokasikan (default proporsional atau eksplisit)
  const batchGoodsCost = Math.round((po.subtotal * batchQty) / po.qty);
  const batchShipping =
    input.allocatedShipping !== undefined
      ? assertSafeNonNegativeInt(input.allocatedShipping, 'Alokasi ongkir')
      : Math.round((po.shippingCost * batchQty) / po.qty);
  const unitHpps = allocateIntegerCosts(batchGoodsCost + batchShipping, batchQty);

  const prefix = input.prefix.trim().toUpperCase();
  const existingNums = state.inventory
    .filter((i) => i.sku.startsWith(`${prefix}-`))
    .map((i) => Number.parseInt(i.sku.slice(prefix.length + 1), 10))
    .filter((n) => Number.isFinite(n));
  let nextNum = existingNums.length > 0 ? Math.max(...existingNums) + 1 : 1;

  const nowIso = new Date().toISOString();
  const newItems: InventoryItem[] = [];
  let nextMovements = state.movements;

  for (let i = 0; i < batchQty; i++) {
    const sku = `${prefix}-${String(nextNum++).padStart(3, '0')}`;
    const isDefect = i >= goodQty;
    const status = isDefect ? ('Defect' as const) : ('Ready' as const);
    newItems.push({
      sku,
      name: input.itemName.trim() || po.itemsSummary,
      categoryPrefix: prefix,
      kind: input.kind,
      batchCode: po.id,
      motif: '',
      dimensions: '',
      processType: '',
      location: 'Galeri',
      hpp: unitHpps[i],
      price: sellingPrice,
      minimumPrice,
      status,
      supplierId: po.supplierName,
      receivedDate: po.orderDate,
      note: isDefect ? 'Cacat saat QC penerimaan' : '',
    });
    nextMovements = appendMovement(
      nextMovements,
      sku,
      isDefect ? 'defect' : 'purchase',
      null,
      status,
      `Penerimaan PO ${po.itemsSummary}`,
      po.id,
      nowIso,
    );
  }

  const nextGood = (po.receivedQty ?? 0) + goodQty;
  const nextDefect = (po.defectQty ?? 0) + defectQty;
  const nextStatus = nextGood + nextDefect >= po.qty ? ('Received' as const) : ('Partial' as const);

  return {
    ...state,
    inventory: [...state.inventory, ...newItems],
    movements: nextMovements,
    purchaseOrders: state.purchaseOrders.map((p) =>
      p.id === po.id
        ? {
            ...p,
            status: nextStatus,
            receivedQty: nextGood,
            defectQty: nextDefect,
            receiptKeys: [...(p.receiptKeys ?? []), input.idempotencyKey],
          }
        : p,
    ),
  };
}
