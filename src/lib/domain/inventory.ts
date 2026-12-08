import { assertSafeNonNegativeInt, jakartaDate, uid } from './format';
import type {
  AppState,
  InventoryItem,
  InventoryMovement,
  ItemKind,
  ItemStatus,
  MovementType,
} from './types';

export function getItemBySku(state: AppState, sku: string): InventoryItem | undefined {
  return state.inventory.find((item) => item.sku === sku);
}

export function appendMovement(
  movements: InventoryMovement[],
  sku: string,
  movementType: MovementType,
  fromStatus: ItemStatus | null,
  toStatus: ItemStatus,
  reason: string,
  referenceId?: string,
  now = new Date().toISOString(),
): InventoryMovement[] {
  return [
    {
      id: uid('mov'),
      sku,
      movementType,
      fromStatus,
      toStatus,
      reason,
      referenceId,
      occurredAt: now,
    },
    ...movements,
  ];
}

export interface AddBatchInventoryInput {
  prefix: string;
  name: string;
  kind: ItemKind;
  qty: number;
  hpp: number;
  price: number;
  minimumPrice: number;
  batchCode?: string;
  motif?: string;
  dimensions?: string;
  processType?: string;
  location?: string;
  supplierId?: string;
  receivedDate?: string;
}

export function addBatchInventory(state: AppState, input: AddBatchInventoryInput): AppState {
  const prefix = input.prefix.trim().toUpperCase();
  if (!prefix || !input.name.trim()) {
    throw new Error('Prefix dan nama produk wajib diisi.');
  }
  const qty = assertSafeNonNegativeInt(input.qty, 'Jumlah');
  if (qty < 1 || qty > 200) {
    throw new Error('Jumlah batch harus antara 1 sampai 200.');
  }
  const hpp = assertSafeNonNegativeInt(input.hpp, 'HPP');
  const price = assertSafeNonNegativeInt(input.price, 'Harga jual');
  const minimumPrice = assertSafeNonNegativeInt(input.minimumPrice, 'Harga minimum');
  if (minimumPrice > price) {
    throw new Error('Harga minimum tidak boleh melebihi harga display.');
  }

  const existingNums = state.inventory
    .filter((i) => i.sku.startsWith(`${prefix}-`))
    .map((i) => Number.parseInt(i.sku.slice(prefix.length + 1), 10))
    .filter((n) => Number.isFinite(n));
  let nextNum = existingNums.length > 0 ? Math.max(...existingNums) + 1 : 1;

  const now = new Date().toISOString();
  const recDate = input.receivedDate ?? jakartaDate();
  const newItems: InventoryItem[] = [];
  let movements = state.movements;

  for (let k = 0; k < qty; k++) {
    const sku = `${prefix}-${String(nextNum++).padStart(3, '0')}`;
    newItems.push({
      sku,
      name: input.name.trim(),
      categoryPrefix: prefix,
      kind: input.kind,
      batchCode: input.batchCode?.trim() || `BATCH-${recDate}`,
      motif: input.motif?.trim() || '',
      dimensions: input.dimensions?.trim() || '',
      processType: input.processType?.trim() || '',
      location: input.location?.trim() || 'Galeri',
      hpp,
      price,
      minimumPrice,
      status: 'Ready',
      supplierId: input.supplierId?.trim() || '',
      receivedDate: recDate,
      note: '',
    });
    movements = appendMovement(movements, sku, 'purchase', null, 'Ready', `Input batch ${prefix}`, undefined, now);
  }

  return {
    ...state,
    inventory: [...state.inventory, ...newItems],
    movements,
    auditLogs: [
      {
        id: uid('aud'),
        action: 'inventory_batch_add',
        entityType: 'inventory',
        entityId: prefix,
        detail: `Tambah ${qty} SKU ${prefix} (${input.name.trim()})`,
        createdAt: now,
      },
      ...state.auditLogs,
    ],
  };
}

export function adjustItemStatus(
  state: AppState,
  sku: string,
  newStatus: ItemStatus,
  reason: string,
): AppState {
  const validStatuses: ItemStatus[] = ['Ready', 'Reserved', 'Sold', 'Defect'];
  if (!validStatuses.includes(newStatus)) {
    throw new Error(`Status "${newStatus}" tidak valid.`);
  }
  const item = getItemBySku(state, sku);
  if (!item) throw new Error(`SKU ${sku} tidak ditemukan.`);
  if (!reason.trim()) throw new Error('Alasan perubahan status wajib diisi.');
  if (item.status === newStatus) return state;

  if (item.status === 'Sold') {
    throw new Error('Barang terjual hanya dapat dikembalikan melalui proses Retur/Void transaksi.');
  }
  if (item.status === 'Reserved' && newStatus === 'Sold') {
    throw new Error('Barang Dipesan diselesaikan melalui modul Pesanan Jahit.');
  }
  if (item.status === 'Defect' && (newStatus === 'Reserved' || newStatus === 'Sold')) {
    throw new Error('Barang Cacat harus dipulihkan ke Tersedia terlebih dahulu setelah verifikasi fisik.');
  }

  const now = new Date().toISOString();
  const movType: MovementType =
    newStatus === 'Defect'
      ? 'defect'
      : item.status === 'Reserved' && newStatus === 'Ready'
        ? 'release'
        : 'adjustment';

  return {
    ...state,
    inventory: state.inventory.map((i) =>
      i.sku === sku ? { ...i, status: newStatus, note: reason.trim() } : i,
    ),
    movements: appendMovement(state.movements, sku, movType, item.status, newStatus, reason.trim(), undefined, now),
    auditLogs: [
      {
        id: uid('aud'),
        action: 'inventory_status_adjust',
        entityType: 'inventory',
        entityId: sku,
        detail: `${sku}: ${item.status} -> ${newStatus} (${reason.trim()})`,
        createdAt: now,
      },
      ...state.auditLogs,
    ],
  };
}

export function updateItemDetails(
  state: AppState,
  sku: string,
  patch: Partial<
    Pick<
      InventoryItem,
      | 'name'
      | 'motif'
      | 'color'
      | 'material'
      | 'dimensions'
      | 'processType'
      | 'location'
      | 'receivedDate'
      | 'supplierId'
      | 'photoDataUrl'
      | 'note'
      | 'price'
      | 'minimumPrice'
    >
  >,
): AppState {
  const item = getItemBySku(state, sku);
  if (!item) throw new Error(`SKU ${sku} tidak ditemukan.`);

  const nextPrice = patch.price !== undefined ? assertSafeNonNegativeInt(patch.price, 'Harga display') : item.price;
  const nextMin = patch.minimumPrice !== undefined ? assertSafeNonNegativeInt(patch.minimumPrice, 'Harga minimum') : item.minimumPrice;
  if (nextMin > nextPrice) {
    throw new Error('Harga minimum tidak boleh lebih tinggi dari harga display.');
  }
  if (patch.photoDataUrl && !/^data:image\/(jpeg|png|webp);base64,/i.test(patch.photoDataUrl)) {
    throw new Error('Format foto harus JPEG, PNG, atau WebP.');
  }

  return {
    ...state,
    inventory: state.inventory.map((i) =>
      i.sku === sku ? { ...i, ...patch, hpp: i.hpp, price: nextPrice, minimumPrice: nextMin } : i,
    ),
  };
}

export function recordPhysicalStockCheck(
  state: AppState,
  verifiedSkus: string[],
  note: string,
): AppState {
  const now = new Date().toISOString();
  return {
    ...state,
    auditLogs: [
      {
        id: uid('aud'),
        action: 'physical_stock_check',
        entityType: 'inventory',
        entityId: 'opname',
        detail: `Pemeriksaan stok fisik: ${verifiedSkus.length} SKU terverifikasi. ${note.trim() || ''}`.trim(),
        createdAt: now,
      },
      ...state.auditLogs,
    ],
  };
}
