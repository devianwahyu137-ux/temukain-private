import { createInitialSettings } from './seed';
import type { AppState } from './types';

export const CURRENT_BACKUP_SCHEMA_VERSION = 2;

export interface BackupPackage {
  schemaVersion: number;
  app: 'temu-kain';
  environment: 'demo' | 'production';
  exportedAt: string;
  counts: {
    inventory: number;
    movements: number;
    sales: number;
    orders: number;
    expenses: number;
    ledger: number;
    vouchers: number;
    customers: number;
    suppliers: number;
    cfdSessions: number;
  };
  data: AppState;
}

export interface BackupValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  sourceEnvironment?: 'demo' | 'production' | 'legacy';
  summary?: {
    schemaVersion: number;
    inventoryCount: number;
    salesCount: number;
    ordersCount: number;
    expensesCount: number;
    customersCount: number;
    vouchersCount: number;
    isPrototypeV1: boolean;
  };
  normalizedState?: AppState;
}

export function createBackupPackage(
  state: AppState,
  environment: 'demo' | 'production',
): BackupPackage {
  // Deep clone to ensure no credentials/session keys leak
  const cleanData = JSON.parse(JSON.stringify(state)) as AppState;
  return {
    schemaVersion: CURRENT_BACKUP_SCHEMA_VERSION,
    app: 'temu-kain',
    environment,
    exportedAt: new Date().toISOString(),
    counts: {
      inventory: cleanData.inventory.length,
      movements: cleanData.movements.length,
      sales: cleanData.sales.length,
      orders: cleanData.orders.length,
      expenses: cleanData.expenses.length,
      ledger: cleanData.ledger.length,
      vouchers: cleanData.vouchers.length,
      customers: cleanData.customers.length,
      suppliers: cleanData.suppliers.length,
      cfdSessions: cleanData.cfdSessions.length,
    },
    data: cleanData,
  };
}

export function validateAndNormalizeBackup(
  raw: unknown,
  opts?: { targetEnvironment?: 'demo' | 'production'; allowDemoToProd?: boolean },
): BackupValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: ['Format JSON tidak valid.'], warnings };
  }

  const root = raw as Record<string, unknown>;
  let sourceEnv: 'demo' | 'production' | 'legacy' = 'legacy';
  let schemaVersion = 1;
  let obj: Record<string, unknown> = root;

  // Support versioned BackupPackage envelope
  if ('schemaVersion' in root && 'data' in root) {
    if (typeof root.schemaVersion !== 'number' || !Number.isInteger(root.schemaVersion)) {
      return { valid: false, errors: ['schemaVersion tidak valid.'], warnings };
    }
    if (root.schemaVersion < 1 || root.schemaVersion > CURRENT_BACKUP_SCHEMA_VERSION) {
      return {
        valid: false,
        errors: [
          `Versi backup (${root.schemaVersion}) tidak didukung. Maksimal versi ${CURRENT_BACKUP_SCHEMA_VERSION}.`,
        ],
        warnings,
      };
    }
    if (!root.data || typeof root.data !== 'object') {
      return { valid: false, errors: ['Payload "data" pada backup kosong atau rusak.'], warnings };
    }
    schemaVersion = root.schemaVersion;
    sourceEnv =
      root.environment === 'production' || root.environment === 'demo'
        ? root.environment
        : 'legacy';
    obj = root.data as Record<string, unknown>;
  } else if (typeof root.version === 'number') {
    if (root.version < 1 || root.version > CURRENT_BACKUP_SCHEMA_VERSION) {
      return {
        valid: false,
        errors: [`Versi data (${root.version}) tidak didukung.`],
        warnings,
      };
    }
    schemaVersion = root.version;
  }

  if (
    sourceEnv === 'demo' &&
    opts?.targetEnvironment === 'production' &&
    !opts?.allowDemoToProd
  ) {
    errors.push(
      'Backup berasal dari MODE DEMO dan tidak boleh langsung dipulihkan ke MODE PRODUKSI.',
    );
  }

  if (!Array.isArray(obj.inventory)) {
    errors.push('Field "inventory" harus berupa array.');
  }

  if (errors.length > 0) {
    return { valid: false, errors, warnings, sourceEnvironment: sourceEnv };
  }

  const inv = obj.inventory as Array<Record<string, unknown>>;
  const seenSku = new Set<string>();
  for (const item of inv) {
    const sku = typeof item.sku === 'string' ? item.sku.trim() : '';
    if (!sku) {
      errors.push('Ada item inventaris tanpa SKU.');
      break;
    }
    if (seenSku.has(sku)) {
      errors.push(`Duplikat SKU ditemukan: ${sku}`);
      break;
    }
    if (
      typeof item.hpp !== 'number' ||
      !Number.isSafeInteger(item.hpp) ||
      item.hpp < 0 ||
      typeof item.price !== 'number' ||
      !Number.isSafeInteger(item.price) ||
      item.price < 0
    ) {
      errors.push(`Nilai HPP/harga tidak valid pada SKU ${sku}.`);
      break;
    }
    seenSku.add(sku);
  }

  // Validate references in sales & orders
  const sales = Array.isArray(obj.sales) ? (obj.sales as Array<Record<string, unknown>>) : [];
  for (const s of sales) {
    const lines = Array.isArray(s.lines) ? (s.lines as Array<Record<string, unknown>>) : [];
    for (const line of lines) {
      const lSku = typeof line.sku === 'string' ? line.sku : '';
      if (lSku && !seenSku.has(lSku)) {
        errors.push(`Referensi SKU penjualan tidak ditemukan di inventaris: ${lSku}`);
        break;
      }
    }
    if (errors.length > 0) break;
  }

  const orders = Array.isArray(obj.orders) ? (obj.orders as Array<Record<string, unknown>>) : [];
  for (const o of orders) {
    if (!o.isServiceOnly && typeof o.sku === 'string' && o.sku && !seenSku.has(o.sku)) {
      errors.push(`Referensi SKU pesanan jahit tidak ditemukan di inventaris: ${o.sku}`);
      break;
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors, warnings, sourceEnvironment: sourceEnv };
  }

  const isPrototypeV1 = obj.version === 1;
  const baseSettings = createInitialSettings();
  const rawSettings = (obj.settings && typeof obj.settings === 'object'
    ? obj.settings
    : {}) as Record<string, unknown>;

  const normalized: AppState = {
    version: CURRENT_BACKUP_SCHEMA_VERSION,
    role: obj.role === 'ibu' || obj.role === 'operator' ? obj.role : 'owner',
    settings: {
      ...baseSettings,
      businessName:
        typeof rawSettings.businessName === 'string' && rawSettings.businessName.trim()
          ? rawSettings.businessName
          : typeof rawSettings.name === 'string' && rawSettings.name.trim()
            ? rawSettings.name
            : baseSettings.businessName,
      address:
        typeof rawSettings.address === 'string' && rawSettings.address.trim()
          ? rawSettings.address
          : baseSettings.address,
      waNumber:
        typeof rawSettings.waNumber === 'string' && rawSettings.waNumber.trim()
          ? rawSettings.waNumber
          : typeof rawSettings.wa === 'string' && rawSettings.wa.trim()
            ? rawSettings.wa
            : baseSettings.waNumber,
      instagramHandle:
        typeof rawSettings.instagramHandle === 'string' && rawSettings.instagramHandle.trim()
          ? rawSettings.instagramHandle
          : baseSettings.instagramHandle,
      openingCash:
        typeof rawSettings.openingCash === 'number'
          ? rawSettings.openingCash
          : typeof rawSettings.cash === 'number'
            ? rawSettings.cash
            : null,
      sourcingBudget:
        typeof rawSettings.sourcingBudget === 'number'
          ? rawSettings.sourcingBudget
          : typeof rawSettings.budget === 'number'
            ? rawSettings.budget
            : null,
      maxDiscountPerItem:
        typeof rawSettings.maxDiscountPerItem === 'number'
          ? rawSettings.maxDiscountPerItem
          : baseSettings.maxDiscountPerItem,
      dpPercent:
        typeof rawSettings.dpPercent === 'number' ? rawSettings.dpPercent : baseSettings.dpPercent,
      tailoringQuotaWeekly:
        typeof rawSettings.tailoringQuotaWeekly === 'number'
          ? rawSettings.tailoringQuotaWeekly
          : typeof rawSettings.quota === 'number'
            ? rawSettings.quota
            : null,
      rateHem:
        typeof rawSettings.rateHem === 'number'
          ? rawSettings.rateHem
          : typeof rawSettings.hem === 'number'
            ? rawSettings.hem
            : null,
      rateBlus:
        typeof rawSettings.rateBlus === 'number'
          ? rawSettings.rateBlus
          : typeof rawSettings.blus === 'number'
            ? rawSettings.blus
            : null,
      rateTunik:
        typeof rawSettings.rateTunik === 'number'
          ? rawSettings.rateTunik
          : typeof rawSettings.tunik === 'number'
            ? rawSettings.tunik
            : null,
      rateGamis:
        typeof rawSettings.rateGamis === 'number'
          ? rawSettings.rateGamis
          : typeof rawSettings.gamis === 'number'
            ? rawSettings.gamis
            : null,
      rateFuring:
        typeof rawSettings.rateFuring === 'number'
          ? rawSettings.rateFuring
          : typeof rawSettings.furing === 'number'
            ? rawSettings.furing
            : null,
      estProductionCost:
        typeof rawSettings.estProductionCost === 'number'
          ? rawSettings.estProductionCost
          : typeof rawSettings.productionCost === 'number'
            ? rawSettings.productionCost
            : null,
      estInitialCost:
        typeof rawSettings.estInitialCost === 'number'
          ? rawSettings.estInitialCost
          : typeof rawSettings.initialCost === 'number'
            ? rawSettings.initialCost
            : null,
    },
    inventory: obj.inventory as AppState['inventory'],
    movements: Array.isArray(obj.movements) ? (obj.movements as AppState['movements']) : [],
    sales: Array.isArray(obj.sales) ? (obj.sales as AppState['sales']) : [],
    orders: Array.isArray(obj.orders) ? (obj.orders as AppState['orders']) : [],
    expenses: Array.isArray(obj.expenses) ? (obj.expenses as AppState['expenses']) : [],
    ledger: Array.isArray(obj.ledger) ? (obj.ledger as AppState['ledger']) : [],
    cashClosings: Array.isArray(obj.cashClosings) ? (obj.cashClosings as AppState['cashClosings']) : [],
    vouchers: Array.isArray(obj.vouchers) ? (obj.vouchers as AppState['vouchers']) : [],
    cfdSessions: Array.isArray(obj.cfdSessions) ? (obj.cfdSessions as AppState['cfdSessions']) : [],
    suppliers: Array.isArray(obj.suppliers) ? (obj.suppliers as AppState['suppliers']) : [],
    purchaseOrders: Array.isArray(obj.purchaseOrders)
      ? (obj.purchaseOrders as AppState['purchaseOrders'])
      : [],
    customers: Array.isArray(obj.customers) ? (obj.customers as AppState['customers']) : [],
    checks: obj.checks && typeof obj.checks === 'object' ? (obj.checks as Record<string, boolean>) : {},
    auditLogs: Array.isArray(obj.auditLogs) ? (obj.auditLogs as AppState['auditLogs']) : [],
  };

  return {
    valid: true,
    errors: [],
    warnings,
    sourceEnvironment: sourceEnv,
    summary: {
      schemaVersion,
      inventoryCount: normalized.inventory.length,
      salesCount: normalized.sales.length,
      ordersCount: normalized.orders.length,
      expensesCount: normalized.expenses.length,
      customersCount: normalized.customers.length,
      vouchersCount: normalized.vouchers.length,
      isPrototypeV1,
    },
    normalizedState: normalized,
  };
}
