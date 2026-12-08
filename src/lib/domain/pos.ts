import { addDaysFromNow, assertSafeNonNegativeInt, jakartaDate, uid } from './format';
import { appendMovement, getItemBySku } from './inventory';
import { isBundleCandidate, V3_BUNDLE } from './v3';
import type {
  AppState,
  AccountCode,
  Channel,
  PaymentMethod,
  Sale,
  SaleLine,
  SaleReturnLine,
  SaleReturnRecord,
  Voucher,
} from './types';

export interface PosCartItemInput {
  sku: string;
  discount: number;
  issueVoucher?: boolean;
}

export interface PosCheckoutInput {
  idempotencyKey: string;
  items: PosCartItemInput[];
  bundlePairs?: Array<[string, string]>;
  channel: Channel;
  cfdSessionId?: string;
  paymentMethod: PaymentMethod;
  customerName?: string;
  cashTendered?: number | null;
  exactCash?: boolean;
  qrisRef?: string | null;
  qrisVerified?: boolean;
  now?: Date;
}

export function accountForMethod(method: PaymentMethod): AccountCode {
  if (method === 'Tunai') return 'KAS_FISIK';
  if (method === 'QRIS') return 'QRIS_CLEARING';
  return 'BANK';
}

export function checkoutPOS(state: AppState, input: PosCheckoutInput): AppState {
  if (!input.idempotencyKey.trim()) {
    throw new Error('Idempotency key wajib ada untuk mencegah transaksi ganda.');
  }

  // Idempotent replay check
  const existing = state.sales.find((s) => s.idempotencyKey === input.idempotencyKey);
  if (existing) {
    return state;
  }

  if (input.items.length === 0) {
    throw new Error('Keranjang POS masih kosong.');
  }

  const bundlePairs = input.bundlePairs ?? [];
  const hasBundles = bundlePairs.length > 0;
  if (hasBundles && input.items.some((i) => i.issueVoucher)) {
    throw new Error('Promo bundle tidak dapat digabungkan dengan penerbitan voucher.');
  }

  const bundledSkuSet = new Set<string>();
  for (const pair of bundlePairs) {
    if (!Array.isArray(pair) || pair.length !== 2 || pair[0] === pair[1]) {
      throw new Error('Setiap pasangan bundle harus terdiri dari 2 SKU berbeda.');
    }
    for (const pairSku of pair) {
      if (bundledSkuSet.has(pairSku)) {
        throw new Error(`SKU ${pairSku} tidak boleh dipakai di dua pasangan bundle.`);
      }
      const cartLine = input.items.find((c) => c.sku === pairSku);
      const item = getItemBySku(state, pairSku);
      if (!cartLine || !item) {
        throw new Error(`SKU bundle ${pairSku} harus ada di keranjang.`);
      }
      if (!item.bundleEligible || !isBundleCandidate(item) || item.price !== 120000) {
        throw new Error(`SKU ${pairSku} tidak memenuhi syarat promo bundle V3 (Ready, ditandai eligible, harga Rp120.000).`);
      }
      if (cartLine.discount > 0) {
        throw new Error(`SKU bundle ${pairSku} tidak boleh digabung dengan diskon manual.`);
      }
      bundledSkuSet.add(pairSku);
    }
  }

  const seenSkus = new Set<string>();
  const nowDate = input.now ?? new Date();
  const nowIso = nowDate.toISOString();
  const maxDisc = state.settings.maxDiscountPerItem;

  const lines: SaleLine[] = [];
  let subtotal = 0;
  let discountTotal = 0;
  let totalHpp = 0;

  for (const cartLine of input.items) {
    if (seenSkus.has(cartLine.sku)) {
      throw new Error(`SKU ${cartLine.sku} duplikat di keranjang.`);
    }
    seenSkus.add(cartLine.sku);

    const item = getItemBySku(state, cartLine.sku);
    if (!item) {
      throw new Error(`SKU ${cartLine.sku} tidak ditemukan.`);
    }
    if (item.status !== 'Ready') {
      throw new Error(`SKU ${item.sku} berstatus ${item.status}, tidak dapat dijual.`);
    }

    const isBundled = bundledSkuSet.has(item.sku);
    const disc = isBundled
      ? V3_BUNDLE.lineDiscount
      : assertSafeNonNegativeInt(cartLine.discount, `Diskon ${item.sku}`);
    if (!isBundled && disc > maxDisc) {
      throw new Error(`Diskon ${item.sku} melebihi batas maksimal (${maxDisc}).`);
    }
    const netPrice = item.price - disc;
    if (!isBundled && netPrice < item.minimumPrice) {
      throw new Error(`Harga netto ${item.sku} (${netPrice}) di bawah batas minimum (${item.minimumPrice}).`);
    }

    lines.push({
      sku: item.sku,
      name: item.name,
      kind: item.kind,
      unitPrice: item.price,
      discount: disc,
      netPrice,
      hppSnapshot: item.hpp,
      ...(isBundled
        ? { promoId: V3_BUNDLE.promoId, promotionSnapshot: 'Bundle 2 Kain Batik Rp230.000' }
        : {}),
    });

    subtotal += item.price;
    discountTotal += disc;
    totalHpp += item.hpp;
  }

  const total = subtotal - discountTotal;

  let cashTendered: number | null = null;
  let cashChange: number | null = null;
  if (input.paymentMethod === 'Tunai') {
    if (input.exactCash) {
      cashTendered = total;
    } else if (input.cashTendered !== null && input.cashTendered !== undefined) {
      cashTendered = assertSafeNonNegativeInt(input.cashTendered, 'Uang diterima');
    } else {
      throw new Error('Masukkan nominal uang tunai diterima atau pilih Uang Pas.');
    }
    if (cashTendered < total) {
      throw new Error('Uang tunai diterima kurang dari total tagihan.');
    }
    cashChange = cashTendered - total;
  }

  if (input.paymentMethod === 'QRIS' && !input.qrisRef?.trim()) {
    throw new Error('Referensi transaksi QRIS wajib diisi.');
  }
  if (input.paymentMethod === 'Transfer' && !input.qrisRef?.trim()) {
    throw new Error('Referensi / catatan bukti transfer wajib diisi.');
  }

  const saleId = uid('sale');
  const receiptNo = `POS-${jakartaDate(nowDate).replace(/-/g, '')}-${String(state.sales.length + 1).padStart(3, '0')}`;

  const sale: Sale = {
    id: saleId,
    receiptNo,
    idempotencyKey: input.idempotencyKey,
    channel: input.channel,
    ...(input.cfdSessionId ? { cfdSessionId: input.cfdSessionId } : {}),
    customerName: input.customerName?.trim() || '',
    lines,
    ...(bundlePairs.length > 0 ? { bundlePairs } : {}),
    subtotal,
    discountTotal,
    total,
    totalHpp,
    paymentMethod: input.paymentMethod,
    cashTendered,
    cashChange,
    qrisRef:
      input.paymentMethod === 'QRIS' || input.paymentMethod === 'Transfer'
        ? input.qrisRef!.trim()
        : null,
    qrisVerified:
      input.paymentMethod === 'QRIS' || input.paymentMethod === 'Transfer'
        ? Boolean(input.qrisVerified)
        : false,
    status: 'Completed',
    soldAt: nowIso,
  };

  // Update inventory & movements
  const soldSkuSet = new Set(lines.map((l) => l.sku));
  const nextInventory = state.inventory.map((item) =>
    soldSkuSet.has(item.sku) ? { ...item, status: 'Sold' as const } : item,
  );

  let nextMovements = state.movements;
  for (const line of lines) {
    nextMovements = appendMovement(
      nextMovements,
      line.sku,
      'sale',
      'Ready',
      'Sold',
      `POS ${receiptNo}`,
      saleId,
      nowIso,
    );
  }

  // Voucher rule: Only normal-price kain (discount === 0) can get ONE voucher when policy is active.
  const newVouchers: Voucher[] = [];
  const voucherPolicyActive =
    state.settings.voucherEnabled !== false &&
    state.settings.voucherNominal !== null &&
    (state.settings.voucherNominal ?? 5000) > 0;
  for (const cartLine of input.items) {
    const line = lines.find((l) => l.sku === cartLine.sku)!;
    if (cartLine.issueVoucher) {
      if (!voucherPolicyActive) {
        throw new Error('Penerbitan voucher belum diaktifkan atau nominal belum dikonfirmasi.');
      }
      if (line.kind === 'kain' && line.discount === 0) {
        const code = `VCH-${line.sku}-${String(state.vouchers.length + newVouchers.length + 1).padStart(3, '0')}`;
        newVouchers.push({
          id: uid('vch'),
          code,
          discountAmount: state.settings.voucherNominal ?? 5000,
          sourceSaleId: saleId,
          sourceSku: line.sku,
          status: 'active',
          issuedBy: state.role,
          expiresAt: addDaysFromNow(state.settings.voucherValidityDays, nowDate),
          createdAt: nowIso,
        });
      }
    }
  }

  const accountCode = accountForMethod(input.paymentMethod);

  return {
    ...state,
    inventory: nextInventory,
    movements: nextMovements,
    sales: [sale, ...state.sales],
    vouchers: [...newVouchers, ...state.vouchers],
    ledger: [
      {
        id: uid('led'),
        entryType: 'sale_receipt',
        accountCode,
        direction: 'in',
        amount: total,
        channel: input.channel,
        lineOfBusiness: 'Kain',
        description: `Penjualan ${receiptNo} (${lines.map((l) => l.sku).join(', ')})`,
        referenceId: saleId,
        isOperatingCashflow: true,
        occurredAt: nowIso,
      },
      ...state.ledger,
    ],
    auditLogs: [
      {
        id: uid('aud'),
        action: 'pos_checkout',
        entityType: 'sale',
        entityId: saleId,
        detail: `${receiptNo} total ${total} (${input.paymentMethod})`,
        createdAt: nowIso,
      },
      ...state.auditLogs,
    ],
  };
}

export interface ProcessReturnInput {
  saleId: string;
  idempotencyKey: string;
  reason: string;
  actor?: string;
  accountCode?: AccountCode;
  lines: Array<{ sku: string; condition: 'layak_jual' | 'cacat' }>;
  now?: Date;
}

export function processSaleReturnOrVoid(state: AppState, input: ProcessReturnInput): AppState {
  if (!input.idempotencyKey.trim()) {
    throw new Error('Idempotency key wajib ada untuk mencegah refund ganda.');
  }
  const sale = state.sales.find((s) => s.id === input.saleId);
  if (!sale) throw new Error('Transaksi penjualan tidak ditemukan.');
  if ((sale.returns ?? []).some((r) => r.idempotencyKey === input.idempotencyKey)) {
    return state;
  }
  if (sale.status === 'Voided') {
    throw new Error('Transaksi sudah di-void penuh sebelumnya.');
  }
  if (!input.reason.trim()) {
    throw new Error('Alasan retur/void wajib diisi.');
  }
  if (input.lines.length === 0) {
    throw new Error('Pilih minimal 1 barang untuk diretur.');
  }

  const alreadyReturned = new Set(sale.returnedSkus ?? []);
  const seenReturnSkus = new Set<string>();
  const returnLines: SaleReturnLine[] = [];
  let totalRefund = 0;

  for (const reqLine of input.lines) {
    if (seenReturnSkus.has(reqLine.sku)) {
      throw new Error(`SKU ${reqLine.sku} duplikat pada permintaan retur.`);
    }
    seenReturnSkus.add(reqLine.sku);
    if (alreadyReturned.has(reqLine.sku)) {
      throw new Error(`SKU ${reqLine.sku} sudah diretur sebelumnya (double refund ditolak).`);
    }
    const saleLine = sale.lines.find((l) => l.sku === reqLine.sku);
    if (!saleLine) {
      throw new Error(`SKU ${reqLine.sku} tidak ada pada transaksi ${sale.receiptNo}.`);
    }
    // Refund berdasarkan alokasi neto transaksi asal (termasuk Rp115.000 pada bundle)
    returnLines.push({
      sku: saleLine.sku,
      condition: reqLine.condition,
      refundAmount: saleLine.netPrice,
      hppRestored: saleLine.hppSnapshot,
    });
    totalRefund += saleLine.netPrice;
  }

  const nowIso = (input.now ?? new Date()).toISOString();
  const refundAccount = input.accountCode ?? accountForMethod(sale.paymentMethod);
  const conditionMap = new Map(returnLines.map((l) => [l.sku, l.condition]));

  let nextMovements = state.movements;
  for (const rl of returnLines) {
    const nextStatus = rl.condition === 'layak_jual' ? 'Ready' : 'Defect';
    nextMovements = appendMovement(
      nextMovements,
      rl.sku,
      rl.condition === 'layak_jual' ? 'void_reversal' : 'defect',
      'Sold',
      nextStatus,
      `Retur/Void ${sale.receiptNo} (${rl.condition}): ${input.reason.trim()}`,
      sale.id,
      nowIso,
    );
  }

  // Handle related vouchers
  let escalationNote: string | undefined;
  const nextVouchers = state.vouchers.map((v) => {
    if (v.sourceSaleId !== sale.id) return v;
    if (v.status === 'active') {
      return { ...v, status: 'void' as const };
    }
    if (v.status === 'redeemed') {
      escalationNote = `Voucher ${v.code} sudah terpakai — perlu eskalasi penyelesaian Owner.`;
    }
    return v;
  });

  if (
    !escalationNote &&
    (sale.bundlePairs?.length ?? 0) > 0 &&
    returnLines.length < sale.lines.length
  ) {
    escalationNote =
      'Retur sebagian pada paket bundle menggunakan alokasi neto historis (Rp115.000/kain); konfirmasi Owner bila perlu repricing sisa paket.';
  }

  const nextReturnedSkus = [...alreadyReturned, ...returnLines.map((l) => l.sku)];
  const allReturned = nextReturnedSkus.length >= sale.lines.length;
  const nextRefundedAmount = (sale.refundedAmount ?? 0) + totalRefund;

  const record: SaleReturnRecord = {
    id: uid('ret'),
    idempotencyKey: input.idempotencyKey,
    reason: input.reason.trim(),
    actor: input.actor?.trim() || state.role,
    accountCode: refundAccount,
    lines: returnLines,
    totalRefund,
    occurredAt: nowIso,
    ...(escalationNote ? { escalationNote } : {}),
  };

  return {
    ...state,
    inventory: state.inventory.map((i) => {
      const cond = conditionMap.get(i.sku);
      if (!cond) return i;
      return { ...i, status: cond === 'layak_jual' ? ('Ready' as const) : ('Defect' as const) };
    }),
    movements: nextMovements,
    sales: state.sales.map((s) =>
      s.id === sale.id
        ? {
            ...s,
            status: allReturned ? ('Voided' as const) : ('PartialRefund' as const),
            voidReason: input.reason.trim(),
            refundedAmount: nextRefundedAmount,
            returnedSkus: nextReturnedSkus,
            returns: [record, ...(s.returns ?? [])],
          }
        : s,
    ),
    vouchers: nextVouchers,
    ledger: [
      {
        id: uid('led'),
        entryType: 'refund',
        accountCode: refundAccount,
        direction: 'out',
        amount: totalRefund,
        channel: sale.channel,
        lineOfBusiness: 'Kain',
        description: `Retur/Void ${sale.receiptNo}: ${input.reason.trim()}`,
        referenceId: sale.id,
        isOperatingCashflow: true,
        occurredAt: nowIso,
      },
      ...state.ledger,
    ],
    auditLogs: [
      {
        id: uid('aud'),
        action: allReturned ? 'pos_void' : 'pos_partial_return',
        entityType: 'sale',
        entityId: sale.id,
        detail: `${allReturned ? 'Void' : 'Retur sebagian'} ${sale.receiptNo} refund ${totalRefund} (${returnLines.map((l) => `${l.sku}:${l.condition}`).join(', ')})${escalationNote ? ` | ${escalationNote}` : ''}`,
        createdAt: nowIso,
      },
      ...state.auditLogs,
    ],
  };
}

export function voidSale(state: AppState, saleId: string, reason: string): AppState {
  const sale = state.sales.find((s) => s.id === saleId);
  if (!sale) throw new Error('Transaksi penjualan tidak ditemukan.');
  const remaining = sale.lines
    .filter((l) => !(sale.returnedSkus ?? []).includes(l.sku))
    .map((l) => ({ sku: l.sku, condition: 'layak_jual' as const }));
  return processSaleReturnOrVoid(state, {
    saleId,
    idempotencyKey: `void-${saleId}-${remaining.length}`,
    reason,
    lines: remaining,
  });
}
